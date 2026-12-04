// @vitest-environment jsdom
import { act, createElement, Fragment } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SubscriptionCatalogCard } from '../app/components/SubscriptionCatalogCard';

const helpers = vi.hoisted(() => ({ mutate: vi.fn(), stepUpRefusal: vi.fn() }));
vi.mock('../app/components/step-up-reauth', () => ({
  createIdempotencyKey: () => '11111111-1111-4111-8111-111111111111',
  readCsrfToken: () => 'csrf',
  fetchWithStepUp: helpers.mutate,
  stepUpRefusal: helpers.stepUpRefusal,
}));

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const price = {
  id: 'price',
  durationDays: 180 as const,
  revision: 2,
  priceTomans: 550000,
  reason: 'approved',
  createdAt: '',
};
const term = {
  durationDays: 180 as const,
  revision: 2,
  priceTomans: 550000,
  expectedSku: 'learnbox.sub.d180.r2',
  confirmedSku: null,
  confirmedAt: null,
  offerable: false,
  staleSku: null,
};
async function render() {
  await act(async () =>
    root.render(
      createElement(SubscriptionCatalogCard, {
        durationDays: 180,
        price,
        term,
        phase: 'ready',
        onConfirmed: async () => {},
      }),
    ),
  );
}
function button(text: string) {
  const found = [...container.querySelectorAll<HTMLButtonElement>('button')].find((item) =>
    item.textContent?.includes(text),
  );
  if (!found) throw new Error(`missing ${text}`);
  return found;
}
async function click(text: string) {
  await act(async () => button(text).click());
}
async function confirmDialog() {
  const found = [...container.querySelectorAll<HTMLButtonElement>('[role=dialog] button')].find(
    (item) => item.textContent?.trim() === 'تأیید',
  );
  if (!found) throw new Error('missing dialog confirmation');
  await act(async () => found.click());
}
beforeEach(() => {
  vi.stubGlobal('React', { createElement, Fragment });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn() } });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  helpers.mutate.mockReset();
  helpers.stepUpRefusal.mockReset();
  helpers.stepUpRefusal.mockReturnValue(undefined);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe('SubscriptionCatalogCard', () => {
  it('shows toman/rial fields and individual copy controls', async () => {
    await render();
    expect(container.textContent).toContain('5500000');
    expect(container.querySelectorAll('button[aria-label^="کپی "]')).toHaveLength(8);
  });
  it('restates the term, SKU, toman and rial and returns focus after close', async () => {
    await render();
    await click('تأیید ثبت در بازار');
    expect(container.querySelector('[role=dialog]')?.textContent).toContain('learnbox.sub.d180.r2');
    expect(container.querySelector('[role=dialog]')?.textContent).toContain('5500000');
    await click('انصراف');
    expect(document.activeElement).toBe(button('تأیید ثبت در بازار'));
  });
  it('sends revision and explains stale, step-up, and generic errors', async () => {
    helpers.mutate.mockResolvedValueOnce({
      response: new Response(null, { status: 409 }),
      stepUp: undefined,
    });
    await render();
    await click('تأیید ثبت در بازار');
    await confirmDialog();
    expect(JSON.parse(String(helpers.mutate.mock.calls[0][1].body))).toEqual({
      durationDays: 180,
      revision: 2,
    });
    expect(container.textContent).toContain('تازه‌سازی کنید و برگهٔ تازه را بگیرید');
    helpers.mutate.mockResolvedValueOnce({
      response: new Response(null, { status: 428 }),
      stepUp: undefined,
    });
    helpers.stepUpRefusal.mockReturnValueOnce('ورود دوباره لازم است');
    await click('تأیید ثبت در بازار');
    await confirmDialog();
    expect(container.textContent).toContain('ورود دوباره لازم است');
    helpers.mutate.mockResolvedValueOnce({
      response: new Response(null, { status: 500 }),
      stepUp: undefined,
    });
    await click('تأیید ثبت در بازار');
    await confirmDialog();
    expect(container.textContent).toContain('تأیید انجام نشد');
  });
  it('keeps the no-sale notice visible', async () => {
    await render();
    expect(container.textContent).toContain('تأیید ثبت فروش را فعال نمی‌کند.');
  });
});
