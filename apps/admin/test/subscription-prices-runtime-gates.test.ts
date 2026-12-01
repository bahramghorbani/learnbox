import { describe, expect, it, vi } from 'vitest';

import { createAdminContentPacksServer } from '../lib/server/admin-content-packs-server';

const flags = [
  'LEARNBOX_ADMIN_PASSKEY_ENABLED',
  'LEARNBOX_ADMIN_CONTENT_PACKS_ENABLED',
  'LEARNBOX_ADMIN_STORE_ENABLED',
  'LEARNBOX_SUBSCRIPTION_ADMIN_ENABLED',
] as const;
const environment: Record<string, string> = {
  DATABASE_URL: 'postgres://synthetic:local-only@127.0.0.1:1/qa',
  LEARNBOX_ADMIN_ORIGIN: 'https://admin.example.com',
  LEARNBOX_ADMIN_RP_ID: 'admin.example.com',
  LEARNBOX_ADMIN_TOKEN_HASH_KEY: 'synthetic-only-hash-key-'.repeat(3),
};

describe('composed subscription pricing runtime gates', () => {
  it('requires all four exact-true gates; missing configuration never reaches identity/SQL', async () => {
    for (let mask = 0; mask < 16; mask += 1) {
      const env = { ...environment };
      flags.forEach((flag, index) => {
        env[flag] = mask & (1 << index) ? 'true' : 'false';
      });
      const query = vi.fn(async () => ({ rows: [] }));
      const server = createAdminContentPacksServer({
        environment: env,
        createPool: () => ({ query, connect: async () => ({ query, release() {} }) }),
      });
      const request = new Request(
        `${environment.LEARNBOX_ADMIN_ORIGIN}/api/store/subscription-prices`,
      );
      const response = server.enabled
        ? await server.subscriptionPrices.GET(request)
        : new Response(null, { status: 404 });
      // All-on is reachable but still requires authentication; every other combination is hidden.
      expect(response.status, `gate combination ${mask}`).toBe(mask === 15 ? 401 : 404);
      expect(query).not.toHaveBeenCalled();
    }
  });
  it('does not interpret absent, capitalized or truthy subscription values as activation', async () => {
    for (const value of [undefined, 'TRUE', '1', 'yes', 'false']) {
      const query = vi.fn(async () => ({ rows: [] }));
      const env: Record<string, string | undefined> = {
        ...environment,
        ...Object.fromEntries(flags.map((flag) => [flag, 'true'])),
        LEARNBOX_SUBSCRIPTION_ADMIN_ENABLED: value,
      };
      const server = createAdminContentPacksServer({
        environment: env,
        createPool: () => ({ query, connect: async () => ({ query, release() {} }) }),
      });
      expect(server.enabled).toBe(true);
      if (!server.enabled) throw new Error('test prerequisite');
      expect(
        (
          await server.subscriptionPrices.GET(
            new Request(`${environment.LEARNBOX_ADMIN_ORIGIN}/api/store/subscription-prices`),
          )
        ).status,
      ).toBe(404);
      expect(query).not.toHaveBeenCalled();
    }
  });
});
