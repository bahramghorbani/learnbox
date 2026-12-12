'use client';

import { useEffect, useState } from 'react';

type Receipt = {
  status: string;
  packName: string | null;
  amountTomans: number;
  orderCode: string | null;
  durationDays: number | null;
};

export function CheckoutResultClient({ purchaseId }: { purchaseId: string }) {
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [message, setMessage] = useState('در حال بررسی وضعیت خرید…');
  const [busy, setBusy] = useState(false);

  async function check() {
    if (!purchaseId) {
      setMessage('شناسهٔ خرید وجود ندارد.');
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(
        `/api/checkout/subscriptions/result?id=${encodeURIComponent(purchaseId)}`,
        {
          cache: 'no-store',
        },
      );
      if (!response.ok) {
        setReceipt(null);
        setMessage(
          response.status === 401
            ? 'برای بررسی خرید، در همین صفحه وارد شوید.'
            : response.status === 404
              ? 'خریدی با این شناسه برای حساب شما پیدا نشد.'
              : 'بررسی وضعیت ممکن نیست. دوباره تلاش کنید.',
        );
        return;
      }
      const data = (await response.json()) as { purchase: Receipt };
      setReceipt(data.purchase);
      setMessage(
        data.purchase.status === 'verified'
          ? 'پرداخت تأیید شده است.'
          : 'پرداخت هنوز تأیید نشده است. ممکن است نتیجه بعداً به‌روزرسانی شود.',
      );
    } catch {
      setReceipt(null);
      setMessage('اتصال برقرار نشد. دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void check();
  }, [purchaseId]);

  const verified = receipt?.status === 'verified';
  const failed = receipt?.status === 'failed' || receipt?.status === 'cancelled';
  const title = verified
    ? 'پرداخت با موفقیت انجام شد'
    : failed
      ? 'تراکنش ناموفق بود'
      : 'وضعیت پرداخت هنوز نهایی نشده است';
  const statusMessage = verified
    ? 'اشتراک شما فعال است و به همهٔ بسته‌ها دسترسی دارید.'
    : failed
      ? 'این تراکنش نهایی نشد و اشتراکی فعال نشده است.'
      : message;

  return (
    <main className="checkout-shell" lang="fa" dir="rtl">
      <div className="checkout-content checkout-result">
        <header className="checkout-brand" aria-label="LearnBox">
          <span aria-hidden="true">LB</span> LearnBox
        </header>
        <section
          className={`checkout-card checkout-receipt ${verified ? 'is-success' : failed ? 'is-failed' : 'is-pending'}`}
        >
          <div className="checkout-result-icon" aria-hidden="true">
            {verified ? '✓' : failed ? '×' : '!'}
          </div>
          <h1>{title}</h1>
          <p role="status">{statusMessage}</p>
          {receipt && (
            <div className="checkout-receipt-details">
              {receipt.durationDays && (
                <div>
                  <span>مدت اشتراک</span>
                  <b>{receipt.durationDays.toLocaleString('fa-IR')} روز</b>
                </div>
              )}
              <div>
                <span>مبلغ پرداخت</span>
                <b>{receipt.amountTomans.toLocaleString('fa-IR')} تومان</b>
              </div>
              {receipt.orderCode && (
                <div>
                  <span>شمارهٔ تراکنش</span>
                  <bdi dir="ltr">
                    <b>{receipt.orderCode}</b>
                  </bdi>
                </div>
              )}
            </div>
          )}
          {verified ? (
            <div className="checkout-next">
              <b>حالا چه کار کنم؟</b>
              <ol>
                <li>به LearnBox برگردید.</li>
                <li>اگر بسته‌ها فوراً باز نشدند، برنامه یا وب‌اپ را یک‌بار تازه‌سازی کنید.</li>
                <li>شمارهٔ تراکنش را تا پایان بررسی نگه دارید.</li>
              </ol>
            </div>
          ) : (
            <div className="checkout-next">
              <b>پیش از تلاش دوباره</b>
              <p>
                اگر از حساب شما کسر شد، چند دقیقه صبر کنید و «بررسی دوباره» را بزنید؛ خرید تکراری
                انجام ندهید.
              </p>
            </div>
          )}
          <button
            className="checkout-text-button"
            type="button"
            disabled={busy || !purchaseId}
            onClick={() => void check()}
          >
            بررسی دوباره
          </button>
          {verified ? (
            <a href="https://app.learnboxapp.com/" className="checkout-primary checkout-link">
              ورود به LearnBox
            </a>
          ) : (
            <a href="/checkout" className="checkout-primary checkout-link">
              بازگشت به صفحهٔ اشتراک
            </a>
          )}
        </section>
      </div>
    </main>
  );
}
