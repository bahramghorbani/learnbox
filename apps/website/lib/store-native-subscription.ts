import { createHash } from 'node:crypto';
import type { Pool } from 'pg';
import type { StoreIabVerifier } from './myket-iab';
import { createNativePurchaseBinding, type StoreIabProvider } from './store-iab-purchase';

// This is independent of web checkout and of permanent-pack IAB. No Myket subscription sale.
type NativeProvider = Exclude<StoreIabProvider, 'myket'>;
// SibApp server-side restore (/restore) exists; it stays default-off until live-provider evidence and a controlled purchase are released.
export const nativeSubscriptionProviderSupported = (provider: NativeProvider): boolean =>
  provider === 'cafe_bazaar' ||
  (provider === 'sibapp' && process.env.LEARNBOX_SIBAPP_SUBSCRIPTIONS_ENABLED === 'true');
/** Only confirmed, current-price store SKUs can be shown or initiated. */
export async function readNativeSubscriptionOffers(
  pool: Pick<Pool, 'query'>,
  provider: NativeProvider,
  userId: string,
): Promise<{ durationDays: number; amountTomans: number }[]> {
  if (!nativeSubscriptionEnabled() || !nativeSubscriptionProviderSupported(provider)) return [];
  const offers = await pool.query<{ duration_days: number; price_tomans: number }>(
    `SELECT p.duration_days,p.price_tomans FROM native_subscription_catalog c
     JOIN subscription_price_versions p ON p.id=c.subscription_price_version_id
     WHERE c.provider=$1::billing_provider AND c.confirmed AND c.synced_price_tomans=p.price_tomans
       AND p.revision=(SELECT max(revision) FROM subscription_price_versions WHERE duration_days=p.duration_days)
       AND EXISTS(SELECT 1 FROM users WHERE id=$2::uuid)
     ORDER BY p.duration_days`,
    [provider, userId],
  );
  return offers.rows.map((row) => ({
    durationDays: row.duration_days,
    amountTomans: row.price_tomans,
  }));
}
type QueryPool = Pick<Pool, 'query' | 'connect'>;
const channel: Record<NativeProvider, string> = {
  cafe_bazaar: 'android_bazaar',
  sibapp: 'ios_sibapp',
};
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const nonceFormat = /^[0-9a-f]{64}$/;
// Owner-approved 2026-12-04: Bazaar's real term can differ slightly from the nominal days (a 5-minute test plan began as 10); the grant still uses the provider's own expiry.
const termToleranceMs = 3600000;
const dateFormat = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/;

export function nativeSubscriptionLaunchReady(): boolean {
  // Cafe Bazaar's subscription receipt (term + autoRenewing) and paired payload were confirmed on a
  // real developer-test purchase on 2026-12-04. Opened by the owner; the env flags still decide.
  return true;
}

export function nativeSubscriptionEnabled(): boolean {
  return (
    process.env.LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED === 'true' &&
    process.env.LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED === 'true'
  );
}

/** Never infer an SKU from a client-selected amount or a retired price version. */
export async function initiateNativeSubscription(
  pool: QueryPool,
  userId: string,
  provider: NativeProvider,
  durationDays: number,
): Promise<{ sku: string; developerPayload: string } | null> {
  if (
    !nativeSubscriptionEnabled() ||
    !nativeSubscriptionProviderSupported(provider) ||
    ![180, 365].includes(durationDays)
  )
    return null;
  const found = await pool.query<{ sku_id: string; subscription_price_version_id: string }>(
    `SELECT c.sku_id,c.subscription_price_version_id FROM native_subscription_catalog c
     JOIN subscription_price_versions p ON p.id=c.subscription_price_version_id
     WHERE c.provider=$1::billing_provider AND c.confirmed AND p.duration_days=$2
       AND c.synced_price_tomans=p.price_tomans
       AND p.revision=(SELECT max(revision) FROM subscription_price_versions WHERE duration_days=$2)
       AND EXISTS(SELECT 1 FROM users WHERE id=$3::uuid)`,
    [provider, durationDays, userId],
  );
  const mapping = found.rows[0];
  if (!mapping) return null;
  const developerPayload = await createNativePurchaseBinding(
    pool,
    userId,
    provider,
    mapping.sku_id,
  );
  if (provider === 'sibapp')
    await pool.query(
      `INSERT INTO sibapp_subscription_intents(payload_hash,user_id,sku_id,subscription_price_version_id)
       VALUES($1,$2::uuid,$3,$4::uuid) ON CONFLICT (payload_hash) DO NOTHING`,
      [digest(developerPayload), userId, mapping.sku_id, mapping.subscription_price_version_id],
    );
  return { sku: mapping.sku_id, developerPayload };
}

