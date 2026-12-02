// @vitest-environment jsdom
import { act, createElement, Fragment } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SubscriptionBanner } from '../app/components/SubscriptionBanner';

const offer = {
  id: '11111111-1111-4111-8111-111111111111',
  durationDays: 180,
  amountTomans: 550000,
};
const metadata = {
  available: true,
  offers: [offer],
  periods: [],
  serverTime: '2026-12-02T10:00:00Z',
};
const response = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;
describe('subscription banner: actual mounted component with synthetic HTTP', () => {
  let container: HTMLDivElement;
  let root: Root;
  let fetcher: ReturnType<typeof vi.fn>;
  const redirect = vi.fn();
  beforeEach(() => {
    vi.stubGlobal('React', { createElement, Fragment });
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    fetcher = vi.fn(async () => response(metadata));
    vi.stubGlobal('fetch', fetcher);
    redirect.mockClear();
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    delete (window as Window & { LearnBoxNative?: unknown }).LearnBoxNative;
    vi.unstubAllGlobals();
  });
  async function mount() {
    await act(async () => root.render(<SubscriptionBanner onRedirect={redirect} />));
  }
  async function click(text: string) {
    const button = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes(text),
    );
    expect(button).toBeDefined();
    await act(async () => button!.click());
  }
  it('renders actual server prices; requires explicit amount confirmation; permits only the expected gateway', async () => {
    await mount();
    expect(container.textContent).toContain('۵۵۰٬۰۰۰');
    await click('۱۸۰');
    expect(fetcher).toHaveBeenCalledTimes(1);
    fetcher.mockResolvedValueOnce(
      response({ redirectUrl: 'https://payment.zarinpal.com/pg/StartPay/A1234' }),
    );
    await click('تأیید و رفتن');
    expect(redirect).toHaveBeenCalledWith('https://payment.zarinpal.com/pg/StartPay/A1234');
    expect(fetcher.mock.calls[1]).toEqual([
      '/api/store/subscriptions/purchase',
      expect.objectContaining({
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ durationDays: 180, priceVersionId: offer.id }),
      }),
    ]);
  });
  it.each([
    'https://evil.invalid/pg/StartPay/A123',
    'https://payment.zarinpal.com:444/pg/StartPay/A123',
    'https://payment.zarinpal.com/not-payment',
    'https://user@payment.zarinpal.com/pg/StartPay/A123',
  ])('rejects unexpected redirect %s', async (url) => {
    await mount();
    await click('۱۸۰');
    fetcher.mockResolvedValueOnce(response({ redirectUrl: url }));
    await click('تأیید و رفتن');
    expect(redirect).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
  });
  it('native Myket/Bazaar/Sibapp shells never fetch metadata or offer external payment', async () => {
    (window as Window & { LearnBoxNative?: unknown }).LearnBoxNative = {
      getStoreChannel: () => 'myket',
    };
    await mount();
    expect(fetcher).not.toHaveBeenCalled();
    expect(container.textContent).toBe('');
  });
  it('price conflict requires a new offer selection, never an automatic charge with the new amount', async () => {
    await mount();
    await click('۱۸۰');
    fetcher
      .mockResolvedValueOnce(response({ error: 'price_changed' }, 409))
      .mockResolvedValueOnce(
        response({ ...metadata, offers: [{ ...offer, amountTomans: 600000 }] }),
      );
    await click('تأیید و رفتن');
    expect(container.textContent).toContain('۶۰۰٬۰۰۰');
    expect(container.textContent).toContain('قیمت تغییر کرده');
    expect(container.textContent).not.toContain('تأیید و رفتن به درگاه');
    expect(redirect).not.toHaveBeenCalled();
  });
  it('offline failure stays retryable without claiming a subscription or touching pack purchases', async () => {
    fetcher.mockRejectedValueOnce(new Error('offline'));
    await mount();
    expect(container.textContent).toContain('خرید بسته‌ها تغییری نکرده');
    await click('تلاش دوباره');
    expect(container.textContent).toContain('اشتراک همهٔ بسته‌ها');
  });
  it('existing rights remain visible with sales off; native-channel periods do not offer web renewal', async () => {
    fetcher.mockResolvedValue(
      response({
        ...metadata,
        available: false,
        offers: [],
        periods: [
          {
            startsAt: '2026-12-01T10:00:00Z',
            expiresAt: '2027-05-30T10:00:00Z',
            revokedAt: null,
            provider: 'cafe_bazaar',
          },
        ],
      }),
    );
    await mount();
    expect(container.textContent).toContain('اعتبار ثبت‌شده');
    expect(container.textContent).toContain('کانال خرید اولیه');
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });
  it('a stale response after a focus refresh cannot redirect', async () => {
    await mount();
    await click('۱۸۰');
    let settle!: (r: Response) => void;
    fetcher.mockReturnValueOnce(
      new Promise<Response>((r) => {
        settle = r;
      }),
    );
    await click('تأیید و رفتن');
    await act(async () => window.dispatchEvent(new Event('focus')));
    await act(async () =>
      settle(response({ redirectUrl: 'https://payment.zarinpal.com/pg/StartPay/A123' })),
    );
    expect(redirect).not.toHaveBeenCalled();
  });
});
