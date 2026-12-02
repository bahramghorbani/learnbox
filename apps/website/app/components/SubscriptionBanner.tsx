'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { SubscriptionOffer, SubscriptionStore } from '../../lib/store-subscription';
import { toPersianDigits } from '../persian-digits';
import '../subscription-banner.css';

function nativeShell(): boolean {
  return typeof (window as Window & { LearnBoxNative?: unknown }).LearnBoxNative !== 'undefined';
}
function price(amount: number): string {
  return `${toPersianDigits(amount.toLocaleString('en-US')).replaceAll(',', '٬')} تومان`;
}
function date(value: string): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(value),
    );
  } catch {
    return value;
  }
}

/** A commercial view only. Actual content access always comes from the authenticated server. */
export function SubscriptionBanner({
  onRedirect = (url: string) => window.location.assign(url),
}: {
  onRedirect?: (url: string) => void;
}) {
  const [data, setData] = useState<SubscriptionStore | null>(null);
  const [state, setState] = useState<'hidden' | 'loading' | 'ready' | 'error'>('hidden');
  const [selected, setSelected] = useState<SubscriptionOffer | null>(null);
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const generation = useRef(0);
  const busy = useRef(false);
  const load = useCallback(async () => {
    const request = ++generation.current;
    if (nativeShell()) {
      setState('hidden');
      setData(null);
      return;
    }
    setState('loading');
    try {
      const response = await fetch('/api/store/subscriptions', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!response.ok) throw new Error('Subscription metadata unavailable');
      const body = (await response.json()) as SubscriptionStore;
      if (request !== generation.current) return;
      if (!body || !Array.isArray(body.offers) || !Array.isArray(body.periods))
        throw new Error('Invalid subscription metadata');
      setData(body);
      setState('ready');
    } catch {
      if (request === generation.current) setState('error');
    }
  }, []);
  useEffect(() => {
    void load();
    const reload = () => {
      setSelected(null);
      void load();
    };
    window.addEventListener('online', reload);
    window.addEventListener('focus', reload);
    return () => {
      ++generation.current;
      window.removeEventListener('online', reload);
      window.removeEventListener('focus', reload);
    };
  }, [load]);
  async function purchase() {
    if (!selected || busy.current || nativeShell()) return;
    const request = generation.current;
    busy.current = true;
    setPending(true);
    setNote(null);
    try {
      const response = await fetch('/api/store/subscriptions/purchase', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ durationDays: selected.durationDays, priceVersionId: selected.id }),
      });
      const body = (await response.json()) as { redirectUrl?: string; error?: string };
      if (request !== generation.current || nativeShell()) return;
      if (!response.ok) {
        if (body.error === 'price_changed') {
          setSelected(null);
          await load();
          setNote('قیمت تغییر کرده است. قیمت تازه را بررسی و دوباره انتخاب کنید.');
          return;
        }
        setNote(
          body.error === 'subscription_channel_overlap'
            ? 'اشتراک فعلی باید از کانال خرید اولیه مدیریت شود.'
            : 'شروع خرید ممکن نشد؛ دوباره تلاش کنید.',
        );
        return;
      }
      if (typeof body.redirectUrl !== 'string') throw new Error('Missing redirect');
      const url = new URL(body.redirectUrl);
      if (
        !['https://payment.zarinpal.com', 'https://sandbox.zarinpal.com'].includes(url.origin) ||
        url.username !== '' ||
        url.password !== '' ||
        !/^\/pg\/StartPay\/[A-Za-z0-9]+$/.test(url.pathname) ||
        url.search !== '' ||
        url.hash !== ''
      )
        throw new Error('Unexpected gateway');
      onRedirect(url.href);
    } catch {
      if (request === generation.current)
        setNote('ارتباط با درگاه برقرار نشد. برای تلاش دوباره، اتصال اینترنت را بررسی کنید.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  if (state === 'hidden') return null;
  if (state === 'loading')
    return (
      <section className="subscription-banner" aria-label="اشتراک همهٔ بسته‌ها">
        <p role="status">در حال بررسی وضعیت اشتراک…</p>
      </section>
    );
  if (state === 'error')
    return (
      <section className="subscription-banner" aria-label="وضعیت اشتراک">
        <p role="status">وضعیت اشتراک در دسترس نیست؛ خرید بسته‌ها تغییری نکرده است.</p>
        <button type="button" onClick={() => void load()}>
          تلاش دوباره
        </button>
      </section>
    );
  if (!data || (!data.available && data.periods.length === 0)) return null;
  const at = Date.parse(data.serverTime ?? '');
  const valid = data.periods.filter(
    (p) => Date.parse(p.expiresAt) > at && (!p.revokedAt || Date.parse(p.revokedAt) > at),
  );
  const active = valid.find((p) => Date.parse(p.startsAt) <= at);
  let end = active
    ? Math.min(
        Date.parse(active.expiresAt),
        active.revokedAt ? Date.parse(active.revokedAt) : Infinity,
      )
    : null;
  if (end !== null)
    for (const period of [...valid].sort(
      (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
    )) {
      if (Date.parse(period.startsAt) <= end)
        end = Math.max(
          end,
          Math.min(
            Date.parse(period.expiresAt),
            period.revokedAt ? Date.parse(period.revokedAt) : Infinity,
          ),
        );
    }
  const overlap = valid.some((p) => p.provider !== 'zarinpal');
  return (
    <section className="subscription-banner" aria-labelledby="subscription-banner-title">
      <div className="subscription-banner-heading">
        <span className="subscription-banner-mark" aria-hidden="true">
          ∞
        </span>
        <div>
          <h2 id="subscription-banner-title">اشتراک همهٔ بسته‌ها</h2>
          <p>همهٔ بسته‌های فعلی و بسته‌های تازه‌منتشرشده، تا پایان اعتبار.</p>
        </div>
      </div>
      {active && end !== null ? (
        <p className="subscription-banner-validity">
          اعتبار ثبت‌شده تا{' '}
          <time dateTime={new Date(end).toISOString()}>{date(new Date(end).toISOString())}</time> —{' '}
          {toPersianDigits(Math.ceil((end - at) / 86400000))} روز باقی‌مانده در زمان بررسی سرور.
        </p>
      ) : data.periods.length > 0 ? (
        <p>
          {valid.length > 0
            ? 'دورهٔ خریداری‌شده هنوز شروع نشده است.'
            : 'اشتراک فعالی ندارید؛ پیشرفت و خریدهای دائمی شما محفوظ‌اند.'}
        </p>
      ) : null}
      <p>خرید دائمی هر بسته مستقل است. تمدید وب دستی است و برداشت خودکار ندارد.</p>
      {overlap ? (
        <p role="status">
          اشتراک فعلی را از کانال خرید اولیه مدیریت کنید؛ تمدید وب در دورهٔ همپوشان ارائه نمی‌شود.
        </p>
      ) : (
        data.available && (
          <div className="subscription-banner-offers">
            {data.offers.map((offer) => (
              <button
                type="button"
                key={offer.id}
                disabled={pending}
                aria-pressed={selected?.id === offer.id}
                onClick={() => {
                  setSelected(offer);
                  setNote(null);
                }}
              >
                <strong>
                  {active ? 'تمدید' : 'خرید'} {toPersianDigits(offer.durationDays)} روزه
                </strong>
                <span>{price(offer.amountTomans)}</span>
              </button>
            ))}
            {data.offers.length === 0 && <p>قیمت اشتراک هنوز برای فروش تنظیم نشده است.</p>}
          </div>
        )
      )}
      {selected && !overlap && (
        <div className="subscription-banner-confirm" role="group" aria-label="تأیید مبلغ اشتراک">
          <p>
            دورهٔ دقیق {toPersianDigits(selected.durationDays)} روزه، {price(selected.amountTomans)}
            .{' '}
            {active ? 'پس از پایان اعتبار قبلی اضافه می‌شود.' : 'از زمان تأیید پرداخت شروع می‌شود.'}{' '}
            تغییر قیمت آینده این دوره را تغییر نمی‌دهد.
          </p>
          <button type="button" disabled={pending} onClick={() => void purchase()}>
            {pending ? 'در حال اتصال…' : 'تأیید و رفتن به درگاه'}
          </button>
          <button type="button" disabled={pending} onClick={() => setSelected(null)}>
            انصراف
          </button>
        </div>
      )}
      {note && <p role="alert">{note}</p>}
      {data.serverTime && (
        <small>
          آخرین بررسی سرور: <time dateTime={data.serverTime}>{date(data.serverTime)}</time>
        </small>
      )}
    </section>
  );
}
