'use client';

import { useEffect, useState } from 'react';

type Receipt = {
  status: string;
  packName: string | null;
  amountTomans: number;
  orderCode: string | null;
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

  return (
    <main className="app-shell card-screen" lang="fa" dir="rtl">
      <section className="section-card">
        <h1>نتیجهٔ خرید اشتراک</h1>
        <p role="status">{message}</p>
        {receipt && (
          <p>
            {receipt.packName} — {receipt.amountTomans.toLocaleString('fa-IR')} تومان
            {receipt.orderCode && (
              <>
                ، سفارش <bdi dir="ltr">{receipt.orderCode}</bdi>
              </>
            )}
          </p>
        )}
        <button
          className="text-button"
          type="button"
          disabled={busy || !purchaseId}
          onClick={() => void check()}
        >
          بررسی دوباره
        </button>
        <a href="/checkout" className="primary-button">
          ورود به صفحهٔ اشتراک
        </a>
        <a href="https://app.learnboxapp.com/" className="text-button">
          بازگشت به برنامه
        </a>
      </section>
    </main>
  );
}
