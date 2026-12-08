'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

import styles from './SubscriptionPricingPanel.module.css';

import type { SibappCatalogTerm } from '../../lib/server/postgres-subscription-catalog-store';
import { faNum } from './fa-digits';
import {
  createIdempotencyKey,
  fetchWithStepUp,
  readCsrfToken,
  stepUpRefusal,
} from './step-up-reauth';

/** SibApp: the operator pastes the package id from the SibApp panel; the server format-checks it. Never enables a sale. */
export function SibappCatalogCard({ durationDays }: { durationDays: 180 | 365 }) {
  const [term, setTerm] = useState<SibappCatalogTerm | null>(null);
  const [packageId, setPackageId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const pendingKey = useRef<string | null>(null);
  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/store/subscription-catalog?provider=sibapp', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const body = response.ok
        ? ((await response.json()) as { terms?: SibappCatalogTerm[] })
        : null;
      setTerm(body?.terms?.find((item) => item.durationDays === durationDays) ?? null);
    } catch {
      setMessage('دریافت وضعیت سیب‌اپ ناموفق بود.');
    }
  }, [durationDays]);
  useEffect(() => {
    void load();
  }, [load]);

  async function confirm() {
    const csrf = readCsrfToken();
    if (!term || busy || !csrf) return setMessage('نشان امنیتی در دسترس نیست؛ صفحه را تازه کنید.');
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
        body: JSON.stringify({
          durationDays,
          revision: term.revision,
          provider: 'sibapp',
          packageId: packageId.trim(),
        }),
      });
      if (!response.ok) {
        if (response.status === 409 || response.status === 400) pendingKey.current = null;
        setMessage(
          stepUpRefusal(stepUp, response.status) ??
            (response.status === 409
              ? 'این نسخهٔ قیمت قبلاً با شناسهٔ دیگری ثبت شده یا قیمت تغییر کرده است؛ تازه‌سازی کنید.'
              : response.status === 400
                ? 'شناسهٔ بسته معتبر نیست.'
                : 'تأیید انجام نشد؛ دوباره تلاش کنید.'),
        );
        return;
      }
      pendingKey.current = null;
      setMessage('شناسهٔ بسته ثبت شد. ثبت شناسه فروش را فعال نمی‌کند.');
      await load();
    } catch {
      setMessage('ارتباط قطع شد؛ برای تکرار همین درخواست دوباره تأیید کنید.');
    } finally {
      setBusy(false);
    }
  }

  if (!term) return message ? <p role="alert">{message}</p> : null;
  const confirmed = Boolean(term.confirmedSku && term.offerable);
  return (
    <section className={styles.editor} aria-labelledby={`sibapp-title-${durationDays}`}>
      <h3 id={`sibapp-title-${durationDays}`}>سیب‌اپ — اشتراک {faNum(durationDays)} روزه</h3>
      <p>
        قیمت: {faNum(term.priceTomans)} تومان. بستهٔ اشتراک را در پنل سیب‌اپ با همین قیمت بسازید و
        شناسهٔ آن را اینجا ثبت کنید.
      </p>
      {confirmed ? (
        <p className={`${styles.chip} ${styles.chipOk}`}>
          شناسهٔ <bdi dir="ltr">{term.confirmedSku}</bdi> تأیید شده است.
        </p>
      ) : (
        <>
          <label>
            شناسهٔ بسته در سیب‌اپ
            <input
              dir="ltr"
              value={packageId}
              maxLength={64}
              onChange={(event) => setPackageId(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn primary"
            disabled={busy || packageId.trim().length < 3}
            onClick={() => void confirm()}
          >
            تأیید شناسهٔ بسته
          </button>
        </>
      )}
      {message ? <p role="status">{message}</p> : null}
    </section>
  );
}
