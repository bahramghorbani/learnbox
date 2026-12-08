'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

import styles from './SubscriptionPricingPanel.module.css';

import { normalizeIntegerInput } from '../../lib/digits';
import type { SubscriptionPrice } from '../../lib/server/postgres-subscription-prices-store';
import type { SubscriptionCatalogTerm } from '../../lib/server/postgres-subscription-catalog-store';
import { faNum } from './fa-digits';
import { SibappCatalogCard } from './SibappCatalogCard';
import { SubscriptionCatalogCard, type CatalogPhase } from './SubscriptionCatalogCard';
import {
  createIdempotencyKey,
  fetchWithStepUp,
  readCsrfToken,
  stepUpRefusal,
} from './step-up-reauth';

function PriceEditor({
  durationDays,
  current,
  onSaved,
}: {
  durationDays: 180 | 365;
  current?: SubscriptionPrice;
  onSaved(): Promise<void>;
}) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const pending = useRef<{ body: string; key: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const wasConfirming = useRef(false);
  useEffect(() => {
    if (wasConfirming.current && !confirming) heading.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);
  const digits = normalizeIntegerInput(amount);
  const valid =
    /^\d{1,9}$/.test(digits) &&
    Number(digits) > 0 &&
    Number(digits) <= 100_000_000 &&
    reason.trim().length >= 3 &&
    reason.trim().length <= 300;

  async function save() {
    if (!valid || saving) return;
    const csrf = readCsrfToken();
    if (!csrf) {
      setMessage('نشان امنیتی در دسترس نیست؛ صفحه را تازه کنید.');
      return;
    }
    const body = JSON.stringify({
      durationDays,
      priceTomans: Number(digits),
      expectedRevision: current?.revision ?? 0,
      reason: reason.trim(),
    });
    // Preserve this key after an uncertain network result; never create a second price version.
    if (pending.current?.body !== body) pending.current = { body, key: createIdempotencyKey() };
    setSaving(true);
    setMessage('');
    try {
      const { response, stepUp } = await fetchWithStepUp('/api/store/subscription-prices', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'content-type': 'application/json',
          'x-learnbox-csrf-token': csrf,
          'idempotency-key': pending.current.key,
        },
        body,
      });
      if (!response.ok) {
        setMessage(
          stepUpRefusal(stepUp, response.status) ??
            (response.status === 409
              ? 'قیمت یا درخواست تغییر کرده است؛ قیمت‌ها را تازه کنید و دوباره بررسی کنید.'
              : response.status === 401
                ? 'نشست شما معتبر نیست؛ دوباره وارد شوید.'
                : response.status === 404
                  ? 'دسترسی ثبت قیمت فعال نیست.'
                  : 'ثبت قیمت انجام نشد؛ داده‌های فرم محفوظ هستند.'),
        );
        return;
      }
      pending.current = null;
      setConfirming(false);
      setAmount('');
      setReason('');
      setMessage('نسخهٔ قیمت ثبت شد؛ فروش اشتراک هنوز فعال نیست.');
      await onSaved();
    } catch {
      setMessage('ارتباط قطع شد؛ برای بررسی یا تکرار همین درخواست تلاش کنید.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className={styles.editor}
      aria-label={`قیمت اشتراک ${durationDays} روزه`}
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) setConfirming(true);
      }}
    >
      <h3 ref={heading} tabIndex={-1} className={styles.planTitle}>
        اشتراک {faNum(durationDays)} روزه
      </h3>
      <p className={styles.current}>
        <span className={styles.currentLabel}>قیمت جاری</span>
        {current ? (
          <>
            <strong className={styles.price}>{faNum(current.priceTomans)} تومان</strong>
            <span className={styles.badge}>نسخهٔ {faNum(current.revision)}</span>
          </>
        ) : (
          <span className={styles.badge}>هنوز ثبت نشده</span>
        )}
      </p>
      <div className={styles.row}>
        <div className={styles.field}>
          <label htmlFor={`subscription-price-${durationDays}`}>قیمت جدید</label>
          <div className={styles.unit}>
            <input
              id={`subscription-price-${durationDays}`}
              inputMode="numeric"
              dir="ltr"
              value={amount}
              maxLength={24}
              disabled={saving || confirming}
              onChange={(event) => {
                setAmount(event.target.value);
                setMessage('');
              }}
            />
            <span aria-hidden="true">تومان</span>
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor={`subscription-reason-${durationDays}`}>دلیل ثبت یا تغییر قیمت</label>
          <input
            id={`subscription-reason-${durationDays}`}
            value={reason}
            maxLength={300}
            disabled={saving || confirming}
            onChange={(event) => {
              setReason(event.target.value);
              setMessage('');
            }}
          />
        </div>
      </div>
      <p className={styles.hint}>
        عدد صحیح مثبت، حداکثر {faNum(100_000_000)} تومان. ثبت قیمت، فروش یا همگام‌سازی فروشگاهی را
        فعال نمی‌کند.
      </p>
      {!confirming ? (
        <div className={styles.actions}>
          <button className="btn primary" type="submit" disabled={!valid || saving}>
            بررسی قیمت جدید
          </button>
        </div>
      ) : (
        <div role="group" aria-label="تأیید تغییر قیمت" className={styles.confirmBox}>
          <p>
            از {current ? `${faNum(current.priceTomans)} تومان` : 'بدون قیمت'} به{' '}
            {faNum(Number(digits))} تومان برای {faNum(durationDays)} روز. خریدها و قراردادهای قبلی
            تغییر نمی‌کنند.
          </p>
          <button
            type="button"
            className="btn primary"
            aria-disabled={saving}
            onClick={() => void save()}
          >
            {saving ? 'در حال ثبت…' : 'تأیید ثبت قیمت'}
          </button>
          <button
            type="button"
            className="btn"
            disabled={saving}
            onClick={() => setConfirming(false)}
          >
            بازگشت به ویرایش
          </button>
        </div>
      )}
      {message ? (
        <p role="status" aria-live="polite">
          {message}
        </p>
      ) : null}
    </form>
  );
}

