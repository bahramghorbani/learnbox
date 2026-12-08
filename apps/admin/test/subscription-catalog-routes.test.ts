import { describe, expect, it, vi } from 'vitest';

import { createSubscriptionCatalogRoutes } from '../lib/server/admin-subscription-catalog-routes';
import { hashAdminSecret } from '../lib/server/admin-session';

const config = {
  enabled: true as const,
  origin: 'https://admin.learnbox.app',
  rpId: 'admin.learnbox.app',
  tokenHashKey: 'k'.repeat(32),
};
const now = new Date('2026-12-04T10:00:00Z');
const csrf = 'c'.repeat(43);
const actor = '22222222-2222-4222-8222-222222222222';
const key = '11111111-1111-4111-8111-111111111111';
const term = {
  durationDays: 180 as const,
  revision: 1,
  priceTomans: 550000,
  expectedSku: 'learnbox.sub.d180.r1',
  confirmedSku: null,
  confirmedAt: null,
  offerable: false,
  staleSku: null,
};
function sessions(recent = true) {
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
function request(
  body: unknown = { durationDays: 180, revision: 1 },
  headers: Record<string, string> = {},
) {
  return new Request(`${config.origin}/api/store/subscription-catalog`, {
    method: 'POST',
    headers: {
      origin: config.origin,
      'content-type': 'application/json',
      cookie: '__Host-learnbox_admin_session=' + 't'.repeat(40),
      'x-learnbox-csrf-token': csrf,
      'idempotency-key': key,
      ...headers,
    },
    body: JSON.stringify(body),
  });
}
function deps() {
  return {
    enabled: true,
    config,
    sessionStore: sessions(),
    store: {
      list: vi.fn(async () => ({ status: 'ok' as const, terms: [term] })),
      confirm: vi.fn(async () => ({ status: 'confirmed' as const, sku: term.expectedSku })),
      listSibapp: vi.fn(async () => ({
        status: 'ok' as const,
        terms: [
          {
            durationDays: 180 as const,
            revision: 1,
            priceTomans: 550000,
            confirmedSku: null,
            confirmedAt: null,
            offerable: false,
          },
        ],
      })),
      confirmSibapp: vi.fn(async () => ({ status: 'confirmed' as const, sku: 'sib-pkg-180' })),
    },
    now: () => now,
  };
}

describe('subscription catalog routes', () => {
  it('hides flag-off routes without session or SQL work', async () => {
    const d = deps();
    const routes = createSubscriptionCatalogRoutes({ ...d, enabled: false });
    expect((await routes.POST(request())).status).toBe(404);
    expect(d.sessionStore.findActiveSession).not.toHaveBeenCalled();
    expect(d.store.confirm).not.toHaveBeenCalled();
  });

  it('requires authenticated, trusted, csrf-protected recent confirmation with an exact body', async () => {
    const d = deps();
    const routes = createSubscriptionCatalogRoutes(d);
    expect(
      (await routes.POST(request({ durationDays: 180 }, { origin: 'https://evil.example' })))
        .status,
    ).toBe(400);
    expect((await routes.POST(request({ durationDays: 180 }, { cookie: '' }))).status).toBe(401);
    expect(
      (await routes.POST(request({ durationDays: 180 }, { 'x-learnbox-csrf-token': 'bad' })))
        .status,
    ).toBe(400);
    expect(
      (await routes.POST(request({ durationDays: 180, revision: 1, sku: 'foreign' }))).status,
    ).toBe(400);
    expect((await routes.POST(request({ durationDays: 181, revision: 1 }))).status).toBe(400);
    expect((await routes.POST(request({ durationDays: 180 }))).status).toBe(400);
    expect((await routes.POST(request({ durationDays: 180, revision: 0 }))).status).toBe(400);
    expect(
      (await routes.POST(request({ durationDays: 180 }, { 'idempotency-key': 'bad' }))).status,
    ).toBe(400);
    const stale = createSubscriptionCatalogRoutes({ ...d, sessionStore: sessions(false) });
    expect((await stale.POST(request())).status).toBe(428);
    expect(d.store.confirm).not.toHaveBeenCalled();
  });

  it('routes SibApp confirmations only with provider+packageId together, actor from session', async () => {
    const d = deps();
    const routes = createSubscriptionCatalogRoutes(d);
    const body = { durationDays: 180, revision: 1, provider: 'sibapp', packageId: 'sib-pkg-180' };
    const ok = await routes.POST(request(body));
    expect(ok.status).toBe(200);
    expect(d.store.confirmSibapp).toHaveBeenCalledWith({
      durationDays: 180,
      revision: 1,
      packageId: 'sib-pkg-180',
      requestId: key,
      actorUserId: actor,
    });
    expect(d.store.confirm).not.toHaveBeenCalled();
    for (const bad of [
      { durationDays: 180, revision: 1, provider: 'sibapp' },
      { durationDays: 180, revision: 1, packageId: 'sib-pkg-180' },
      { ...body, provider: 'bazaar' },
      { ...body, extra: 1 },
    ])
      expect((await routes.POST(request(bad))).status).toBe(400);
    expect(d.store.confirmSibapp).toHaveBeenCalledTimes(1);
  });

  it('bounds streamed bodies and binds confirmation actor only from the session', async () => {
    const d = deps();
    const routes = createSubscriptionCatalogRoutes(d);
    const huge = new Request(`${config.origin}/api/store/subscription-catalog`, {
      method: 'POST',
      headers: {
        origin: config.origin,
        'content-type': 'application/json',
        cookie: '__Host-learnbox_admin_session=' + 't'.repeat(40),
        'x-learnbox-csrf-token': csrf,
        'idempotency-key': key,
      },
      body: JSON.stringify({ durationDays: 180, revision: 1, padding: 'x'.repeat(5000) }),
    });
    expect((await routes.POST(huge)).status).toBe(400);
    expect((await routes.POST(request())).status).toBe(200);
    expect(d.store.confirm).toHaveBeenCalledWith({
      durationDays: 180,
      revision: 1,
      requestId: key,
      actorUserId: actor,
    });
  });

  it('GET ?provider=sibapp lists SibApp terms (no Bazaar sheet, no write)', async () => {
    const d = deps();
    const response = await createSubscriptionCatalogRoutes(d).GET(
      new Request(`${config.origin}/api/store/subscription-catalog?provider=sibapp`, {
        headers: { cookie: '__Host-learnbox_admin_session=' + 't'.repeat(40) },
      }),
    );
    expect(response.status).toBe(200);
    expect((await response.json()).terms[0].priceTomans).toBe(550000);
    expect(d.store.listSibapp).toHaveBeenCalledWith(actor);
    expect(d.store.list).not.toHaveBeenCalled();
    expect(d.store.confirmSibapp).not.toHaveBeenCalled();
  });
  it('GET is read-only and serves a nosniff Bazaar text attachment in rials', async () => {
    const d = deps();
    const routes = createSubscriptionCatalogRoutes(d);
    const response = await routes.GET(
      new Request(`${config.origin}/api/store/subscription-catalog?term=180`, {
        headers: { cookie: '__Host-learnbox_admin_session=' + 't'.repeat(40) },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/plain');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-disposition')).toContain('attachment');
    expect(await response.text()).toContain('5500000');
    expect(d.store.confirm).not.toHaveBeenCalled();
  });
});
