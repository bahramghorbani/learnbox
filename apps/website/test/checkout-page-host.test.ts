import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  host: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('not found');
  }),
}));
vi.mock('next/headers', () => ({ headers: async () => ({ get: mocks.host }) }));
vi.mock('next/navigation', () => ({ notFound: mocks.notFound }));
vi.mock('../app/checkout/CheckoutClient', () => ({ CheckoutClient: () => null }));
import CheckoutPage from '../app/checkout/page';
import CheckoutResult from '../app/checkout/result/page';

describe('checkout server page host boundary', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });
  it('rejects an unset host and the learner host', async () => {
    vi.stubEnv('LEARNBOX_CHECKOUT_ORIGIN', 'https://checkout.learnboxapp.com');
    for (const host of [null, 'app.learnboxapp.com']) {
      mocks.host.mockReturnValue(host);
      await expect(CheckoutPage()).rejects.toThrow('not found');
    }
  });
  it('renders only when the checkout origin is configured and host matches', async () => {
    vi.stubGlobal('React', { createElement });
    mocks.host.mockReturnValue('checkout.learnboxapp.com');
    await expect(CheckoutPage()).rejects.toThrow('not found');
    vi.stubEnv('LEARNBOX_CHECKOUT_ORIGIN', 'https://checkout.learnboxapp.com');
    expect((await CheckoutPage()).type).toBeDefined();
  });
  it('keeps the return result on the checkout host', async () => {
    vi.stubGlobal('React', { createElement });
    vi.stubEnv('LEARNBOX_CHECKOUT_ORIGIN', 'https://checkout.learnboxapp.com');
    mocks.host.mockReturnValue('app.learnboxapp.com');
    await expect(CheckoutResult({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      'not found',
    );
    mocks.host.mockReturnValue('checkout.learnboxapp.com');
    expect(
      (await CheckoutResult({ searchParams: Promise.resolve({ purchase: 'synthetic-id' }) })).props
        .purchaseId,
    ).toBe('synthetic-id');
  });
});
