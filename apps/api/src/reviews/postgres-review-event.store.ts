import type {
  CardSchedule,
  PersistedReviewEvent,
  ReviewEventInput,
  ReviewEventStore,
  ReviewEventWriteResult,
} from '@learnbox/learning-engine';
import type { Pool, PoolClient } from 'pg';

interface ReviewEventRow {
  id: string;
  user_id: string;
  card_id: string;
  grade: ReviewEventInput['grade'];
  occurred_at: Date;
  client_event_id: string;
  reconciliation_cursor: string | null;
  duration_ms?: number | null;
}

interface ReconciliationCursorRow {
  cursor: string;
}

export interface MobileReviewReconciliationResult {
  cursor: string;
  nextCursor: string;
  hasMore: boolean;
  events: Array<{ clientEventId: string; eventId: string; appliedAt: string }>;
}

interface ScheduleRow {
  state: CardSchedule['state'];
  stability_days: number;
  difficulty: number;
  lapses: number;
  due_at: Date;
}

export interface ApprovedSchedule {
  cardId: string;
  schedule: CardSchedule;
}

/**
 * Same-learner client event id already exists with a different payload.
 * The batch service maps this to a typed `idempotencyConflict` outcome.
 */
export class ReviewIdempotencyConflictError extends Error {
  constructor(
    readonly userId: string,
    readonly clientEventId: string,
    message = 'Review idempotency conflict: existing event payload differs.',
  ) {
    super(message);
    this.name = 'ReviewIdempotencyConflictError';
  }
}

export class ReviewAccessExpiredError extends Error {
  constructor() {
    super('Review access is no longer available.');
    this.name = 'ReviewAccessExpiredError';
  }
}

const payloadMatches = (existing: PersistedReviewEvent, input: ReviewEventInput): boolean =>
  existing.cardId === input.cardId &&
  existing.grade === input.grade &&
  existing.occurredAt.getTime() === input.occurredAt.getTime() &&
  existing.clientEventId === input.clientEventId;

const toSchedule = (row: ScheduleRow): CardSchedule => ({
  state: row.state,
  stabilityDays: row.stability_days,
  difficulty: row.difficulty,
  lapses: row.lapses,
  dueAt: row.due_at,
});

const toEvent = (row: ReviewEventRow): PersistedReviewEvent => ({
  id: row.id,
  userId: row.user_id,
  cardId: row.card_id,
  grade: row.grade,
  occurredAt: row.occurred_at,
  clientEventId: row.client_event_id,
  ...(row.duration_ms != null ? { durationMs: row.duration_ms } : {}),
});

// The event's own stored cursor (ADR 0014 per-event binding), never the current
// learner cursor: an idempotent replay must return the cursor that was assigned
// to that exact event. Legacy rows (applied before migration 0015) are NULL and
// coalesce to 0, matching the pre-cursor default.
const CURSOR_COLUMN = 'COALESCE(e.reconciliation_cursor, 0) AS cursor';

/** PostgreSQL adapter. Callers must pass a current schedule projection. */
export class PostgresReviewEventStore implements ReviewEventStore {
  /**
   * `verifyBinaryReviewSchema` is the LB-B35 CP9 (N1) fail-closed preflight, injected rather than
   * constructed here so tests and the flag-off path stay free of it. Omitted => no binary-review
   * write can occur (the caller only sets `response` when LEARNBOX_BINARY_REVIEW is on), so the
   * v1.2.1 behaviour is byte-identical.
   */
  /**
   * `packAccess` (the Website's single-sourced pack-access rule) makes a review count only for a
   * published card of a pack the learner may open, so a paid card cannot be scheduled without
   * the purchase. A lost entitlement only refuses new reviews: the schedule (Leitner progress) is
   * never deleted and resumes when access returns. Without it the v1 rule is unchanged.
   */
  constructor(
    private readonly pool: Pool,
    private readonly verifyBinaryReviewSchema?: () => Promise<void>,
    private readonly packAccess?: (
      packAlias: string,
      userParam: string,
      time?: 'transaction' | 'statement',
    ) => string,
  ) {}

