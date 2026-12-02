import type { Pool, PoolClient } from 'pg';

import { isLearnerUserId } from './pack-access';
import { tomansToRials, type ZarinpalProvider } from './zarinpal';

export function subscriptionSalesEnabled(): boolean {
  return (
    process.env.LEARNBOX_SUBSCRIPTION_SALES_ENABLED === 'true' &&
    process.env.LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED === 'true'
  );
}

export type SubscriptionOffer = { id: string; durationDays: number; amountTomans: number };
export type SubscriptionStore = {
  available: boolean;
  offers: SubscriptionOffer[];
  periods: {
    startsAt: string;
    expiresAt: string;
    revokedAt: string | null;
    provider: string | null;
  }[];
  serverTime: string | null;
};

/** Commercial metadata only; never an authorization decision or native billing capability. */
export async function readSubscriptionStore(
  pool: Pick<Pool, 'query'>,
  userId: string,
): Promise<SubscriptionStore> {
  const empty: SubscriptionStore = { available: false, offers: [], periods: [], serverTime: null };
  if (!isLearnerUserId(userId) || process.env.LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED !== 'true')
    return empty;
  const prices = subscriptionSalesEnabled()
    ? await pool.query<{ id: string; duration_days: number; price_tomans: number }>(
        `SELECT DISTINCT ON (duration_days) id,duration_days,price_tomans FROM subscription_price_versions ORDER BY duration_days,revision DESC`,
      )
    : { rows: [] };
  const periods = await pool.query<{
    starts_at: Date;
    expires_at: Date;
    revoked_at: Date | null;
    provider: string | null;
  }>(
    `SELECT sap.starts_at,sap.expires_at,sar.effective_at AS revoked_at,pe.provider::text AS provider
       FROM subscription_access_periods sap
       LEFT JOIN subscription_access_revocations sar ON sar.period_id=sap.id
       LEFT JOIN purchase_events pe ON pe.id=sap.source_purchase_event_id
      WHERE sap.user_id=$1::uuid ORDER BY (sap.starts_at<=CURRENT_TIMESTAMP AND sap.expires_at>CURRENT_TIMESTAMP) DESC,sap.expires_at DESC LIMIT 50`,
    [userId],
  );
  const clock = await pool.query<{ at: Date }>('SELECT clock_timestamp() AS at');
  return {
    available: subscriptionSalesEnabled(),
    offers: prices.rows.map((p) => ({
      id: p.id,
      durationDays: p.duration_days,
      amountTomans: p.price_tomans,
    })),
    periods: periods.rows.map((p) => ({
      startsAt: p.starts_at.toISOString(),
      expiresAt: p.expires_at.toISOString(),
      revokedAt: p.revoked_at?.toISOString() ?? null,
      provider: p.provider,
    })),
    serverTime: clock.rows[0].at.toISOString(),
  };
}

type Dependencies = {
  pool: Pick<Pool, 'query' | 'connect'>;
  provider: ZarinpalProvider;
  callbackOrigin: string;
  sandbox: boolean;
};
export type SubscriptionPurchaseOutcome =
  | {
      status: 'created';
      purchaseId: string;
      orderCode: string;
      redirectUrl: string;
      amountTomans: number;
      reused: boolean;
    }
  | { status: 'denied'; reason: 'unavailable' | 'price_changed' | 'subscription_channel_overlap' }
  | { status: 'provider_error' }
  | { status: 'provider_rejected'; code: number };

async function event(
  client: PoolClient,
  orderId: string,
  attemptId: string | null,
  kind: string,
): Promise<void> {
  await client.query(
    `INSERT INTO purchase_order_events(order_id,attempt_id,kind,source) VALUES($1,$2,$3,'learner_initiate')`,
    [orderId, attemptId, kind],
  );
}

