import { recordReviewEvent, type CardSchedule } from '@learnbox/learning-engine';
import type { Pool } from 'pg';
import { describe, expect, it, vi } from 'vitest';

import { PostgresReviewEventStore } from '../src/reviews/postgres-review-event.store.js';

const currentSchedule: CardSchedule = {
  state: 'learning',
  stabilityDays: 1,
  difficulty: 5,
  lapses: 0,
  dueAt: new Date('2026-07-20T12:00:00Z'),
};

const input = {
  userId: '2efaf676-84e4-45b1-8a13-50735a8df2c8',
  cardId: '170b8a2a-7fa7-4e26-94ba-37e3a7fb65da',
  grade: 'forgot' as const,
  occurredAt: new Date('2026-07-26T12:00:00Z'),
  clientEventId: 'review-client-event-1',
};

describe('PostgresReviewEventStore', () => {
  it('persists one scheduled review through an ordered database transaction', async () => {
    const transactionCalls: Array<{ sql: string; params?: unknown[] }> = [];
    const client = {
      query: async (sql: string, params?: unknown[]) => {
        transactionCalls.push({ sql, params });
        if (sql.startsWith('INSERT INTO review_events')) {
          return {
            rows: [
              {
                id: 'persisted-event-1',
                user_id: input.userId,
                card_id: input.cardId,
                grade: input.grade,
                occurred_at: input.occurredAt,
                client_event_id: input.clientEventId,
              },
            ],
          };
        }
        if (sql.startsWith('UPDATE card_schedules')) {
          return {
            rows: [
              {
                state: 'relearning',
                stability_days: 10 / (24 * 60),
                difficulty: 5.5,
                lapses: 1,
                due_at: new Date('2026-07-26T12:10:00Z'),
              },
            ],
          };
        }
        if (sql.includes('advance_learner_reconciliation_cursor')) {
          return { rows: [{ cursor: '1' }] };
        }
        return { rows: [] };
      },
      release: () => undefined,
    };
    const pool = {
      query: async () => ({ rows: [] }),
      connect: async () => client,
    } as unknown as Pool;

    const result = await recordReviewEvent(
      new PostgresReviewEventStore(pool),
      currentSchedule,
      input,
    );

    expect(result.idempotent).toBe(false);
    expect(result.reconciliationCursor).toBe('1');
    expect(result.schedule).toMatchObject({ state: 'relearning', lapses: 1, difficulty: 5.5 });
    expect(transactionCalls.map(({ sql }) => sql.split(/\s+/)[0])).toEqual([
      'BEGIN',
      'INSERT',
      'UPDATE',
      'SELECT',
      'UPDATE',
      'COMMIT',
    ]);
    expect(transactionCalls[2].params?.[7]).toEqual(input.occurredAt);
    expect(transactionCalls[4].sql).toMatch(/UPDATE review_events/i);
    expect(transactionCalls[4].sql).toMatch(/SET reconciliation_cursor = \$2/i);
    expect(transactionCalls[4].sql).toMatch(/WHERE id = \$1/i);
    expect(transactionCalls[4].params).toEqual(['persisted-event-1', '1']);
  });

  it('reads an existing client event before opening a second transaction', async () => {
    let connectCount = 0;
    const pool = {
      query: async () => ({
        rows: [
          {
            id: 'persisted-event-1',
            user_id: input.userId,
            card_id: input.cardId,
            grade: input.grade,
            occurred_at: input.occurredAt,
            client_event_id: input.clientEventId,
            state: 'review',
            stability_days: 2,
            difficulty: 4.9,
            lapses: 0,
            due_at: new Date('2026-07-28T12:00:00Z'),
          },
        ],
      }),
      connect: async () => {
        connectCount += 1;
        throw new Error('a duplicate event must not open a transaction');
      },
    } as unknown as Pool;

    const result = await recordReviewEvent(
      new PostgresReviewEventStore(pool),
      currentSchedule,
      input,
    );

    expect(result.idempotent).toBe(true);
    expect(result.schedule.state).toBe('review');
    expect(connectCount).toBe(0);
  });
});

import { ReviewIdempotencyConflictError } from '../src/reviews/postgres-review-event.store.js';

const conflictingRow = {
  id: 'persisted-event-1',
  user_id: input.userId,
  card_id: input.cardId,
  grade: 'hard' as 'forgot' | 'hard' | 'remembered' | 'mastered',
  occurred_at: input.occurredAt,
  client_event_id: input.clientEventId,
  state: 'review' as const,
  stability_days: 2,
  difficulty: 4.9,
  lapses: 0,
  due_at: new Date('2026-07-28T12:00:00Z'),
  cursor: '5',
  reconciliation_cursor: '5',
};

