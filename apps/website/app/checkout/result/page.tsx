import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { isCheckoutHost } from '../../../lib/checkout-boundary';

export const dynamic = 'force-dynamic';

export default async function CheckoutResult() {
  const host = (await headers()).get('host');
  if (
    !isCheckoutHost(
      new Request('https://checkout.learnboxapp.com/checkout/result', {
        headers: host ? { host } : {},
      }),
    )
  )
    notFound();
  return (
    <main className="app-shell card-screen" lang="fa" dir="rtl">
      <section className="section-card">
        <h1>بازگشت از درگاه</h1>
        <p role="status">
          نتیجهٔ پرداخت از نشانی بازگشت قابل تشخیص نیست. برای بررسی وضعیت اشتراک به برنامهٔ یادگیری
          برگردید.
        </p>
        <a href="https://app.learnboxapp.com/" className="primary-button">
          بازگشت به برنامه
        </a>
      </section>
    </main>
  );
}