  private reviewableCardSql(
    userParam: string,
    time: 'transaction' | 'statement' = 'transaction',
  ): string {
    return this.packAccess
      ? `EXISTS (
            SELECT 1
              FROM card_versions cv
             WHERE cv.card_id = c.id
               AND cv.status = 'published'
          )
          AND EXISTS (
            SELECT 1
              FROM pack_cards pc
              JOIN packs p ON p.id = pc.pack_id
             WHERE pc.card_id = c.id AND ${this.packAccess('p', userParam, time)}
          )`
      : `EXISTS (
            SELECT 1
              FROM card_versions cv
             WHERE cv.card_id = c.id
               AND cv.status IN ('approved', 'published')
          )`;
  }

  async findByClientEventId(clientEventId: string): Promise<ReviewEventWriteResult | null> {
    const result = await this.pool.query<ReviewEventRow & ScheduleRow & ReconciliationCursorRow>(
      `SELECT e.id, e.user_id, e.card_id, e.grade, e.occurred_at, e.client_event_id, e.duration_ms,
              s.state, s.stability_days, s.difficulty, s.lapses, s.due_at,
              ${CURSOR_COLUMN}
         FROM review_events e
         JOIN card_schedules s ON s.user_id = e.user_id AND s.card_id = e.card_id
        WHERE e.client_event_id = $1`,
      [clientEventId],
    );
    const row = result.rows[0];
    return row
      ? {
          event: toEvent(row),
          schedule: toSchedule(row),
          idempotent: true,
          reconciliationCursor: row.cursor,
        }
      : null;
  }

