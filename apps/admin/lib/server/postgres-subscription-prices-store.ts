type Queryable = {
  query(sql: string, parameters?: readonly unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
};
type DatabasePool = { connect(): Promise<Queryable & { release(): void }> };

export type SubscriptionPrice = {
  id: string;
  durationDays: 180 | 365;
  revision: number;
  priceTomans: number;
  reason: string;
  createdAt: string;
};
export type SetSubscriptionPrice = {
  durationDays: unknown;
  priceTomans: unknown;
  expectedRevision: unknown;
  requestId: string;
  actorUserId: string;
  reason: unknown;
};
export type SubscriptionPriceResult =
  | { status: 'saved'; price: SubscriptionPrice }
  | { status: 'forbidden' | 'invalid' | 'stale' | 'conflict' };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validSubscriptionPrice(input: SetSubscriptionPrice): boolean {
  return (
    (input.durationDays === 180 || input.durationDays === 365) &&
    typeof input.priceTomans === 'number' &&
    Number.isInteger(input.priceTomans) &&
    input.priceTomans >= 1 &&
    input.priceTomans <= 100_000_000 &&
    typeof input.expectedRevision === 'number' &&
    Number.isInteger(input.expectedRevision) &&
    input.expectedRevision >= 0 &&
    input.expectedRevision < 2147483647 &&
    uuid.test(input.requestId) &&
    uuid.test(input.actorUserId) &&
    typeof input.reason === 'string' &&
    input.reason.trim().length >= 3 &&
    input.reason.trim().length <= 300
  );
}
function price(row: Record<string, unknown>): SubscriptionPrice {
  return {
    id: String(row.id),
    durationDays: Number(row.duration_days) as 180 | 365,
    revision: Number(row.revision),
    priceTomans: Number(row.price_tomans),
    reason: String(row.reason),
    createdAt: (row.created_at as Date).toISOString(),
  };
}

/** No provider calls or activation; a price version is NOT an externally verified SKU. */
export class PostgresSubscriptionPricesStore {
  constructor(private readonly pool: DatabasePool) {}

  async list(
    actorUserId: string,
  ): Promise<{ status: 'ok'; prices: SubscriptionPrice[] } | { status: 'forbidden' }> {
    if (!uuid.test(actorUserId)) return { status: 'forbidden' };
    const client = await this.pool.connect();
    try {
      const result = await client.query('SELECT * FROM admin_list_subscription_prices($1)', [
        actorUserId,
      ]);
      return { status: 'ok', prices: result.rows.map(price) };
    } catch (error) {
      if ((error as { code?: string }).code === '42501') return { status: 'forbidden' };
      throw error;
    } finally {
      client.release();
    }
  }

  async set(input: SetSubscriptionPrice): Promise<SubscriptionPriceResult> {
    if (!validSubscriptionPrice(input)) return { status: 'invalid' };
    const client = await this.pool.connect();
    try {
      const result = await client.query(
        'SELECT * FROM admin_set_subscription_price($1,$2,$3,$4,$5,$6)',
        [
          input.durationDays,
          input.priceTomans,
          input.expectedRevision,
          input.requestId,
          input.actorUserId,
          input.reason,
        ],
      );
      return { status: 'saved', price: price(result.rows[0]) };
    } catch (error) {
      switch ((error as { code?: string }).code) {
        case '42501':
          return { status: 'forbidden' };
        case '22023':
          return { status: 'invalid' };
        case '40001':
          return { status: 'stale' };
        case '23505':
          return { status: 'conflict' };
        default:
          throw error;
      }
    } finally {
      client.release();
    }
  }
}
