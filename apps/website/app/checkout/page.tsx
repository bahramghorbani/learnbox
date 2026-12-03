import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { isCheckoutHost } from '../../lib/checkout-boundary';
import { CheckoutClient } from './CheckoutClient';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage() {
  const host = (await headers()).get('host');
  if (
    !isCheckoutHost(
      new Request('https://checkout.learnboxapp.com/checkout', {
        headers: host ? { host } : {},
      }),
    )
  )
    notFound();
  return <CheckoutClient />;
}