  async writeAtomically(
    input: ReviewEventInput,
    nextSchedule: CardSchedule,
  ): Promise<ReviewEventWriteResult> {
    // LB-B35 CP9 (N1): a binary answer needs `review_events.response` (migration 0023). Assert the
    // schema can accept it BEFORE opening the transaction, so a pre-0023 database is refused
    // deterministically with nothing persisted, instead of failing inside the INSERT and surfacing as
    // a retryable 503 that the client would retry forever. Flag off => `response` unset => never runs.
    if (input.response !== undefined && this.verifyBinaryReviewSchema) {
      await this.verifyBinaryReviewSchema();
    }
    const client = await this.pool.connect();
    let inTransaction = false;
    let discard: Error | undefined;
    try {
      try {
        await client.query(this.packAccess ? 'BEGIN ISOLATION LEVEL READ COMMITTED' : 'BEGIN');
      } catch (error) {
        // A timeout may leave BEGIN active server-side; never reuse an uncertain connection.
        discard = new Error('Review transaction could not be started safely', { cause: error });
        throw discard;
      }
      inTransaction = true;
      // The `response` column exists only after migration 0023; `duration_ms` only after 0048. Each is
      // named in the statement ONLY when the caller actually set it, so with every optional field unset
      // this is exactly the v1.2.1 statement and runs unchanged on a database that predates them.
      const optional: Array<[string, unknown]> = [];
      if (input.response !== undefined) optional.push(['response', input.response]);
      if (input.engineVersion !== undefined) optional.push(['engine_version', input.engineVersion]);
      if (input.durationMs !== undefined) optional.push(['duration_ms', input.durationMs]);
      const optionalColumnsSql = optional.map(([name]) => `, ${name}`).join('');
      const optionalValuesSql = optional.map((_, i) => `, $${6 + i}`).join('');
      const claimed = await client.query<ReviewEventRow>(
        `INSERT INTO review_events (id, user_id, card_id, grade, occurred_at, client_event_id, applied_at${optionalColumnsSql})
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5,
                 GREATEST(
                   COALESCE((SELECT MAX(applied_at) FROM review_events prior
                              WHERE prior.user_id = $1 AND prior.card_id = $2), now()),
                   LEAST($4, now()))${optionalValuesSql})
         ON CONFLICT (user_id, client_event_id) DO NOTHING
         RETURNING id, user_id, card_id, grade, occurred_at, client_event_id`,
        [
          input.userId,
          input.cardId,
          input.grade,
          input.occurredAt,
          input.clientEventId,
          ...optional.map(([, value]) => value),
        ],
      );

      if (claimed.rows.length === 0) {
        try {
          await client.query('ROLLBACK');
        } catch (error) {
          discard = new Error('Review transaction rollback failed', { cause: error });
          inTransaction = false;
          throw discard;
        }
        inTransaction = false;
        const existing = await this.findLearnerEvent(client, input.userId, input.clientEventId);
        if (!existing) throw new Error('Idempotent review event was not available after conflict.');
        if (!payloadMatches(existing.event, input)) {
          throw new ReviewIdempotencyConflictError(input.userId, input.clientEventId);
        }
        return { ...existing, idempotent: true };
      }

      if (this.packAccess) {
        const authorized = await client.query(
          `SELECT 1 FROM cards c WHERE c.id = $2 AND ${this.reviewableCardSql('$1', 'statement')}`,
          [input.userId, input.cardId],
        );
        if (authorized.rowCount !== 1) throw new ReviewAccessExpiredError();
      }

      const schedule = await client.query<ScheduleRow>(
        `UPDATE card_schedules
            SET state = $3, stability_days = $4, difficulty = $5, lapses = $6, due_at = $7,
                last_reviewed_at = $8, updated_at = now()
          WHERE user_id = $1 AND card_id = $2
          RETURNING state, stability_days, difficulty, lapses, due_at`,
        [
          input.userId,
          input.cardId,
          nextSchedule.state,
          nextSchedule.stabilityDays,
          nextSchedule.difficulty,
          nextSchedule.lapses,
          nextSchedule.dueAt,
          input.occurredAt,
        ],
      );
      if (schedule.rows.length !== 1) {
        throw new Error('Card schedule must exist before accepting a review event.');
      }

      // ADR 0014: a newly claimed event that successfully updated the schedule
      // advances the learner cursor exactly once, in this same transaction.
      const cursor = await client.query<ReconciliationCursorRow>(
        `SELECT advance_learner_reconciliation_cursor($1) AS cursor`,
        [input.userId],
      );
      const eventCursor = cursor.rows[0]?.cursor ?? '0';

      // Bind the exact assigned cursor to the newly claimed event in the same
      // transaction, so idempotent replay and learner+cursor reads use the
      // event's own cursor rather than the current learner cursor.
      await client.query(
        `UPDATE review_events
            SET reconciliation_cursor = $2
          WHERE id = $1`,
        [claimed.rows[0].id, eventCursor],
      );

      await client.query('COMMIT');
      return {
        event: toEvent(claimed.rows[0]),
        schedule: toSchedule(schedule.rows[0]),
        idempotent: false,
        reconciliationCursor: eventCursor,
      };
    } catch (error) {
      if (inTransaction) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          discard = new AggregateError(
            [error, rollbackError],
            'Review transaction rollback failed',
          );
          throw discard;
        }
      }
      throw error;
    } finally {
      client.release(discard);
    }
  }

  async findByLearnerAndClientEventId(
    userId: string,
    clientEventId: string,
  ): Promise<ReviewEventWriteResult | null> {
    return this.findLearnerEvent(this.pool, userId, clientEventId);
  }

  private async findLearnerEvent(
    db: Pool | PoolClient,
    userId: string,
    clientEventId: string,
  ): Promise<ReviewEventWriteResult | null> {
    const result = await db.query<ReviewEventRow & ScheduleRow & ReconciliationCursorRow>(
      `SELECT e.id, e.user_id, e.card_id, e.grade, e.occurred_at, e.client_event_id, e.duration_ms,
              s.state, s.stability_days, s.difficulty, s.lapses, s.due_at,
              ${CURSOR_COLUMN}
         FROM review_events e
         JOIN card_schedules s ON s.user_id = e.user_id AND s.card_id = e.card_id
        WHERE e.user_id = $1 AND e.client_event_id = $2`,
      [userId, clientEventId],
    );
    const row = result.rows[0];
    return row
      ? {
          event: toEvent(row),
          schedule: toSchedule(row),
          idempotent: true,
          reconciliationCursor: row.cursor,
        }
      : null;
  }

  /**
   * LB-B35 CP4 (flag LEARNBOX_QUEUE_QUARANTINE): records WHY an event was rejected, as a bounded reason
   * code only — no answer payload, no free text. Best-effort by contract: it must never turn a
   * rejected-item response into a failed request, so any error is swallowed after being reported.
   */
  async recordRejections(
    userId: string,
    rejections: ReadonlyArray<{
      clientEventId: string;
      reason: 'validation' | 'idempotencyConflict' | 'clockSkew';
    }>,
  ): Promise<void> {
    if (rejections.length === 0) return;
    try {
      await this.pool.query(
        `INSERT INTO review_event_rejections (user_id, client_event_id, reason)
         SELECT $1, t.client_event_id, t.reason
           FROM unnest($2::text[], $3::text[]) AS t(client_event_id, reason)`,
        [userId, rejections.map((r) => r.clientEventId), rejections.map((r) => r.reason)],
      );
    } catch {
      // Observability only; the learner's answer handling is unaffected.
    }
  }

  /** Resolves a canonical content id to the DB card uuid; null when unknown. */
  async resolveCardId(contentId: string): Promise<string | null> {
    const result = await this.pool.query<{ id: string }>(
      `SELECT c.id
         FROM cards c
        WHERE c.content_id = $1
          AND EXISTS (
            SELECT 1
              FROM card_versions cv
             WHERE cv.card_id = c.id
               AND cv.status IN ('approved', 'published')
          )`,
      [contentId],
    );
    return result.rows[0]?.id ?? null;
  }

  /**
   * Creates only the submitted approved/published card schedule. Unknown, draft and rejected
   * content fails closed; the unique key makes concurrent first submissions idempotent.
   */
  async ensureApprovedSchedule(
    userId: string,
    contentId: string,
  ): Promise<ApprovedSchedule | null> {
    const inserted = await this.pool.query<ScheduleRow & { card_id: string }>(
      `INSERT INTO card_schedules (user_id, card_id)
       SELECT $1, c.id
         FROM cards c
        WHERE c.content_id = $2
          AND ${this.reviewableCardSql('$1')}
       ON CONFLICT (user_id, card_id) DO NOTHING
       RETURNING card_id, state, stability_days, difficulty, lapses, due_at`,
      [userId, contentId],
    );
    const created = inserted.rows[0];
    if (created) return { cardId: created.card_id, schedule: toSchedule(created) };

    const existing = await this.pool.query<ScheduleRow & { card_id: string }>(
      `SELECT c.id AS card_id, s.state, s.stability_days, s.difficulty, s.lapses, s.due_at
         FROM cards c
         JOIN card_schedules s ON s.card_id = c.id AND s.user_id = $1
        WHERE c.content_id = $2
          AND ${this.reviewableCardSql('$1')}`,
      [userId, contentId],
    );
    const row = existing.rows[0];
    return row ? { cardId: row.card_id, schedule: toSchedule(row) } : null;
  }

  async findSchedule(userId: string, cardId: string): Promise<CardSchedule | null> {
    const result = await this.pool.query<ScheduleRow>(
      `SELECT state, stability_days, difficulty, lapses, due_at
         FROM card_schedules
        WHERE user_id = $1 AND card_id = $2`,
      [userId, cardId],
    );
    const row = result.rows[0];
    return row ? toSchedule(row) : null;
  }

  async readReconciliation(
    userId: string,
    after: string,
    pageSize = 100,
  ): Promise<MobileReviewReconciliationResult> {
    const rows = await this.pool.query<{
      client_event_id: string;
      event_id: string;
      applied_at: Date;
      reconciliation_cursor: string;
    }>(
      `SELECT e.client_event_id, e.id AS event_id, e.applied_at, e.reconciliation_cursor
         FROM review_events e
        WHERE e.user_id = $1
          AND e.reconciliation_cursor IS NOT NULL
          AND e.reconciliation_cursor > $2::bigint
        ORDER BY e.reconciliation_cursor ASC
        LIMIT $3`,
      [userId, after, pageSize + 1],
    );
    const hasMore = rows.rows.length > pageSize;
    const events = rows.rows.slice(0, pageSize).map((row) => ({
      clientEventId: row.client_event_id,
      eventId: row.event_id,
      appliedAt: row.applied_at.toISOString(),
    }));
    const nextCursor =
      events.length === 0 ? after : rows.rows[events.length - 1].reconciliation_cursor;
    return { cursor: after, nextCursor, hasMore, events };
  }
}
