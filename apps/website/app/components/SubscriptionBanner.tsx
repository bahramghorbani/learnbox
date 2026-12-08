'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { SubscriptionOffer, SubscriptionStore } from '../../lib/store-subscription';
import { toPersianDigits } from '../persian-digits';
import '../subscription-banner.css';

type NativeBridge = {
  getStoreChannel?: () => string;
  requestPurchase: (sku: string, developerPayload: string) => string;
  requestSubscriptionPurchase?: (sku: string, developerPayload: string) => string;
  restorePurchases?: () => string;
};
function nativeShell(): NativeBridge | null {
  return (window as Window & { LearnBoxNative?: NativeBridge }).LearnBoxNative ?? null;
}
function nativeStore(): { slug: string; channel: string } | null {
  const channel = nativeShell()?.getStoreChannel?.();
  if (channel === 'android_bazaar') return { slug: 'bazaar', channel };
  // SibApp: purchase via requestPurchase; restore is server-side (/restore). The route itself stays
  // 404 until LEARNBOX_SIBAPP_SUBSCRIPTIONS_ENABLED, so this only shows once the server is released.
  if (channel === 'ios_sibapp') return { slug: 'sibapp', channel };
  return null;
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

type Period = SubscriptionStore['periods'][number];
function validPeriods(data: SubscriptionStore | null): Period[] {
  const at = Date.parse(data?.serverTime ?? '');
  return (data?.periods ?? []).filter(
    (p) => Date.parse(p.expiresAt) > at && (!p.revokedAt || Date.parse(p.revokedAt) > at),
  );
}
function hasActivePeriod(data: SubscriptionStore | null): boolean {
  const at = Date.parse(data?.serverTime ?? '');
  return validPeriods(data).some((p) => Date.parse(p.startsAt) <= at);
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
  const [nativeOffers, setNativeOffers] = useState<
    { durationDays: number; amountTomans: number }[]
  >([]);
  const [nativeTerm, setNativeTerm] = useState<number | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const errorNote = useRef(false);
  const receipt = useRef<{ sku: string; developerPayload: string; purchaseToken?: string } | null>(
    null,
  );
  const generation = useRef(0);
  const busy = useRef(false);
  const fail = (message: string) => {
    errorNote.current = true;
    setNote(message);
  };
  const load = useCallback(async () => {
    const request = ++generation.current;
    if (
      nativeShell() &&
      (process.env.NEXT_PUBLIC_LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED !== 'true' ||
        !nativeStore() ||
        (nativeStore()?.slug === 'bazaar' &&
          typeof nativeShell()?.requestSubscriptionPurchase !== 'function'))
    ) {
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
      if (nativeShell()) {
        const store = nativeStore();
        if (!store) return;
        const offersResponse = await fetch(`/api/store/subscriptions/native/${store.slug}`, {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        if (offersResponse.status === 404) {
          setState('hidden');
          return;
        }
        if (!offersResponse.ok) throw new Error('Native offers unavailable');
        const native = (await offersResponse.json()) as { offers?: typeof nativeOffers };
        if (!Array.isArray(native.offers)) throw new Error('Invalid native offers');
        if (request !== generation.current) return;
        setNativeOffers(native.offers);
      }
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
  const activeNow = hasActivePeriod(data);
  const expiresMs = validPeriods(data)
    .filter((p) => p.provider === 'cafe_bazaar')
    .reduce<number>((m, p) => Math.max(m, Date.parse(p.expiresAt)), 0);
  const serverSkew = useRef(0);
  if (data?.serverTime) serverSkew.current = Date.parse(data.serverTime) - Date.now();
  useEffect(() => {
    if (!expiresMs) return;
    // setTimeout caps near 24.8 days; focus/online reloads cover longer waits.
    const wait = Math.min(expiresMs - (Date.now() + serverSkew.current) + 1000, 2 ** 31 - 1);
    const timer = setTimeout(() => void load(), Math.max(wait, 1000));
    return () => clearTimeout(timer);
  }, [expiresMs, load]);
  useEffect(() => {
    if (activeNow && errorNote.current) {
      errorNote.current = false;
      setNote(null);
    }
  }, [activeNow]);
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
  async function verifyNative() {
    const current = receipt.current;
    const store = nativeStore();
    if (!current?.purchaseToken || !store || busy.current) return;
    busy.current = true;
    setPending(true);
    setNote('در حال بررسی خرید از فروشگاه…');
    try {
      const response = await fetch(`/api/store/subscriptions/native/${store.slug}/verify`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(current),
      });
      const body = (await response.json()) as { status?: string };
      if (body.status === 'verified' || body.status === 'already_processed') {
        receipt.current = null;
        errorNote.current = false;
        setNote(body.status === 'verified' ? null : 'این اشتراک قبلاً در حساب شما ثبت شده است.');
        setCelebrate(true);
        void load();
      } else if (
        body.status === 'needs_review' ||
        body.status === 'not_paid' ||
        body.status === 'provider_error'
      ) {
        fail('نتیجهٔ خرید هنوز قطعی نیست. برای بررسی دوباره تلاش کنید.');
      } else if (body.status === 'refunded') {
        receipt.current = null;
        setNote('این اشتراک بازپرداخت شده و دسترسی آن لغو شده است.');
        void load();
      } else {
        receipt.current = null;
        fail('تأیید خرید ممکن نشد. با پشتیبانی تماس بگیرید.');
      }
    } catch {
      fail('اتصال برقرار نشد. برای بررسی دوباره تلاش کنید.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  useEffect(() => {
    const onResult = (event: Event) => {
      const current = receipt.current;
      if (!current || current.purchaseToken) return;
      try {
        const result = JSON.parse((event as CustomEvent<string>).detail) as {
          status?: string;
          channel?: string;
          sku?: string;
          purchaseToken?: string;
        };
        if (result.status === 'pending') {
          setNote('در انتظار نتیجهٔ فروشگاه…');
          return;
        }
        if (result.status !== 'succeeded') {
          receipt.current = null;
          fail('خرید لغو شد یا فروشگاه پاسخ نداد. دوباره تلاش کنید.');
          return;
        }
        if (
          result.channel !== nativeStore()?.channel ||
          result.sku !== current.sku ||
          !result.purchaseToken
        ) {
          receipt.current = null;
          fail('نتیجهٔ فروشگاه با درخواست خرید مطابقت ندارد.');
          return;
        }
        current.purchaseToken = result.purchaseToken;
        void verifyNative();
      } catch {
        receipt.current = null;
        fail('نتیجهٔ فروشگاه خوانده نشد. دوباره تلاش کنید.');
      }
    };
    window.addEventListener('learnbox:subscription-purchase', onResult);
    return () => window.removeEventListener('learnbox:subscription-purchase', onResult);
  });
  async function purchaseNative() {
    const store = nativeStore();
    const bridge = nativeShell();
    if (!store || !bridge || nativeTerm === null || busy.current || receipt.current) return;
    busy.current = true;
    setPending(true);
    setNote('در حال شروع خرید…');
    try {
      const response = await fetch(`/api/store/subscriptions/native/${store.slug}/initiate`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ durationDays: nativeTerm }),
      });
      if (!response.ok) throw new Error('initiate failed');
      const offer = (await response.json()) as { sku?: string; developerPayload?: string };
      if (!offer.sku || !/^[0-9a-f]{64}$/.test(offer.developerPayload ?? ''))
        throw new Error('invalid offer');
      receipt.current = { sku: offer.sku, developerPayload: offer.developerPayload! };
      const launch =
        store.slug === 'bazaar' ? bridge.requestSubscriptionPurchase : bridge.requestPurchase;
      if (typeof launch !== 'function') throw new Error('subscription bridge unavailable');
      const result = JSON.parse(launch.call(bridge, offer.sku, offer.developerPayload!)) as {
        status?: string;
      };
      if (result.status !== 'pending') {
        receipt.current = null;
        throw new Error('bridge unavailable');
      }
      setNote('در انتظار نتیجهٔ فروشگاه…');
    } catch {
      receipt.current = null;
      fail('شروع خرید ممکن نشد. اتصال یا فروشگاه را بررسی و دوباره تلاش کنید.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  async function restoreSibapp() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    try {
      const response = await fetch('/api/store/subscriptions/native/sibapp/restore', {
        method: 'POST',
        credentials: 'same-origin',
      });
      const body = (await response.json().catch(() => ({}))) as {
        restored?: number;
        results?: string[];
      };
      if (!response.ok || !Array.isArray(body.results)) throw new Error('restore unavailable');
      const unsettled = body.results.some(
        (r) =>
          r !== 'verified' &&
          r !== 'already_processed' &&
          r !== 'unknown_sku' &&
          r !== 'invalid_binding',
      );
      if (unsettled)
        fail('بخشی از بازیابی هنوز قطعی نیست؛ دوباره تلاش کنید یا با پشتیبانی تماس بگیرید.');
      else {
        errorNote.current = false;
        setNote(
          body.results.some((r) => r === 'verified' || r === 'already_processed')
            ? 'اشتراک‌های تأییدشده در حساب شما بررسی شدند.'
            : 'اشتراک قابل بازیابی پیدا نشد؛ در صورت خرید با پشتیبانی تماس بگیرید.',
        );
        void load();
      }
    } catch {
      fail('بازیابی ممکن نشد. اتصال را بررسی و دوباره تلاش کنید.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  async function restore() {
    if (nativeStore()?.slug === 'sibapp') return restoreSibapp();
    const bridge = nativeShell();
    if (!bridge?.restorePurchases || busy.current) return;
    setPending(true);
    busy.current = true;
    try {
      const items = await new Promise<unknown>((resolve, reject) => {
        const callbacks = window as Window & {
          LearnBoxNativeCallbacks?: { onRestoreResult?: (result: string) => void };
        };
        const timer = window.setTimeout(() => {
          delete callbacks.LearnBoxNativeCallbacks?.onRestoreResult;
          reject(new Error('restore timeout'));
        }, 15000);
        callbacks.LearnBoxNativeCallbacks = {
          ...callbacks.LearnBoxNativeCallbacks,
          onRestoreResult: (raw: string) => {
            window.clearTimeout(timer);
            delete callbacks.LearnBoxNativeCallbacks?.onRestoreResult;
            try {
              const result = JSON.parse(raw) as { status?: string; purchases?: unknown };
              if (result.status !== 'ready') throw new Error('restore failed');
              resolve(result.purchases);
            } catch (error) {
              reject(error);
            }
          },
        };
        try {
          const launched = JSON.parse(bridge.restorePurchases!()) as { status?: string };
          if (launched.status !== 'pending') throw new Error('restore unavailable');
        } catch (error) {
          window.clearTimeout(timer);
          delete callbacks.LearnBoxNativeCallbacks?.onRestoreResult;
          reject(error);
        }
      });
      if (!Array.isArray(items) || items.length > 50) throw new Error('invalid restore');
      const store = nativeStore();
      if (!store) throw new Error('invalid store');
      let verified = 0;
      let unverified = 0;
      for (const item of items) {
        const purchase = item as {
          sku?: unknown;
          developerPayload?: unknown;
          purchaseToken?: unknown;
        };
        if (
          typeof purchase.sku !== 'string' ||
          typeof purchase.purchaseToken !== 'string' ||
          typeof purchase.developerPayload !== 'string' ||
          !/^[0-9a-f]{64}$/.test(purchase.developerPayload)
        ) {
          unverified++;
          continue;
        }
        try {
          const response = await fetch(`/api/store/subscriptions/native/${store.slug}/verify`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(purchase),
          });
          const body = (await response.json()) as { status?: string };
          if (response.ok && (body.status === 'verified' || body.status === 'already_processed'))
            verified++;
          else unverified++;
        } catch {
          unverified++;
        }
      }
      setNote(
        unverified
          ? 'بخشی از بازیابی تأیید نشد؛ دوباره تلاش کنید یا با پشتیبانی تماس بگیرید.'
          : verified
            ? 'اشتراک‌های تأییدشده در حساب شما بررسی شدند.'
            : 'اشتراک قابل بازیابی پیدا نشد؛ در صورت خرید با پشتیبانی تماس بگیرید.',
      );
      void load();
    } catch {
      fail('بازیابی ممکن نشد. اتصال و فروشگاه را بررسی و دوباره تلاش کنید.');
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
  if (
    !data ||
    (!data.available && data.periods.length === 0 && nativeOffers.length === 0 && !data.checkoutUrl)
  )
    return null;
  const native = nativeStore();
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
  const nativeLocked = !!native && !!active;
  const ownedDays =
    nativeLocked && active?.provider === 'cafe_bazaar'
      ? Math.round((Date.parse(active.expiresAt) - Date.parse(active.startsAt)) / 86400000)
      : null;
  const ownedOffer = nativeOffers.reduce<number | null>(
    (best, o) =>
      ownedDays !== null &&
      (best === null || Math.abs(o.durationDays - ownedDays) < Math.abs(best - ownedDays))
        ? o.durationDays
        : best,
    null,
  );
  return (
    <section className="subscription-banner" dir="rtl" aria-labelledby="subscription-banner-title">
      <div className="subscription-banner-heading">
        <span className="subscription-banner-mark" aria-hidden="true">
          ∞
        </span>
        <div>
          <h2 id="subscription-banner-title">اشتراک همهٔ بسته‌ها</h2>
          <p>همهٔ بسته‌های فعلی و بسته‌های تازه‌منتشرشده، تا پایان اعتبار.</p>
        </div>
      </div>
      {celebrate && (
        <div className="subscription-banner-success" role="status">
          <span className="subscription-banner-success-icon" aria-hidden="true">
            ✓
          </span>
          <div>
            <strong>خرید شما با موفقیت انجام شد</strong>
            <p>
              اشتراک فعال شد و همهٔ بسته‌ها
              {active && end !== null ? (
                <>
                  {' '}
                  تا{' '}
                  <time dateTime={new Date(end).toISOString()}>
                    {date(new Date(end).toISOString())}
                  </time>
                </>
              ) : null}{' '}
              در دسترس شماست.
            </p>
            <button type="button" onClick={() => setCelebrate(false)}>
              ادامه
            </button>
          </div>
        </div>
      )}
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
      <p>
        خرید دائمی هر بسته مستقل است.{' '}
        {native
          ? 'تمدید و مدیریت اشتراک از فروشگاه خرید انجام می‌شود.'
          : 'تمدید وب دستی است و برداشت خودکار ندارد.'}
      </p>
      {native && active && (
        <p>
          منبع اشتراک:{' '}
          {active.provider === 'cafe_bazaar'
            ? 'کافه‌بازار'
            : active.provider === 'sibapp'
              ? 'سیب‌اپ'
              : 'وب'}
        </p>
      )}
      {native &&
        data.periods.some((period) => period.revokedAt && Date.parse(period.revokedAt) <= at) && (
          <p>دسترسی اشتراک بازپرداخت‌شده لغو شده است.</p>
        )}
      {native && nativeOffers.length > 0 && (
        <div
          className="subscription-banner-offers"
          role="group"
          aria-label="دوره‌های اشتراک فروشگاه"
        >
          {nativeOffers.map((offer) => {
            const owned = nativeLocked && ownedOffer === offer.durationDays;
            return (
              <button
                key={offer.durationDays}
                type="button"
                className={owned ? 'subscription-banner-owned' : undefined}
                disabled={pending || !!receipt.current || nativeLocked}
                aria-pressed={!nativeLocked && nativeTerm === offer.durationDays}
                onClick={() => {
                  setNativeTerm(offer.durationDays);
                  setNote(null);
                }}
              >
                {owned ? (
                  <>✓ {toPersianDigits(offer.durationDays)} روزه — خریداری‌شده</>
                ) : (
                  <>
                    {toPersianDigits(offer.durationDays)} روزه — {price(offer.amountTomans)}
                  </>
                )}
              </button>
            );
          })}
          {nativeLocked && (
            <p className="subscription-banner-locked">
              تا پایان اعتبار اشتراک فعلی، خرید دوباره یا اشتراک دیگر ممکن نیست.
            </p>
          )}
          {nativeTerm !== null && !nativeLocked && (
            <button
              type="button"
              className="subscription-banner-buy"
              disabled={pending || !!receipt.current}
              onClick={() => void purchaseNative()}
            >
              تأیید و خرید از فروشگاه
            </button>
          )}
        </div>
      )}
      {native &&
        (typeof nativeShell()?.restorePurchases === 'function' ||
          native.slug === 'sibapp' ||
          receipt.current?.purchaseToken) && (
          <div className="subscription-banner-secondary">
            {(typeof nativeShell()?.restorePurchases === 'function' ||
              native.slug === 'sibapp') && (
              <button type="button" disabled={pending} onClick={() => void restore()}>
                بازیابی اشتراک‌های فروشگاه
              </button>
            )}
            {receipt.current?.purchaseToken && (
              <button type="button" disabled={pending} onClick={() => void verifyNative()}>
                بررسی دوبارهٔ خرید
              </button>
            )}
          </div>
        )}
      {!native && !active && data.checkoutUrl && (
        <a className="subscription-banner-web-checkout" href={data.checkoutUrl}>
          خرید اشتراک در وب
        </a>
      )}
      {!native &&
        (overlap ? (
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
        ))}
      {!native && selected && !overlap && (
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
