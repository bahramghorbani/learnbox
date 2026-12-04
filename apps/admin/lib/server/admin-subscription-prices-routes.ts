import { assertTrustedAdminMutation, type AdminAuthConfig } from './admin-auth-policy';
import { loadAdminSession, verifyAdminCsrf } from './admin-route-security';
import {
  validSubscriptionPrice,
  type PostgresSubscriptionPricesStore,
} from './postgres-subscription-prices-store';

type Dependencies = {
  enabled: boolean;
  config: AdminAuthConfig;
  sessionStore?: Parameters<typeof loadAdminSession>[2];
  store?: Pick<PostgresSubscriptionPricesStore, 'list' | 'set'>;
  now?: () => Date;
};
function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

/** Bound the stream itself: Content-Length is optional and cannot be trusted. */
export async function readBody(request: Request): Promise<Record<string, unknown> | undefined> {
  if (!request.body) return undefined;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        return undefined;
      }
      text += decoder.decode(value, { stream: true });
    }
    const body: unknown = JSON.parse(text + decoder.decode());
    return body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  } finally {
    reader.releaseLock();
  }
}

export function createSubscriptionPricesRoutes(dependencies: Dependencies) {
  return {
    async GET(request: Request) {
      if (
        !dependencies.enabled ||
        !dependencies.config.enabled ||
        !dependencies.sessionStore ||
        !dependencies.store
      )
        return json({ code: 'not_found' }, 404);
      const session = await loadAdminSession(
        request,
        dependencies.config,
        dependencies.sessionStore,
        (dependencies.now ?? (() => new Date()))(),
      );
      if (!session) return json({ code: 'unauthorized' }, 401);
      try {
        const result = await dependencies.store.list(session.userId);
        if (result.status === 'forbidden') return json({ code: 'not_found' }, 404);
        return json({ prices: result.prices, saleStatus: 'not_enabled' });
      } catch {
        return json({ code: 'unavailable' }, 503);
      }
    },
    async POST(request: Request) {
      if (
        !dependencies.enabled ||
        !dependencies.config.enabled ||
        !dependencies.sessionStore ||
        !dependencies.store
      )
        return json({ code: 'not_found' }, 404);
      try {
        assertTrustedAdminMutation(request, dependencies.config, ['application/json']);
      } catch {
        return json({ code: 'invalid_request' }, 400);
      }
      const session = await loadAdminSession(
        request,
        dependencies.config,
        dependencies.sessionStore,
        (dependencies.now ?? (() => new Date()))(),
      );
      if (!session) return json({ code: 'unauthorized' }, 401);
      try {
        verifyAdminCsrf(request, session.csrfHash, dependencies.config);
      } catch {
        return json({ code: 'invalid_request' }, 400);
      }
      if (!session.recent) return json({ code: 'reauthentication_required' }, 428);
      const body = await readBody(request);
      if (
        !body ||
        Object.keys(body).some(
          (key) => !['durationDays', 'priceTomans', 'expectedRevision', 'reason'].includes(key),
        )
      )
        return json({ code: 'invalid_request' }, 400);
      const input = {
        durationDays: body.durationDays,
        priceTomans: body.priceTomans,
        expectedRevision: body.expectedRevision,
        reason: body.reason,
        requestId: request.headers.get('idempotency-key') ?? '',
        actorUserId: session.userId,
      };
      if (!validSubscriptionPrice(input)) return json({ code: 'invalid_price' }, 400);
      try {
        const result = await dependencies.store.set(input);
        if (result.status === 'saved')
          return json({ price: result.price, saleStatus: 'not_enabled' });
        if (result.status === 'forbidden') return json({ code: 'not_found' }, 404);
        if (result.status === 'stale' || result.status === 'conflict')
          return json({ code: result.status }, 409);
        return json({ code: 'invalid_price' }, 400);
      } catch {
        return json({ code: 'unavailable' }, 503);
      }
    },
  };
}