const replayPool = (existingRow: typeof conflictingRow) => {
  let updateCalls = 0;
  let scopedLookupSql = '';
  const client = {
    query: async (sql: string) => {
      if (sql.startsWith('INSERT INTO review_events')) return { rows: [] };
      if (sql.startsWith('SELECT e.id')) {
        scopedLookupSql = sql;
        return { rows: [existingRow] };
      }
      if (sql.startsWith('UPDATE card_schedules')) {
        updateCalls += 1;
        return { rows: [] };
      }
      return { rows: [] };
    },
    release: () => undefined,
  };
  const pool = {
    query: async (sql: string) => {
      if (sql.startsWith('SELECT e.id')) {
        scopedLookupSql = sql;
        return { rows: [existingRow] };
      }
      return { rows: [] };
    },
    connect: async () => client,
  } as unknown as Pool;
  return { pool, updateCalls: () => updateCalls, scopedLookupSql: () => scopedLookupSql };
};

describe('PostgresReviewEventStore learner-scoped idempotency', () => {
  it('rejects a same-learner replay whose payload differs without mutating the schedule', async () => {
    const { pool, updateCalls, scopedLookupSql } = replayPool(conflictingRow);

    const store = new PostgresReviewEventStore(pool);
    await expect(
      store.writeAtomically(input, { ...currentSchedule, state: 'relearning' }),
    ).rejects.toBeInstanceOf(ReviewIdempotencyConflictError);

    expect(updateCalls()).toBe(0);
    expect(scopedLookupSql()).toMatch(/WHERE e\.user_id = \$1 AND e\.client_event_id = \$2/);
  });

  it('acknowledges a same-learner replay with an exact payload match', async () => {
    const { pool, updateCalls } = replayPool({
      ...conflictingRow,
      grade: input.grade,
      occurred_at: input.occurredAt,
    });

    const store = new PostgresReviewEventStore(pool);
    const result = await store.writeAtomically(input, { ...currentSchedule, state: 'relearning' });

    expect(result.idempotent).toBe(true);
    expect(result.event.clientEventId).toBe(input.clientEventId);
    expect(updateCalls()).toBe(0);
  });

  it('claims the learner-scoped key, derives applied_at, advances the cursor and binds it to the event in one transaction', async () => {
    const transactionCalls: string[] = [];
    let insertSql = '';
    let advanceSql = '';
    let bindSql = '';
    const client = {
      query: async (sql: string) => {
        transactionCalls.push(sql);
        if (sql.startsWith('INSERT INTO review_events')) {
          insertSql = sql;
          return {
            rows: [
              {
                id: 'persisted-event-1',
                user_id: input.userId,
                card_id: input.cardId,
                grade: input.grade,
                occurred_at: input.occurredAt,
                client_event_id: input.clientEventId,
              },
            ],
          };
        }
        if (sql.startsWith('UPDATE card_schedules')) {
          return {
            rows: [
              {
                state: 'relearning',
                stability_days: 10 / (24 * 60),
                difficulty: 5.5,
                lapses: 1,
                due_at: new Date('2026-07-26T12:10:00Z'),
              },
            ],
          };
        }
        if (sql.includes('advance_learner_reconciliation_cursor')) {
          advanceSql = sql;
          return { rows: [{ cursor: '3' }] };
        }
        if (sql.startsWith('UPDATE review_events')) {
          bindSql = sql;
          return { rows: [] };
        }
        return { rows: [] };
      },
      release: () => undefined,
    };
    const pool = {
      query: async () => ({ rows: [] }),
      connect: async () => client,
    } as unknown as Pool;

    const result = await new PostgresReviewEventStore(pool).writeAtomically(input, {
      ...currentSchedule,
      state: 'relearning',
    });

    expect(result.idempotent).toBe(false);
    expect(result.reconciliationCursor).toBe('3');
    expect(transactionCalls.map((sql) => sql.split(/\s+/)[0])).toEqual([
      'BEGIN',
      'INSERT',
      'UPDATE',
      'SELECT',
      'UPDATE',
      'COMMIT',
    ]);
    expect(advanceSql).toMatch(/SELECT advance_learner_reconciliation_cursor\(\$1\) AS cursor/i);
    expect(bindSql).toMatch(
      /UPDATE review_events\s+SET reconciliation_cursor = \$2\s+WHERE id = \$1/i,
    );
    expect(insertSql).toMatch(/ON CONFLICT \(user_id, client_event_id\) DO NOTHING/i);
    expect(insertSql).toMatch(/applied_at/i);
    expect(insertSql).toMatch(/GREATEST/i);
    expect(insertSql).toMatch(/MAX\(applied_at\)/i);
    expect(insertSql).toMatch(/LEAST\(\$4, now\(\)\)/i);
  });

  it('returns the exact event-bound cursor on an idempotent replay, never the current learner cursor', async () => {
    const { pool, updateCalls, scopedLookupSql } = replayPool({
      ...conflictingRow,
      grade: input.grade,
      occurred_at: input.occurredAt,
      cursor: '7',
    });

    const store = new PostgresReviewEventStore(pool);
    const result = await store.writeAtomically(input, { ...currentSchedule, state: 'relearning' });

    expect(result.idempotent).toBe(true);
    expect(result.reconciliationCursor).toBe('7');
    expect(updateCalls()).toBe(0);
    expect(scopedLookupSql()).toMatch(/FROM review_events e/);
    expect(scopedLookupSql()).toMatch(/COALESCE\(e\.reconciliation_cursor, 0\) AS cursor/i);
    expect(scopedLookupSql()).not.toMatch(/learner_reconciliation_cursors/i);
  });

  it('reports the default zero cursor for a legacy event that predates the event-cursor binding', async () => {
    const { pool, updateCalls, scopedLookupSql } = replayPool({
      ...conflictingRow,
      grade: input.grade,
      occurred_at: input.occurredAt,
      cursor: '0',
      reconciliation_cursor: null,
    });

    const store = new PostgresReviewEventStore(pool);
    const result = await store.writeAtomically(input, { ...currentSchedule, state: 'relearning' });

    expect(result.idempotent).toBe(true);
    expect(result.reconciliationCursor).toBe('0');
    expect(updateCalls()).toBe(0);
    expect(scopedLookupSql()).toMatch(/COALESCE\(e\.reconciliation_cursor, 0\) AS cursor/i);
  });

  it('discards a client when BEGIN has an ambiguous failure', async () => {
    const beginFailure = new Error('synthetic begin timeout');
    const release = vi.fn();
    const query = vi.fn().mockRejectedValue(beginFailure);
    const pool = { connect: async () => ({ query, release }) } as unknown as Pool;
    await expect(
      new PostgresReviewEventStore(pool).writeAtomically(input, currentSchedule),
    ).rejects.toMatchObject({
      message: 'Review transaction could not be started safely',
      cause: beginFailure,
    });
    expect(query).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ cause: beginFailure }),
    );
  });

  it('discards the client and preserves both failures if rollback fails', async () => {
    const original = new Error('synthetic write failure');
    const rollback = new Error('synthetic rollback failure');
    const release = vi.fn();
    const client = {
      query: async (sql: string) => {
        if (sql.startsWith('INSERT INTO review_events')) throw original;
        if (sql === 'ROLLBACK') throw rollback;
        return { rows: [] };
      },
      release,
    };
    const pool = { connect: async () => client } as unknown as Pool;
    let failure: unknown;
    try {
      await new PostgresReviewEventStore(pool).writeAtomically(input, currentSchedule);
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(AggregateError);
    expect((failure as AggregateError).errors).toEqual([original, rollback]);
    expect(release).toHaveBeenCalledWith(expect.any(Error));
  });

  it('never advances the cursor when the schedule update misses', async () => {
    const transactionCalls: string[] = [];
    const client = {
      query: async (sql: string) => {
        transactionCalls.push(sql);
        if (sql.startsWith('INSERT INTO review_events')) {
          return {
            rows: [
              {
                id: 'persisted-event-1',
                user_id: input.userId,
                card_id: input.cardId,
                grade: input.grade,
                occurred_at: input.occurredAt,
                client_event_id: input.clientEventId,
              },
            ],
          };
        }
        return { rows: [] };
      },
      release: () => undefined,
    };
    const pool = {
      query: async () => ({ rows: [] }),
      connect: async () => client,
    } as unknown as Pool;

    const store = new PostgresReviewEventStore(pool);
    await expect(
      store.writeAtomically(input, { ...currentSchedule, state: 'relearning' }),
    ).rejects.toThrow('Card schedule must exist');
    expect(
      transactionCalls.some((sql) => sql.includes('advance_learner_reconciliation_cursor')),
    ).toBe(false);
    expect(transactionCalls).toContain('ROLLBACK');
  });

  it('never advances the cursor on an idempotency conflict', async () => {
    const { pool, updateCalls, scopedLookupSql } = replayPool(conflictingRow);

    const store = new PostgresReviewEventStore(pool);
    await expect(
      store.writeAtomically(input, { ...currentSchedule, state: 'relearning' }),
    ).rejects.toBeInstanceOf(ReviewIdempotencyConflictError);

    expect(updateCalls()).toBe(0);
    expect(scopedLookupSql()).not.toMatch(/advance_learner_reconciliation_cursor/i);
  });

  it('never rebinds the event cursor on a same-learner retry', async () => {
    const transactionCalls: string[] = [];
    const client = {
      query: async (sql: string) => {
        transactionCalls.push(sql);
        if (sql.startsWith('INSERT INTO review_events')) return { rows: [] };
        if (sql.startsWith('SELECT e.id'))
          return {
            rows: [
              { ...conflictingRow, grade: input.grade, occurred_at: input.occurredAt, cursor: '7' },
            ],
          };
        return { rows: [] };
      },
      release: () => undefined,
    };
    const pool = {
      query: async (sql: string) => {
        if (sql.startsWith('SELECT e.id')) {
          return {
            rows: [
              {
                ...conflictingRow,
                grade: input.grade,
                occurred_at: input.occurredAt,
                cursor: '7',
              },
            ],
          };
        }
        return { rows: [] };
      },
      connect: async () => client,
    } as unknown as Pool;

    const store = new PostgresReviewEventStore(pool);
    const result = await store.writeAtomically(input, { ...currentSchedule, state: 'relearning' });

    expect(result.idempotent).toBe(true);
    expect(result.reconciliationCursor).toBe('7');
    expect(transactionCalls.map((sql) => sql.split(/\s+/)[0])).toEqual([
      'BEGIN',
      'INSERT',
      'ROLLBACK',
      'SELECT',
    ]);
    expect(transactionCalls.some((sql) => sql.startsWith('UPDATE review_events'))).toBe(false);
  });

  it('ensures only the submitted approved canonical schedule and reads learner schedules', async () => {
    const queries: Array<{ sql: string; params?: unknown[] }> = [];
    const pool = {
      query: async (sql: string, params?: unknown[]) => {
        queries.push({ sql, params });
        if (sql.startsWith('INSERT INTO card_schedules')) {
          return params?.[1] === 'content-a'
            ? {
                rows: [
                  {
                    card_id: input.cardId,
                    state: 'new',
                    stability_days: 1 / 24,
                    difficulty: 5,
                    lapses: 0,
                    due_at: new Date('2026-07-26T12:00:00Z'),
                  },
                ],
              }
            : { rows: [] };
        }
        if (sql.startsWith('SELECT c.id AS card_id')) return { rows: [] };
        if (sql.startsWith('SELECT state')) {
          return {
            rows: [
              {
                state: 'review',
                stability_days: 2,
                difficulty: 4.9,
                lapses: 0,
                due_at: new Date('2026-07-28T12:00:00Z'),
              },
            ],
          };
        }
        return { rows: [] };
      },
      connect: async () => {
        throw new Error('lookup methods must not open transactions');
      },
    } as unknown as Pool;
    const store = new PostgresReviewEventStore(pool);

    await expect(store.ensureApprovedSchedule(input.userId, 'content-a')).resolves.toMatchObject({
      cardId: input.cardId,
      schedule: { state: 'new' },
    });
    await expect(store.ensureApprovedSchedule(input.userId, 'missing')).resolves.toBeNull();
    await expect(store.findSchedule(input.userId, input.cardId)).resolves.toMatchObject({
      state: 'review',
      stabilityDays: 2,
    });

    expect(queries[0].sql).toMatch(/INSERT INTO card_schedules \(user_id, card_id\)/i);
    expect(queries[0].sql).toMatch(/c\.content_id = \$2/i);
    expect(queries[0].sql).toMatch(/cv\.status IN \('approved', 'published'\)/i);
    expect(queries[0].sql).toMatch(/ON CONFLICT \(user_id, card_id\) DO NOTHING/i);
    expect(queries[0].params).toEqual([input.userId, 'content-a']);
    expect(queries[1].params).toEqual([input.userId, 'missing']);
    expect(queries[2].sql).toMatch(/SELECT c\.id AS card_id/i);
    expect(queries[3].sql).toMatch(/FROM card_schedules\s+WHERE user_id = \$1 AND card_id = \$2/);
  });

  it('returns an existing approved schedule after an idempotent insert conflict', async () => {
    const queries: string[] = [];
    const pool = {
      query: async (sql: string) => {
        queries.push(sql);
        if (sql.startsWith('INSERT INTO card_schedules')) return { rows: [] };
        return {
          rows: [
            {
              card_id: input.cardId,
              state: 'learning',
              stability_days: 1,
              difficulty: 5,
              lapses: 0,
              due_at: new Date('2026-07-27T12:00:00Z'),
            },
          ],
        };
      },
    } as unknown as Pool;

    const result = await new PostgresReviewEventStore(pool).ensureApprovedSchedule(
      input.userId,
      'content-a',
    );

    expect(result).toMatchObject({ cardId: input.cardId, schedule: { state: 'learning' } });
    expect(queries).toHaveLength(2);
    expect(queries[1]).toMatch(/JOIN card_schedules s ON s\.card_id = c\.id AND s\.user_id = \$1/i);
    expect(queries[1]).toMatch(/cv\.status IN \('approved', 'published'\)/i);
  });

  it('with the pack-access rule, schedules only a published card the learner may open', async () => {
    const queries: string[] = [];
    const pool = {
      query: async (sql: string) => {
        queries.push(sql);
        return { rows: [] };
      },
    } as unknown as Pool;
    const access = (pack: string, user: string) => `ACCESS(${pack}, ${user})`;
    const result = await new PostgresReviewEventStore(
      pool,
      undefined,
      access,
    ).ensureApprovedSchedule(input.userId, 'studium-b1-hoersaal');
    // No access: refused, and nothing is written or deleted — an existing schedule keeps its
    // Leitner progress until access returns.
    expect(result).toBeNull();
    expect(queries).toHaveLength(2);
    for (const sql of queries) {
      expect(sql).toMatch(/cv\.status = 'published'/);
      expect(sql).not.toMatch(/'approved'/);
      expect(sql).toMatch(/pc\.card_id = c\.id AND ACCESS\(p, \$1\)/);
      expect(sql).not.toMatch(/DELETE|UPDATE/i);
    }
  });

  it('reads only applied events after the learner cursor with bounded ordered paging', async () => {
    const queries: Array<{ sql: string; params?: unknown[] }> = [];
    const pool = {
      query: async (sql: string, params?: unknown[]) => {
        queries.push({ sql, params });
        if (sql.includes('FROM review_events')) {
          return {
            rows: [
              {
                client_event_id: 'evt-2',
                event_id: 'event-2',
                applied_at: new Date('2026-09-05T08:20:01Z'),
                reconciliation_cursor: '42',
              },
            ],
          };
        }
        return { rows: [{ cursor: '42' }] };
      },
      connect: async () => {
        throw new Error('reconciliation read must not open a transaction');
      },
    } as unknown as Pool;
    const result = await new PostgresReviewEventStore(pool).readReconciliation(input.userId, '41');
    expect(result).toEqual({
      cursor: '41',
      nextCursor: '42',
      hasMore: false,
      events: [
        { clientEventId: 'evt-2', eventId: 'event-2', appliedAt: '2026-09-05T08:20:01.000Z' },
      ],
    });
    expect(queries[0].sql).toMatch(/e\.reconciliation_cursor > \$2::bigint/i);
    expect(queries[0].sql).toMatch(/ORDER BY e\.reconciliation_cursor ASC/i);
    expect(queries[0].params).toEqual([input.userId, '41', 101]);
    expect(queries).toHaveLength(1);
  });

  it('never advances nextCursor past the last event represented in the page', async () => {
    const queries: string[] = [];
    const pool = {
      query: async (sql: string) => {
        queries.push(sql);
        if (sql.includes('FROM review_events')) {
          return {
            rows: [
              {
                client_event_id: 'evt-2',
                event_id: 'event-2',
                applied_at: new Date('2026-09-05T08:20:01Z'),
                reconciliation_cursor: '42',
              },
            ],
          };
        }
        // Simulate a concurrent POST advancing the learner cursor after the event-page read.
        return { rows: [{ cursor: '43' }] };
      },
      connect: async () => {
        throw new Error('reconciliation read must not open a transaction');
      },
    } as unknown as Pool;

    const result = await new PostgresReviewEventStore(pool).readReconciliation(input.userId, '41');

    expect(result.nextCursor).toBe('42');
    expect(queries).toHaveLength(1);
  });
});
