import type { StoreIabVerifier } from './myket-iab';

/**
 * Sibapp (iOS) purchase validation — server-to-server only. Mirrors bazaar-iab.ts.
 *
 * Docs: https://developer.sibapp.com/saleTutorial (+ its Postman collection).
 * GET /purchase/{purchase_id}/validate with `Secret-Key`; the token is IP-bound to the production
 * host in the Sibapp panel and must never reach a client. The app hands us only Sibapp's
 * purchase_id (from `learnbox://?purchase_id=`); the answer names the package that was bought, so a
 * receipt for a cheap package can never be claimed against a different SKU.
 *
 * ponytail: shape taken from Sibapp's documented sample — the live API answers 401 until the app is
 * published. Anything that does not match that shape exactly is `error` (never paid, never a
 * definitive non-payment); re-check against a real purchase before enabling.
 */
export type SibappConfig = { secretKey: string; applicationId: string; timeoutMs?: number };

const base = 'https://api.sibapp.net/api/v1';

type ValidateBody = {
  id?: unknown;
  developer_payload?: unknown;
  target?: { application?: { id?: unknown }; package?: { id?: unknown } };
};
type SubscriptionBody = {
  id?: unknown;
  developer_payload?: unknown;
  start?: unknown;
  end?: unknown;
};
// Sibapp sends zone-less UTC stamps (`2027-06-07T18:20:20`; proven against intent vs create_time).
const providerTimestamp = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)?$/;
const asUtc = (stamp: string) => (/(?:Z|[+-]\d\d:\d\d)$/.test(stamp) ? stamp : `${stamp}Z`);

export function createSibappVerifier(
  config: SibappConfig,
  fetchImpl: typeof fetch = fetch,
): StoreIabVerifier {
  return async ({ sku, purchaseToken }) => {
    if (!sku || !purchaseToken) return { status: 'error' };
    try {
      const response = await fetchImpl(
        `${base}/purchase/${encodeURIComponent(purchaseToken)}/validate`,
        {
          headers: { 'Secret-Key': config.secretKey, accept: 'application/json' },
          signal: AbortSignal.timeout(config.timeoutMs ?? 10000),
          cache: 'no-store',
        },
      );
      if (!response.ok) return { status: 'error' };
      const body = (await response.json()) as ValidateBody;
      if (body.id !== purchaseToken || typeof body.target?.package?.id !== 'string') {
        return { status: 'error' };
      }
      // A real purchase, but of another app or another package: definitively not this SKU.
      if (body.target.application?.id !== config.applicationId) return { status: 'not_paid' };
      if (body.target.package.id !== sku) return { status: 'not_paid' };
      return { status: 'paid' };
    } catch {
      return { status: 'error' };
    }
  };
}

/** Subscription verification requires both SibApp's immutable purchase identity and its term. */
export function createSibappSubscriptionVerifier(
  config: SibappConfig,
  fetchImpl: typeof fetch = fetch,
): StoreIabVerifier {
  return async ({ sku, purchaseToken }) => {
    if (!sku || !purchaseToken) return { status: 'error' };
    try {
      const headers = { 'Secret-Key': config.secretKey, accept: 'application/json' };
      const validated = await fetchImpl(
        `${base}/purchase/${encodeURIComponent(purchaseToken)}/validate`,
        { headers, signal: AbortSignal.timeout(config.timeoutMs ?? 10000), cache: 'no-store' },
      );
      if (!validated.ok) return { status: 'error' };
      const purchase = (await validated.json()) as ValidateBody;
      if (
        purchase.id !== purchaseToken ||
        purchase.target?.application?.id !== config.applicationId ||
        purchase.target.package?.id !== sku ||
        typeof purchase.developer_payload !== 'string'
      )
        return purchase.id === purchaseToken ? { status: 'not_paid' } : { status: 'error' };
      const subscription = await fetchImpl(
        `${base}/purchase/${encodeURIComponent(purchaseToken)}/subscription`,
        { headers, signal: AbortSignal.timeout(config.timeoutMs ?? 10000), cache: 'no-store' },
      );
      if (!subscription.ok) return { status: 'error' };
      const term = (await subscription.json()) as SubscriptionBody;
      if (
        term.id !== purchaseToken ||
        term.developer_payload !== purchase.developer_payload ||
        typeof term.start !== 'string' ||
        typeof term.end !== 'string' ||
        !providerTimestamp.test(term.start) ||
        !providerTimestamp.test(term.end)
      )
        return { status: 'error' };
      return {
        status: 'paid',
        developerPayload: term.developer_payload,
        startsAt: asUtc(term.start),
        expiresAt: asUtc(term.end),
      };
    } catch {
      return { status: 'error' };
    }
  };
}

