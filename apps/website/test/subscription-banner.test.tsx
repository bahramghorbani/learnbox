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
    delete (window as Window & { LearnBoxNativeCallbacks?: unknown }).LearnBoxNativeCallbacks;
    delete (window as Window & { LearnBoxNative?: unknown }).LearnBoxNative;
    vi.unstubAllEnvs();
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
  function native(restorePurchases?: () => string) {
    vi.stubEnv('NEXT_PUBLIC_LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED', 'true');
    const requestPurchase = vi.fn(() => JSON.stringify({ status: 'pending' }));
    (window as Window & { LearnBoxNative?: unknown }).LearnBoxNative = {
      getStoreChannel: () => 'android_bazaar',
      requestPurchase: vi.fn(),
      requestSubscriptionPurchase: requestPurchase,
      restorePurchases,
    };
    fetcher.mockImplementation(async (url: string) =>
      response(
        url === '/api/store/subscriptions/native/bazaar'
          ? { offers: [{ durationDays: 180, amountTomans: 550000 }] }
          : { ...metadata, available: false, offers: [] },
      ),
    );
    return requestPurchase;
  }
  it('ios_sibapp buys via requestPurchase and restores only through the server route', async () => {
    vi.stubEnv('NEXT_PUBLIC_LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED', 'true');
    const requestPurchase = vi.fn(() => JSON.stringify({ status: 'pending' }));
    (window as Window & { LearnBoxNative?: unknown }).LearnBoxNative = {
      getStoreChannel: () => 'ios_sibapp',
      requestPurchase,
    };
    fetcher.mockImplementation(async (url: string) =>
      response(
        url === '/api/store/subscriptions/native/sibapp'
          ? { offers: [{ durationDays: 180, amountTomans: 550000 }] }
          : { ...metadata, available: false, offers: [] },
      ),
    );
    await mount();
    await click('۱۸۰');
    fetcher.mockResolvedValueOnce(response({ sku: 'pkg-180', developerPayload: 'a'.repeat(64) }));
    await click('تأیید و خرید');
    expect(requestPurchase).toHaveBeenCalledWith('pkg-180', 'a'.repeat(64));
    fetcher.mockResolvedValueOnce(response({ restored: 0, results: ['not_paid'] }));
    await click('بازیابی');
    const call = fetcher.mock.calls.find(
      (c) => c[0] === '/api/store/subscriptions/native/sibapp/restore',
    );
    expect(call?.[1]).toMatchObject({ method: 'POST' });
    expect(container.textContent).toContain('هنوز قطعی نیست');
  });
  it.each(['verified', 'already_processed', 'needs_review', 'network', 'cancelled'])(
    'native purchase %s never follows web checkout',
    async (outcome) => {
      const bridge = native();
      await mount();
      expect(
        container.querySelector('[dir="rtl"]') ?? container.closest('[dir="rtl"]'),
      ).toBeTruthy();
      await click('۱۸۰');
      fetcher.mockResolvedValueOnce(response({ sku: 'sub.180', developerPayload: 'a'.repeat(64) }));
      await click('تأیید و خرید');
      expect(bridge).toHaveBeenCalledWith('sub.180', 'a'.repeat(64));
      if (outcome === 'cancelled') {
        await act(async () =>
          window.dispatchEvent(
            new CustomEvent('learnbox:subscription-purchase', {
              detail: JSON.stringify({ status: 'error' }),
            }),
          ),
        );
        expect(container.textContent).toContain('لغو شد');
      } else {
        if (outcome === 'network') fetcher.mockRejectedValueOnce(new Error('offline'));
        else
          fetcher.mockResolvedValueOnce(
            response({ status: outcome }, outcome === 'needs_review' ? 409 : 200),
          );
        await act(async () =>
          window.dispatchEvent(
            new CustomEvent('learnbox:subscription-purchase', {
              detail: JSON.stringify({
                status: 'succeeded',
                channel: 'android_bazaar',
                sku: 'sub.180',
                purchaseToken: 'token',
              }),
            }),
          ),
        );
        expect(
          fetcher.mock.calls.some(([url]) => url === '/api/store/subscriptions/purchase'),
        ).toBe(false);
        expect(container.textContent).toContain(
          outcome === 'verified'
            ? 'موفقیت'
            : outcome === 'already_processed'
              ? 'قبلاً'
              : outcome === 'network'
                ? 'اتصال برقرار نشد'
                : 'قطعی نیست',
        );
        if (outcome === 'network') {
          fetcher.mockResolvedValueOnce(response({ status: 'already_processed' }));
          await click('بررسی دوباره');
          expect(container.textContent).toContain('قبلاً');
          expect(
            fetcher.mock.calls.filter(([url]) => String(url).endsWith('/verify')),
          ).toHaveLength(2);
        }
      }
    },
  );
  it('shows pending store state, keeps the receipt unsent and offers no web checkout', async () => {
    native();
    await mount();
    await click('۱۸۰');
    fetcher.mockResolvedValueOnce(response({ sku: 'sub.180', developerPayload: 'a'.repeat(64) }));
    await click('تأیید و خرید');
    const calls = fetcher.mock.calls.length;
    await act(async () =>
      window.dispatchEvent(
        new CustomEvent('learnbox:subscription-purchase', {
          detail: JSON.stringify({ status: 'pending' }),
        }),
      ),
    );
    expect(container.textContent).toContain('در انتظار');
    expect(fetcher.mock.calls).toHaveLength(calls);
  });
  it('an active native term locks both offers, marks the owned one, and unlocks after expiry', async () => {
    native();
    const periods = (expiresAt: string) => [
      { startsAt: '2026-12-01T00:00:00Z', expiresAt, revokedAt: null, provider: 'cafe_bazaar' },
    ];
    const serve = (expiresAt: string) =>
      fetcher.mockImplementation(async (url: string) =>
        response(
          url === '/api/store/subscriptions/native/bazaar'
            ? {
                offers: [
                  { durationDays: 180, amountTomans: 550000 },
                  { durationDays: 365, amountTomans: 995000 },
                ],
              }
            : { ...metadata, available: false, offers: [], periods: periods(expiresAt) },
        ),
      );
    serve('2027-05-30T00:00:00Z');
    await mount();
    const buttons = () => [...container.querySelectorAll('.subscription-banner-offers button')];
    expect(buttons().every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
    expect(container.textContent).toContain('خریداری‌شده');
    expect(container.textContent).not.toContain('تأیید و خرید');
    await act(async () => root.unmount());
    root = createRoot(container);
    serve('2026-12-01T12:00:00Z');
    await mount();
    expect(buttons().some((b) => (b as HTMLButtonElement).disabled)).toBe(false);
    expect(container.textContent).not.toContain('خریداری‌شده');
  });
  it('a web learner without a subscription sees the checkout link on the shared origin', async () => {
    fetcher.mockResolvedValue(
      response({
        ...metadata,
        available: false,
        offers: [],
        periods: [],
        checkoutUrl: 'https://checkout.learnboxapp.com/checkout',
      }),
    );
    await mount();
    const link = container.querySelector('.subscription-banner-web-checkout') as HTMLAnchorElement;
    expect(link).not.toBeNull();
    expect(link.getAttribute('href')).toBe('https://checkout.learnboxapp.com/checkout');
  });
  it('a non-Bazaar active period locks Bazaar offers without falsely marking one as owned', async () => {
    native();
    fetcher.mockImplementation(async (url: string) =>
      response(
        url === '/api/store/subscriptions/native/bazaar'
          ? { offers: [{ durationDays: 180, amountTomans: 550000 }] }
          : {
              ...metadata,
              available: false,
              offers: [],
              periods: [
                {
                  startsAt: '2026-12-01T00:00:00Z',
                  expiresAt: '2027-05-30T00:00:00Z',
                  revokedAt: null,
                  provider: 'zarinpal',
                },
              ],
            },
      ),
    );
    await mount();
    const b = container.querySelector('.subscription-banner-offers button') as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    expect(container.textContent).not.toContain('خریداری‌شده');
  });
  it('does not claim success when verify fails offline, even if another period is active', async () => {
    native();
    await mount();
    await click('۱۸۰');
    fetcher.mockResolvedValueOnce(response({ sku: 'sub.180', developerPayload: 'a'.repeat(64) }));
    await click('تأیید و خرید');
    fetcher.mockRejectedValueOnce(new Error('dropped'));
    await act(async () =>
      window.dispatchEvent(
        new CustomEvent('learnbox:subscription-purchase', {
          detail: JSON.stringify({
            status: 'succeeded',
            channel: 'android_bazaar',
            sku: 'sub.180',
            purchaseToken: 'token',
          }),
        }),
      ),
    );
    expect(container.textContent).not.toContain('خرید شما با موفقیت انجام شد');
    expect(container.textContent).toContain('اتصال برقرار نشد');
  });
  it('restores store-owned bound receipts through the same idempotent verify route', async () => {
    const bridge = native(() => JSON.stringify({ status: 'pending' }));
    await mount();
    fetcher.mockResolvedValueOnce(response({ status: 'already_processed' }));
    await act(async () => {
      const task = click('بازیابی اشتراک');
      await Promise.resolve();
      (
        window as Window & { LearnBoxNativeCallbacks?: { onRestoreResult?: (raw: string) => void } }
      ).LearnBoxNativeCallbacks?.onRestoreResult?.(
        JSON.stringify({
          status: 'ready',
          purchases: [{ sku: 'sub.180', developerPayload: 'a'.repeat(64), purchaseToken: 'owned' }],
        }),
      );
      await task;
    });
    expect(bridge).not.toHaveBeenCalled();
    expect(fetcher.mock.calls.some(([url]) => String(url).endsWith('/verify'))).toBe(true);
    expect(container.textContent).toContain('بررسی شدند');
  });
  it('renders native expiry, provider and refund without advertising web billing', async () => {
    native();
    fetcher.mockImplementation(async (url: string) =>
      response(
        url === '/api/store/subscriptions/native/bazaar'
          ? { offers: [] }
          : {
              ...metadata,
              available: false,
              offers: [],
              periods: [
                {
                  startsAt: '2026-11-01T00:00:00Z',
                  expiresAt: '2027-01-01T00:00:00Z',
                  revokedAt: '2026-12-01T00:00:00Z',
                  provider: 'cafe_bazaar',
                },
              ],
            },
      ),
    );
    await mount();
    expect(container.textContent).toContain('بازپرداخت‌شده');
    expect(container.textContent).not.toContain('درگاه');
  });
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
