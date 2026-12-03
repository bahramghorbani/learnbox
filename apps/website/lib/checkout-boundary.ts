import { guardMutation } from './mutation-guard';

const checkoutOriginVariable = 'LEARNBOX_CHECKOUT_ORIGIN';

function checkoutOrigin(
  environment: Record<string, string | undefined> = process.env,
): string | null {
  const raw = environment[checkoutOriginVariable] ?? '';
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && url.pathname === '/' && !url.search && !url.hash
      ? url.origin
      : null;
  } catch {
    return null;
  }
}

/**
 * Checkout routes only trust the separately configured checkout host. The Host check is defense in
 * depth behind Caddy; session isolation remains the authorization boundary.
 */
export function isCheckoutHost(request: Request): boolean {
  const origin = checkoutOrigin();
  if (!origin) return false;
  return request.headers.get('host') === new URL(origin).host;
}

export function guardCheckoutMutation(request: Request): Response | null {
  const origin = checkoutOrigin();
  if (!origin || !isCheckoutHost(request))
    return Response.json(
      { error: 'not_found' },
      { status: 404, headers: { 'cache-control': 'no-store' } },
    );
  return guardMutation(request, {
    method: 'POST',
    environment: { ...process.env, LEARNBOX_PUBLIC_APP_ORIGIN: origin },
  });
}