type Outcome =
  | 'verified'
  | 'already_processed'
  | 'refunded'
  | 'needs_review'
  | 'invalid_binding'
  | 'unknown_sku'
  | 'not_paid'
  | 'provider_error'
  | 'invalid_term';
/** Purchase/restore token verification is authoritative only at the time of this call.
 * Neither the device nor a renewal-token status endpoint supplies an expiry. */
export async function verifyNativeSubscription(
  pool: QueryPool,
  verifier: StoreIabVerifier,
  input: {
    userId: string;
    provider: NativeProvider;
    sku: string;
    purchaseToken: string;
    developerPayload: string;
  },
): Promise<Outcome> {
  if (!nativeSubscriptionEnabled()) return 'provider_error';
  if (!input.sku || !input.purchaseToken || input.purchaseToken.length > 256) return 'unknown_sku';
  if (!nonceFormat.test(input.developerPayload)) return 'invalid_binding';
  const mapping = (
    await pool.query<{ id: string; duration_days: number; price_tomans: number }>(
      `SELECT p.id,p.duration_days,p.price_tomans FROM native_subscription_catalog c
     JOIN subscription_price_versions p ON p.id=c.subscription_price_version_id
     WHERE c.provider=$1::billing_provider AND c.sku_id=$2 AND c.confirmed
       AND c.synced_price_tomans=p.price_tomans`,
      [input.provider, input.sku],
    )
  ).rows[0];
  if (!mapping) return 'unknown_sku';
  const existing = (
    await pool.query<{
      id: string;
      user_id: string;
      order_id: string;
      subscription_price_version_id: string;
      native_binding_hash: string | null;
      status: string;
    }>(
      `SELECT id,user_id,order_id,subscription_price_version_id,native_binding_hash,status FROM purchase_events
     WHERE provider=$1::billing_provider AND provider_purchase_id=$2`,
      [input.provider, input.purchaseToken],
    )
  ).rows[0];
  if (
    existing &&
    (existing.user_id !== input.userId ||
      existing.subscription_price_version_id !== mapping.id ||
      existing.native_binding_hash !== digest(input.developerPayload))
  )
    return 'invalid_binding';
  if (!existing) {
    const binding = await pool.query(
      `SELECT 1 FROM native_purchase_bindings WHERE nonce_hash=$1 AND user_id=$2::uuid
       AND provider=$3::billing_provider AND sku=$4 AND consumed_at IS NULL AND expires_at>clock_timestamp()`,
      [digest(input.developerPayload), input.userId, input.provider, input.sku],
    );
    if (!binding.rows[0]) return 'invalid_binding';
  }
  const receipt = await verifier({ sku: input.sku, purchaseToken: input.purchaseToken }).catch(
    () => ({ status: 'error' as const }),
  );
  if (receipt.status === 'error') return 'provider_error';
  if (receipt.status === 'refunded' && existing && existing.status === 'verified') {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const event = (
        await client.query<{ id: string }>(
          `UPDATE purchase_events SET status='refunded',updated_at=clock_timestamp()
         WHERE id=$1 AND user_id=$2::uuid AND status='verified' RETURNING id`,
          [existing.id, input.userId],
        )
      ).rows[0];
      if (event) {
        await client.query('SELECT revoke_native_subscription_periods($1)', [event.id]);
        await client.query(
          `INSERT INTO purchase_order_events(order_id,attempt_id,kind,source) VALUES($1,$2,'refunded','provider_callback')`,
          [existing.order_id, event.id],
        );
      }
      await client.query('COMMIT');
      return 'refunded';
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  if (receipt.status !== 'paid') return 'not_paid';
  if (receipt.developerPayload !== input.developerPayload) return 'invalid_binding';
  if (existing) return existing.status === 'verified' ? 'already_processed' : 'not_paid';
  // Provider adapters must explicitly supply BOTH verified boundaries; absent/unknown fields
  // refuse settlement. This never guesses a renewal start or extends a term from local time.
  if (
    !receipt.startsAt ||
    !receipt.expiresAt ||
    !dateFormat.test(receipt.startsAt) ||
    !dateFormat.test(receipt.expiresAt)
  )
    return 'invalid_term';
  const starts = Date.parse(receipt.startsAt);
  const expires = Date.parse(receipt.expiresAt);
  if (
    !Number.isFinite(starts) ||
    !Number.isFinite(expires) ||
    expires <= Date.now() ||
    Math.abs(expires - starts - mapping.duration_days * 86400000) > termToleranceMs
  )
    return 'invalid_term';
  const processedAfterRace = async (): Promise<Outcome> => {
    const settled = await pool.query(
      `SELECT 1 FROM purchase_events WHERE provider=$1::billing_provider AND provider_purchase_id=$2
       AND user_id=$3::uuid AND subscription_price_version_id=$4 AND native_binding_hash=$5
       AND status='verified'`,
      [
        input.provider,
        input.purchaseToken,
        input.userId,
        mapping.id,
        digest(input.developerPayload),
      ],
    );
    return settled.rows[0] ? 'already_processed' : 'invalid_binding';
  };
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Same account lock as web settlement, so a concurrent cross-channel term cannot slip in.
    const user = await client.query('SELECT id FROM users WHERE id=$1::uuid FOR UPDATE', [
      input.userId,
    ]);
    if (!user.rows[0]) {
      await client.query('ROLLBACK');
      return 'invalid_binding';
    }
    const overlap =
      (
        await client.query(
          `SELECT 1 FROM subscription_access_periods sap
       JOIN purchase_events pe ON pe.id=sap.source_purchase_event_id
       LEFT JOIN subscription_access_revocations sar ON sar.period_id=sap.id
       WHERE sap.user_id=$1::uuid AND sap.expires_at>clock_timestamp()
         AND (sar.effective_at IS NULL OR sar.effective_at>clock_timestamp())
         AND pe.provider IS DISTINCT FROM $2::billing_provider LIMIT 1`,
          [input.userId, input.provider],
        )
      ).rows.length > 0;
    const binding = await client.query(
      `UPDATE native_purchase_bindings SET consumed_at=clock_timestamp()
       WHERE nonce_hash=$1 AND user_id=$2::uuid AND provider=$3::billing_provider AND sku=$4
         AND consumed_at IS NULL AND expires_at>clock_timestamp() RETURNING nonce_hash`,
      [digest(input.developerPayload), input.userId, input.provider, input.sku],
    );
    if (!binding.rows[0]) {
      await client.query('ROLLBACK');
      return processedAfterRace();
    }
    const order = (
      await client.query<{ id: string }>(
        `INSERT INTO purchase_orders(user_id,pack_id,channel,environment,amount_tomans,pack_display_name,
         status,snapshot,subscription_price_version_id)
       VALUES($1,NULL,$2,'production',$3,$4,$7,jsonb_build_object('duration_days',$5::integer,'renewal','provider'),$6)
       RETURNING id`,
        [
          input.userId,
          channel[input.provider],
          mapping.price_tomans,
          `اشتراک همهٔ بسته‌ها — ${mapping.duration_days} روز`,
          mapping.duration_days,
          mapping.id,
          overlap ? 'needs_review' : 'fulfilled',
        ],
      )
    ).rows[0];
    const event = (
      await client.query<{ id: string }>(
        `INSERT INTO purchase_events(user_id,provider,environment,provider_purchase_id,pack_id,product_id,
         order_id,amount_tomans,status,verified_at,expires_at,subscription_price_version_id,native_binding_hash,review_reason)
       VALUES($1,$2::billing_provider,'production',$3,NULL,NULL,$4,$5,'verified',clock_timestamp(),$6,$7,$8,$9)
       ON CONFLICT(provider,provider_purchase_id) DO NOTHING RETURNING id`,
        [
          input.userId,
          input.provider,
          input.purchaseToken,
          order.id,
          mapping.price_tomans,
          receipt.expiresAt,
          mapping.id,
          digest(input.developerPayload),
          overlap ? 'subscription_channel_overlap' : null,
        ],
      )
    ).rows[0];
    if (!event) {
      await client.query('ROLLBACK');
      return processedAfterRace();
    }
    if (!overlap)
      await client.query('SELECT grant_native_subscription_period($1,$2,$3,$4)', [
        input.userId,
        event.id,
        receipt.startsAt,
        receipt.expiresAt,
      ]);
    await client.query(
      `INSERT INTO purchase_order_events(order_id,attempt_id,kind,source)
      VALUES($1,$2,$3,'provider_callback')`,
      [order.id, event.id, overlap ? 'subscription_channel_overlap' : 'verified'],
    );
    await client.query('COMMIT');
    return overlap ? 'needs_review' : 'verified';
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function reconcileNativeSubscriptions(
  pool: QueryPool,
  verifiers: Partial<Record<NativeProvider, StoreIabVerifier>>,
  limit = 25,
): Promise<{ checked: number; revoked: number }> {
  const counts = { checked: 0, revoked: 0 };
  if (!nativeSubscriptionEnabled()) return counts;
  const rows = await pool.query<{
    id: string;
    provider: NativeProvider;
    sku_id: string;
    provider_purchase_id: string;
  }>(
    `SELECT pe.id,pe.provider::text AS provider,c.sku_id,pe.provider_purchase_id
     FROM purchase_events pe
     JOIN native_subscription_catalog c ON c.provider=pe.provider
       AND c.subscription_price_version_id=pe.subscription_price_version_id
     JOIN subscription_access_periods sap ON sap.source_purchase_event_id=pe.id
     LEFT JOIN subscription_access_revocations sar ON sar.period_id=sap.id
     WHERE pe.provider IN ('cafe_bazaar','sibapp') AND pe.status='verified'
       AND sap.expires_at>clock_timestamp() AND sar.period_id IS NULL
       AND COALESCE(pe.last_checked_at,'-infinity')<now()-interval '10 minutes'
     ORDER BY pe.created_at,pe.id LIMIT $1`,
    [Math.min(Math.max(Number.isSafeInteger(limit) ? limit : 25, 1), 100)],
  );
  for (const row of rows.rows) {
    const verifier = verifiers[row.provider];
    if (!verifier) continue;
    const receipt = await verifier({
      sku: row.sku_id,
      purchaseToken: row.provider_purchase_id,
    }).catch(() => ({ status: 'error' as const }));
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Status was checked outside the transaction; serialize concurrent workers by row lock.
      const updated = await client.query<{ id: string; order_id: string }>(
        `UPDATE purchase_events SET last_checked_at=clock_timestamp(),check_count=check_count+1,
           status=CASE WHEN $2 THEN 'refunded'::purchase_status ELSE status END,
           updated_at=clock_timestamp()
         WHERE id=$1 AND status='verified'
           AND COALESCE(last_checked_at,'-infinity')<now()-interval '10 minutes' RETURNING id,order_id`,
        [row.id, receipt.status === 'refunded'],
      );
      if (updated.rows[0] && receipt.status === 'refunded') {
        await client.query('SELECT revoke_native_subscription_periods($1)', [row.id]);
        await client.query(
          `INSERT INTO purchase_order_events(order_id,attempt_id,kind,source) VALUES($1,$2,'refunded','reconciliation')`,
          [updated.rows[0].order_id, row.id],
        );
      }
      await client.query('COMMIT');
      if (updated.rows[0]) {
        counts.checked++;
        if (receipt.status === 'refunded') counts.revoked++;
      }
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  return counts;
}
