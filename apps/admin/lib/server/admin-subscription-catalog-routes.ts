import {
  assertTrustedAdminMutation,
  type AdminAuthConfig,
  type EnabledAdminAuthConfig,
} from './admin-auth-policy';
import { loadAdminSession, verifyAdminCsrf } from './admin-route-security';
import { readBody } from './admin-subscription-prices-routes';
import {
  cafeBazaarSubscriptionEntry,
  type PostgresSubscriptionCatalogStore,
} from './postgres-subscription-catalog-store';

type Dependencies = {
  enabled: boolean;
  config: AdminAuthConfig;
  sessionStore?: Parameters<typeof loadAdminSession>[2];
  store?: Pick<
    PostgresSubscriptionCatalogStore,
    'list' | 'listSibapp' | 'confirm' | 'confirmSibapp'
  >;
  now?: () => Date;
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export function createSubscriptionCatalogRoutes(dependencies: Dependencies) {
  const off = () =>
    !dependencies.enabled ||
    !dependencies.config.enabled ||
    !dependencies.sessionStore ||
    !dependencies.store;
  const session = (request: Request) =>
    loadAdminSession(
      request,
      dependencies.config as EnabledAdminAuthConfig,
      dependencies.sessionStore!,
      (dependencies.now ?? (() => new Date()))(),
    );
  return {
    async GET(request: Request) {
      if (off()) return json({ code: 'not_found' }, 404);
      const active = await session(request);
      if (!active) return json({ code: 'unauthorized' }, 401);
      const requested = new URL(request.url).searchParams.get('term');
      if (requested !== null && requested !== '180' && requested !== '365')
        return json({ code: 'invalid_request' }, 400);
      try {
        if (new URL(request.url).searchParams.get('provider') === 'sibapp') {
          const sib = await dependencies.store!.listSibapp(active.userId);
          if (sib.status === 'forbidden') return json({ code: 'not_found' }, 404);
          return json({ terms: sib.terms, saleStatus: 'not_enabled' });
        }
        const result = await dependencies.store!.list(active.userId);
        if (result.status === 'forbidden') return json({ code: 'not_found' }, 404);
        if (requested === null) return json({ terms: result.terms, saleStatus: 'not_enabled' });
        const term = result.terms.find((item) => item.durationDays === Number(requested));
        if (!term) return json({ code: 'no_price' }, 404);
        return new Response(cafeBazaarSubscriptionEntry(term), {
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Content-Disposition': `attachment; filename="bazaar-subscription-${requested}.txt"`,
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      } catch {
        return json({ code: 'unavailable' }, 503);
      }
    },
    async POST(request: Request) {
      if (off()) return json({ code: 'not_found' }, 404);
      try {
        assertTrustedAdminMutation(request, dependencies.config, ['application/json']);
      } catch {
        return json({ code: 'invalid_request' }, 400);
      }
      const active = await session(request);
      if (!active) return json({ code: 'unauthorized' }, 401);
      try {
        verifyAdminCsrf(request, active.csrfHash, dependencies.config);
      } catch {
        return json({ code: 'invalid_request' }, 400);
      }
      if (!active.recent) return json({ code: 'reauthentication_required' }, 428);
      const body = await readBody(request);
      if (
        !body ||
        Object.keys(body).some(
          (key) => !['durationDays', 'revision', 'provider', 'packageId'].includes(key),
        ) ||
        (body.provider !== undefined && body.provider !== 'sibapp') ||
        (body.provider === 'sibapp') !== (body.packageId !== undefined) ||
        (body.durationDays !== 180 && body.durationDays !== 365) ||
        typeof body.revision !== 'number' ||
        !Number.isInteger(body.revision) ||
        body.revision < 1
      )
        return json({ code: 'invalid_request' }, 400);
      const requestId = request.headers.get('idempotency-key') ?? '';
      if (!uuid.test(requestId)) return json({ code: 'invalid_request' }, 400);
      try {
        const input = {
          durationDays: body.durationDays,
          revision: body.revision,
          requestId,
          actorUserId: active.userId,
        };
        const result =
          body.provider === 'sibapp'
            ? await dependencies.store!.confirmSibapp({ ...input, packageId: body.packageId })
            : await dependencies.store!.confirm(input);
        if (result.status === 'confirmed')
          return json({ sku: result.sku, saleStatus: 'not_enabled' });
        if (result.status === 'forbidden') return json({ code: 'not_found' }, 404);
        if (result.status === 'stale' || result.status === 'conflict')
          return json({ code: result.status }, 409);
        return json({ code: 'invalid_request' }, 400);
      } catch {
        return json({ code: 'unavailable' }, 503);
      }
    },
  };
}
