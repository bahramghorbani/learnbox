// @vitest-environment jsdom

import { act, createElement, Fragment } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DictionarySection } from '../app/components/DictionarySection';

describe('DictionarySection', () => {
  let container: HTMLDivElement | undefined;
  let root: ReturnType<typeof createRoot> | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('React', { createElement, Fragment });
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    container?.remove();
    container = undefined;
    root = undefined;
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('keeps owned words visible and identifies them instead of reporting no match', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/learner/saved-words') return json({ lemmas: [] });
        if (url.includes('/api/learner/dictionary/search?q=Haus')) {
          return json({
            head: 'نتیجه‌ها',
            hits: [{ lemma: 'Haus', article: 'das', fa: 'خانه، منزل' }],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      }),
    );

    await render('Haus', new Set(['haus']));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    expect(text()).toContain('Haus');
    expect(text()).toContain('خانه، منزل');
    expect(text()).toContain('در واژه‌های من');
    expect(text()).not.toContain('واژه‌ای پیدا نشد.');
  });

  it('shows a retryable message when dictionary search fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/learner/saved-words') return json({ lemmas: [] });
        if (url.includes('/api/learner/dictionary/search?q=Haus')) {
          return Promise.resolve(new Response('unavailable', { status: 502 }));
        }
        throw new Error(`Unexpected URL: ${url}`);
      }),
    );

    await render('Haus');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    expect(text()).toContain('جستجو در دیکشنری انجام نشد.');
    expect(container?.querySelector('button')?.textContent).toContain('تلاش دوباره');
  });

  async function render(query: string, ownedGerman = new Set<string>()) {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(createElement(DictionarySection, { query, ownedGerman }));
    });
  }

  function text() {
    return container?.textContent ?? '';
  }
});

function json(value: unknown) {
  return Promise.resolve(
    new Response(JSON.stringify(value), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );
}
