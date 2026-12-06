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

  const title = authenticated
    ? 'انتخاب مدت اشتراک'
    : challengeId
      ? 'کد تأیید را وارد کنید'
      : 'اشتراک همهٔ بسته‌ها';
  const intro = authenticated
    ? 'مدت اشتراک را انتخاب کنید. پیش از ورود به درگاه، مبلغ را دوباره بررسی کنید.'
    : challengeId
      ? 'کد یک‌بارمصرف به شمارهٔ شما ارسال شد. کد را وارد کنید تا پیشنهادها نمایش داده شوند.'
      : 'با یک اشتراک، به تمام بسته‌های LearnBox دسترسی دارید.';

  return (
    <main className="checkout-shell" lang="fa" dir="rtl">
      <div className="checkout-content">
        <header className="checkout-brand" aria-label="LearnBox">
          <span aria-hidden="true">LB</span> LearnBox
        </header>
        <div className="checkout-steps" aria-label="مراحل خرید">
          <span className={!authenticated ? 'is-active' : ''} />
          <span className={authenticated ? 'is-active' : ''} />
          <span />
        </div>
        <section className="checkout-hero" aria-labelledby="checkout-title">
          <small>{authenticated ? 'مرحلهٔ ۲ از ۳' : 'ورود امن'}</small>
          <h1 id="checkout-title">{title}</h1>
          <p>{intro}</p>
        </section>
        {loading ? (
          <p className="checkout-status" role="status">
            در حال بارگذاری…
          </p>
        ) : !authenticated ? (
          <form className="checkout-card checkout-form" onSubmit={submitOtp}>
            <label htmlFor="checkout-phone">شمارهٔ موبایل</label>
            <div className="checkout-phone-field">
              <b aria-hidden="true">+98</b>
              <input
                id="checkout-phone"
                dir="ltr"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="۹۱۲ ۳۴۵ ۶۷۸۹"
                required
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                disabled={busy || !!challengeId}
              />
            </div>
            {challengeId ? (
              <>
                <label htmlFor="checkout-code">کد پیامک‌شده</label>
                <input
                  className="checkout-input"
                  id="checkout-code"
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="کد ۶ رقمی"
                  required
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  disabled={busy}
                />
              </>
            ) : (
              <p className="checkout-help">کد تأیید فقط برای ورود امن به این خرید ارسال می‌شود.</p>
            )}
            <p className="checkout-trust">
              <b aria-hidden="true">✓</b> پرداخت نهایی فقط در درگاه امن زرین‌پال انجام می‌شود.
            </p>
            <button className="checkout-primary" type="submit" disabled={busy}>
              {busy ? 'لطفاً صبر کنید…' : challengeId ? 'تأیید کد و ادامه' : 'دریافت کد تأیید'}
            </button>
          </form>
        ) : offers.length ? (
          <section className="checkout-card checkout-offers" aria-label="مدت‌های اشتراک">
            {offers.map((offer) => (
              <button
                className="checkout-offer"
                key={offer.id}
                type="button"
                disabled={busy}
                onClick={() => purchase(offer)}
              >
                <span>
                  <strong>{offer.durationDays.toLocaleString('fa-IR')} روزه</strong>
                  <small>دسترسی به همهٔ بسته‌ها</small>
                </span>
                <span className="checkout-offer-price">
                  {offer.amountTomans.toLocaleString('fa-IR')} تومان<em>انتخاب و پرداخت</em>
                </span>
              </button>
            ))}
            <p className="checkout-help">پس از تأیید مبلغ، به درگاه زرین‌پال منتقل می‌شوید.</p>
          </section>
        ) : (
          <p className="checkout-status" role="status">
            در حال حاضر اشتراکی برای خرید عرضه نمی‌شود.
          </p>
        )}
        {error && (
          <p className="checkout-error" role="alert">
            {error}
          </p>
        )}
        {error && authenticated && (
          <button
            className="checkout-text-button"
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
      </div>
    </main>
  );
}
