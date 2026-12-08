// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SibappCatalogTerm } from '../lib/server/postgres-subscription-catalog-store';
import { SibappCatalogCard } from '../app/components/SibappCatalogCard';

const helpers = vi.hoisted(() => ({ mutate: vi.fn(), stepUpRefusal: vi.fn(() => null) }));
vi.mock('../app/components/step-up-reauth', () => ({
  createIdempotencyKey: () => '11111111-1111-4111-8111-111111111111',
  readCsrfToken: () => 'csrf',
  fetchWithStepUp: helpers.mutate,
  stepUpRefusal: helpers.stepUpRefusal,
}));

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const unconfirmed: SibappCatalogTerm = {
  durationDays: 180,
  revision: 2,
  priceTomans: 550000,
  confirmedSku: null,
  confirmedAt: null,
  offerable: false,
};
beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  helpers.mutate.mockReset();
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
async function render(term: SibappCatalogTerm) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ terms: [term] }), { status: 200 })),
  );
  await act(async () => root.render(createElement(SibappCatalogCard, { durationDays: 180 })));
}

describe('SibappCatalogCard', () => {
  it('posts the pasted package id with provider=sibapp and the listed revision', async () => {
    await render(unconfirmed);
    helpers.mutate.mockResolvedValue({
      response: new Response('{}', { status: 200 }),
      stepUp: null,
    });
    const input = container.querySelector('input')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
        input,
        'a710a906-ab4e-41ac-8b91-a7c3691e970f',
      );
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => container.querySelector<HTMLButtonElement>('button')!.click());
    const init = helpers.mutate.mock.calls[0][1] as { body: string };
    expect(JSON.parse(init.body)).toEqual({
      durationDays: 180,
      revision: 2,
      provider: 'sibapp',
      packageId: 'a710a906-ab4e-41ac-8b91-a7c3691e970f',
    });
    expect(container.textContent).toContain('فروش را فعال نمی‌کند');
  });
  it('shows a confirmed id read-only, without an input', async () => {
    await render({ ...unconfirmed, confirmedSku: 'pkg-1', offerable: true });
    expect(container.querySelector('input')).toBeNull();
    expect(container.textContent).toContain('pkg-1');
  });
});
