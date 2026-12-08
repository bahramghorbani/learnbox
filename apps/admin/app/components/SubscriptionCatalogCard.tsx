'use client';

import React, { useEffect, useRef, useState } from 'react';

import styles from './SubscriptionPricingPanel.module.css';

import type { SubscriptionPrice } from '../../lib/server/postgres-subscription-prices-store';
import {
  bazaarSubscriptionFields,
  type SubscriptionCatalogTerm,
} from '../../lib/server/postgres-subscription-catalog-store';
import { faNum } from './fa-digits';
import {
  createIdempotencyKey,
  fetchWithStepUp,
  readCsrfToken,
  stepUpRefusal,
} from './step-up-reauth';

export type CatalogPhase = 'loading' | 'ready' | 'error';

/** Per-term Bazaar flow: price -> create in Bazaar -> confirm. Never enables a sale. */
export function SubscriptionCatalogCard({
  durationDays,
  price,
  term,
  phase,
  onConfirmed,
}: {
  durationDays: 180 | 365;
  price?: SubscriptionPrice;
  term?: SubscriptionCatalogTerm;
  phase: CatalogPhase;
  onConfirmed(): Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const pendingKey = useRef<string | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) dialog.current?.focus();
    else if (wasOpen.current) trigger.current?.focus();
    wasOpen.current = open;
  }, [open]);

  // The sheet is only valid for the price it was built from.
  const stale = Boolean(price && term && price.revision !== term.revision);
  const usable = Boolean(price && term && !stale);
  const confirmed = Boolean(usable && term?.confirmedSku && term.offerable);
  const chip = !price
    ? 'بدون قیمت'
    : stale
      ? 'قیمت تغییر کرده — برای دریافت برگه تازه، تازه‌سازی کنید'
      : confirmed
        ? 'SKU تأیید شده'
        : term?.staleSku
          ? 'قیمت تغییر کرده — SKU قدیمی (SKU جدید لازم است)'
          : 'قیمت ثبت شده، SKU ثبت نشده';

  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage(`«${label}» کپی شد.`);
    } catch {
      setMessage('کپی انجام نشد؛ مقدار را دستی انتخاب کنید.');
    }
  }

  async function confirm() {
    if (!usable || !term || busy) return;
    const csrf = readCsrfToken();
    if (!csrf) {
      setMessage('نشان امنیتی در دسترس نیست؛ صفحه را تازه کنید.');
      return;
    }
    pendingKey.current ??= createIdempotencyKey();
    setBusy(true);
    setMessage('');
    try {
      const { response, stepUp } = await fetchWithStepUp('/api/store/subscription-catalog', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'content-type': 'application/json',
          'x-learnbox-csrf-token': csrf,
          'idempotency-key': pendingKey.current,
        },
        body: JSON.stringify({ durationDays, revision: term.revision }),
      });
      if (!response.ok) {
        if (response.status === 409) pendingKey.current = null;
        setMessage(
          stepUpRefusal(stepUp, response.status) ??
            (response.status === 409
              ? 'قیمت پس از دریافت برگه تغییر کرده یا این نسخه قبلاً با شناسهٔ دیگری ثبت شده است؛ تازه‌سازی کنید و برگهٔ تازه را بگیرید.'
              : response.status === 401
                ? 'نشست شما معتبر نیست؛ دوباره وارد شوید.'
                : response.status === 404
                  ? 'دسترسی تأیید SKU فعال نیست.'
                  : 'تأیید انجام نشد؛ دوباره تلاش کنید.'),
        );
        setOpen(false);
        return;
      }
      pendingKey.current = null;
      setOpen(false);
      setMessage('SKU تأیید شد. تأیید ثبت فروش را فعال نمی‌کند.');
      await onConfirmed();
    } catch {
      setMessage('ارتباط قطع شد؛ برای تکرار همین درخواست دوباره تأیید کنید.');
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  const fields = usable && term ? bazaarSubscriptionFields(term) : [];
  const heading = `پیشخان بازار — اشتراک ${faNum(durationDays)} روزه`;
  return (
    <section className={styles.editor} aria-labelledby={`catalog-title-${durationDays}`}>
      <h3 id={`catalog-title-${durationDays}`}>{heading}</h3>
      <p className={confirmed ? `${styles.chip} ${styles.chipOk}` : styles.chip}>{chip}</p>
      {phase === 'loading' ? <p role="status">در حال دریافت وضعیت کاتالوگ…</p> : null}
      {phase === 'error' ? (
        <p role="alert">دریافت وضعیت کاتالوگ ناموفق بود؛ اطلاعات قبلی ممکن است تازه نباشد.</p>
      ) : null}
      {!price ? <p>ابتدا قیمت را ثبت کنید.</p> : null}
      {usable && term ? (
        <>
          <p>
            بازار اشتراک را خودکار تمدید می‌کند و با تغییر قیمت در لرن‌باکس، برای قیمت تازه باید
            محصول تازه با شناسهٔ تازه بسازید.
          </p>
          <details>
            <summary>نمایش برگهٔ ثبت محصول</summary>
            <ul className={styles.fields}>
              {fields.map((field) => (
                <li key={field.label}>
                  <span>{field.label}</span>
                  <bdi dir="ltr" className={styles.value}>
                    {field.value}
                  </bdi>
                  <button
                    type="button"
                    className="btn"
                    aria-label={`کپی ${field.label}`}
                    onClick={() => void copy(field.label, field.value)}
                  >
                    کپی
                  </button>
                </li>
              ))}
            </ul>
          </details>
          <a className="btn" href={`/api/store/subscription-catalog?term=${durationDays}`} download>
            دریافت برگهٔ کامل
          </a>
          {!confirmed ? (
            <button
              ref={trigger}
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => setOpen(true)}
            >
              تأیید ثبت در بازار
            </button>
          ) : (
            <p>
              SKU <bdi dir="ltr">{term.confirmedSku}</bdi> تأیید شده است
              {term.confirmedAt ? ` (${new Date(term.confirmedAt).toLocaleString('fa-IR')})` : ''}.
            </p>
          )}
        </>
      ) : null}
      {open && term ? (
        <div
          ref={dialog}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`catalog-confirm-${durationDays}`}
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !busy) setOpen(false);
          }}
        >
          <h4 id={`catalog-confirm-${durationDays}`}>تأیید اشتراک {faNum(durationDays)} روزه</h4>
          <p>
            شناسه: <bdi dir="ltr">{term.expectedSku}</bdi>
          </p>
          <p>
            قیمت: {faNum(term.priceTomans)} تومان — <bdi dir="ltr">{term.priceTomans * 10}</bdi>{' '}
            ریال
          </p>
          <p>این محصول را در بازار با همین شناسه و قیمت ساخته‌ام.</p>
          <button
            type="button"
            className="btn primary"
            aria-disabled={busy}
            onClick={() => void confirm()}
          >
            {busy ? 'در حال ثبت…' : 'تأیید'}
          </button>
          <button type="button" className="btn" disabled={busy} onClick={() => setOpen(false)}>
            انصراف
          </button>
        </div>
      ) : null}
      <p>تأیید ثبت فروش را فعال نمی‌کند.</p>
      <p role="status" aria-live="polite">
        {message}
      </p>
    </section>
  );
}
