import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { isCheckoutHost } from '../../../lib/checkout-boundary';
import { CheckoutResultClient } from './CheckoutResultClient';

export const dynamic = 'force-dynamic';

export default async function CheckoutResult({
  searchParams,
}: {
  searchParams: Promise<{ purchase?: string }>;
}) {
  const host = (await headers()).get('host');
  if (
    !isCheckoutHost(
      new Request('https://checkout.learnboxapp.com/checkout/result', {
        headers: host ? { host } : {},
      }),
    )
  )
    notFound();
  return <CheckoutResultClient purchaseId={(await searchParams).purchase ?? ''} />;
}
