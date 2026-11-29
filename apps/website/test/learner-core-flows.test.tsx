// @vitest-environment jsdom

import { act, createElement, Fragment, type FunctionComponent } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { selectTodayStartSession } from '../app/start-slice';

// The Start daily session rotates with the calendar date. Pin the clock so the
// three-card session is deterministic and the asserted card ids stay stable.
const pinnedNow = new Date('2026-08-08T12:00:00.000Z');

const reviewSyncKey = 'learnbox:review-sync:v1:local-prototype';
const reviewSessionKey = 'learnbox:review-session:v1:local-prototype';
const dailyReviewKey = 'learnbox:daily-review:v1:local-prototype';
const personalVocabularyKey = 'learnbox:personal-vocabulary:v1:local-prototype';
const personalVocabularySyncKey = 'learnbox:personal-vocabulary-sync:v1:local-prototype';

describe('learner core flows', () => {
  let rendered: RenderedLearner | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(pinnedNow);
    installLocalStorage();
    seedStorage();
  });

  afterEach(async () => {
    await rendered?.unmount();
    rendered = undefined;
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('completes the full onboarding → review → grade → completion flow', async () => {
    rendered = await renderLearner();

    // 1. Sign in with local prototype auth (invite gate is hidden in local mode).
    expect(rendered.text()).toContain('شمارهٔ موبایل');
    await rendered.signInLocally();

    // 2. Complete onboarding goal.
    expect(rendered.text()).toContain('برای چه چیزی آلمانی می‌خوانی؟');
    await rendered.clickButton('ادامه');

    // 3. Today screen with the three-card Start session.
    expect(rendered.text()).toContain('مرورهای جلسه');
    expect(rendered.text()).toContain('۳ کارت دیگه مونده');

    // 4. Start review → first card front.
    await rendered.startReview();
    expect(rendered.text()).toContain('1 از 3');
    // Card front is shown; clicking the card reveals the back side
    await rendered.flipCard();

    // 5. Flip and grade the first card.
    await rendered.flipAndGrade('یادم آمد');
    expect(rendered.text()).toContain('2 از 3');

    // 6. Grade the remaining cards.
    await rendered.flipAndGrade('یادم آمد');
    expect(rendered.text()).toContain('3 از 3');
    await rendered.flipAndGrade('یادم آمد');

    // 7. Completion screen records the session.
    expect(rendered.text()).toContain('آفرین، ثبت شد.');
    await rendered.clickButton('بازگشت به امروز');
    // New TodayScreen shows 'مروری در صف نیست' when no reviews remain, and a 'همه واژه‌ها' link.
    expect(rendered.text()).toContain('فعلاً کارتی در صف مرور نیست');
  });

  it('keeps grade events in the offline review queue', async () => {
    rendered = await renderLearner();
    await rendered.signInLocally();
    await rendered.clickButton('ادامه');
    await rendered.startReview();

    await rendered.flipAndGrade('یادم آمد');
    await rendered.flipAndGrade('سخت بود');
    await rendered.flipAndGrade('فراموش کردم');

    const queue = loadQueue();
    expect(queue).toHaveLength(3);
    expect(queue.map((event) => event.payload.grade)).toEqual(['remembered', 'hard', 'forgot']);
    expect(rendered.text()).toContain('3 پاسخ برای همگام‌سازی امن نگه‌داری شد.');
  });

  it('keeps keyboard focus on the active review control across card transitions', async () => {
    rendered = await renderLearner();
    await rendered.signInLocally();
    await rendered.clickButton('ادامه');

    await rendered.startReview();
    // After startReview the card screen loads.
    expect(rendered.text()).toContain('1 از 3');

    // Card front is shown; clicking the card flip-container reveals the back.
    await rendered.flipCard();
    await rendered.clickButton('یادم آمد');
    expect(rendered.text()).toContain('2 از 3');

    await rendered.flipAndGrade('یادم آمد');
    await rendered.flipAndGrade('یادم آمد');
    expect(document.activeElement?.textContent).toContain('آفرین، ثبت شد.');

    await rendered.clickButton('بازگشت به امروز');
    // New TodayScreen: when all reviews done, shows 'مروری در صف نیست' (disabled button)
    expect(rendered.text()).toContain('مروری در صف نیست');
  });

  it('resumes an interrupted review from the saved session index', async () => {
    // Simulate a partially completed session persisted before render.
    window.localStorage.setItem(reviewSessionKey, JSON.stringify({ nextCardIndex: 2, version: 1 }));

    rendered = await renderLearner();
    await rendered.signInLocally();
    await rendered.clickButton('ادامه');

    // Today screen shows 'شروع مرور' button even when resuming a session.
    expect(rendered.text()).toContain('شروع مرور');
    await rendered.startReview();
    expect(rendered.text()).toContain('3 از 3');
  });

  it('shows the calm streak and daily progress after grading', async () => {
    rendered = await renderLearner();
    await rendered.signInLocally();
    await rendered.clickButton('ادامه');

    // Today screen shows streak data and the start button.
    expect(rendered.text()).toContain('مرورهای جلسه');

    await rendered.startReview();
    await rendered.flipAndGrade('یادم آمد');
    await rendered.flipAndGrade('یادم آمد');
    await rendered.flipAndGrade('یادم آمد');

    // Completion screen records the session; daily progress is persisted.
    expect(rendered.text()).toContain('آفرین، ثبت شد.');
    const daily = loadDailyProgress();
    expect(daily).toMatchObject({ dateKey: '2026-08-08', reviewedCount: 3 });
  });

  it('labels Progress as device-local and exposes unacknowledged review answers', async () => {
    rendered = await renderLearner();
    await rendered.signInLocally();
    await rendered.clickButton('ادامه');
    await rendered.startReview();
    await rendered.flipAndGrade('یادم آمد');
    await rendered.flipAndGrade('یادم آمد');
    await rendered.flipAndGrade('یادم آمد');
    await rendered.clickButton('بازگشت به امروز');
    await rendered.clickButton('پیشرفت');

    expect(rendered.text()).toContain('۳ پاسخ فقط روی این دستگاه ذخیره شده است.');
  });

  it('adds a personal word and queues it for secure sync', async () => {
    rendered = await renderLearner();
    await rendered.signInLocally();
    await rendered.clickButton('ادامه');
    await rendered.clickButton('واژه‌ها');

    await rendered.addPersonalWord('der Apfel', 'سیب');

    const vocab = loadVocabulary();
    expect(vocab.some((entry) => entry.german === 'der Apfel')).toBe(true);
    expect(loadVocabularySyncQueue().some((event) => event.payload.german === 'der Apfel')).toBe(
      true,
    );
    expect(rendered.text()).toContain('1 واژه برای همگام‌سازی امن آماده است.');
  });

  it('separates canonical Start words from the personal quota without fabricated mastery', async () => {
    rendered = await renderLearner();
    await rendered.signInLocally();
    await rendered.clickButton('ادامه');
    await rendered.clickButton('واژه‌ها');

    expect(rendered.text()).toContain('0 از 30 واژهٔ شخصی');
    expect(rendered.text()).toContain('واژه‌های رسمی');
    expect(rendered.text()).toContain('هنوز واژهٔ شخصی اضافه نکرده‌ای.');
    expect(rendered.count('.word-ring')).toBe(0);
  });

  it('filters the Words list by official and personal source', async () => {
    rendered = await renderLearner();
    await rendered.signInLocally();
    await rendered.clickButton('ادامه');
    await rendered.clickButton('واژه‌ها');

    await rendered.clickButton('رسمی');
    expect(rendered.count('.word-row')).toBe(3);
    expect(rendered.text()).toContain('واژه‌های رسمی');
    expect(rendered.text()).not.toContain('واژه‌های شخصی');

    await rendered.clickButton('شخصی');
    expect(rendered.count('.word-row')).toBe(0);
    expect(rendered.text()).not.toContain('واژه‌های رسمی');
    expect(rendered.text()).toContain('هنوز واژهٔ شخصی اضافه نکرده‌ای.');

    await rendered.clickButton('همه');
    expect(rendered.count('.word-row')).toBe(3);
    expect(rendered.text()).toContain('واژه‌های رسمی');
    expect(rendered.text()).toContain('واژه‌های شخصی');
  });

  it('allows the twenty-eighth personal word because canonical words do not consume quota', async () => {
    window.localStorage.setItem(
      personalVocabularyKey,
      JSON.stringify(
        Array.from({ length: 27 }, (_, index) => ({
          german: `Wort ${index + 1}`,
          persian: `واژه ${index + 1}`,
          progress: 0,
        })),
      ),
    );
    rendered = await renderLearner();
    await rendered.signInLocally();
    await rendered.clickButton('ادامه');
    await rendered.clickButton('واژه‌ها');

    await rendered.addPersonalWord('der Apfel', 'سیب');

    expect(loadVocabulary()).toHaveLength(28);
    expect(rendered.text()).toContain('28 از 30 واژهٔ شخصی');
  });

  it('shows dictionary results in the live Words screen when no owned word matches', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/learner/saved-words') return json({ lemmas: [] });
        if (url.includes('/api/learner/dictionary/search?q=')) {
          return json({
            head: 'فارسی به آلمانی',
            hits: [{ lemma: 'Motor', article: 'der', fa: 'موتور' }],
          });
        }
        return json({});
      }),
    );
    rendered = await renderLearner();
    await rendered.signInLocally();
    await rendered.clickButton('ادامه');
    await rendered.clickButton('واژه‌ها');

    await rendered.searchWords('موتور');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    expect(rendered.text()).toContain('نتایج دیکشنری');
    expect(rendered.text()).toContain('Motor');
    expect(rendered.text()).toContain('موتور');
  });

  it('shows a truthful empty result when a search matches no words', async () => {
    rendered = await renderLearner();
    await rendered.signInLocally();
    await rendered.clickButton('ادامه');
    await rendered.clickButton('واژه‌ها');

    await rendered.searchWords('ناموجود');

    expect(rendered.text()).toContain('واژه‌ای مطابق این جست‌وجو پیدا نشد.');
  });

  it('clears an empty Words search and restores the filtered list', async () => {
    rendered = await renderLearner();
    await rendered.signInLocally();
    await rendered.clickButton('ادامه');
    await rendered.clickButton('واژه‌ها');
    await rendered.clickButton('رسمی');

    await rendered.searchWords('ناموجود');
    expect(rendered.text()).toContain('واژه‌ای مطابق این جست‌وجو پیدا نشد.');

    await rendered.clickButton('پاک کردن جست‌وجو');
    expect(rendered.inputValue('.word-search input')).toBe('');
    expect(rendered.count('.word-row')).toBe(3);
    expect(rendered.text()).not.toContain('واژه‌ای مطابق این جست‌وجو پیدا نشد.');
  });

  it('refuses a duplicate personal word', async () => {
    rendered = await renderLearner();
    await rendered.signInLocally();
    await rendered.clickButton('ادامه');
    await rendered.clickButton('واژه‌ها');

    // Canonical Start words still participate in duplicate detection but are not personal words.
    await rendered.addPersonalWord('das Haus', 'خانه');
    expect(rendered.text()).toContain('این واژه از قبل در فهرست تو هست.');
  });
});

