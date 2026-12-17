import type { Pool, PoolClient } from 'pg';
import { productExperience } from '../app/product-experience';
import { completionOfferChannelVerified } from './completion-offer-channel';
import { readSubscriptionStore, subscriptionSalesEnabled } from './store-subscription';
import { zarinpalProviderFromEnvironment } from './zarinpal-config';

/** Never infer a native store from UA/bridge headers. This placement is for verified web checkout only. */
export function completionOfferChannelReady(): boolean {
  return (
    process.env.LEARNBOX_COMPLETION_OFFER_ENABLED === 'true' &&
    subscriptionSalesEnabled() &&
    completionOfferChannelVerified() &&
    zarinpalProviderFromEnvironment(process.env) !== null &&
    process.env.LEARNBOX_CHECKOUT_ORIGIN === 'https://checkout.learnboxapp.com'
  );
}

/** One atomic claim per account, serialized with purchases and other completion tabs. */
export async function claimCompletionOffer(
  pool: Pick<Pool, 'connect'>,
  userId: string,
): Promise<string | null> {
  if (!completionOfferChannelReady()) return null;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const user = await client.query('SELECT id FROM users WHERE id=$1::uuid FOR UPDATE', [userId]);
    if (!user.rows[0]) {
      await client.query('ROLLBACK');
      return null;
    }
    const progress = await client.query<{ days: string; sessions: string; words: string }>(
      `WITH daily AS (
         SELECT (occurred_at AT TIME ZONE 'Asia/Tehran')::date AS day, COUNT(*) AS reviews
           FROM review_events WHERE user_id=$1::uuid GROUP BY 1
       )
       SELECT (SELECT COUNT(*) FROM daily)::text AS days,
              (SELECT COUNT(*) FROM daily WHERE reviews >= 5)::text AS sessions,
              (SELECT COUNT(DISTINCT card_id) FROM review_events WHERE user_id=$1::uuid)::text AS words`,
      [userId],
    );
    const { days, sessions, words } = progress.rows[0];
    const rules = productExperience.paywall;
    // Sessions have no durable record today. A learning day with >=5 persisted answers is a
    // conservative, server-derived proxy; no client-supplied session count is accepted.
    if (
      Number(days) < rules.firstSeriousOfferNotBeforeActiveDays ||
      (Number(words) < rules.eligibility.learningCycleWords.minimum &&
        Number(sessions) < rules.eligibility.completedSessions)
    ) {
      await client.query('ROLLBACK');
      return null;
    }
    const subscription = await readSubscriptionStore(client as PoolClient, userId);
    if (
      !subscription.available ||
      !subscription.serverTime ||
      Number.isNaN(Date.parse(subscription.serverTime)) ||
      subscription.offers.length === 0 ||
      subscription.periods.some(
        (p) =>
          (!p.revokedAt || Date.parse(p.revokedAt) > Date.parse(subscription.serverTime ?? '')) &&
          Date.parse(p.startsAt) <= Date.parse(subscription.serverTime ?? '') &&
          Date.parse(p.expiresAt) > Date.parse(subscription.serverTime ?? ''),
      )
    ) {
      await client.query('ROLLBACK');
      return null;
    }
    const claimed = await client.query(
      `INSERT INTO learner_completion_offer_cooldowns(user_id,last_shown_at)
       VALUES($1::uuid,clock_timestamp())
       ON CONFLICT (user_id) DO UPDATE SET last_shown_at=clock_timestamp()
         WHERE (learner_completion_offer_cooldowns.last_shown_at IS NULL OR
                learner_completion_offer_cooldowns.last_shown_at <= clock_timestamp()-interval '7 days')
           AND (learner_completion_offer_cooldowns.dismissed_at IS NULL OR
                learner_completion_offer_cooldowns.dismissed_at <= clock_timestamp()-interval '30 days')
       RETURNING user_id`,
      [userId],
    );
    await client.query('COMMIT');
    return claimed.rows[0] ? 'https://checkout.learnboxapp.com/checkout' : null;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function dismissCompletionOffer(
  pool: Pick<Pool, 'query'>,
  userId: string,
): Promise<void> {
  await pool.query(
    `UPDATE learner_completion_offer_cooldowns SET dismissed_at=clock_timestamp()
     WHERE user_id=$1::uuid AND last_shown_at IS NOT NULL`,
    [userId],
  );
}
