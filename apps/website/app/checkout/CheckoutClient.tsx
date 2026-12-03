'use client';

import { useEffect, useState, type FormEvent } from 'react';

type Offer = { id: string; durationDays: number; amountTomans: number };
const gatewayHosts = new Set(['payment.zarinpal.com', 'sandbox.zarinpal.com']);

export function CheckoutClient() {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function loadOffers() {
    const response = await fetch('/api/checkout/subscriptions', { cache: 'no-store' });
    if (!response.ok) throw new Error('دریافت پیشنهادها ممکن نیست. دوباره تلاش کنید.');
    const data = (await response.json()) as { offers?: Offer[] };
    setOffers(Array.isArray(data.offers) ? data.offers : []);
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch('/api/checkout/auth/session', { cache: 'no-store' });
        if (!response.ok) throw new Error();
        const data = (await response.json()) as { authenticated?: boolean };
        if (active && data.authenticated === true) {
          setAuthenticated(true);
          await loadOffers();
        }
      } catch {
        if (active) setError('اتصال برقرار نشد. دوباره تلاش کنید.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function submitOtp(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/checkout/auth/otp/${challengeId ? 'verify' : 'request'}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(challengeId ? { phone, code, challengeId } : { phone }),
      });
      if (!response.ok) throw new Error('ورود انجام نشد. شماره یا کد را بررسی و دوباره تلاش کنید.');
      if (challengeId) {
        setAuthenticated(true);
        await loadOffers();
      } else {
        const data = (await response.json()) as { challengeId?: string };
        if (!data.challengeId) throw new Error('ارسال کد تأیید نشد. دوباره تلاش کنید.');
        setChallengeId(data.challengeId);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'اتصال برقرار نشد. دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  }

  async function purchase(offer: Offer) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/checkout/subscriptions/purchase', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ durationDays: offer.durationDays, priceVersionId: offer.id }),
      });
      if (!response.ok) throw new Error('خرید در دسترس نیست؛ هیچ پرداختی آغاز نشد.');
      const data = (await response.json()) as { redirectUrl?: string };
      const url = new URL(data.redirectUrl ?? '');
      if (
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        url.port ||
        !gatewayHosts.has(url.hostname) ||
        !url.pathname.startsWith('/pg/StartPay/')
      )
        throw new Error('نشانی درگاه معتبر نیست؛ پرداخت آغاز نشد.');
      window.location.assign(url.href);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'اتصال برقرار نشد. دوباره تلاش کنید.');
      setBusy(false);
    }
  }

  return (
    <main className="app-shell card-screen" lang="fa" dir="rtl">
      <section className="section-card" aria-labelledby="checkout-title">
        <h1 id="checkout-title">اشتراک همهٔ بسته‌ها</h1>
        {loading ? (
          <p role="status">در حال بارگذاری…</p>
        ) : !authenticated ? (
          <form onSubmit={submitOtp}>
            <label htmlFor="checkout-phone">شماره موبایل</label>
            <input
              id="checkout-phone"
              dir="ltr"
              type="tel"
              autoComplete="tel"
              required
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              disabled={busy || !!challengeId}
            />
            {challengeId && (
              <>
                <label htmlFor="checkout-code">کد پیامک‌شده</label>
                <input
                  id="checkout-code"
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  disabled={busy}
                />
              </>
            )}
            <button className="primary-button" type="submit" disabled={busy}>
              {busy ? 'لطفاً صبر کنید…' : challengeId ? 'تأیید کد' : 'دریافت کد'}
            </button>
          </form>
        ) : offers.length ? (
          <div>
            <p>مبلغ را بررسی کنید و سپس به درگاه پرداخت بروید.</p>
            {offers.map((offer) => (
              <div className="section-card" key={offer.id}>
                <p>
                  {offer.durationDays.toLocaleString('fa-IR')} روز —{' '}
                  {offer.amountTomans.toLocaleString('fa-IR')} تومان
                </p>
                <button
                  className="primary-button"
                  type="button"
                  disabled={busy}
                  onClick={() => purchase(offer)}
                >
                  {busy ? 'لطفاً صبر کنید…' : 'تأیید مبلغ و رفتن به درگاه'}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p role="status">در حال حاضر اشتراکی برای خرید عرضه نمی‌شود.</p>
        )}
        {error && <p role="alert">{error}</p>}
        {error && authenticated && (
          <button
            className="text-button"
            type="button"
            onClick={() => {
              setError('');
              setLoading(true);
              void loadOffers()
                .catch(() => setError('دریافت پیشنهادها ممکن نیست. دوباره تلاش کنید.'))
                .finally(() => setLoading(false));
            }}
          >
            تلاش دوباره
          </button>
        )}
      </section>
    </main>
  );
}