export type SibappListedPurchase = {
  purchaseId: string;
  packageId: string;
  developerPayload: string;
};

/**
 * Restore source: GET /purchase/by_phone_number/{phone}. Only subscription rows of this application
 * are returned; every row is still re-validated by the subscription verifier before any grant.
 * `null` = unreadable/failed answer (never "no purchases"). shortcut: 5 pages x 50, upgrade if a user exceeds it.
 */
export function createSibappPurchaseLister(
  config: SibappConfig,
  fetchImpl: typeof fetch = fetch,
): (phone: string) => Promise<SibappListedPurchase[] | null> {
  return async (phone) => {
    if (!/^09\d{9}$/.test(phone)) return null;
    const found: SibappListedPurchase[] = [];
    try {
      for (let page = 1; page <= 5; page++) {
        const response = await fetchImpl(
          `${base}/purchase/by_phone_number/${phone}?page=${page}&per_page=50`,
          {
            headers: { 'Secret-Key': config.secretKey, accept: 'application/json' },
            signal: AbortSignal.timeout(config.timeoutMs ?? 10000),
            cache: 'no-store',
          },
        );
        if (!response.ok) return null;
        const body = (await response.json()) as {
          list?: Array<SubscriptionBody & ValidateBody>;
          meta?: { has_next?: unknown };
        };
        if (!Array.isArray(body.list) || typeof body.meta?.has_next !== 'boolean') return null;
        for (const item of body.list) {
          const packageId = item.target?.package?.id;
          if (
            typeof item.end === 'string' &&
            typeof item.id === 'string' &&
            typeof packageId === 'string' &&
            typeof item.developer_payload === 'string' &&
            item.target?.application?.id === config.applicationId
          )
            found.push({
              purchaseId: item.id,
              packageId,
              developerPayload: item.developer_payload,
            });
        }
        if (!body.meta.has_next) return found;
      }
      return null;
    } catch {
      return null;
    }
  };
}

type Environment = Record<string, string | undefined>;

export function readSibappConfig(environment: Environment = process.env): SibappConfig | null {
  if (environment.LEARNBOX_SIBAPP_ENABLED !== 'true') return null;
  const secretKey = environment.SIBAPP_SECRET_KEY ?? '';
  const applicationId = environment.SIBAPP_APPLICATION_ID ?? '';
  if (!secretKey || !applicationId) return null;
  return { secretKey, applicationId };
}

export function sibappSubscriptionVerifierFromEnvironment(
  environment: Environment = process.env,
): { verifier: StoreIabVerifier; config: SibappConfig } | null {
  const config = readSibappConfig(environment);
  return config ? { verifier: createSibappSubscriptionVerifier(config), config } : null;
}

export function sibappVerifierFromEnvironment(
  environment: Environment = process.env,
): { verifier: StoreIabVerifier; config: SibappConfig } | null {
  const config = readSibappConfig(environment);
  if (!config) return null;
  return { verifier: createSibappVerifier(config), config };
}

export function sibappPurchaseListerFromEnvironment(
  environment: Environment = process.env,
): ReturnType<typeof createSibappPurchaseLister> | null {
  const config = readSibappConfig(environment);
  return config ? createSibappPurchaseLister(config) : null;
}