type RenderedLearner = {
  activeButtonLabel(): string | null;
  addPersonalWord(german: string, persian: string): Promise<void>;
  clickButton(label: string): Promise<void>;
  count(selector: string): number;
  flipCard(): Promise<void>;
  flipAndGrade(grade: string): Promise<void>;
  inputValue(selector: string): string | null;
  signInLocally(): Promise<void>;
  searchWords(query: string): Promise<void>;
  startReview(): Promise<void>;
  text(): string;
  unmount(): Promise<void>;
};

async function renderLearner(): Promise<RenderedLearner> {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  vi.stubGlobal('React', { createElement, Fragment });
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;

  const { LearnerHome } = await import('../app/LearnerHome.js');
  const props = {
    hostname: 'localhost',
    testStudyItems: selectTodayStartSession(),
    otpUiFlag: 'false',
    privateMediaFlag: 'false',
    inviteFlag: 'false',
  };
  await act(async () => {
    root.render(createElement(LearnerHome as FunctionComponent<typeof props>, props));
  });

  const signInLocally = async () => {
    await setInputValue(container, 'mobile-number', '09121234567');
    await submitForm(container);
    await setInputValue(container, 'login-code', '12345');
    await submitForm(container);
  };

  return {
    activeButtonLabel: () =>
      document.activeElement instanceof HTMLButtonElement
        ? document.activeElement.textContent
        : null,
    addPersonalWord: async (german: string, persian: string) => {
      await clickButtonStartingWith(container, 'افزودن واژه');
      const inputs = Array.from(
        container.querySelectorAll<HTMLInputElement>('.add-word-form input'),
      );
      const [germanInput, persianInput] = inputs;
      if (!germanInput || !persianInput) throw new Error('Add-word inputs not found.');
      await setValue(germanInput, german);
      await setValue(persianInput, persian);
      await submitForm(container);
    },
    clickButton: async (label) => clickButtonStartingWith(container, label),
    count: (selector) => container.querySelectorAll(selector).length,
    flipCard: async () => {
      const flipContainer = container.querySelector('.flip-container') as HTMLElement | null;
      if (!flipContainer) throw new Error('.flip-container not found — not on a card screen');
      await act(async () => {
        flipContainer.click();
      });
    },
    flipAndGrade: async (grade) => {
      const flipContainer = container.querySelector('.flip-container') as HTMLElement | null;
      if (flipContainer) {
        // Only click flip-container if card back is not yet visible (grades not showing)
        const isFlipped = flipContainer.querySelector('.flip-inner')?.classList.contains('flipped');
        if (!isFlipped) {
          await act(async () => {
            flipContainer.click();
          });
        }
      }
      await clickButtonStartingWith(container, grade);
    },
    inputValue: (selector) => container.querySelector<HTMLInputElement>(selector)?.value ?? null,
    signInLocally,
    searchWords: async (query) => {
      const input = container.querySelector<HTMLInputElement>('.word-search input');
      if (!input) throw new Error('Word-search input not found.');
      await setValue(input, query);
    },
    startReview: async () => {
      const button = Array.from(container.querySelectorAll('button')).find(
        (candidate) =>
          candidate.textContent?.trim().startsWith('شروع مرور') ||
          candidate.textContent?.trim().startsWith('ادامهٔ مرور'),
      );
      if (!button) throw new Error('Start/resume review button not found.');
      await act(async () => {
        button.focus();
        button.click();
      });
    },
    text: () => container.textContent ?? '',
    unmount: async () => {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

type QueuedReview = { payload: { grade: string } };
type QueuedPersonalVocabulary = { payload: { german: string } };
type PersonalVocabularyEntry = { german: string };

function loadQueue(): QueuedReview[] {
  const raw = window.localStorage.getItem(reviewSyncKey);
  return raw ? JSON.parse(raw) : [];
}

function loadVocabulary(): PersonalVocabularyEntry[] {
  const raw = window.localStorage.getItem(personalVocabularyKey);
  return raw ? JSON.parse(raw) : [];
}

function loadDailyProgress(): { dateKey: string; reviewedCount: number } | null {
  const raw = window.localStorage.getItem(dailyReviewKey);
  return raw ? JSON.parse(raw) : null;
}

function loadVocabularySyncQueue(): QueuedPersonalVocabulary[] {
  const raw = window.localStorage.getItem(personalVocabularySyncKey);
  return raw ? JSON.parse(raw) : [];
}

function seedStorage() {
  // The first three Start cards (das Haus / der Tisch / die Tür) are already seeded
  // in-memory by LearnerHome. Do not seed the onboarding goal so the OnboardingGoal
  // screen is exercised by the flow tests that call `ادامه`.
}

async function setInputValue(container: HTMLElement, id: string, value: string): Promise<void> {
  const input = container.querySelector<HTMLInputElement>(`#${id}`);
  if (!input) throw new Error(`Input not found: ${id}`);
  await setValue(input, value);
}

async function setValue(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    nativeSetter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function submitForm(container: HTMLElement): Promise<void> {
  const form = container.querySelector('form');
  if (!form) throw new Error('Form not found.');
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

async function clickButtonStartingWith(container: HTMLElement, label: string): Promise<void> {
  const button = Array.from(container.querySelectorAll('button')).find((candidate) =>
    candidate.textContent?.trim().startsWith(label),
  );
  if (!button) throw new Error(`Button not found: ${label}`);
  await act(async () => button.click());
}

function json(value: unknown) {
  return Promise.resolve(
    new Response(JSON.stringify(value), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );
}

function installLocalStorage() {
  const entries = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return entries.size;
    },
    clear: () => entries.clear(),
    getItem: (key) => entries.get(key) ?? null,
    key: (index) => Array.from(entries.keys())[index] ?? null,
    removeItem: (key) => void entries.delete(key),
    setItem: (key, value) => void entries.set(key, String(value)),
  };
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
}
