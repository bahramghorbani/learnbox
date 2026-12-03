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

describe('checkout server page host boundary', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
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
});