/** New subject, same order/attempt ledger and the canonical callback/reconciliation settlement. */
export async function createSubscriptionPurchase(
  deps: Dependencies,
  input: { userId: string; durationDays: number; priceVersionId: string },
): Promise<SubscriptionPurchaseOutcome> {
  if (
    !subscriptionSalesEnabled() ||
    !isLearnerUserId(input.userId) ||
    !isLearnerUserId(input.priceVersionId) ||
    ![180, 365].includes(input.durationDays)
  )
    return { status: 'denied', reason: 'unavailable' };
  const environment = deps.sandbox ? 'sandbox' : 'production';
  const client = await deps.pool.connect();
  try {
    await client.query('BEGIN');
    const user = await client.query('SELECT id FROM users WHERE id=$1::uuid FOR UPDATE', [
      input.userId,
    ]);
    if (!user.rows[0]) {
      await client.query('ROLLBACK');
      return { status: 'denied', reason: 'unavailable' };
    }
    // Same lock as Admin CAS pricing: the displayed quote cannot silently become another amount.
    await client.query('SELECT pg_advisory_xact_lock(7200,$1::integer)', [input.durationDays]);
    const price = (
      await client.query<{ id: string; duration_days: number; price_tomans: number }>(
        'SELECT id,duration_days,price_tomans FROM subscription_price_versions WHERE duration_days=$1 ORDER BY revision DESC LIMIT 1',
        [input.durationDays],
      )
    ).rows[0];
    if (!price || price.id !== input.priceVersionId) {
      await client.query('ROLLBACK');
      return { status: 'denied', reason: 'price_changed' };
    }
    const overlap = await client.query(
      `SELECT 1 FROM subscription_access_periods sap
       LEFT JOIN subscription_access_revocations sar ON sar.period_id=sap.id
       LEFT JOIN purchase_events pe ON pe.id=sap.source_purchase_event_id
       WHERE sap.user_id=$1 AND sap.expires_at>clock_timestamp()
         AND (sar.effective_at IS NULL OR sar.effective_at>clock_timestamp())
         AND (pe.provider IS DISTINCT FROM 'zarinpal' OR pe.environment IS DISTINCT FROM $2::billing_environment)
       LIMIT 1`,
      [input.userId, environment],
    );
    if (overlap.rows[0]) {
      await client.query('ROLLBACK');
      return { status: 'denied', reason: 'subscription_channel_overlap' };
    }
    const expired = await client.query<{ id: string }>(
      `UPDATE purchase_orders SET status='expired',updated_at=now()
       WHERE user_id=$1 AND subscription_price_version_id IS NOT NULL AND status='open'
         AND (subscription_price_version_id<>$2::uuid OR environment<>$3::billing_environment OR created_at<now()-interval '24 hours') RETURNING id`,
      [input.userId, price.id, environment],
    );
    for (const row of expired.rows) await event(client, row.id, null, 'order_expired');
    const opened = await client.query<{ id: string }>(
      `INSERT INTO purchase_orders(user_id,pack_id,environment,amount_tomans,pack_display_name,snapshot,subscription_price_version_id)
       VALUES($1,NULL,$2::billing_environment,$3,$4,jsonb_build_object('duration_days',$5::integer,'renewal','manual','price_source','subscription_price_versions.price_tomans'),$6)
       ON CONFLICT(user_id) WHERE status='open' AND subscription_price_version_id IS NOT NULL DO NOTHING RETURNING id`,
      [
        input.userId,
        environment,
        price.price_tomans,
        `اشتراک همهٔ بسته‌ها — ${price.duration_days} روز`,
        price.duration_days,
        price.id,
      ],
    );
    const order = (
      await client.query<{ id: string; public_code: string; amount_tomans: number }>(
        `SELECT id,public_code,amount_tomans FROM purchase_orders WHERE user_id=$1 AND subscription_price_version_id=$2 AND status='open' FOR UPDATE`,
        [input.userId, price.id],
      )
    ).rows[0];
    if (!order) throw new Error('Subscription order vanished under account lock');
    if (opened.rows[0]) await event(client, order.id, null, 'order_opened');
    const pending = (
      await client.query<{ id: string; provider_purchase_id: string }>(
        `SELECT id,provider_purchase_id FROM purchase_events WHERE order_id=$1 AND status='pending' AND created_at>now()-interval '20 minutes' ORDER BY created_at DESC LIMIT 1`,
        [order.id],
      )
    ).rows[0];
    if (pending) {
      await event(client, order.id, pending.id, 'attempt_reused');
      await client.query('COMMIT');
      return {
        status: 'created',
        purchaseId: pending.id,
        orderCode: order.public_code,
        redirectUrl: deps.provider.paymentUrl(pending.provider_purchase_id),
        amountTomans: order.amount_tomans,
        reused: true,
      };
    }
    const amountRials = tomansToRials(order.amount_tomans);
    const requested = await deps.provider.requestPayment({
      amountRials,
      callbackUrl: `${deps.callbackOrigin}/api/store/purchase/callback`,
      description: `اشتراک همهٔ بسته‌ها — ${price.duration_days} روز؛ تمدید دستی`,
      orderCode: order.public_code,
    });
    if (requested.status !== 'created') {
      await client.query('COMMIT');
      return requested.status === 'error'
        ? { status: 'provider_error' }
        : { status: 'provider_rejected', code: requested.code };
    }
    const attempt = (
      await client.query<{ id: string }>(
        `INSERT INTO purchase_events(user_id,provider,environment,provider_purchase_id,pack_id,amount_tomans,status,order_id,provider_amount,provider_currency,subscription_price_version_id)
       VALUES($1,'zarinpal',$2::billing_environment,$3,NULL,$4,'pending',$5,$6,'IRR',$7) RETURNING id`,
        [
          input.userId,
          environment,
          requested.authority,
          order.amount_tomans,
          order.id,
          amountRials,
          price.id,
        ],
      )
    ).rows[0];
    await event(client, order.id, attempt.id, 'attempt_created');
    await client.query('COMMIT');
    return {
      status: 'created',
      purchaseId: attempt.id,
      orderCode: order.public_code,
      redirectUrl: deps.provider.paymentUrl(requested.authority),
      amountTomans: order.amount_tomans,
      reused: false,
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
