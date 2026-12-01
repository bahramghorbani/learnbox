// @vitest-environment jsdom
import { act, createElement, Fragment } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SubscriptionPricingPanel } from '../app/components/SubscriptionPricingPanel';

const helpers = vi.hoisted(() => ({
  mutate:
    vi.fn<(url: string, init: RequestInit) => Promise<{ response: Response; stepUp: undefined }>>(),
}));
vi.mock('../app/components/step-up-reauth', () => ({
  createIdempotencyKey: () => crypto.randomUUID(),
  readCsrfToken: () => 'synthetic-csrf',
  fetchWithStepUp: helpers.mutate,
  stepUpRefusal: () => undefined,
}));
let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const first = {
  id: 'old',
  durationDays: 180,
  revision: 1,
  priceTomans: 550000,
  reason: 'initial price',
  createdAt: '2026-12-01T10:00:00.000Z',
};
async function render() {
  await act(async () => {
    root.render(createElement(SubscriptionPricingPanel));
  });
}
async function field(id: string, value: string) {
  const element = container.querySelector<HTMLInputElement>(`#${id}`)!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(element, value);
  await act(async () => {
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
function button(text: string) {
  const found = [...container.querySelectorAll<HTMLButtonElement>('button')].find((item) =>
    item.textContent?.includes(text),
  );
  if (!found) throw new Error(`Missing button: ${text}`);
  return found;
}
async function click(text: string) {
  await act(async () => {
    button(text).click();
  });
}
beforeEach(() => {
  vi.stubGlobal('React', { createElement, Fragment });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  helpers.mutate.mockReset();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ prices: [first], saleStatus: 'not_enabled' })),
  );
});
afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
  vi.unstubAllGlobals();
});

describe('mounted subscription pricing panel', () => {
  it('hides when disabled, without exposing proposed prices or purchase actions', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 404 })),
    );
    await render();
    expect(container.textContent).toBe('');
    expect(helpers.mutate).not.toHaveBeenCalled();
  });
  it('shows server prices and two empty editable periods, never hardcoded initial amounts', async () => {
    await render();
    expect(container.querySelectorAll('form')).toHaveLength(2);
    expect(container.querySelector<HTMLInputElement>('#subscription-price-365')?.value).toBe('');
    expect(container.querySelector('form')?.textContent).toContain('۵۵۰,۰۰۰');
    expect(container.textContent).toContain('هنوز ثبت نشده');
    expect(container.textContent).toContain('فروش وب، بازار و سیب‌اپ هنوز فعال نشده است');
    expect(button('بررسی قیمت جدید').disabled).toBe(true);
  });
  it('normalizes Persian amounts, previews scope and sends revision/CSRF/idempotency', async () => {
    helpers.mutate.mockResolvedValue({
      response: Response.json({ price: first }),
      stepUp: undefined,
    });
    await render();
    await field('subscription-price-180', '۶۰۰٬۰۰۰');
    await field('subscription-reason-180', 'تغییر قیمت برای خرید جدید');
    await click('بررسی قیمت جدید');
    expect(container.textContent).toContain('خریدها و قراردادهای قبلی تغییر نمی‌کنند');
    expect(helpers.mutate).not.toHaveBeenCalled();
    await click('تأیید ثبت قیمت');
    const [url, init] = helpers.mutate.mock.calls[0];
    expect(url).toBe('/api/store/subscription-prices');
    expect(JSON.parse(String(init.body))).toEqual({
      durationDays: 180,
      priceTomans: 600000,
      expectedRevision: 1,
      reason: 'تغییر قیمت برای خرید جدید',
    });
    expect((init.headers as Record<string, string>)['x-learnbox-csrf-token']).toBe(
      'synthetic-csrf',
    );
    expect((init.headers as Record<string, string>)['idempotency-key']).toBeTruthy();
    expect(container.textContent).toContain('نسخهٔ قیمت ثبت شد');
    expect(document.activeElement?.tagName).toBe('H3');
  });
  it('retains form and request identity after uncertain network results; recovers on success', async () => {
    helpers.mutate
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ response: Response.json({ price: first }), stepUp: undefined });
    await render();
    await field('subscription-price-180', '600000');
    await field('subscription-reason-180', 'تغییر قیمت');
    await click('بررسی قیمت جدید');
    await click('تأیید ثبت قیمت');
    expect(container.textContent).toContain('ارتباط قطع شد');
    expect(container.querySelector<HTMLInputElement>('#subscription-price-180')?.value).toBe(
      '600000',
    );
    await click('تأیید ثبت قیمت');
    const firstInit = helpers.mutate.mock.calls[0][1];
    const retryInit = helpers.mutate.mock.calls[1][1];
    expect(retryInit.body).toBe(firstInit.body);
    expect((retryInit.headers as Record<string, string>)['idempotency-key']).toBe(
      (firstInit.headers as Record<string, string>)['idempotency-key'],
    );
    expect(container.textContent).not.toContain('ارتباط قطع شد');
    expect(container.textContent).toContain('نسخهٔ قیمت ثبت شد');
    expect(document.activeElement?.tagName).toBe('H3');
  });
  it('keeps stale form values, supports refresh and reports authentication separately', async () => {
    helpers.mutate.mockResolvedValue({
      response: Response.json({ code: 'stale' }, { status: 409 }),
      stepUp: undefined,
    });
    await render();
    await field('subscription-price-180', '600000');
    await field('subscription-reason-180', 'تغییر قیمت');
    await click('بررسی قیمت جدید');
    await click('تأیید ثبت قیمت');
    expect(container.textContent).toContain('قیمت یا درخواست تغییر کرده است');
    expect(container.querySelector<HTMLInputElement>('#subscription-price-180')?.value).toBe(
      '600000',
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 401 })),
    );
    await click('تازه‌سازی قیمت‌ها');
    expect(container.textContent).toContain('نشست معتبر نیست');
  });
});
