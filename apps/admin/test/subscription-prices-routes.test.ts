import { describe, expect, it, vi } from 'vitest';

import { createSubscriptionPricesRoutes } from '../lib/server/admin-subscription-prices-routes';
import { hashAdminSecret } from '../lib/server/admin-session';
import type { SubscriptionPrice } from '../lib/server/postgres-subscription-prices-store';

const config = {
  enabled: true as const,
  origin: 'https://admin.learnbox.app',
  rpId: 'admin.learnbox.app',
  tokenHashKey: 'k'.repeat(32),
};
const now = new Date('2026-12-01T10:00:00Z');
const csrf = 'c'.repeat(43);
const actor = '22222222-2222-4222-8222-222222222222';
const key = '11111111-1111-4111-8111-111111111111';
const price: SubscriptionPrice = {
  id: key,
  durationDays: 180,
  revision: 1,
  priceTomans: 550000,
  reason: 'initial price',
  createdAt: now.toISOString(),
};
const body = {
  durationDays: 180,
  priceTomans: 550000,
  expectedRevision: 0,
  reason: 'initial price',
};
function session(recent = true) {
  return {
    findActiveSession: vi.fn(async () => ({
      userId: actor,
      csrfHash: hashAdminSecret(csrf, config.tokenHashKey),
      lastSeenAt: now,
      absoluteExpiresAt: new Date(now.getTime() + 60000),
      revokedAt: null,
      recentAuthenticatedAt: recent ? now : new Date(now.getTime() - 600000),
    })),
    touchSession: async () => true,
  };
}
function request(value: unknown = body, headers: Record<string, string> = {}) {
  return new Request(`${config.origin}/api/store/subscription-prices`, {
    method: 'POST',
    headers: {
      origin: config.origin,
      'content-type': 'application/json',
      cookie: `__Host-learnbox_admin_session=${'t'.repeat(43)}`,
      'x-learnbox-csrf-token': csrf,
      'idempotency-key': key,
      ...headers,
    },
    body: JSON.stringify(value),
  });
}
function dependencies() {
  return {
    enabled: true,
    config,
    sessionStore: session(),
    store: {
      list: vi.fn(async () => ({ status: 'ok' as const, prices: [price] })),
      set: vi.fn(async () => ({ status: 'saved' as const, price })),
    },
    now: () => now,
  };
}

describe('subscription price routes — real session/origin/CSRF policy', () => {
  it('is disabled before any identity or SQL work', async () => {
    const deps = dependencies();
    const routes = createSubscriptionPricesRoutes({ ...deps, enabled: false });
    expect((await routes.GET(request())).status).toBe(404);
    expect((await routes.POST(request())).status).toBe(404);
    expect(deps.sessionStore.findActiveSession).not.toHaveBeenCalled();
    expect(deps.store.list).not.toHaveBeenCalled();
    expect(deps.store.set).not.toHaveBeenCalled();
  });

  it('rejects origin/content type before session reads; CSRF and recent auth before mutation', async () => {
    const deps = dependencies();
    const routes = createSubscriptionPricesRoutes(deps);
    for (const bad of [
      { origin: 'https://evil.example' },
      { 'content-type': 'text/plain' },
    ] as Record<string, string>[]) {
      expect((await routes.POST(request(body, bad))).status).toBe(400);
    }
    expect(deps.sessionStore.findActiveSession).not.toHaveBeenCalled();
    expect((await routes.POST(request(body, { cookie: '' }))).status).toBe(401);
    expect((await routes.POST(request(body, { 'x-learnbox-csrf-token': 'invalid' }))).status).toBe(
      400,
    );
    const stale = createSubscriptionPricesRoutes({ ...deps, sessionStore: session(false) });
    expect((await stale.POST(request())).status).toBe(428);
    expect(deps.store.set).not.toHaveBeenCalled();
  });

  it('enforces bounded strict data and refuses a client-supplied actor or activation', async () => {
    const deps = dependencies();
    const routes = createSubscriptionPricesRoutes(deps);
    for (const invalid of [
      null,
      [],
      { ...body, priceTomans: '550000' },
      { ...body, durationDays: 181 },
      { ...body, expectedRevision: -1 },
      { ...body, actorUserId: actor },
      { ...body, active: true },
      { ...body, reason: 'x'.repeat(5000) },
    ]) {
      expect((await routes.POST(request(invalid))).status).toBe(400);
    }
    expect((await routes.POST(request(body, { 'idempotency-key': 'invalid' }))).status).toBe(400);
    expect(deps.store.set).not.toHaveBeenCalled();
  });

  it('takes actor from the verified session and never enables sales', async () => {
    const deps = dependencies();
    const response = await createSubscriptionPricesRoutes(deps).POST(request());
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(await response.json()).toEqual({ price, saleStatus: 'not_enabled' });
    expect(deps.store.set).toHaveBeenCalledWith({ ...body, actorUserId: actor, requestId: key });
  });

  it('requires an authenticated GET and returns guarded history with no-store', async () => {
    const deps = dependencies();
    const routes = createSubscriptionPricesRoutes(deps);
    expect((await routes.GET(request(body, { cookie: '' }))).status).toBe(401);
    const response = await routes.GET(request());
    expect(await response.json()).toEqual({ prices: [price], saleStatus: 'not_enabled' });
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(deps.store.list).toHaveBeenCalledWith(actor);
  });

  it('maps forbidden, stale and provider-independent SQL failures honestly', async () => {
    for (const [status, code] of [
      ['forbidden', 404],
      ['stale', 409],
      ['conflict', 409],
      ['invalid', 400],
    ] as const) {
      const deps = dependencies();
      const routes = createSubscriptionPricesRoutes({
        ...deps,
        store: { ...deps.store, set: async () => ({ status }) },
      });
      expect((await routes.POST(request())).status).toBe(code);
    }
    const deps = dependencies();
    const routes = createSubscriptionPricesRoutes({
      ...deps,
      store: {
        list: async () => ({ status: 'forbidden' }),
        set: async () => {
          throw new Error('SQL details must stay private');
        },
      },
    });
    expect((await routes.GET(request())).status).toBe(404);
    const unavailable = await routes.POST(request());
    expect(unavailable.status).toBe(503);
    expect(await unavailable.text()).not.toContain('SQL details');
  });
});
