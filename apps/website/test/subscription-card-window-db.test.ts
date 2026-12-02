import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { GET } from '../app/api/learner/cards/route';
import { guardForcedTeardown } from './support/forced-teardown-guard';
vi.mock('../lib/learner-auth', () => ({
  authenticateLearner: async () => ({ subject: '44444444-4444-4444-8444-444444444444' }),
}));
// CI's disposable Postgres service is plaintext; local fixtures may use verify-full TLS.
// Preserve the explicitly supplied test transport, only for this suite's scoped database.
// Production's TLS policy remains unchanged and is covered by migration-runner.test.ts.
vi.mock('../../api/dist/database/migration-runner.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  requireVerifiedDatabaseTls: (value: string) => {
    const fixture = new URL(process.env.TEST_DATABASE_URL!);
    const candidate = new URL(value);
    fixture.pathname = candidate.pathname;
    if (
      !/^\/subscription_faces_[0-9a-f]{32}$/.test(candidate.pathname) ||
      fixture.href !== candidate.href
    )
      throw new Error('Unexpected subscription test database');
    return value;
  },
}));
const url = process.env.TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const database = `subscription_faces_${randomUUID().replaceAll('-', '')}`;
const user = '44444444-4444-4444-8444-444444444444';
const temporary = '66666666-6666-4666-8666-666666666666';
suite('subscription card HTTP refresh hints (real PostgreSQL)', () => {
  let admin: Pool, pool: Pool, dsn: string;
  let teardown: ReturnType<typeof guardForcedTeardown>;
  beforeAll(async () => {
    admin = new Pool({ connectionString: url, max: 1 });
    guardForcedTeardown(admin);
    await admin.query(`CREATE DATABASE ${database}`);
    const scoped = new URL(url!);
    scoped.pathname = `/${database}`;
    dsn = scoped.toString();
    pool = new Pool({ connectionString: dsn, max: 1 });
    teardown = guardForcedTeardown(pool);
    const folder = join(__dirname, '../../../database/migrations');
    for (const file of readdirSync(folder)
      .filter((f) => /^\d{4}_.+\.sql$/.test(f))
      .sort())
      await pool.query(readFileSync(join(folder, file), 'utf8'));
    await pool.query("INSERT INTO users(id,phone_e164) VALUES($1,'+490****0081')", [user]);
    await pool.query(
      "INSERT INTO packs(id,display_name,target_item_count,status,is_free) VALUES('window-free','Free',1,'published',true),('window-paid','Paid',1,'published',false)",
    );
    for (const [card, id, pack] of [
      [temporary, 'temporary-synthetic-card', 'window-paid'],
      ['77777777-7777-4777-8777-777777777777', 'lasting-synthetic-card', 'window-free'],
    ]) {
      await pool.query('INSERT INTO cards(id,lemma,content_id) VALUES($1,$2,$2)', [card, id]);
      await pool.query(
        "INSERT INTO card_versions(card_id,version,status,content_json,source_provider) VALUES($1,1,'published',$2,'editorial')",
        [
          card,
          JSON.stringify({
            id,
            lemma: 'Synthetisch',
            persianMeanings: ['آزمایشی'],
            examples: [{ german: 'Synthetischer Satz.' }],
          }),
        ],
      );
      await pool.query('INSERT INTO pack_cards(pack_id,card_id) VALUES($1,$2)', [pack, card]);
    }
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await pool.query('DELETE FROM subscription_access_periods');
    await pool.query('DELETE FROM user_packs');
    await pool.query("DELETE FROM pack_cards WHERE pack_id='window-free' AND card_id=$1", [
      temporary,
    ]);
  });
  afterAll(async () => {
    teardown?.beginTeardown();
    await pool?.end();
    await admin?.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    await admin?.end();
  });
  async function grant() {
    const id = randomUUID();
    await pool.query(
      "INSERT INTO subscription_access_periods(id,user_id,duration_days,starts_at,expires_at) SELECT $1,$2,180,t-180*interval '24 hours',t FROM(SELECT CURRENT_TIMESTAMP+interval '2 minutes' AS t) q",
      [id, user],
    );
    return id;
  }
  async function read(enabled = 'true') {
    vi.stubEnv('DATABASE_URL', dsn);
    vi.stubEnv('WEB_LEARNER_STATE_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED', enabled);
    const response = await GET(new Request('https://app.learnboxapp.com/api/learner/cards'));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    return (await response.json()) as {
      items: Array<{ id: string }>;
      temporaryAccess?: { contentIds: string[]; validForMs: number };
    };
  }
  it('rejects a stale-tab read owner before serving another account card faces', async () => {
    vi.stubEnv('DATABASE_URL', dsn);
    vi.stubEnv('WEB_LEARNER_STATE_ENABLED', 'true');
    const response = await GET(
      new Request('https://app.learnboxapp.com/api/learner/cards', {
        headers: { 'x-learnbox-read-owner': '55555555-5555-4555-8555-555555555555' },
      }),
    );
    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });
  it('retains the original response shape while access is disabled', async () => {
    await grant();
    const body = await read('false');
    expect(body.items.map((x) => x.id)).toEqual(['lasting-synthetic-card']);
    expect(body).not.toHaveProperty('temporaryAccess');
  });
  it('returns a positive DB-relative window for temporary faces only', async () => {
    await grant();
    const body = await read();
    expect(body.items).toHaveLength(2);
    expect(body.temporaryAccess?.contentIds).toEqual(['temporary-synthetic-card']);
    expect(body.temporaryAccess!.validForMs).toBeGreaterThan(0);
    expect(body.temporaryAccess!.validForMs).toBeLessThanOrEqual(120_000);
  });
  it('does not classify a shared free card as subscription-only or duplicate it', async () => {
    await pool.query("INSERT INTO pack_cards(pack_id,card_id) VALUES('window-free',$1)", [
      temporary,
    ]);
    await grant();
    const body = await read();
    expect(body.items).toHaveLength(2);
    expect(body).not.toHaveProperty('temporaryAccess');
  });
  it('honors permanent purchase without assigning a temporary cutoff', async () => {
    await grant();
    await pool.query(
      "INSERT INTO user_packs(user_id,pack_id,acquisition_type) VALUES($1,'window-paid','purchased')",
      [user],
    );
    const body = await read();
    expect(body.items).toHaveLength(2);
    expect(body).not.toHaveProperty('temporaryAccess');
  });
  it('removes temporary faces after an authoritative revocation', async () => {
    const id = await grant();
    await pool.query(
      'INSERT INTO subscription_access_revocations(period_id,effective_at) VALUES($1,CURRENT_TIMESTAMP)',
      [id],
    );
    const body = await read();
    expect(body.items.map((x) => x.id)).toEqual(['lasting-synthetic-card']);
    expect(body).not.toHaveProperty('temporaryAccess');
  });
});
