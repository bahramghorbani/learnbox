import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  live: vi.fn(),
  claims: vi.fn(),
  provider: vi.fn(),
  nativeEnabled: vi.fn(),
  native: vi.fn(),
  bazaar: vi.fn(),
  sibapp: vi.fn(),
  end: vi.fn(),
  pool: vi.fn(),
}));
vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      mocks.pool();
    }
    end = mocks.end;
  },
}));
vi.mock('../lib/store-purchase', () => ({
  reconcilePurchases: mocks.live,
  reconcileDeletedPurchaseClaims: mocks.claims,
}));
vi.mock('../lib/zarinpal-config', () => ({ zarinpalProviderFromEnvironment: mocks.provider }));
vi.mock('../lib/bazaar-iab', () => ({ bazaarSubscriptionVerifierFromEnvironment: mocks.bazaar }));
vi.mock('../lib/sibapp-iab', () => ({ sibappVerifierFromEnvironment: mocks.sibapp }));
vi.mock('../lib/store-native-subscription', () => ({
  nativeSubscriptionEnabled: mocks.nativeEnabled,
  reconcileNativeSubscriptions: mocks.native,
}));
import { POST } from '../app/api/internal/commerce/reconcile/route';
const token = 'synthetic-reconciliation-fixture-only-not-a-real-token';
function request(authorization = `Bearer ${token}`) {
  return new Request('https://worker.invalid/api/internal/commerce/reconcile', {
    method: 'POST',
    headers: { authorization },
  });
}
describe('commerce reconciliation machine boundary and independently gated retained evidence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('LEARNBOX_COMMERCE_RECONCILE_ENABLED', 'true');
    vi.stubEnv('LEARNBOX_COMMERCE_RECONCILE_TOKEN', token);
    vi.stubEnv('LEARNBOX_DELETED_CLAIM_RECONCILE_ENABLED', '');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://synthetic:fixture@database.invalid/synthetic?sslmode=verify-full',
    );
    mocks.provider.mockReturnValue({ provider: {}, config: { sandbox: true } });
    mocks.nativeEnabled.mockReturnValue(false);
    mocks.native.mockResolvedValue({ checked: 2, revoked: 1 });
    mocks.bazaar.mockReturnValue({ verifier: vi.fn() });
    mocks.sibapp.mockReturnValue({ verifier: vi.fn() });
    mocks.live.mockResolvedValue({ checked: 3, verified: 2 });
    mocks.claims.mockResolvedValue({ checked: 1, verified: 1 });
  });
  afterEach(() => vi.unstubAllEnvs());
  it('disabled worker refuses before provider or database construction even if claim opt-in is true', async () => {
    vi.stubEnv('LEARNBOX_COMMERCE_RECONCILE_ENABLED', 'false');
    vi.stubEnv('LEARNBOX_DELETED_CLAIM_RECONCILE_ENABLED', 'true');
    expect((await POST(request())).status).toBe(404);
    expect(mocks.provider).not.toHaveBeenCalled();
    expect(mocks.pool).not.toHaveBeenCalled();
  });
  it.each(['', 'Bearer wrong', 'Basic fixture'])(
    'rejects invalid bearer %s without provider/database',
    async (header) => {
      expect((await POST(request(header))).status).toBe(401);
      expect(mocks.provider).not.toHaveBeenCalled();
      expect(mocks.pool).not.toHaveBeenCalled();
    },
  );
  it.each(['', 'false', 'TRUE', '1'])(
    'preserves old-schema/live-only behavior for non-opt-in %s',
    async (flag) => {
      vi.stubEnv('LEARNBOX_DELETED_CLAIM_RECONCILE_ENABLED', flag);
      const response = await POST(request());
      expect(await response.json()).toEqual({ checked: 3, verified: 2 });
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(mocks.claims).not.toHaveBeenCalled();
      expect(mocks.end).toHaveBeenCalledOnce();
    },
  );
  it.each([true, false])(
    'derives environment from server provider configuration (sandbox=%s) and returns counts only',
    async (sandbox) => {
      vi.stubEnv('LEARNBOX_DELETED_CLAIM_RECONCILE_ENABLED', 'true');
      mocks.provider.mockReturnValue({ provider: {}, config: { sandbox } });
      const response = await POST(request());
      expect(await response.json()).toEqual({
        checked: 3,
        verified: 2,
        claimsChecked: 1,
        claimsVerified: 1,
      });
      expect(mocks.claims).toHaveBeenCalledWith(expect.anything(), {
        environment: sandbox ? 'sandbox' : 'production',
      });
      expect(mocks.end).toHaveBeenCalledOnce();
    },
  );
  it('checks only configured native providers and returns counts, with or without Zarinpal', async () => {
    mocks.nativeEnabled.mockReturnValue(true);
    mocks.sibapp.mockReturnValue(null);
    expect(await (await POST(request())).json()).toEqual({
      checked: 3,
      verified: 2,
      nativeChecked: 2,
      nativeRevoked: 1,
    });
    expect(mocks.native).toHaveBeenCalledWith(expect.anything(), {
      cafe_bazaar: expect.any(Function),
    });
    mocks.provider.mockReturnValue(null);
    expect(await (await POST(request())).json()).toEqual({
      checked: 0,
      verified: 0,
      nativeChecked: 2,
      nativeRevoked: 1,
    });
    expect(mocks.live).toHaveBeenCalledOnce();
  });
  it('closes the pool even when retained-evidence processing fails', async () => {
    vi.stubEnv('LEARNBOX_DELETED_CLAIM_RECONCILE_ENABLED', 'true');
    mocks.claims.mockRejectedValueOnce(new Error('synthetic database error'));
    await expect(POST(request())).rejects.toThrow('synthetic database error');
    expect(mocks.end).toHaveBeenCalledOnce();
  });
});
