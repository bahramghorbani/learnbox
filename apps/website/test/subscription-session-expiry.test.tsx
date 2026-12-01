// @vitest-environment jsdom
import { act, createElement, Fragment, type FunctionComponent } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveStartSliceItem } from '../app/start-slice';

const USER = 'learner_fixture';
const temporary = resolveStartSliceItem('start-a1-apfel')!;
const lasting = resolveStartSliceItem('start-a1-haus')!;
const queueKey = `learnbox:review-sync:v1:local-prototype:account:${USER}`;
const snapshot = {
  schedules: [temporary, lasting].map((item, index) => ({
    cardId: index ? '22222222-2222-4222-8222-222222222222' : '11111111-1111-4111-8111-111111111111',
    contentId: item.id,
    state: 'review',
    stabilityDays: 4,
    difficulty: 0.4,
    lapses: 0,
    dueAt: '2026-08-08T06:00:00.000Z',
  })),
  newCards: [],
  plan: {
    mode: 'normal',
    reviewCardIds: ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'],
    newCardIds: [],
    message: 'daily',
  },
  reviewEventsCount: 1,
  reconciliationCursor: '0',
};
const json = (status: number, body: unknown) =>
  ({ status, ok: status >= 200 && status < 300, json: async () => body }) as Response;

describe('mounted subscription content lifecycle', () => {
  let container: HTMLDivElement;
  let unmount: (() => Promise<void>) | undefined;
  let phase: 'active' | 'denied' | 'renewed' | 'offline';
  let reads = 0;
  let initialWindowMs = 2000;
  let pendingState: Promise<Response> | undefined;
  let pendingFaces: Promise<Response> | undefined;
  let cardsUnauthorized = false;
  let readOwners: Array<string | null> = [];
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-08T12:00:00Z'));
    phase = 'active';
    reads = 0;
    initialWindowMs = 2000;
    pendingState = undefined;
    pendingFaces = undefined;
    cardsUnauthorized = false;
    readOwners = [];
    const entries = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        get length() {
          return entries.size;
        },
        clear: () => entries.clear(),
        getItem: (key: string) => entries.get(key) ?? null,
        key: (index: number) => [...entries.keys()][index] ?? null,
        removeItem: (key: string) => {
          entries.delete(key);
        },
        setItem: (key: string, value: string) => {
          entries.set(key, String(value));
        },
      },
    });
    window.localStorage.setItem(
      `learnbox:onboarding-goal:v1:local-prototype:account:${USER}`,
      'life',
    );
  });
  afterEach(async () => {
    await unmount?.();
    unmount = undefined;
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
  async function mount(permanentOnly = false) {
    vi.stubGlobal('React', { createElement, Fragment });
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === '/api/auth/session') return json(200, { authenticated: true, userId: USER });
        if (url === '/api/learner/state') {
          readOwners.push(new Headers(init?.headers).get('x-learnbox-read-owner'));
          const response = pendingState;
          pendingState = undefined;
          return response ?? json(200, snapshot);
        }
        if (url === '/api/learner/cards') {
          readOwners.push(new Headers(init?.headers).get('x-learnbox-read-owner'));
          reads++;
          const response = pendingFaces;
          pendingFaces = undefined;
          if (response) return response;
          if (cardsUnauthorized) return json(401, {});
          if (phase === 'offline') throw new Error('synthetic offline');
          if (permanentOnly || phase === 'denied') return json(200, { items: [lasting] });
          return json(200, {
            items: [temporary, lasting],
            temporaryAccess: {
              contentIds: [temporary.id],
              validForMs: phase === 'renewed' ? 60_000 : initialWindowMs,
            },
          });
        }
        if (url === '/api/banners') return json(200, { banners: [] });
        return json(503, {});
      }),
    );
    container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    unmount = async () => {
      await act(async () => root.unmount());
      container.remove();
    };
    const { LearnerHome } = await import('../app/LearnerHome.js');
    const props = {
      hostname: 'localhost',
      otpUiFlag: 'true',
      privateMediaFlag: 'false',
      inviteFlag: 'false',
    };
    await act(async () =>
      root.render(createElement(LearnerHome as FunctionComponent<typeof props>, props)),
    );
    await click(/شروع مرور|ادامهٔ مرور/);
    expect(container.querySelector('.flip-container')).not.toBeNull();
  }
  async function click(label: RegExp) {
    const button = Array.from(container.querySelectorAll('button')).find((b) =>
      label.test(b.textContent ?? ''),
    );
    if (!button) throw new Error(`button missing: ${label}: ${container.textContent}`);
    await act(async () => button.click());
  }
  it.each([200, 401, 503])(
    'ignores a stale %s state response after a newer refresh has already completed',
    async (status) => {
      initialWindowMs = 120_000;
      await mount();
      await click(/خروج از جلسه/);
      let release!: (response: Response) => void;
      pendingState = new Promise((resolve) => {
        release = resolve;
      });
      await act(async () => window.dispatchEvent(new Event('focus')));
      await act(async () => window.dispatchEvent(new Event('focus')));
      const goodText = container.textContent;
      const goodReads = reads;
      await act(async () => {
        release(json(status, status === 200 ? snapshot : {}));
      });
      expect(reads).toBe(goodReads);
      expect(container.textContent).toBe(goodText);
    },
  );
  it('does not let a stale card response restore a card denied by a newer refresh', async () => {
    initialWindowMs = 120_000;
    await mount();
    let release!: (response: Response) => void;
    pendingFaces = new Promise((resolve) => {
      release = resolve;
    });
    await act(async () => window.dispatchEvent(new Event('focus')));
    phase = 'denied';
    await act(async () => window.dispatchEvent(new Event('focus')));
    expect(container.textContent).toContain('دسترسی این کارت نیاز به بررسی دارد');
    await act(async () =>
      release(
        json(200, {
          items: [temporary, lasting],
          temporaryAccess: { contentIds: [temporary.id], validForMs: 120_000 },
        }),
      ),
    );
    expect(container.textContent).toContain('دسترسی این کارت نیاز به بررسی دارد');
    expect(container.querySelector('.flip-container')).toBeNull();
  });
  it('ends the stale local session when the cookie changes between state and card reads', async () => {
    await mount();
    cardsUnauthorized = true;
    await act(async () => window.dispatchEvent(new Event('focus')));
    expect(container.querySelector('.flip-container')).toBeNull();
    expect(container.textContent).toContain('ورود');
    expect(container.textContent).not.toContain('دسترسی این کارت نیاز به بررسی دارد');
  });
  it.each(['denial', 'offline-cutoff'])(
    'removes expired temporary content from Today preview after exiting a session (%s)',
    async (mode) => {
      // Select the temporary face deterministically as word of day before the access changes.
      const now = Date.now();
      vi.setSystemTime(new Date(now + (Math.floor(now / 86_400_000) % 2) * 86_400_000));
      await mount();
      await click(/خروج از جلسه/);
      expect(container.querySelector('.wod-de')?.textContent).toBe(temporary.german);
      if (mode === 'denial') {
        phase = 'denied';
        await act(async () => window.dispatchEvent(new Event('focus')));
      } else {
        phase = 'offline';
        await act(async () => vi.advanceTimersByTimeAsync(2001));
      }
      expect(container.querySelector('.wod-de')?.textContent).toBe(lasting.german);
      expect(container.querySelector('.wod-card')?.textContent).not.toContain(
        temporary.germanDefinition,
      );
    },
  );
  it('resumes the same paused card after a later renewal and an explicit retry', async () => {
    await mount();
    phase = 'denied';
    await act(async () => window.dispatchEvent(new Event('focus')));
    expect(container.textContent).toContain('دسترسی این کارت نیاز به بررسی دارد');
    phase = 'renewed';
    await click(/بررسی دوبارهٔ دسترسی/);
    expect(container.querySelector('.flip-container')).not.toBeNull();
    expect(container.textContent).not.toContain('دسترسی این کارت نیاز به بررسی دارد');
  });
  it('binds both read requests to the mounted account without using the header as authentication', async () => {
    await mount();
    expect(readOwners.length).toBeGreaterThanOrEqual(2);
    expect(readOwners.every((owner) => owner === USER)).toBe(true);
  });
  it('pauses an open temporary card at the known cutoff without erasing queued answers or logging out', async () => {
    await mount();
    window.localStorage.setItem(
      queueKey,
      JSON.stringify([
        {
          clientEventId: 'synthetic-kept-answer',
          payload: { cardId: lasting.id, grade: 'remembered', reviewedAt: '2026-08-08T05:00:00Z' },
          attempts: 0,
          nextAttemptAt: '2027-01-01T00:00:00Z',
        },
      ]),
    );
    const before = window.localStorage.getItem(queueKey);
    phase = 'denied';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });
    expect(container.querySelector('.flip-container')).toBeNull();
    expect(container.textContent).toContain('دسترسی این کارت نیاز به بررسی دارد');
    expect(container.querySelector('[data-testid="learnbox-auth"]')).toBeNull();
    expect(window.localStorage.getItem(queueKey)).toBe(before);
  });
  it('revalidates an early renewal at the cutoff and resumes the same mounted card', async () => {
    await mount();
    phase = 'renewed';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });
    expect(container.querySelector('.flip-container')).not.toBeNull();
    expect(container.textContent).toContain(temporary.german);
    expect(container.textContent).not.toContain('دسترسی این کارت نیاز به بررسی دارد');
  });
  it('does not continue the temporary card when its cutoff arrives offline', async () => {
    await mount();
    phase = 'offline';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });
    expect(container.querySelector('.flip-container')).toBeNull();
    expect(container.textContent).toContain('بررسی دوبارهٔ دسترسی');
  });
  it('honors an authoritative revocation read on focus before the advertised expiry', async () => {
    await mount();
    phase = 'denied';
    await act(async () => window.dispatchEvent(new Event('focus')));
    expect(container.querySelector('.flip-container')).toBeNull();
    expect(container.textContent).toContain('دسترسی این کارت نیاز به بررسی دارد');
  });
  it('rechecks a visible temporary session within the bounded polling interval', async () => {
    initialWindowMs = 120_000;
    await mount();
    phase = 'denied';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_100);
    });
    expect(container.querySelector('.flip-container')).toBeNull();
    expect(container.textContent).toContain('دسترسی این کارت نیاز به بررسی دارد');
  });
  it('leaves permanent-only sessions unchanged and creates no subscription polling', async () => {
    await mount(true);
    const before = reads;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(61_000);
    });
    expect(container.querySelector('.flip-container')).not.toBeNull();
    expect(reads).toBe(before);
  });
});
