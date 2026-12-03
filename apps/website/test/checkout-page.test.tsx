// @vitest-environment jsdom
import { act, createElement, Fragment } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CheckoutClient } from '../app/checkout/CheckoutClient';

const response = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, json: async () => body, status }) as Response;

describe('isolated checkout UI', () => {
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
    fetcher = vi.fn().mockResolvedValue(response({ authenticated: false }));
    vi.stubGlobal('fetch', fetcher);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });
  async function mount() {
    await act(async () => root.render(<CheckoutClient />));
  }
  async function submit() {
    await act(async () =>
      container
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
    );
  }

  it('is RTL with labelled phone and OTP, posts checkout-only paths and shows empty offers', async () => {
    await mount();
    expect(container.querySelector('main')?.getAttribute('dir')).toBe('rtl');
    expect(container.querySelector('label[for="checkout-phone"]')).not.toBeNull();
    fetcher.mockResolvedValueOnce(response({ challengeId: 'challenge-1234567890123456' }));
    const phone = container.querySelector<HTMLInputElement>('#checkout-phone')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
        phone,
        '09123456789',
      );
      phone.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await submit();
    expect(fetcher.mock.calls[1][0]).toBe('/api/checkout/auth/otp/request');
    expect(container.querySelector('label[for="checkout-code"]')).not.toBeNull();
    fetcher
      .mockResolvedValueOnce(response(null, 204))
      .mockResolvedValueOnce(response({ offers: [] }));
    await submit();
    expect(fetcher.mock.calls[2][0]).toBe('/api/checkout/auth/otp/verify');
    expect(container.textContent).toContain('اشتراکی برای خرید عرضه نمی‌شود');
    expect(fetcher.mock.calls.every(([url]) => !String(url).startsWith('/api/auth/'))).toBe(true);
  });

  it('shows a retryable offline error, without displaying fake offers', async () => {
    fetcher.mockRejectedValueOnce(new Error('offline'));
    await mount();
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(container.querySelector('button')?.textContent).toContain('دریافت کد');
  });

  it('renders server offers and refuses purchase while the interlock returns 503', async () => {
    fetcher
      .mockReset()
      .mockResolvedValueOnce(response({ authenticated: true }))
      .mockResolvedValueOnce(
        response({ offers: [{ id: 'quote', durationDays: 180, amountTomans: 550000 }] }),
      )
      .mockResolvedValueOnce(response({ error: 'subscriptionChannelUnverified' }, 503));
    await mount();
    expect(container.textContent).toContain('۵۵۰٬۰۰۰');
    await act(async () => container.querySelector<HTMLButtonElement>('.primary-button')!.click());
    expect(fetcher.mock.calls[2][0]).toBe('/api/checkout/subscriptions/purchase');
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'هیچ پرداختی آغاز نشد',
    );
  });
});
