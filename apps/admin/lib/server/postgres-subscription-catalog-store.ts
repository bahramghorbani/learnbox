type Queryable = {
  query(sql: string, parameters?: readonly unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
};
type DatabasePool = { connect(): Promise<Queryable & { release(): void }> };

export type SubscriptionCatalogTerm = {
  durationDays: 180 | 365;
  revision: number;
  priceTomans: number;
  /** Derived by the database; shown to the operator, never accepted from them. */
  expectedSku: string;
  confirmedSku: string | null;
  confirmedAt: string | null;
  offerable: boolean;
  /** SKU confirmed for an older price revision: Bazaar needs a NEW product id for the new price. */
  staleSku: string | null;
};
export type SibappCatalogTerm = Pick<
  SubscriptionCatalogTerm,
  'durationDays' | 'revision' | 'priceTomans' | 'confirmedSku' | 'confirmedAt' | 'offerable'
>;
export type SubscriptionCatalogConfirmResult =
  { status: 'confirmed'; sku: string } | { status: 'forbidden' | 'invalid' | 'stale' | 'conflict' };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REASON = 'Operator created this Cafe Bazaar subscription product';

/** Bazaar's manual product form fields, in form order; prices are rials (tomans × 10). */
export function bazaarSubscriptionFields(term: SubscriptionCatalogTerm) {
  const days = term.durationDays;
  return [
    { label: 'نوع محصول', value: `اشتراک ${days} روزه` },
    { label: 'شناسهٔ کالا', value: term.expectedSku },
    { label: 'عنوان (فارسی)', value: `اشتراک ${days} روزهٔ لرن‌باکس` },
    { label: 'عنوان (انگلیسی)', value: `LearnBox ${days}-day subscription` },
    { label: 'توضیح (فارسی)', value: `دسترسی به محتوای اشتراکی لرن‌باکس برای ${days} روز.` },
    {
      label: 'توضیح (انگلیسی)',
      value: `Access to LearnBox subscription content for ${days} days.`,
    },
    { label: 'قیمت شامل مالیات (ریال)', value: String(term.priceTomans * 10) },
    { label: 'وضعیت', value: 'فعال' },
  ];
}

export function cafeBazaarSubscriptionEntry(term: SubscriptionCatalogTerm): string {
  return [
    'کافه‌بازار — ثبت دستی محصول درون‌برنامه‌ای',
    '',
    ...bazaarSubscriptionFields(term).flatMap((field) => [field.label, field.value, '']),
    'بازار این اشتراک را خودکار تمدید می‌کند. با تغییر قیمت در لرن‌باکس باید محصول تازه با شناسهٔ تازه بسازید.',
    'پس از ساخت محصول به لرن‌باکس برگردید و همین دوره را تأیید کنید.',
  ].join('\n');
}

function term(row: Record<string, unknown>): SubscriptionCatalogTerm {
  const at = row.confirmed_at as Date | null;
  return {
    durationDays: Number(row.duration_days) as 180 | 365,
    revision: Number(row.revision),
    priceTomans: Number(row.price_tomans),
    expectedSku: String(row.expected_sku),
    confirmedSku: row.confirmed_sku === null ? null : String(row.confirmed_sku),
    confirmedAt: at ? at.toISOString() : null,
    offerable: row.offerable === true,
    staleSku: row.stale_sku === null ? null : String(row.stale_sku),
  };
}

/** Writes only via the SECURITY DEFINER function; never contacts Bazaar or enables a sale. */
export class PostgresSubscriptionCatalogStore {
  constructor(private readonly pool: DatabasePool) {}

  async list(
    actorUserId: string,
  ): Promise<{ status: 'ok'; terms: SubscriptionCatalogTerm[] } | { status: 'forbidden' }> {
    if (!uuid.test(actorUserId)) return { status: 'forbidden' };
    const client = await this.pool.connect();
    try {
      const result = await client.query(
        'SELECT * FROM admin_list_native_subscription_catalog($1)',
        [actorUserId],
      );
      return { status: 'ok', terms: result.rows.map(term) };
    } catch (error) {
      if ((error as { code?: string }).code === '42501') return { status: 'forbidden' };
      throw error;
    } finally {
      client.release();
    }
  }

  async confirm(input: {
    durationDays: unknown;
    revision: unknown;
    requestId: string;
    actorUserId: string;
  }): Promise<SubscriptionCatalogConfirmResult> {
    if (
      (input.durationDays !== 180 && input.durationDays !== 365) ||
      typeof input.revision !== 'number' ||
      !Number.isInteger(input.revision) ||
      input.revision < 1 ||
      !uuid.test(input.requestId) ||
      !uuid.test(input.actorUserId)
    )
      return { status: 'invalid' };
    const client = await this.pool.connect();
    try {
      const result = await client.query(
        'SELECT * FROM admin_confirm_native_subscription_sku($1,$2,$3,$4,$5)',
        [input.durationDays, input.revision, input.requestId, input.actorUserId, REASON],
      );
      return { status: 'confirmed', sku: String(result.rows[0].sku_id) };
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

  async listSibapp(
    actorUserId: string,
  ): Promise<{ status: 'ok'; terms: SibappCatalogTerm[] } | { status: 'forbidden' }> {
    if (!uuid.test(actorUserId)) return { status: 'forbidden' };
    const client = await this.pool.connect();
    try {
      const result = await client.query(
        'SELECT * FROM admin_list_sibapp_subscription_catalog($1)',
        [actorUserId],
      );
      return {
        status: 'ok',
        terms: result.rows.map((row) => ({
          durationDays: Number(row.duration_days) as 180 | 365,
          revision: Number(row.revision),
          priceTomans: Number(row.price_tomans),
          confirmedSku: row.confirmed_sku === null ? null : String(row.confirmed_sku),
          confirmedAt: row.confirmed_at ? (row.confirmed_at as Date).toISOString() : null,
          offerable: row.offerable === true,
        })),
      };
    } catch (error) {
      if ((error as { code?: string }).code === '42501') return { status: 'forbidden' };
      throw error;
    } finally {
      client.release();
    }
  }

  /** SibApp package ids are opaque operator input; the function format-checks and never remaps them. */
  async confirmSibapp(input: {
    durationDays: unknown;
    revision: unknown;
    packageId: unknown;
    requestId: string;
    actorUserId: string;
  }): Promise<SubscriptionCatalogConfirmResult> {
    if (
      (input.durationDays !== 180 && input.durationDays !== 365) ||
      typeof input.revision !== 'number' ||
      !Number.isInteger(input.revision) ||
      input.revision < 1 ||
      typeof input.packageId !== 'string' ||
      !/^[A-Za-z0-9_-]{3,64}$/.test(input.packageId) ||
      !uuid.test(input.requestId) ||
      !uuid.test(input.actorUserId)
    )
      return { status: 'invalid' };
    const client = await this.pool.connect();
    try {
      const result = await client.query(
        'SELECT * FROM admin_confirm_sibapp_subscription_sku($1,$2,$3,$4,$5,$6)',
        [
          input.durationDays,
          input.revision,
          input.packageId,
          input.requestId,
          input.actorUserId,
          'Operator created this SibApp subscription package',
        ],
      );
      return { status: 'confirmed', sku: String(result.rows[0].sku_id) };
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
