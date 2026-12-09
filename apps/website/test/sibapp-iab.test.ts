import { describe, expect, it, vi } from 'vitest';

import {
  createSibappPurchaseLister,
  createSibappSubscriptionVerifier,
  createSibappVerifier,
  readSibappConfig,
} from '../lib/sibapp-iab';

const config = { secretKey: 'sk', applicationId: 'app-1' };
const json = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;
const receipt = (overrides: { app?: string; pkg?: string; id?: string } = {}) => ({
  consumed: false,
  id: overrides.id ?? 'P1',
  target: {
    application: { id: overrides.app ?? 'app-1' },
    package: { id: overrides.pkg ?? 'pkg-1', name: '49000' },
  },
});
const verify = (response: Response | Promise<Response>) => {
  const fetchImpl = vi.fn(async () => response);
  return {
    fetchImpl,
    outcome: createSibappVerifier(
      config,
      fetchImpl as unknown as typeof fetch,
    )({
      sku: 'pkg-1',
      purchaseToken: 'P1',
    }),
  };
};

describe('Sibapp receipt verifier', () => {
  it('is paid only when the receipt is this purchase, this app and this package', async () => {
    const { fetchImpl, outcome } = verify(json(200, receipt()));
    expect(await outcome).toEqual({ status: 'paid' });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.sibapp.net/api/v1/purchase/P1/validate');
    expect((init.headers as Record<string, string>)['Secret-Key']).toBe('sk');
  });

  it('a real purchase of another package or app is not paid for this SKU', async () => {
    expect(await verify(json(200, receipt({ pkg: 'cheap-pkg' }))).outcome).toEqual({
      status: 'not_paid',
    });
    expect(await verify(json(200, receipt({ app: 'other-app' }))).outcome).toEqual({
      status: 'not_paid',
    });
  });

  it('never treats an unexpected answer, HTTP error or network failure as paid', async () => {
    expect(await verify(json(200, receipt({ id: 'P2' }))).outcome).toEqual({ status: 'error' });
    expect(await verify(json(200, {})).outcome).toEqual({ status: 'error' });
    expect(await verify(json(401, {})).outcome).toEqual({ status: 'error' });
    expect(await verify(json(404, {})).outcome).toEqual({ status: 'error' });
    expect(await verify(Promise.reject(new Error('down'))).outcome).toEqual({ status: 'error' });
  });

  it('requires matched provider identity, payload, and explicit term for subscriptions', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json(200, { ...receipt(), developer_payload: 'a'.repeat(64) }))
      .mockResolvedValueOnce(
        json(200, {
          id: 'P1',
          developer_payload: 'a'.repeat(64),
          start: '2026-01-01T00:00:00Z',
          end: '2026-06-30T00:00:00Z',
        }),
      );
    const outcome = await createSibappSubscriptionVerifier(
      config,
      fetchImpl as unknown as typeof fetch,
    )({ sku: 'pkg-1', purchaseToken: 'P1' });
    expect(outcome).toEqual({
      status: 'paid',
      developerPayload: 'a'.repeat(64),
      startsAt: '2026-01-01T00:00:00Z',
      expiresAt: '2026-06-30T00:00:00Z',
    });
    expect(fetchImpl.mock.calls[1][0]).toBe(
      'https://api.sibapp.net/api/v1/purchase/P1/subscription',
    );
  });

  it('reads the real Sibapp zone-less term as UTC (regression: it was rejected as an error)', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json(200, { ...receipt(), developer_payload: 'a'.repeat(64) }))
      .mockResolvedValueOnce(
        json(200, {
          id: 'P1',
          developer_payload: 'a'.repeat(64),
          start: '2026-12-09T20:31:29',
          end: '2027-06-07T20:31:29',
        }),
      );
    await expect(
      createSibappSubscriptionVerifier(
        config,
        fetchImpl as unknown as typeof fetch,
      )({ sku: 'pkg-1', purchaseToken: 'P1' }),
    ).resolves.toEqual({
      status: 'paid',
      developerPayload: 'a'.repeat(64),
      startsAt: '2026-12-09T20:31:29Z',
      expiresAt: '2027-06-07T20:31:29Z',
    });
  });

  it('still fails closed on a malformed provider term', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json(200, { ...receipt(), developer_payload: 'a'.repeat(64) }))
      .mockResolvedValueOnce(
        json(200, {
          id: 'P1',
          developer_payload: 'a'.repeat(64),
          start: 'soon',
          end: '2026-06-30',
        }),
      );
    await expect(
      createSibappSubscriptionVerifier(
        config,
        fetchImpl as unknown as typeof fetch,
      )({ sku: 'pkg-1', purchaseToken: 'P1' }),
    ).resolves.toEqual({ status: 'error' });
  });

  it('is off unless explicitly enabled and fully configured', () => {
    const on = {
      LEARNBOX_SIBAPP_ENABLED: 'true',
      SIBAPP_SECRET_KEY: 'sk',
      SIBAPP_APPLICATION_ID: 'a',
    };
    expect(readSibappConfig(on)).toEqual({ secretKey: 'sk', applicationId: 'a' });
    expect(readSibappConfig({ ...on, LEARNBOX_SIBAPP_ENABLED: 'false' })).toBeNull();
    expect(readSibappConfig({ ...on, SIBAPP_SECRET_KEY: '' })).toBeNull();
    expect(readSibappConfig({ ...on, SIBAPP_APPLICATION_ID: undefined })).toBeNull();
  });
});

describe('Sibapp purchase lister (restore source)', () => {
  const row = (id: string, over: Record<string, unknown> = {}) => ({
    id,
    developer_payload: 'n'.repeat(43),
    end: '2027-01-01T00:00:00',
    start: '2026-07-01T00:00:00',
    target: { application: { id: 'app-1' }, package: { id: 'pkg-1' } },
    ...over,
  });
  const list = (pages: unknown[], phone = '09123456789') => {
    let i = 0;
    const fetchImpl = vi.fn(async () => json(200, pages[i++]));
    return {
      fetchImpl,
      out: createSibappPurchaseLister(config, fetchImpl as unknown as typeof fetch)(phone),
    };
  };
  it("keeps only this app's subscription rows, follows pages, calls the documented URL", async () => {
    const { fetchImpl, out } = list([
      {
        list: [
          row('A'),
          row('B', { end: undefined }),
          row('C', { target: { application: { id: 'x' }, package: { id: 'p' } } }),
        ],
        meta: { has_next: true },
      },
      { list: [row('D')], meta: { has_next: false } },
    ]);
    expect((await out)?.map((p) => p.purchaseId)).toEqual(['A', 'D']);
    expect((fetchImpl.mock.calls[0] as unknown as [string])[0]).toBe(
      'https://api.sibapp.net/api/v1/purchase/by_phone_number/09123456789?page=1&per_page=50',
    );
  });
  it('is null (never "empty") on bad phone, bad shape, http error or endless pagination', async () => {
    expect(await list([{ list: [], meta: { has_next: false } }], '+989123456789').out).toBeNull();
    expect(await list([{ list: [] }]).out).toBeNull();
    expect(await list([{ meta: { has_next: false } }]).out).toBeNull();
    const failing = vi.fn(async () => json(401, {}));
    expect(
      await createSibappPurchaseLister(config, failing as unknown as typeof fetch)('09123456789'),
    ).toBeNull();
    expect(await list(Array(6).fill({ list: [], meta: { has_next: true } })).out).toBeNull();
  });
});
