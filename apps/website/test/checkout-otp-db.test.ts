import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { OtpRequestService } from '../../api/dist/auth/otp-request.service.js';
import { OtpVerificationService } from '../../api/dist/auth/otp-verification.service.js';
import { PostgresOtpChallengeStore } from '../../api/dist/auth/postgres-otp-challenge.store.js';
import { handleOtpRequest, handleOtpVerification, type OtpHttpDependencies } from '../lib/otp-http';
import { guardForcedTeardown } from './support/forced-teardown-guard';

const databaseUrl = process.env.TEST_DATABASE_URL;
const suite = databaseUrl ? describe : describe.skip;
const secret = 'synthetic-otp-purpose-secret-long-enough-for-tests';
const phone = '09121234567';
const code = '12345';
const ipHash = 'a'.repeat(43);

suite('checkout OTP purpose separation (real PostgreSQL)', () => {
  const name = `checkout_otp_${randomUUID().replaceAll('-', '')}`;
  let root: Pool;
  let pool: Pool;
  let guard: ReturnType<typeof guardForcedTeardown>;
  let rootGuard: ReturnType<typeof guardForcedTeardown>;
  beforeAll(async () => {
    root = new Pool({ connectionString: databaseUrl });
    rootGuard = guardForcedTeardown(root);
    await root.query(`CREATE DATABASE "${name}"`);
    const url = new URL(databaseUrl!);
    url.pathname = `/${name}`;
    pool = new Pool({ connectionString: url.toString(), max: 2 });
    guard = guardForcedTeardown(pool);
    const dir = path.resolve(process.cwd(), '../../database/migrations');
    for (const file of (await readdir(dir)).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort())
      await pool.query(await readFile(path.join(dir, file), 'utf8'));
  }, 60000);
  afterAll(async () => {
    guard?.beginTeardown();
    rootGuard?.beginTeardown();
    await pool?.end();
    if (root) {
      await root.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
      await root.end();
    }
  });

  function dependencies(purpose: 'sign_in' | 'checkout_sign_in'): OtpHttpDependencies {
    const store = new PostgresOtpChallengeStore(pool);
    const requestService = new OtpRequestService({
      store,
      delivery: { sendVerificationCode: async () => undefined },
      secret,
      createCode: () => code,
    });
    const verificationService = new OtpVerificationService({ store, secret });
    return {
      purpose,
      guardMutation: () => null,
      hashClientIp: () => ipHash,
      requestChallenge: (input) => requestService.request(input),
      verifyChallenge: (input) => verificationService.verify(input),
      resolveSessionSubject: async () => ({ status: 'ok', userId: randomUUID() }),
      createSession: () => 'synthetic-session',
    };
  }
  function post(action: string, body: object) {
    return new Request(`https://checkout.test/api/auth/otp/${action}`, {
      method: 'POST',
      headers: { origin: 'https://checkout.test', 'x-forwarded-for': '203.0.113.10' },
      body: JSON.stringify(body),
    });
  }

  it('rejects each host’s challenge on the other host without consuming it', async () => {
    for (const [issued, opposite] of [
      ['sign_in', 'checkout_sign_in'],
      ['checkout_sign_in', 'sign_in'],
    ] as const) {
      const challenge = await handleOtpRequest(post('request', { phone }), dependencies(issued));
      expect(challenge.status).toBe(201);
      const { challengeId } = (await challenge.json()) as { challengeId: string };
      const input = post('verify', { phone, code, challengeId });
      const denied = await handleOtpVerification(input, dependencies(opposite));
      expect(denied.status).toBe(400);
      expect(denied.headers.has('set-cookie')).toBe(false);
      expect(
        (
          await pool.query('SELECT attempt_count, consumed_at FROM otp_challenges WHERE id=$1', [
            challengeId,
          ])
        ).rows[0],
      ).toEqual({ attempt_count: 0, consumed_at: null });
      expect(
        (
          await handleOtpVerification(
            post('verify', { phone, code, challengeId }),
            dependencies(issued),
          )
        ).status,
      ).toBe(204);
    }
  });

  it('enforces independent per-purpose phone and IP request buckets', async () => {
    const learner = dependencies('sign_in');
    const checkout = dependencies('checkout_sign_in');
    for (const deps of [learner, learner])
      expect((await handleOtpRequest(post('request', { phone }), deps)).status).toBe(201);
    expect((await handleOtpRequest(post('request', { phone }), learner)).status).toBe(429);
    expect((await handleOtpRequest(post('request', { phone }), checkout)).status).toBe(201);
    const rows = await pool.query<{ purpose: string; count: number }>(
      'SELECT purpose::text, count(*)::int AS count FROM otp_request_events GROUP BY purpose ORDER BY purpose',
    );
    expect(rows.rows).toEqual([
      { purpose: 'checkout_sign_in', count: 2 },
      { purpose: 'sign_in', count: 3 },
    ]);
  });
});