/** Mounted in the real Store workspace; a 404 (flag off/non-owner) leaves existing UI unchanged. */
export function SubscriptionPricingPanel() {
  const [prices, setPrices] = useState<SubscriptionPrice[]>([]);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'hidden' | 'error' | 'unauthorized'>(
    'loading',
  );
  const [reloading, setReloading] = useState(false);
  const [reloadError, setReloadError] = useState(false);
  const [terms, setTerms] = useState<SubscriptionCatalogTerm[]>([]);
  const [catalogPhase, setCatalogPhase] = useState<CatalogPhase | 'hidden'>('loading');
  const load = useCallback(async () => {
    setReloading(true);
    setReloadError(false);
    // Independent of prices: a catalog failure keeps the last good terms and says so.
    void (async () => {
      try {
        const response = await fetch('/api/store/subscription-catalog', {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        if (response.status === 404) return setCatalogPhase('hidden');
        const payload = response.ok
          ? ((await response.json()) as { terms?: SubscriptionCatalogTerm[] })
          : undefined;
        if (!payload || !Array.isArray(payload.terms)) throw new Error('unavailable');
        setTerms(payload.terms);
        setCatalogPhase('ready');
      } catch {
        setCatalogPhase('error');
      }
    })();
    try {
      const response = await fetch('/api/store/subscription-prices', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (response.status === 404) {
        setPhase('hidden');
        return;
      }
      if (response.status === 401) {
        setPhase('unauthorized');
        return;
      }
      if (!response.ok) throw new Error('unavailable');
      const payload = (await response.json()) as { prices: SubscriptionPrice[] };
      if (!Array.isArray(payload.prices)) throw new Error('invalid');
      setPrices(payload.prices);
      setPhase('ready');
    } catch {
      setPhase((previous) => (previous === 'ready' ? 'ready' : 'error'));
      setReloadError(true);
    } finally {
      setReloading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  if (phase === 'hidden') return null;
  const current = (days: number) =>
    prices
      .filter((price) => price.durationDays === days)
      .sort((a, b) => b.revision - a.revision)[0];
  return (
    <section className={styles.panel} dir="rtl" aria-labelledby="subscription-pricing-title">
      <div className={styles.head}>
        <h2 id="subscription-pricing-title">قیمت‌گذاری اشتراک</h2>
        {phase === 'ready' || phase === 'error' ? (
          <button className="btn" type="button" disabled={reloading} onClick={() => void load()}>
            تازه‌سازی قیمت‌ها
          </button>
        ) : null}
      </div>
      <p className={styles.callout}>
        قیمت‌های نسخه‌دار برای خرید جدید؛ بدون تغییر خریدهای قبلی. فروش وب، بازار و سیب‌اپ هنوز فعال
        نشده است.
      </p>
      {phase === 'loading' ? <p role="status">در حال دریافت قیمت‌ها…</p> : null}
      {phase === 'unauthorized' ? <p role="alert">نشست معتبر نیست؛ دوباره وارد شوید.</p> : null}
      {phase === 'error' || reloadError ? (
        <p role="alert">دریافت قیمت‌ها ناموفق بود؛ اطلاعات قبلی ممکن است تازه نباشد.</p>
      ) : null}
      {phase === 'ready' ? (
        <>
          <div className={styles.plan}>
            <PriceEditor durationDays={180} current={current(180)} onSaved={load} />
            <div className={styles.channels}>
              {catalogPhase === 'hidden' ? null : (
                <SubscriptionCatalogCard
                  durationDays={180}
                  price={current(180)}
                  term={terms.find((item) => item.durationDays === 180)}
                  phase={catalogPhase}
                  onConfirmed={load}
                />
              )}
              {catalogPhase === 'hidden' ? null : <SibappCatalogCard durationDays={180} />}
            </div>
          </div>
          <div className={styles.plan}>
            <PriceEditor durationDays={365} current={current(365)} onSaved={load} />
            <div className={styles.channels}>
              {catalogPhase === 'hidden' ? null : (
                <SubscriptionCatalogCard
                  durationDays={365}
                  price={current(365)}
                  term={terms.find((item) => item.durationDays === 365)}
                  phase={catalogPhase}
                  onConfirmed={load}
                />
              )}
              {catalogPhase === 'hidden' ? null : <SibappCatalogCard durationDays={365} />}
            </div>
          </div>
          <details>
            <summary>تاریخچهٔ قیمت‌ها — تا ۱۰۰ تغییر اخیر به‌همراه قیمت جاری هر دوره</summary>
            {prices.length === 0 ? (
              <p>هیچ قیمتی ثبت نشده است.</p>
            ) : (
              <ul>
                {[...prices]
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                  .map((price) => (
                    <li key={price.id}>
                      {faNum(price.durationDays)} روز — نسخهٔ {faNum(price.revision)} —{' '}
                      {faNum(price.priceTomans)} تومان —{' '}
                      <time dateTime={price.createdAt}>
                        {new Date(price.createdAt).toLocaleString('fa-IR')}
                      </time>{' '}
                      — {price.reason}
                    </li>
                  ))}
              </ul>
            )}
          </details>
        </>
      ) : null}
    </section>
  );
}
