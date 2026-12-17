import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  subject: 'user-1' as string | null,
  authCalls: 0,
  claims: 0,
  dismissals: 0,
  connections: 0,
}));
vi.mock('../lib/learner-auth', () => ({
  authenticateLearner: async () => {
    state.authCalls++;
    return state.subject ? { subject: state.subject } : null;
  },
}));
vi.mock('../lib/completion-offer', () => ({
  claimCompletionOffer: async () => {
    state.claims++;
    return null;
  },
  dismissCompletionOffer: async () => {
    state.dismissals++;
  },
}));
vi.mock('../../api/dist/database/migration-runner.js', () => ({
  requireVerifiedDatabaseTls: (url: string) => url,
}));
vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      state.connections++;
    }
    async end() {}
  },
}));

import { POST } from '../app/api/learner/completion-offer/route';

const ORIGIN = 'https://app.learnboxapp.com';
const post = (body: unknown, origin = ORIGIN) =>
  POST(
    new Request(`${ORIGIN}/api/learner/completion-offer`, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  state.subject = 'user-1';
  state.authCalls = 0;
  state.claims = 0;
  state.dismissals = 0;
  state.connections = 0;
  process.env.DATABASE_URL = 'postgres://placeholder';
  process.env.WEB_LEARNER_STATE_ENABLED = 'true';
  process.env.LEARNBOX_PUBLIC_APP_ORIGIN = ORIGIN;
});

describe('completion offer route boundary', () => {
  it('rejects cross-origin before authentication or database work', async () => {
    const response = await post({ action: 'claim' }, 'https://other.example');
    expect(response.status).toBe(403);
    expect([state.authCalls, state.connections, state.claims]).toEqual([0, 0, 0]);
  });
  it('rejects unauthenticated requests and unknown actions before a database connection', async () => {
    state.subject = null;
    expect((await post({ action: 'claim' })).status).toBe(401);
    state.subject = 'user-1';
    expect((await post({ action: 'other' })).status).toBe(400);
    expect(state.connections).toBe(0);
  });
  it('keeps the offer unavailable when learner state is off', async () => {
    process.env.WEB_LEARNER_STATE_ENABLED = 'false';
    const response = await post({ action: 'claim' });
    expect(await response.json()).toEqual({ offered: false });
    expect(state.connections).toBe(0);
  });
  it('returns private no-store results for denied claims and dismissals', async () => {
    const claimed = await post({ action: 'claim' });
    expect(await claimed.json()).toEqual({ offered: false });
    expect(claimed.headers.get('cache-control')).toBe('private, no-store');
    expect(state.claims).toBe(1);
    const dismissed = await post({ action: 'dismiss' });
    expect(await dismissed.json()).toEqual({ offered: false });
    expect(state.dismissals).toBe(1);
  });
});
