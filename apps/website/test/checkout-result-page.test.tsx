// @vitest-environment jsdom
import { act, createElement, Fragment } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CheckoutResultClient } from '../app/checkout/result/CheckoutResultClient';

const response = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, json: async () => body, status }) as Response;

describe('checkout result screen', () => {
  let root: Root;
  let container: HTMLDivElement;
  let fetcher: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    vi.stubGlobal('React', { createElement, Fragment });
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });
  it('shows verified facts from authenticated endpoint, never the redirect alone', async () => {
    fetcher.mockResolvedValueOnce(
      response({
        purchase: {
          status: 'verified',
          packName: 'اشتراک',
          amountTomans: 550000,
          durationDays: 180,
          orderCode: 'A123',
        },
      }),
    );
    await act(async () => root.render(<CheckoutResultClient purchaseId="synthetic-id" />));
    expect(fetcher.mock.calls[0][0]).toBe('/api/checkout/subscriptions/result?id=synthetic-id');
    expect(container.querySelector('main')?.dir).toBe('rtl');
    expect(container.querySelector('[role="status"]')?.textContent).toContain(
      'اشتراک شما فعال است',
    );
    expect(container.querySelector('bdi')?.dir).toBe('ltr');
    expect(container.textContent).toContain('حالا چه کار کنم');
    expect(container.textContent).toContain('۱۸۰ روز');
  });
  it('states that a cancelled or failed transaction did not activate an entitlement', async () => {
    fetcher.mockResolvedValueOnce(
      response({
        purchase: {
          status: 'cancelled',
          packName: 'اشتراک',
          amountTomans: 550000,
          durationDays: 180,
          orderCode: 'C123',
        },
      }),
    );
    await act(async () => root.render(<CheckoutResultClient purchaseId="cancelled-id" />));
    expect(container.textContent).toContain('تراکنش ناموفق بود');
    expect(container.querySelector('[role="status"]')?.textContent).toContain('اشتراکی فعال نشده');
    expect(container.querySelector('.is-failed')).not.toBeNull();
  });

  it('does not claim success on an unknown purchase or offline response', async () => {
    fetcher
      .mockResolvedValueOnce(response({ error: 'notFound' }, 404))
      .mockRejectedValueOnce(new Error('offline'));
    await act(async () => root.render(<CheckoutResultClient purchaseId="foreign-id" />));
    expect(container.textContent).toContain('پیدا نشد');
    await act(async () => container.querySelector('button')!.click());
    expect(container.textContent).toContain('اتصال برقرار نشد');
    expect(container.textContent).not.toContain('پرداخت تأیید شده');
  });
});
