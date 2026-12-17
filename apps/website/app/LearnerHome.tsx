'use client';

import {
  readTemporaryContentWindow,
  temporaryContentRemainingMs,
  type TemporaryContentWindow,
} from '../lib/temporary-content-access';

import { useCallback, useEffect, useRef, useState } from 'react';
import { evaluatePersonalWordLimit } from '@learnbox/billing-core';
import {
  hasPersonalVocabularyDuplicate,
  loadPersonalVocabulary,
  loadSyncQueue,
  loadSyncQueueResilient,
  quarantineCount,
  decideResume,
  createMemoryStorage,
  createResilientStorage,
  getCurrentStreakDays,
  loadDailyReviewProgress,
  loadLearningStreak,
  clearReviewSession,
  loadReviewSession,
  recordLearningStreak,
  saveDailyReviewProgress,
  savePersonalVocabulary,
  saveReviewSession,
  saveSyncQueue,
  type DeviceStorage,
  type PendingSyncEvent,
  type PersonalVocabularyEntry,
  type ReviewGrade,
  type BinaryResponse,
  shadowGradeFor,
} from '@learnbox/learning-engine';

import { ProfileScreen } from './components/ProfileScreen';
import { SupportTicketsScreen } from './components/SupportTicketsScreen';
import { SettingsScreen } from './components/SettingsScreen';
import type { AccountDeletionResult } from './components/DeleteAccountPanel';
import { accountDeletionResultFromResponse } from '../lib/account-deletion-result';
import {
  loadSoundPreference,
  saveSoundPreference,
  type SoundPreferenceDurability,
} from './sound-preference';
import { TodayScreen } from './components/TodayScreen';
import { AuthGate } from './components/AuthGate';
import { InviteGate } from './components/InviteGate';
import { resolveInviteGateMode } from './alpha-invite-mode';
import { resolveLearnerAuthMode } from './learner-auth-mode';
import { PronunciationButton } from './components/PronunciationButton';
import { OnboardingGoal } from './components/OnboardingGoal';
import { OnboardingTour } from './components/OnboardingTour';
import { ProgressScreen } from './components/ProgressScreen';
import { StoreScreen } from './components/StoreScreen';
import { PaymentResultScreen } from './components/PaymentResultScreen';
import { CompletionScreen, type CompletionSecondary } from './components/CompletionScreen';
import { primeCompletionSound } from './completion-sound';
import { DictionarySection } from './components/DictionarySection';
import { personalWordLimit } from './product-experience';
import { buildStartMediaSources, resolveStartMediaMode, type StartMediaMode } from './start-media';
import { StartMediaVisual } from './components/StartMediaVisual';
import type { StartSliceItem } from './start-slice';
import {
  deriveWebSessionItems,
  fetchWebLearnerState,
  type WebLearnerStateResult,
} from '../lib/learner-state-web-client';
import { flushWebReviewQueue, quarantineKeyFor } from '../lib/learner-review-web-sync';
import { fetchWebLearnerProfile } from '../lib/learner-profile-web-client';
import type { LearnerSyncState } from './learner-sync-state';
import { LearnerNav, setLeagueNavEnabled, useLeagueNavEnabled } from './components/LearnerNav';
import {
  LeagueProfileCard,
  LeagueScreen,
  LeagueTodayChip,
  parseLeague,
  type LeagueData,
} from './components/LeagueScreen';
import './league.css';
import { accountStorageScope, refuseUnresolvedScope } from '../lib/account-storage-scope';
import {
  fetchLearnerSummary,
  loadSummaryCache,
  saveSummaryCache,
} from '../lib/learner-summary-client';

type Grade = ReviewGrade;
type LearningGoal = 'life' | 'career' | 'travel';
type WordSourceFilter = 'all' | 'official' | 'personal';

type QueuedReview = {
  cardId: string;
  grade: Grade;
  /** CP5-B: the binary answer; `grade` then holds its lossless shadow grade. */
  response?: BinaryResponse;
  reviewedAt: string;
  durationMs?: number;
};

type QueuedPersonalVocabulary = PersonalVocabularyEntry & {
  savedAt: string;
};

// LB-B35 CP4 (default off): per-item queue parsing, bounded rejection retries with quarantine, and the
// flush-before-logout choice. Direct process.env reference so Next inlines it at build time.
const queueQuarantineEnabled = process.env.NEXT_PUBLIC_LEARNBOX_QUEUE_QUARANTINE === 'true';
// LB-B35 CP4 (default off): resume a review session by card identity instead of by queue index.
const resumeByCardEnabled = process.env.NEXT_PUBLIC_LEARNBOX_SERVER_SESSION_PLAN === 'true';
// LB-B35 CP5-B (default off): the learner answers with exactly two buttons, «بلد بودم» / «بلد نیستم»
// (known / unknown). Direct process.env reference so Next inlines it at build time. Web only; the
// mobile client and the four-grade API are unchanged.
const binaryReviewUiEnabled = process.env.NEXT_PUBLIC_LEARNBOX_BINARY_REVIEW_UI === 'true';
// LB-B35 CP5-C (default off): the learning-goal UX is removed — no onboarding gate, no goal row in
// Profile or Settings. Nothing is written, sent or deleted for a goal; a value already on the device
// is left untouched as unused legacy local data. Direct process.env reference so Next inlines it.
const goalUxRemoved = process.env.NEXT_PUBLIC_LEARNBOX_GOAL_UX_REMOVED === 'true';
// LB-B35 CP5-D (default off): when the server ends a signed-in session, show a clear Persian
// "session ended, sign in again" notice with the number of unsent answers kept on this device.
// Nothing is deleted. Direct process.env reference so Next inlines it at build time.
const sessionExpiryUxEnabled = process.env.NEXT_PUBLIC_LEARNBOX_SESSION_EXPIRY_UX === 'true';
// Support stays invisible until both the learner runtime and this public UI flag are deliberately enabled.
const supportTicketsEnabled = process.env.NEXT_PUBLIC_LEARNBOX_SUPPORT_TICKETS_ENABLED === 'true';
const baseReviewSyncStorageKey = 'learnbox:review-sync:v1:local-prototype';
// Not account-scoped: it holds words saved before the learner had an account at all.
const PENDING_SAVED_WORDS_KEY = 'learnbox:pending-saved-words:v1';
const basePersonalVocabularyStorageKey = 'learnbox:personal-vocabulary:v1:local-prototype';
const basePersonalVocabularySyncStorageKey = 'learnbox:personal-vocabulary-sync:v1:local-prototype';
const baseOnboardingGoalStorageKey = 'learnbox:onboarding-goal:v1:local-prototype';
const baseReviewSessionStorageKey = 'learnbox:review-session:v1:local-prototype';
const baseDailyReviewStorageKey = 'learnbox:daily-review:v1:local-prototype';

const baseLearningStreakStorageKey = 'learnbox:learning-streak:v1:local-prototype';
const temporaryDeviceStorage = createMemoryStorage();

function getDeviceStorage(): DeviceStorage {
  // Every device read/write goes through the unresolved-scope guard (see
  // lib/account-storage-scope.ts), so no code path can use a pre-login shared bucket.
  if (typeof window === 'undefined') return refuseUnresolvedScope(temporaryDeviceStorage);
  try {
    return refuseUnresolvedScope(
      createResilientStorage(window.localStorage, temporaryDeviceStorage),
    );
  } catch {
    return refuseUnresolvedScope(temporaryDeviceStorage);
  }
}

const grades: Array<{ id: Grade; label: string; detail: string }> = [
  { id: 'forgot', label: 'فراموش کردم', detail: 'زودتر دوباره می‌بینیمش.' },
  { id: 'hard', label: 'سخت بود', detail: 'با فاصلهٔ کوتاه‌تری برمی‌گردد.' },
  { id: 'remembered', label: 'یادم آمد', detail: 'آفرین، فاصلهٔ مرور بیشتر می‌شود.' },
  { id: 'mastered', label: 'کاملاً بلد بودم', detail: 'عالیه، این واژه دیرتر برمی‌گردد.' },
];

const binaryAnswers: Array<{ id: BinaryResponse; label: string; detail: string }> = [
  { id: 'known', label: 'بلد بودم', detail: 'آفرین، این واژه دیرتر برمی‌گردد.' },
  { id: 'unknown', label: 'بلد نیستم', detail: 'اشکالی ندارد، زودتر دوباره می‌بینیمش.' },
];

type LearnerHomeProps = {
  hostname?: string;
  otpUiFlag?: string;
  privateMediaFlag?: string;
  /** Component-test data; never selected or bundled in the release runtime. */
  testStudyItems?: StartSliceItem[];
  inviteFlag?: string;
  profileIdentityFlag?: string;
};

export function LearnerHome({
  hostname,
  otpUiFlag = process.env.NEXT_PUBLIC_LEARNBOX_OTP_UI_ENABLED,
  privateMediaFlag = process.env.NEXT_PUBLIC_LEARNBOX_PRIVATE_MEDIA_ENABLED,
  testStudyItems,
  inviteFlag = process.env.NEXT_PUBLIC_LEARNBOX_ALPHA_INVITE_UI_ENABLED,
  profileIdentityFlag = process.env.NEXT_PUBLIC_LEARNBOX_PROFILE_IDENTITY_ENABLED,
}: LearnerHomeProps = {}) {
  // Force inline: Next.js only inlines direct process.env.NEXT_PUBLIC_* references
  // These constants ensure the values are always available regardless of build tooling
  const resolvedOtpFlag = process.env.NEXT_PUBLIC_LEARNBOX_OTP_UI_ENABLED ?? otpUiFlag ?? 'true';
  const resolvedInviteFlag =
    process.env.NEXT_PUBLIC_LEARNBOX_ALPHA_INVITE_UI_ENABLED ?? inviteFlag ?? 'false';
  const [serverSyncState, setServerSyncState] = useState<LearnerSyncState>('local-only');
  const [serverLastSyncedAt, setServerLastSyncedAt] = useState<string | null>(null);
  const [serverFaces, setServerFaces] = useState<StartSliceItem[]>([]);
  const temporaryWindowRef = useRef<TemporaryContentWindow | null>(null);
  const blockedContentIdsRef = useRef(new Set<string>());
  const [temporaryAccessPaused, setTemporaryAccessPaused] = useState(false);
  const [temporaryAccessVersion, setTemporaryAccessVersion] = useState(0);
  const serverStateReadGenerationRef = useRef(0);
  const [serverSnapshot, setServerSnapshot] = useState<
    Extract<WebLearnerStateResult, { status: 'ok' }>['snapshot'] | null
  >(null);
  const [serverStateOwner, setServerStateOwner] = useState<string | null>(null);
  const authMode = resolveLearnerAuthMode(resolvedOtpFlag);
  const inviteGateMode = resolveInviteGateMode(resolvedInviteFlag);
  const [inviteAccepted, setInviteAccepted] = useState(inviteGateMode === 'local-prototype');
  const [authenticated, setAuthenticated] = useState(false);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const activeSessionSubjectRef = useRef<string | null>(null);
  activeSessionSubjectRef.current = authenticated ? sessionUserId : null;
  const serverSession =
    serverSnapshot && authenticated && sessionUserId !== null && serverStateOwner === sessionUserId
      ? deriveWebSessionItems(serverSnapshot, (contentId) =>
          serverFaces.find((face) => face.id === contentId),
        )
      : { items: [], unavailableContentIds: [] };
  const [authChecked, setAuthChecked] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  // First-login product tour (5 slides). null = not loaded yet (don't flash the app before we know).
  const [tourState, setTourState] = useState<{ seen: boolean; slide: number } | null>(null);
  const [sessionEnded, setSessionEnded] = useState<{ unsentCount: number } | null>(null);
  const [onboardedKey, setOnboardedKey] = useState<string | null>(null);
  const [learningGoal, setLearningGoal] = useState<LearningGoal>('life');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [wordQuery, setWordQuery] = useState('');
  const [wordSourceFilter, setWordSourceFilter] = useState<WordSourceFilter>('all');
  const [personalWordsState, setPersonalWords] = useState<PersonalVocabularyEntry[]>([]);
  const [personalWordsLoadedKey, setPersonalWordsLoadedKey] = useState<string | null>(null);
  const [pendingPersonalWordSyncCount, setPendingPersonalWordSyncCount] = useState(0);
  const [addingWord, setAddingWord] = useState(false);
  const [newGerman, setNewGerman] = useState('');
  const [newPersian, setNewPersian] = useState('');
  const [personalWordNotice, setPersonalWordNotice] = useState('');
  const [screen, setScreen] = useState<
    | 'today'
    | 'card'
    | 'complete'
    | 'progress'
    | 'words'
    | 'store'
    | 'profile'
    | 'support'
    | 'settings'
    | 'league'
  >('today');
  const [league, setLeague] = useState<LeagueData | null>(null);
  const [leagueLoading, setLeagueLoading] = useState(false);
  const [leagueOptOutBusy, setLeagueOptOutBusy] = useState(false);
  const [leagueReadNonce, setLeagueReadNonce] = useState(0);
  const leagueNavEnabled = useLeagueNavEnabled();
  /**
   * M4.3: a slider slide may point at a specific pack. There is no pack detail route, so the
   * destination is the Store with that pack brought into view — the Store's own publication,
   * listing and entitlement rules decide what is actually shown there.
   */
  const [slidePackId, setSlidePackId] = useState<string | null>(null);
  // The payment callback redirects to `/?purchase=<internal transaction id>`. Read once on mount:
  // the token only identifies the transaction, and the result screen fetches the real outcome as
  // the authenticated learner rather than trusting anything in this URL.
  const [purchaseToken, setPurchaseToken] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [grade, setGrade] = useState<Grade | null>(null);
  const [binaryAnswer, setBinaryAnswer] = useState<BinaryResponse | null>(null);
  const [sessionItems, setSessionItems] = useState<StartSliceItem[] | null>(null);
  const [sessionIndex, setSessionIndex] = useState(0);
  const [reviewedToday, setReviewedToday] = useState(0);
  const [streakDays, setStreakDays] = useState(0);
  const [pendingReviewCount, setPendingReviewCount] = useState(0);
  /**
   * LB-B35 CP12: the server deterministically refused the queued answers (422). They are kept on
   * this device, but promising a sync would be a lie — so the learner is told plainly instead.
   * Cleared as soon as any later flush stops being refused.
   */
  const [reviewSyncBlocked, setReviewSyncBlocked] = useState(false);
  const [resumableSessionIndex, setResumableSessionIndex] = useState<number | null>(null);
  const [completionSecondary, setCompletionSecondary] = useState<CompletionSecondary>(null);
  const [startMediaMode, setStartMediaMode] = useState<StartMediaMode>('placeholder');
  const [isRecordingGrade, setIsRecordingGrade] = useState(false);
  const [profileIdentity, setProfileIdentity] = useState<
    | { status: 'loading' }
    | { status: 'ok'; maskedPhone: string }
    | { status: 'error' }
    | { status: 'unavailable' }
  >({ status: 'unavailable' });
  const profileIdentityReadGenerationRef = useRef(0);
  // Server-confirmed name/avatar for the Home header. null = not known (fallback greeting/avatar).
  const [profileCard, setProfileCard] = useState<{
    firstName: string | null;
    avatarId: string | null;
  } | null>(null);
  const gradeSubmissionRef = useRef(false);
  const reviewFlushInFlightRef = useRef(false);
  const reviewFlushQueuedRef = useRef(false);
  const requestServerReviewFlushRef = useRef<() => void>(() => undefined);
  // ponytail: wall-clock elapsed time since the card was shown. A backgrounded/idle tab inflates
  // this, so it is clamped (see MAX_CARD_DURATION_MS below) rather than measured with visibility
  // events; upgrade to visibility-aware active time if idle inflation turns out to matter.
  const cardShownAtRef = useRef(Date.now());
  const flipHintRef = useRef<HTMLButtonElement>(null);
  const flipAgainRef = useRef<HTMLButtonElement>(null);
  const completionHeadingRef = useRef<HTMLHeadingElement>(null);
  const startReviewRef = useRef<HTMLButtonElement>(null);
  const wordSearchInputRef = useRef<HTMLInputElement>(null);
  const profileHeadingRef = useRef<HTMLHeadingElement>(null);
  const settingsHeadingRef = useRef<HTMLHeadingElement>(null);
  const profileGoalRowRef = useRef<HTMLButtonElement>(null);
  const settingsGoalRowRef = useRef<HTMLButtonElement>(null);
  const learningGoalReturnTargetRef = useRef<'profile' | 'settings' | null>(null);
  const profileSettingsRowRef = useRef<HTMLButtonElement>(null);
  const profileSettingsReturnRef = useRef(false);
  const isServerOtp = authMode === 'server-otp';
  const studyItems =
    sessionItems ??
    (serverSyncState === 'server-backed' &&
    (!isServerOtp || (sessionUserId !== null && serverStateOwner === sessionUserId))
      ? serverSession.items.map(({ item }) => item)
      : process.env.NODE_ENV === 'test'
        ? (testStudyItems ?? [])
        : []);
  const remainingTodayReviews = Math.max(0, studyItems.length - reviewedToday);
  // Device queues and personal data must never cross authenticated accounts.
  // Legacy unscoped keys are left intact, not silently claimed by a new user.
  const storageScope = accountStorageScope(isServerOtp, sessionUserId);
  const reviewSyncStorageKey = baseReviewSyncStorageKey + storageScope;
  const personalVocabularyStorageKey = basePersonalVocabularyStorageKey + storageScope;
  const personalWords =
    personalWordsLoadedKey === personalVocabularyStorageKey ? personalWordsState : [];
  const personalVocabularySyncStorageKey = basePersonalVocabularySyncStorageKey + storageScope;
  const onboardingGoalStorageKey = baseOnboardingGoalStorageKey + storageScope;
  const reviewSessionStorageKey = baseReviewSessionStorageKey + storageScope;
  const dailyReviewStorageKey = baseDailyReviewStorageKey + storageScope;
  const learningStreakStorageKey = baseLearningStreakStorageKey + storageScope;
  // Offline-display cache of the server summary. Never the origin of a number.
  const summaryCacheStorageKey = `learnbox:summary-cache:v1${storageScope}`;
  const profileIdentityEnabled = profileIdentityFlag === 'true';
  const previousAccountRef = useRef<string | null>(null);
  // The queue key is account-scoped and changes once the session user clears, so the unsent count is
  // read for the account whose session just ended. Read-only: the queue is never touched.
  const noteSessionEnded = useCallback((userId: string | null) => {
    if (!sessionExpiryUxEnabled || !userId || typeof window === 'undefined') return;
    let unsentCount = 0;
    try {
      unsentCount = loadSyncQueue<QueuedReview>(
        getDeviceStorage(),
        baseReviewSyncStorageKey + accountStorageScope(true, userId),
      ).length;
    } catch {
      unsentCount = 0;
    }
    setSessionEnded({ unsentCount });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const token = new URLSearchParams(window.location.search).get('purchase');
    if (!token) return;
    setPurchaseToken(token);
    // Strip the parameter so a refresh or a shared link does not re-open the result screen, and so
    // the transaction id stops travelling in the address bar once it has been read.
    const cleaned = new URL(window.location.href);
    cleaned.searchParams.delete('purchase');
    window.history.replaceState(null, '', `${cleaned.pathname}${cleaned.search}${cleaned.hash}`);
  }, []);

  // Words saved as a guest on the public dictionary site (learnboxapp.com) arrive here as a
  // `?savedWords=` link — localStorage never crosses origins, so this is the only way they travel.
  // Stashed in this app's own localStorage (not the URL) so the import still happens after the
  // learner finishes signing in, however many redirects that takes.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const raw = new URLSearchParams(window.location.search).get('savedWords');
    if (!raw) return;
    try {
      const pending = new Set(JSON.parse(localStorage.getItem(PENDING_SAVED_WORDS_KEY) || '[]'));
      for (const w of raw.split(',').filter(Boolean)) pending.add(w);
      localStorage.setItem(PENDING_SAVED_WORDS_KEY, JSON.stringify([...pending]));
    } catch {
      // No storage access: the words are lost, same as any other guest-only data.
    }
    const cleaned = new URL(window.location.href);
    cleaned.searchParams.delete('savedWords');
    window.history.replaceState(null, '', `${cleaned.pathname}${cleaned.search}${cleaned.hash}`);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !isServerOtp || !sessionUserId) return;
    let lemmas: string[] = [];
    try {
      lemmas = JSON.parse(localStorage.getItem(PENDING_SAVED_WORDS_KEY) || '[]');
    } catch {
      lemmas = [];
    }
    if (!lemmas.length) return;
    fetch('/api/learner/saved-words', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ lemmas }),
    })
      .then((r) => {
        if (r.ok) localStorage.removeItem(PENDING_SAVED_WORDS_KEY);
      })
      .catch(() => {
        // Left in place for a retry on the next time this effect runs.
      });
  }, [isServerOtp, sessionUserId]);

  useEffect(() => {
    if (!isServerOtp || previousAccountRef.current === sessionUserId) return;
    previousAccountRef.current = sessionUserId;
    // A cookie expiry or account switch must not retain the previous learner's
    // in-memory review, identity, metrics, or card session.
    setSessionItems(null);
    temporaryWindowRef.current = null;
    blockedContentIdsRef.current = new Set();
    serverStateReadGenerationRef.current += 1;
    setTemporaryAccessPaused(false);
    setTemporaryAccessVersion((version) => version + 1);
    setScreen('today');
    setServerFaces([]);
    setServerSnapshot(null);
    setServerStateOwner(null);
    setServerLastSyncedAt(null);
    setProfileIdentity({ status: 'unavailable' });
    setProfileCard(null);
    setPendingReviewCount(0);
    setPendingPersonalWordSyncCount(0);
  }, [isServerOtp, sessionUserId]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (onboarded && screen === 'profile' && learningGoalReturnTargetRef.current === 'profile') {
      profileGoalRowRef.current?.focus();
      learningGoalReturnTargetRef.current = null;
      return;
    }
    if (onboarded && screen === 'settings' && learningGoalReturnTargetRef.current === 'settings') {
      settingsGoalRowRef.current?.focus();
      learningGoalReturnTargetRef.current = null;
      return;
    }
    const activeElement = document.activeElement;
    if (activeElement && activeElement !== document.body && document.contains(activeElement))
      return;

    if (screen === 'card') {
      (flipped ? flipAgainRef : flipHintRef).current?.focus();
      return;
    }
    if (screen === 'complete') {
      completionHeadingRef.current?.focus();
      return;
    }
    if (screen === 'profile') {
      // Returning from Settings restores focus to the row that opened it.
      if (profileSettingsReturnRef.current) {
        profileSettingsRowRef.current?.focus();
        profileSettingsReturnRef.current = false;
        return;
      }
      profileHeadingRef.current?.focus();
      return;
    }
    if (screen === 'settings') {
      settingsHeadingRef.current?.focus();
      return;
    }
    if (screen === 'today') startReviewRef.current?.focus();
  }, [flipped, onboarded, screen, sessionIndex]);

  useEffect(() => {
    if (!authenticated || (isServerOtp && !sessionUserId) || typeof window === 'undefined') return;
    const storage = getDeviceStorage();
    setPendingReviewCount(loadSyncQueue<QueuedReview>(storage, reviewSyncStorageKey).length);
    const savedSession = loadReviewSession(storage, reviewSessionStorageKey);
    if (resumeByCardEnabled) {
      // The queue is authoritative only once the server state has loaded. Before that an empty queue
      // means "unknown": keep the record (never clear it) and re-run when the queue arrives.
      const decision = decideResume(
        savedSession,
        studyItems.map((item) => item.id),
        // Server-OTP: the queue exists only once the server read has landed. Device-local modes have a
        // static queue (nothing to wait for).
        !isServerOtp || serverSyncState === 'server-backed',
      );
      if (decision.action === 'wait') return;
      if (decision.action === 'resume') {
        setResumableSessionIndex(decision.index);
        return;
      }
      if (savedSession) clearReviewSession(storage, reviewSessionStorageKey);
      setResumableSessionIndex(null);
      return;
    }
    const resumeAt =
      savedSession && savedSession.nextCardIndex < studyItems.length
        ? savedSession.nextCardIndex
        : null;
    if (resumeAt !== null) {
      setResumableSessionIndex(resumeAt);
      return;
    }
    if (savedSession) clearReviewSession(storage, reviewSessionStorageKey);
    setResumableSessionIndex(null);
  }, [
    authenticated,
    isServerOtp,
    sessionUserId,
    studyItems.length,
    // Only the flag-on path reacts to the queue arriving; flag-off keeps the v1.2.1 dependency list.
    resumeByCardEnabled ? serverSyncState : null,
    reviewSyncStorageKey,
    reviewSessionStorageKey,
  ]);

  useEffect(() => {
    if (isServerOtp && (!authenticated || !sessionUserId)) return;
    const storage = getDeviceStorage();
    setPersonalWords(loadPersonalVocabulary(storage, personalVocabularyStorageKey));
    setPendingPersonalWordSyncCount(
      loadSyncQueue<QueuedPersonalVocabulary>(storage, personalVocabularySyncStorageKey).length,
    );
    setPersonalWordsLoadedKey(personalVocabularyStorageKey);
  }, [
    authenticated,
    isServerOtp,
    sessionUserId,
    personalVocabularyStorageKey,
    personalVocabularySyncStorageKey,
  ]);

  // Restore session from cookie on page load — prevents re-login on refresh
  useEffect(() => {
    if (authenticated || !isServerOtp || typeof window === 'undefined') {
      setAuthChecked(true);
      return;
    }
    let cancelled = false;
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data: { authenticated?: boolean; userId?: string }) => {
        if (cancelled) return;
        if (data.authenticated && typeof data.userId === 'string' && data.userId.length > 0) {
          setSessionUserId(data.userId);
          setAuthenticated(true);
        }
        setAuthChecked(true);
      })
      .catch(() => {
        if (!cancelled) setAuthChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // OTP success happens after the initial cookie check; bind device state only
  // after the newly issued server session identifies its account.
  useEffect(() => {
    if (!isServerOtp || !authenticated || sessionUserId) return;
    let cancelled = false;
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data: { authenticated?: boolean; userId?: string }) => {
        if (cancelled) return;
        if (data.authenticated && typeof data.userId === 'string' && data.userId.length > 0)
          setSessionUserId(data.userId);
        else setAuthenticated(false);
      })
      .catch(() => {
        if (!cancelled) setAuthenticated(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authenticated, isServerOtp, sessionUserId]);

  // Server-backed accounts: the database is the source of truth for today's count
  // and the streak (LB-B11). Local storage is consulted only when the server is
  // unreachable, and never as the origin of a number.
  const refreshServerSummary = useCallback(async () => {
    if (!isServerOtp || !authenticated || !sessionUserId) return;
    const expectedUserId = sessionUserId;
    const result = await fetchLearnerSummary();
    if (activeSessionSubjectRef.current !== expectedUserId) return;
    const now = new Date();
    if (result.status === 'ok') {
      setReviewedToday(result.summary.reviewedToday);
      setStreakDays(result.summary.streakDays);
      saveSummaryCache(
        getDeviceStorage(),
        summaryCacheStorageKey,
        result.summary,
        getLocalDateKey(now),
      );
      return;
    }
    if (result.status === 'unauthorized') {
      noteSessionEnded(expectedUserId);
      setAuthenticated(false);
      setSessionUserId(null);
      return;
    }
    const cached = loadSummaryCache(
      getDeviceStorage(),
      summaryCacheStorageKey,
      getLocalDateKey(now),
      getPreviousDateKey(now),
    );
    if (cached) {
      setReviewedToday(cached.reviewedToday);
      setStreakDays(cached.streakDays);
    }
  }, [authenticated, isServerOtp, sessionUserId, summaryCacheStorageKey, noteSessionEnded]);

  useEffect(() => {
    if (isServerOtp) {
      // Clear first: never render a previous account's or a stale value while the
      // authoritative answer is in flight.
      setReviewedToday(0);
      setStreakDays(0);
      void refreshServerSummary();
      return;
    }
    const progress = loadDailyReviewProgress(
      getDeviceStorage(),
      dailyReviewStorageKey,
      getLocalDateKey(),
    );
    setReviewedToday(progress?.reviewedCount ?? 0);
  }, [isServerOtp, refreshServerSummary, dailyReviewStorageKey]);

  useEffect(() => {
    if (isServerOtp) return;
    const now = new Date();
    setStreakDays(
      getCurrentStreakDays(
        loadLearningStreak(getDeviceStorage(), learningStreakStorageKey),
        getLocalDateKey(now),
        getPreviousDateKey(now),
      ),
    );
  }, [isServerOtp, learningStreakStorageKey]);

  useEffect(() => {
    if (isServerOtp && (!authenticated || !sessionUserId)) return;
    if (goalUxRemoved) {
      setOnboarded(true);
      setOnboardedKey(onboardingGoalStorageKey);
      return;
    }
    const storedGoal = readStoredLearningGoal(getDeviceStorage(), onboardingGoalStorageKey);
    setLearningGoal(storedGoal ?? 'life');
    setOnboarded(storedGoal !== null);
    setOnboardedKey(onboardingGoalStorageKey);
  }, [authenticated, isServerOtp, sessionUserId, onboardingGoalStorageKey]);

  useEffect(() => {
    setSoundEnabled(loadSoundPreference());
  }, []);

  useEffect(() => {
    if (personalWordsLoadedKey !== personalVocabularyStorageKey) return;
    savePersonalVocabulary(getDeviceStorage(), personalVocabularyStorageKey, personalWordsState);
  }, [personalWordsState, personalWordsLoadedKey, personalVocabularyStorageKey]);

  useEffect(() => {
    setStartMediaMode(
      resolveStartMediaMode({
        privateMediaFlag,
        authMode,
        hostname: hostname ?? window.location.hostname,
      }),
    );
  }, [authMode, hostname, privateMediaFlag]);

  useEffect(() => {
    gradeSubmissionRef.current = false;
    setIsRecordingGrade(false);
    cardShownAtRef.current = Date.now();
  }, [screen, sessionIndex]);

  const pauseTemporaryAccess = useCallback(() => {
    const window = temporaryWindowRef.current;
    if (!window) return;
    setTemporaryAccessPaused(true);
    setServerFaces((faces) => faces.filter((face) => !window.contentIds.has(face.id)));
  }, []);

  const applyServerStateResult = useCallback(
    async (
      result: Awaited<ReturnType<typeof fetchWebLearnerState>>,
      expectedUserId: string,
      generation: number,
    ) => {
      if (
        activeSessionSubjectRef.current !== expectedUserId ||
        generation !== serverStateReadGenerationRef.current
      )
        return;
      if (result.status === 'ok') {
        const requestStartedAt = performance.now();
        const requestStartedWallTime = Date.now();
        try {
          const response = await fetch('/api/learner/cards', {
            cache: 'no-store',
            headers: { 'x-learnbox-read-owner': expectedUserId },
          });
          if (
            activeSessionSubjectRef.current !== expectedUserId ||
            generation !== serverStateReadGenerationRef.current
          )
            return;
          if (response.status === 401) {
            setServerFaces([]);
            setServerSnapshot(null);
            setServerStateOwner(null);
            noteSessionEnded(expectedUserId);
            setAuthenticated(false);
            setSessionUserId(null);
            setServerSyncState('local-only');
            return;
          }
          if (!response.ok) throw new Error('cards unavailable');
          const body: unknown = await response.json();
          if (
            activeSessionSubjectRef.current !== expectedUserId ||
            generation !== serverStateReadGenerationRef.current
          )
            return;
          if (
            !body ||
            typeof body !== 'object' ||
            !('items' in body) ||
            !Array.isArray(body.items) ||
            !body.items.every(isStartSliceItem)
          )
            throw new Error('invalid card faces');
          const ids = new Set(body.items.map((item) => item.id));
          const hint = 'temporaryAccess' in body ? body.temporaryAccess : undefined;
          const nextWindow = readTemporaryContentWindow(
            hint,
            ids,
            requestStartedAt,
            requestStartedWallTime,
          );
          const blocked = new Set(blockedContentIdsRef.current);
          for (const id of temporaryWindowRef.current?.contentIds ?? []) {
            if (!ids.has(id)) blocked.add(id);
          }
          for (const id of ids) blocked.delete(id);
          blockedContentIdsRef.current = blocked;
          temporaryWindowRef.current = nextWindow;
          const expired = nextWindow !== null && temporaryContentRemainingMs(nextWindow) <= 0;
          setTemporaryAccessPaused(expired);
          setTemporaryAccessVersion((version) => version + 1);
          setServerFaces(
            expired ? body.items.filter((item) => !nextWindow.contentIds.has(item.id)) : body.items,
          );
        } catch {
          if (
            activeSessionSubjectRef.current !== expectedUserId ||
            generation !== serverStateReadGenerationRef.current
          )
            return;
          setServerFaces([]);
          setServerSnapshot(null);
          setServerStateOwner(null);
          setServerSyncState('error');
          return;
        }
        setServerSnapshot(result.snapshot);
        setServerStateOwner(expectedUserId);
        setServerLastSyncedAt(new Date().toISOString());
        setServerSyncState('server-backed');
        return;
      }
      setServerFaces([]);
      setServerSnapshot(null);
      setServerStateOwner(null);
      if (result.status === 'unauthorized') {
        noteSessionEnded(expectedUserId);
        setAuthenticated(false);
        setSessionUserId(null);
        setServerSyncState('local-only');
        return;
      }
      setServerSyncState(
        typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error',
      );
    },
    [noteSessionEnded],
  );

  const readServerState = useCallback(
    async (expectedUserId: string) => {
      if (activeSessionSubjectRef.current !== expectedUserId) return;
      const generation = ++serverStateReadGenerationRef.current;
      setServerSyncState('loading');
      const result = await fetchWebLearnerState(fetch, expectedUserId);
      await applyServerStateResult(result, expectedUserId, generation);
    },
    [applyServerStateResult],
  );

  useEffect(() => {
    if (!authenticated || !isServerOtp || !sessionUserId || typeof window === 'undefined') return;
    const goOffline = () => {
      setServerSyncState('offline');
    };
    const goOnline = () => {
      void readServerState(sessionUserId);
    };
    void readServerState(sessionUserId);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      serverStateReadGenerationRef.current += 1;
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, [authenticated, isServerOtp, sessionUserId, readServerState]);

  const retryServerStateRead = useCallback(() => {
    if (!authenticated || !isServerOtp || !sessionUserId || typeof window === 'undefined') return;
    void readServerState(sessionUserId);
  }, [authenticated, isServerOtp, sessionUserId, readServerState]);

  // Only subscription-aware responses create this lifecycle. Legacy/free-only clients do not poll.
  useEffect(() => {
    if (!authenticated || !isServerOtp || !temporaryWindowRef.current) return;
    let timer: ReturnType<typeof setTimeout>;
    const expire = () => {
      const remaining = temporaryWindowRef.current
        ? temporaryContentRemainingMs(temporaryWindowRef.current)
        : Infinity;
      if (remaining > 0) {
        timer = setTimeout(expire, Math.min(remaining, 2_147_483_647));
        return;
      }
      pauseTemporaryAccess();
      retryServerStateRead();
    };
    timer = setTimeout(
      expire,
      Math.max(0, Math.min(temporaryContentRemainingMs(temporaryWindowRef.current), 2_147_483_647)),
    );
    const refresh = () => {
      if (
        temporaryWindowRef.current !== null &&
        temporaryContentRemainingMs(temporaryWindowRef.current) <= 0
      )
        pauseTemporaryAccess();
      retryServerStateRead();
    };
    const visible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) refresh();
    }, 60_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', visible);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [
    authenticated,
    isServerOtp,
    temporaryAccessVersion,
    pauseTemporaryAccess,
    retryServerStateRead,
  ]);

  const contentAccessUnavailable = (id: string) =>
    blockedContentIdsRef.current.has(id) ||
    (temporaryWindowRef.current?.contentIds.has(id) === true &&
      (temporaryAccessPaused || temporaryContentRemainingMs(temporaryWindowRef.current) <= 0));
  const ensureContentAccess = (id: string) => {
    if (!contentAccessUnavailable(id)) return true;
    pauseTemporaryAccess();
    retryServerStateRead();
    return false;
  };

  const flushServerReviewQueue = useCallback(() => {
    if (!authenticated || !isServerOtp || !sessionUserId || typeof window === 'undefined') return;
    if (reviewFlushInFlightRef.current) {
      reviewFlushQueuedRef.current = true;
      return;
    }
    reviewFlushInFlightRef.current = true;
    void flushWebReviewQueue({
      binaryWire: binaryReviewUiEnabled,
      storage: getDeviceStorage(),
      key: reviewSyncStorageKey,
      ownerId: sessionUserId,
      ...(queueQuarantineEnabled ? { quarantineKey: quarantineKeyFor(reviewSyncStorageKey) } : {}),
    })
      .then(
        (result) => {
          if (activeSessionSubjectRef.current !== sessionUserId) return;
          setPendingReviewCount(result.pendingCount);
          if (result.sessionEnded && sessionExpiryUxEnabled) {
            noteSessionEnded(sessionUserId);
            setAuthenticated(false);
            setSessionUserId(null);
            return;
          }
          // Deterministic refusal (422) is terminal until an operator fixes the server; a transient
          // failure is not. Only the former suppresses the "will be synced" reassurance.
          setReviewSyncBlocked(result.syncBlocked === true);
          if (result.acknowledged) {
            retryServerStateRead();
            void refreshServerSummary();
          }
        },
        () => undefined,
      )
      .finally(() => {
        reviewFlushInFlightRef.current = false;
        if (reviewFlushQueuedRef.current) {
          reviewFlushQueuedRef.current = false;
          requestServerReviewFlushRef.current();
        }
      });
  }, [
    authenticated,
    isServerOtp,
    sessionUserId,
    reviewSyncStorageKey,
    retryServerStateRead,
    refreshServerSummary,
    noteSessionEnded,
  ]);

  requestServerReviewFlushRef.current = flushServerReviewQueue;

  useEffect(() => {
    if (!authenticated || !isServerOtp || typeof window === 'undefined') return;
    const flush = () => flushServerReviewQueue();
    flush();
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, [authenticated, isServerOtp, flushServerReviewQueue]);

  const readProfileIdentity = useCallback(() => {
    const generation = ++profileIdentityReadGenerationRef.current;
    if (
      !profileIdentityEnabled ||
      !authenticated ||
      !isServerOtp ||
      typeof navigator === 'undefined' ||
      navigator.onLine === false
    ) {
      setProfileIdentity({ status: 'unavailable' });
      return;
    }
    setProfileIdentity({ status: 'loading' });
    void fetchWebLearnerProfile()
      .then((result) => {
        if (generation !== profileIdentityReadGenerationRef.current) return;
        setProfileIdentity(
          result.status === 'ok'
            ? result
            : result.status === 'unavailable'
              ? { status: 'error' }
              : { status: 'unavailable' },
        );
      })
      .catch(() => {
        if (generation === profileIdentityReadGenerationRef.current)
          setProfileIdentity({ status: 'error' });
      });
  }, [authenticated, isServerOtp, profileIdentityEnabled]);

  useEffect(() => {
    if (screen !== 'profile') {
      profileIdentityReadGenerationRef.current += 1;
      return;
    }
    readProfileIdentity();
    const goOffline = () => {
      profileIdentityReadGenerationRef.current += 1;
      setProfileIdentity({ status: 'unavailable' });
    };
    const goOnline = () => readProfileIdentity();
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      profileIdentityReadGenerationRef.current += 1;
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, [screen, readProfileIdentity]);

  // Home header: greeting name and avatar come from the authenticated server profile only
  // (never localStorage), and only when the profile-identity flag is on.
  useEffect(() => {
    if (!profileIdentityEnabled || !authenticated || !isServerOtp || !sessionUserId) {
      setProfileCard(null);
      return;
    }
    const expectedUserId = sessionUserId;
    let cancelled = false;
    void fetch('/api/learner/profile/details', { cache: 'no-store', credentials: 'same-origin' })
      .then(async (response) => {
        if (!response.ok) return;
        const body = (await response.json()) as {
          profile?: { firstName?: unknown; avatarId?: unknown };
        };
        if (cancelled || activeSessionSubjectRef.current !== expectedUserId) return;
        setProfileCard({
          firstName: typeof body.profile?.firstName === 'string' ? body.profile.firstName : null,
          avatarId: typeof body.profile?.avatarId === 'string' ? body.profile.avatarId : null,
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [authenticated, isServerOtp, profileIdentityEnabled, sessionUserId]);

  // First-login product tour: fetched once per authenticated server-otp session so a closed
  // mid-way tour resumes at the saved slide instead of restarting.
  useEffect(() => {
    if (!authenticated || !isServerOtp || !sessionUserId) {
      setTourState(null);
      return;
    }
    const expectedUserId = sessionUserId;
    let cancelled = false;
    void fetch('/api/learner/onboarding-tour', { cache: 'no-store', credentials: 'same-origin' })
      .then(async (response) => {
        if (!response.ok) return;
        const body = (await response.json()) as { seen?: unknown; slide?: unknown };
        if (cancelled || activeSessionSubjectRef.current !== expectedUserId) return;
        setTourState({
          seen: body.seen === true,
          slide: Number.isInteger(body.slide) ? (body.slide as number) : 0,
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [authenticated, isServerOtp, sessionUserId]);

  // LearnBox League: read on entering Today/League/Profile so XP reflects the reviews just made.
  // `{ enabled: false }` (outside the LEARNBOX_LEAGUE_ENABLED rollout) keeps the app exactly as before.
  const leagueScreenActive = screen === 'today' || screen === 'league' || screen === 'profile';
  useEffect(() => {
    if (!authenticated || !isServerOtp || !sessionUserId) {
      setLeague(null);
      setLeagueNavEnabled(false);
      return;
    }
    if (!leagueScreenActive) return;
    const expectedUserId = sessionUserId;
    let cancelled = false;
    setLeagueLoading(true);
    void fetch('/api/learner/league', { cache: 'no-store', credentials: 'same-origin' })
      .then(async (response) => {
        if (!response.ok) return;
        const body: unknown = await response.json();
        if (cancelled || activeSessionSubjectRef.current !== expectedUserId) return;
        const enabled = (body as { enabled?: unknown } | null)?.enabled === true;
        setLeagueNavEnabled(enabled);
        setLeague(enabled ? parseLeague(body) : null);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLeagueLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authenticated, isServerOtp, sessionUserId, screen, leagueScreenActive, leagueReadNonce]);

  // No optimistic rank: read only after the final review has reached the server. An offline or
  // rejected review keeps the celebration, but suppresses both server-dependent cards.
  useEffect(() => {
    setCompletionSecondary(null);
    if (
      screen !== 'complete' ||
      !authenticated ||
      !isServerOtp ||
      !sessionUserId ||
      pendingReviewCount !== 0 ||
      reviewSyncBlocked
    )
      return;
    let cancelled = false;
    const expectedUserId = sessionUserId;
    void (async () => {
      let freshLeague: LeagueData | null = null;
      try {
        const response = await fetch('/api/learner/league', {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        if (response.ok) freshLeague = parseLeague(await response.json());
      } catch {
        /* No stale league card on read failure. */
      }
      if (cancelled || activeSessionSubjectRef.current !== expectedUserId) return;
      setLeague(freshLeague);
      setCompletionSecondary(
        freshLeague && freshLeague.league.state !== 'opted_out'
          ? { kind: 'league', data: freshLeague }
          : null,
      );
      try {
        const response = await fetch('/api/learner/completion-offer', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'claim' }),
        });
        if (!response.ok) return;
        const result: unknown = await response.json();
        if (!result || typeof result !== 'object') return;
        const offer = result as { offered?: unknown; checkoutUrl?: unknown };
        if (
          !cancelled &&
          activeSessionSubjectRef.current === expectedUserId &&
          offer.offered === true &&
          offer.checkoutUrl === 'https://checkout.learnboxapp.com/checkout'
        )
          setCompletionSecondary({ kind: 'offer', checkoutUrl: offer.checkoutUrl });
      } catch {
        /* The league card remains; a failed commercial call is invisible. */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [screen, authenticated, isServerOtp, sessionUserId, pendingReviewCount, reviewSyncBlocked]);

  useEffect(() => {
    if (screen === 'league' && !leagueNavEnabled) setScreen('today');
  }, [screen, leagueNavEnabled]);

  const toggleLeagueOptOut = (optOut: boolean) => {
    setLeagueOptOutBusy(true);
    void fetch('/api/learner/league', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ optOut }),
    })
      .catch(() => undefined)
      .finally(() => {
        setLeagueOptOutBusy(false);
        setLeagueReadNonce((n) => n + 1);
      });
  };

  /** Records where to resume. With the flag on it also stores the card's identity. */
  const persistResumePoint = (nextIndex: number) => {
    const nextCardId = studyItems[nextIndex]?.id;
    saveReviewSession(
      getDeviceStorage(),
      reviewSessionStorageKey,
      resumeByCardEnabled && nextCardId
        ? { nextCardIndex: nextIndex, nextCardId }
        : { nextCardIndex: nextIndex },
    );
  };
  const begin = () => {
    const itemsForSession = studyItems;
    const nextIndex = resumableSessionIndex ?? 0;
    if (!itemsForSession[nextIndex] || !ensureContentAccess(itemsForSession[nextIndex].id)) return;
    setSessionItems(itemsForSession);
    setScreen('card');
    setFlipped(false);
    setGrade(null);
    setSessionIndex(nextIndex);
    persistResumePoint(nextIndex);
    setResumableSessionIndex(nextIndex);
  };
  const completeOnboarding = () => {
    getDeviceStorage().setItem(onboardingGoalStorageKey, learningGoal);
    setOnboarded(true);
  };
  const editLearningGoal = () => {
    if (screen === 'profile' || screen === 'settings') learningGoalReturnTargetRef.current = screen;
    setOnboarded(false);
  };
  const openSettings = () => {
    profileSettingsReturnRef.current = true;
    setScreen('settings');
  };
  const closeSettings = () => setScreen('profile');

  /**
   * LB-B04 account deletion.
   *
   * Sends the deletion request and translates the HTTP outcome into the panel's result type. The
   * request id makes a retry after a dropped connection idempotent rather than a second deletion.
   */
  const requestAccountDeletion = useCallback(
    async (input: { confirmPhone: string; requestId: string }): Promise<AccountDeletionResult> => {
      let response: Response;
      try {
        response = await fetch('/api/learner/account', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(input),
        });
      } catch {
        return { status: 'unavailable' };
      }
      return accountDeletionResultFromResponse(response);
    },
    [],
  );

  /**
   * Leave this device with no trace of the previous learner, then reload into the
   * signed-out experience.
   *
   * Shared by account deletion and sign-out (LB-B27): in both cases the server
   * session is over and the next person using the device must not see the previous
   * learner's goal, streak or queued review work. Only the device copy is cleared —
   * for a sign-out the learner's data stays intact on the server.
   */
  const clearDeviceLearnerState = useCallback(() => {
    try {
      const storage = window.localStorage;
      for (let index = storage.length - 1; index >= 0; index -= 1) {
        const key = storage.key(index);
        if (key && key.startsWith('learnbox:')) storage.removeItem(key);
      }
    } catch {
      // A browser that denies storage access has nothing device-local to clear.
    }
    window.location.replace('/');
  }, []);

  /**
   * Safe logout (LB-B35 CP4): try to send every unsent answer while the session is still valid and
   * report how many remain. Quarantined answers count too — they are also unsent learner data.
   */
  const flushUnsentBeforeLogout = useCallback(async (): Promise<number> => {
    if (typeof window === 'undefined') return 0;
    const storage = getDeviceStorage();
    if (sessionUserId) {
      await flushWebReviewQueue({
        binaryWire: binaryReviewUiEnabled,
        storage,
        key: reviewSyncStorageKey,
        ownerId: sessionUserId,
        quarantineKey: quarantineKeyFor(reviewSyncStorageKey),
        // Logging out is an explicit "send now": ignore the retry back-off for this one attempt.
        now: new Date(Date.now() + 24 * 3_600_000),
      }).catch(() => undefined);
    }
    return (
      loadSyncQueueResilient<QueuedReview>(
        storage,
        reviewSyncStorageKey,
        quarantineKeyFor(reviewSyncStorageKey),
      ).length + quarantineCount(storage, quarantineKeyFor(reviewSyncStorageKey))
    );
  }, [sessionUserId, reviewSyncStorageKey]);

  /**
   * Ends the server session (LB-B27). Returns false when the server did not
   * confirm, so the UI can keep the learner signed in rather than faking a
   * sign-out while the session is still live server-side.
   */
  const handleLogout = useCallback(async (): Promise<boolean> => {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
      });
      return response.status === 204;
    } catch {
      return false;
    }
  }, []);

  const handleToggleSound = useCallback(
    async (enabled: boolean): Promise<SoundPreferenceDurability> => {
      setSoundEnabled(enabled);
      return saveSoundPreference(enabled);
    },
    [],
  );
  const queuePersonalVocabularySync = (entry: PersonalVocabularyEntry) => {
    if (typeof window === 'undefined') return;
    const storage = getDeviceStorage();
    const queue = loadSyncQueue<QueuedPersonalVocabulary>(
      storage,
      personalVocabularySyncStorageKey,
    );
    const clientEventId =
      window.crypto?.randomUUID?.() ??
      `personal-word-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const nextQueue: PendingSyncEvent<QueuedPersonalVocabulary>[] = [
      ...queue,
      {
        clientEventId,
        payload: { ...entry, savedAt: new Date().toISOString() },
        attempts: 0,
        nextAttemptAt: new Date(),
      },
    ];
    saveSyncQueue(storage, personalVocabularySyncStorageKey, nextQueue);
    setPendingPersonalWordSyncCount(nextQueue.length);
  };
  const recordAnswer = (answer: { grade: Grade; response?: BinaryResponse }) => {
    const item = studyItems[sessionIndex];
    if (!item || !ensureContentAccess(item.id)) return;
    const nextGrade = answer.grade;
    if (gradeSubmissionRef.current) return;
    gradeSubmissionRef.current = true;
    setIsRecordingGrade(true);
    if (typeof window !== 'undefined') {
      const storage = getDeviceStorage();
      const queue = loadSyncQueue<QueuedReview>(storage, reviewSyncStorageKey);
      const clientEventId =
        window.crypto?.randomUUID?.() ??
        `review-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      // ponytail: clamp to a plausible single-card ceiling (10 min) so a backgrounded/idle tab
      // can't inflate the learner's reported study time; a real session time budget belongs with
      // Page Visibility tracking if idle inflation ever shows up as a complaint.
      const durationMs = Math.min(10 * 60_000, Math.max(0, Date.now() - cardShownAtRef.current));
      const nextQueue: PendingSyncEvent<QueuedReview>[] = [
        ...queue,
        {
          clientEventId,
          payload: {
            // The review API accepts the immutable public contentId, not the DB UUID.
            cardId: studyItems[sessionIndex].id,
            grade: nextGrade,
            ...(answer.response ? { response: answer.response } : {}),
            reviewedAt: new Date().toISOString(),
            durationMs,
          },
          attempts: 0,
          nextAttemptAt: new Date(),
        },
      ];
      saveSyncQueue(storage, reviewSyncStorageKey, nextQueue);
      setPendingReviewCount(nextQueue.length);
      if (isServerOtp) flushServerReviewQueue();
    }
    setGrade(nextGrade);
    setBinaryAnswer(answer.response ?? null);
    setReviewedToday((count) => {
      const reviewedCount = count + 1;
      // Server accounts show an optimistic count only; the authoritative value
      // arrives from /api/learner/summary once the review is acknowledged.
      if (!isServerOtp) {
        saveDailyReviewProgress(getDeviceStorage(), dailyReviewStorageKey, {
          dateKey: getLocalDateKey(),
          reviewedCount,
        });
      }
      return reviewedCount;
    });
    setStreakDays((current) => {
      if (isServerOtp) return Math.max(current, 1);
      const now = new Date();
      return recordLearningStreak(
        getDeviceStorage(),
        learningStreakStorageKey,
        getLocalDateKey(now),
        getPreviousDateKey(now),
      ).days;
    });

    if (sessionIndex < studyItems.length - 1) {
      const nextIndex = sessionIndex + 1;
      persistResumePoint(nextIndex);
      setResumableSessionIndex(nextIndex);
      setSessionIndex(nextIndex);
      setFlipped(false);
      return;
    }

    if (soundEnabled) primeCompletionSound();
    clearReviewSession(getDeviceStorage(), reviewSessionStorageKey);
    setSessionItems(null);
    setResumableSessionIndex(null);
    setScreen('complete');
  };
  const addPersonalWord = () => {
    if (!newGerman.trim() || !newPersian.trim()) return;
    if (hasPersonalVocabularyDuplicate(searchableWords, newGerman)) {
      setPersonalWordNotice('این واژه از قبل در فهرست تو هست.');
      return;
    }
    const limit = evaluatePersonalWordLimit(personalWords.length, personalWordLimit);
    if (!limit.canAdd) {
      setPersonalWordNotice(
        `فعلاً تا ${personalWordLimit} واژهٔ شخصی می‌توانی اضافه کنی. واژه‌های فعلی‌ات همیشه برای مرور در دسترس‌اند.`,
      );
      return;
    }
    const entry = { german: newGerman.trim(), persian: newPersian.trim(), progress: 0 };
    setPersonalWords((words) => [entry, ...words]);
    queuePersonalVocabularySync(entry);
    setNewGerman('');
    setNewPersian('');
    setAddingWord(false);
    setPersonalWordNotice('');
  };

  const canonicalStartWords = (
    authMode === 'server-otp'
      ? serverFaces
      : process.env.NODE_ENV === 'test'
        ? (testStudyItems ?? [])
        : []
  ).map((item) => ({
    german: item.article ? `${item.article} ${item.german}` : item.german,
    persian: item.persian,
    progress: 0,
  }));
  const searchableWords = [...personalWords, ...canonicalStartWords];

  if (!inviteAccepted) {
    return <InviteGate mode={inviteGateMode} onInviteAccepted={() => setInviteAccepted(true)} />;
  }

  if (!authenticated && !authChecked) {
    // Still checking session cookie — show nothing (prevents flash of login screen)
    return null;
  }

  if (!authenticated) {
    return (
      <AuthGate
        mode={authMode}
        sessionEnded={sessionEnded}
        onAuthenticated={() => {
          setSessionEnded(null);
          setAuthenticated(true);
        }}
      />
    );
  }
  if (isServerOtp && (!sessionUserId || onboardedKey !== onboardingGoalStorageKey)) {
    return null;
  }

  // First-login product tour: once per account, resumes at the saved slide if closed mid-way.
  // It precedes the existing goal setup so it appears immediately after successful OTP sign-in.
  if (isServerOtp && tourState && !tourState.seen) {
    return (
      <OnboardingTour
        initialSlide={tourState.slide}
        onDone={() => setTourState({ seen: true, slide: 4 })}
      />
    );
  }

  if (!onboarded) {
    return (
      <OnboardingGoal
        selectedGoal={learningGoal}
        onSelectGoal={setLearningGoal}
        onContinue={completeOnboarding}
      />
    );
  }

  if (screen === 'progress') {
    return (
      <ProgressScreen
        onStartReview={begin}
        onNavigate={(destination) => setScreen(destination)}
        reviewedToday={reviewedToday}
        streakDays={streakDays}
        pendingReviewCount={pendingReviewCount}
      />
    );
  }

  // Takes precedence over the normal screen switch: a learner returning from the gateway must see
  // the outcome of their payment before anything else, whichever screen they left from.
  if (purchaseToken) {
    return (
      <PaymentResultScreen
        purchaseToken={purchaseToken}
        onDone={() => {
          setPurchaseToken(null);
          retryServerStateRead();
          setScreen('today');
        }}
        onRetry={() => {
          setPurchaseToken(null);
          setScreen('store');
        }}
      />
    );
  }

  if (screen === 'store') {
    return (
      <StoreScreen
        focusPackId={slidePackId}
        onNavigate={(destination) => {
          setSlidePackId(null);
          setScreen(destination);
          // A purchase or free activation in the Store changes which cards this learner may read;
          // the faces/state loaded at sign-in are stale until re-read.
          retryServerStateRead();
        }}
      />
    );
  }

  if (screen === 'words') {
    const normalizedQuery = wordQuery.toLocaleLowerCase();
    const matchesQuery = (word: { german: string; persian: string }) =>
      `${word.german} ${word.persian}`.toLocaleLowerCase().includes(normalizedQuery);
    const visibleCanonicalWords =
      wordSourceFilter === 'personal' ? [] : canonicalStartWords.filter(matchesQuery);
    const visiblePersonalWords =
      wordSourceFilter === 'official' ? [] : personalWords.filter(matchesQuery);
    const visibleWordCount = visibleCanonicalWords.length + visiblePersonalWords.length;
    const showCanonicalSection =
      wordSourceFilter !== 'personal' && (visibleCanonicalWords.length > 0 || !wordQuery);
    const showPersonalSection =
      wordSourceFilter !== 'official' && (visiblePersonalWords.length > 0 || !wordQuery);
    return (
      <main className="app-shell words-shell" data-testid="learnbox-words">
        <header className="progress-brand">
          <span className="brand">LearnBox</span>
        </header>
        <section className="words-list" aria-labelledby="words-title">
          <h1 id="words-title">واژه‌های من</h1>
          <p className="words-count">
            {personalWords.length} از {personalWordLimit} واژهٔ شخصی
          </p>
          {pendingPersonalWordSyncCount ? (
            <p className="sync-status" role="status">
              {pendingPersonalWordSyncCount} واژه برای همگام‌سازی امن آماده است.
            </p>
          ) : null}
          <button
            className="add-word-button"
            type="button"
            onClick={() => setAddingWord((open) => !open)}
          >
            {addingWord ? 'بستن' : 'افزودن واژه'}
          </button>
          {addingWord ? (
            <form
              className="add-word-form"
              onSubmit={(event) => {
                event.preventDefault();
                addPersonalWord();
              }}
            >
              <label>
                <span>واژهٔ آلمانی</span>
                <input
                  value={newGerman}
                  onChange={(event) => setNewGerman(event.target.value)}
                  dir="ltr"
                />
              </label>
              <label>
                <span>معنی فارسی</span>
                <input value={newPersian} onChange={(event) => setNewPersian(event.target.value)} />
              </label>
              <button className="primary-button" type="submit">
                ذخیره در واژه‌های من
              </button>
              {personalWordNotice ? <p role="status">{personalWordNotice}</p> : null}
            </form>
          ) : null}
          <label className="word-search">
            <span className="sr-only">جست‌وجوی واژه</span>
            <input
              ref={wordSearchInputRef}
              value={wordQuery}
              onChange={(event) => setWordQuery(event.target.value)}
              placeholder="جست‌وجوی واژه"
            />
            <span aria-hidden="true">⌕</span>
          </label>
          <div className="word-source-filters" role="group" aria-label="فیلتر منبع واژه">
            {(
              [
                ['all', 'همه'],
                ['official', 'رسمی'],
                ['personal', 'شخصی'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                className="word-source-filter"
                type="button"
                aria-pressed={wordSourceFilter === value}
                onClick={() => setWordSourceFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <DictionarySection
            query={wordQuery}
            ownedGerman={
              new Set(
                [...canonicalStartWords, ...personalWords].map((word) =>
                  word.german.toLocaleLowerCase(),
                ),
              )
            }
          />
          <p className="words-count">{visibleWordCount} واژه برای مرور</p>
          {visibleWordCount === 0 && wordQuery ? (
            <div className="words-empty-result">
              <p role="status">واژه‌ای مطابق این جست‌وجو پیدا نشد.</p>
              <button
                className="word-search-clear"
                type="button"
                onClick={() => {
                  setWordQuery('');
                  wordSearchInputRef.current?.focus();
                }}
              >
                پاک کردن جست‌وجو
              </button>
            </div>
          ) : null}
          {showCanonicalSection ? (
            <>
              <h2 className="words-section-title">واژه‌های رسمی</h2>
              <div className="word-rows">
                {visibleCanonicalWords.map((word) => (
                  <button className="word-row" key={word.german} type="button" onClick={begin}>
                    <span className="word-meaning">{word.persian}</span>
                    <strong lang="de" dir="ltr">
                      {word.german}
                    </strong>
                    <span className="word-source">رسمی</span>
                  </button>
                ))}
              </div>
            </>
          ) : null}
          {showPersonalSection ? (
            <>
              <h2 className="words-section-title">واژه‌های شخصی</h2>
              {visiblePersonalWords.length ? (
                <div className="word-rows">
                  {visiblePersonalWords.map((word) => (
                    <button className="word-row" key={word.german} type="button" onClick={begin}>
                      <span className="word-meaning">{word.persian}</span>
                      <strong lang="de" dir="ltr">
                        {word.german}
                      </strong>
                      <span className="word-source">شخصی</span>
                    </button>
                  ))}
                </div>
              ) : !wordQuery ? (
                <p className="words-empty-result" role="status">
                  هنوز واژهٔ شخصی اضافه نکرده‌ای.
                </p>
              ) : null}
            </>
          ) : null}
        </section>
        <LearnerNav current="words" onNavigate={(destination) => setScreen(destination)} />
      </main>
    );
  }

  if (screen === 'league' && leagueNavEnabled) {
    return (
      <LeagueScreen
        data={league}
        loading={leagueLoading}
        onRetry={() => setLeagueReadNonce((n) => n + 1)}
        onNavigate={(destination) => setScreen(destination)}
      />
    );
  }

  if (screen === 'profile') {
    return (
      <ProfileScreen
        leagueCard={
          leagueNavEnabled && league ? (
            <LeagueProfileCard
              data={league}
              busy={leagueOptOutBusy}
              onToggleOptOut={toggleLeagueOptOut}
            />
          ) : null
        }
        goal={goalUxRemoved ? undefined : learningGoal}
        pendingReviewCount={pendingReviewCount}
        // Server sync runs exactly when the session is a real server-backed OTP session.
        syncsToServer={authenticated && isServerOtp}
        identity={profileIdentity}
        onRetryIdentity={readProfileIdentity}
        onProfileDetails={(details) =>
          setProfileCard({ firstName: details.firstName, avatarId: details.avatarId })
        }
        headingRef={profileHeadingRef}
        goalRowRef={profileGoalRowRef}
        settingsRowRef={profileSettingsRowRef}
        onChooseGoal={goalUxRemoved ? undefined : editLearningGoal}
        supportTicketsAvailable={authenticated && isServerOtp && supportTicketsEnabled}
        onNavigate={(destination) => setScreen(destination)}
        onOpenSettings={openSettings}
      />
    );
  }

  if (screen === 'support' && authenticated && isServerOtp && supportTicketsEnabled) {
    return (
      <SupportTicketsScreen onBack={() => setScreen('profile')} onDone={() => setScreen('today')} />
    );
  }

  if (screen === 'settings') {
    return (
      <SettingsScreen
        goal={goalUxRemoved ? undefined : learningGoal}
        headingRef={settingsHeadingRef}
        goalRowRef={settingsGoalRowRef}
        soundEnabled={soundEnabled}
        onBack={closeSettings}
        onChooseGoal={goalUxRemoved ? undefined : editLearningGoal}
        onToggleSound={handleToggleSound}
        remindersAvailable={authenticated && isServerOtp}
        learningPreferencesAvailable={authenticated && isServerOtp}
        vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY}
        onDeleteAccount={requestAccountDeletion}
        onAccountDeleted={clearDeviceLearnerState}
        onLogout={handleLogout}
        onLoggedOut={clearDeviceLearnerState}
        onFlushUnsent={queueQuarantineEnabled ? flushUnsentBeforeLogout : undefined}
      />
    );
  }

  if (screen === 'complete') {
    const response = binaryAnswer
      ? binaryAnswers.find((item) => item.id === binaryAnswer)
      : grades.find((item) => item.id === grade);
    return (
      <CompletionScreen
        detail={response?.detail}
        secondary={completionSecondary}
        soundEnabled={soundEnabled}
        headingRef={completionHeadingRef}
        pendingReviewCount={pendingReviewCount}
        reviewSyncBlocked={reviewSyncBlocked}
        onToday={() => setScreen('today')}
        onLeague={() => setScreen('league')}
        onDismissOffer={() => {
          setCompletionSecondary(
            league && league.league.state !== 'opted_out' ? { kind: 'league', data: league } : null,
          );
          void fetch('/api/learner/completion-offer', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action: 'dismiss' }),
          }).catch(() => undefined);
        }}
      />
    );
  }

  if (screen === 'card') {
    const currentItem = studyItems[sessionIndex];
    if (currentItem && contentAccessUnavailable(currentItem.id)) {
      return (
        <main className="app-shell card-screen" data-testid="learnbox-app">
          <section className="section-card" aria-label="بررسی دسترسی اشتراک">
            <h1>دسترسی این کارت نیاز به بررسی دارد</h1>
            <p role="status">
              برای ادامه، اعتبار دسترسی را از سرور بررسی کن. پیشرفت و پاسخ‌های ذخیره‌شدهٔ قبلی
              محفوظ‌اند.
            </p>
            <button className="primary-button" onClick={retryServerStateRead}>
              بررسی دوبارهٔ دسترسی
            </button>
            <button
              className="text-button"
              style={{ minHeight: 44 }}
              onClick={() => {
                setSessionItems(null);
                setScreen('today');
              }}
            >
              بازگشت به امروز
            </button>
          </section>
        </main>
      );
    }
    const mediaSources = buildStartMediaSources(currentItem.id, startMediaMode);
    const completedCount = sessionIndex;
    const remainingCount = studyItems.length - completedCount;
    return (
      <main className="app-shell card-screen" data-testid="learnbox-app">
        <header className="session-header">
          <button className="text-button" onClick={() => setScreen('today')}>
            خروج از جلسه
          </button>
          <span>
            {sessionIndex + 1} از {studyItems.length}
          </span>
        </header>
        <div className="session-track" aria-label="پیشرفت جلسه">
          <span style={{ width: `${(completedCount / studyItems.length) * 100}%` }} />
        </div>
        <p className="session-remaining">{remainingCount} کارت برای تمرین امروز مانده است.</p>
        <div
          className="flip-container"
          role="button"
          tabIndex={0}
          aria-label={
            flipped
              ? `${currentItem.german}؛ ${currentItem.persian}. برای برگشتن به روی کارت، فعال کن`
              : `${currentItem.german}. برای دیدن معنی، فعال کن`
          }
          onClick={() => {
            if (ensureContentAccess(currentItem.id)) setFlipped(!flipped);
          }}
          onKeyDown={(event) => {
            // Only the card itself: Enter/Space inside the nested pronunciation buttons must not flip it.
            if (event.target !== event.currentTarget) return;
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            if (event.repeat || !ensureContentAccess(currentItem.id)) return;
            setFlipped((value) => !value);
          }}
        >
          <div className={`flip-inner${flipped ? ' flipped' : ''}`} style={{ minHeight: '340px' }}>
            <div className="card-face card-front">
              <StartMediaVisual contentId={currentItem.id} mode={startMediaMode} />
              <div className="card-front-body">
                <div className="card-tap-hint">👆 برای دیدن معنی لمس کن</div>
                {currentItem.article && (
                  <div className={`card-article-badge art-${currentItem.article}`}>
                    {currentItem.article}
                  </div>
                )}
                <div className="card-word-de" lang="de" dir="ltr">
                  {currentItem.german}
                </div>
                <div className="card-badges">
                  <span className={`card-cefr cefr-${currentItem.cefr?.toLowerCase()}`}>
                    {currentItem.cefr}
                  </span>
                  <span className="card-pos">{currentItem.partOfSpeech}</span>
                </div>
                <div className="card-ipa-row" onClick={(e) => e.stopPropagation()}>
                  <span className="card-ipa" dir="ltr">
                    {currentItem.ipa}
                  </span>
                  <PronunciationButton
                    text={currentItem.german}
                    src={mediaSources.wordAudio}
                    soundEnabled={soundEnabled}
                  />
                </div>
                {currentItem.topicTags?.length > 0 && (
                  <div className="card-tags">
                    {currentItem.topicTags.map((t) => (
                      <span key={t} className="card-tag">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="card-face card-back">
              <div className="card-back-body">
                <div className="card-fa-meanings">{currentItem.persian}</div>
                <div className="card-fa-sep" />
                <div className="card-example-block">
                  <div className="card-ex-de" lang="de" dir="ltr">
                    {currentItem.exampleGerman}
                  </div>
                  <div className="card-ex-fa">{currentItem.examplePersian}</div>
                  <div className="card-ex-audio" onClick={(e) => e.stopPropagation()}>
                    <PronunciationButton
                      text={currentItem.exampleGerman}
                      src={mediaSources.sentenceAudio}
                      soundEnabled={soundEnabled}
                    />
                    <span style={{ fontSize: '10px', color: 'var(--muted)' }}>شنیدن جمله</span>
                  </div>
                </div>
                {currentItem.grammarNote && (
                  <div className="card-grammar-box">
                    <div className="card-grammar-icon">💡</div>
                    <div className="card-grammar-text">{currentItem.grammarNote}</div>
                  </div>
                )}
                {currentItem.inflection && (
                  <div className="card-inflection-box">
                    <div className="card-inflection-label">صرف</div>
                    <div className="card-inflection-text" dir="ltr">
                      {currentItem.inflection}
                    </div>
                  </div>
                )}
                <div className="card-definition-box">
                  <div className="card-def-label">تعریف آلمانی</div>
                  <div className="card-def-text" lang="de" dir="ltr">
                    {currentItem.germanDefinition}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        {flipped && (
          <>
            {binaryReviewUiEnabled ? (
              <>
                <p className="instruction">این واژه را بلد بودی؟</p>
                <div
                  className="grade-grid grade-grid-binary"
                  role="group"
                  aria-label="پاسخ شما"
                  aria-busy={isRecordingGrade}
                >
                  {binaryAnswers.map((item) => (
                    <button
                      key={item.id}
                      className={`grade grade-${item.id}`}
                      onClick={() =>
                        recordAnswer({ grade: shadowGradeFor(item.id), response: item.id })
                      }
                      disabled={isRecordingGrade}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <p className="instruction">چقدر یادت آمد؟</p>
                <div
                  className="grade-grid"
                  role="group"
                  aria-label="درجهٔ یادآوری"
                  aria-busy={isRecordingGrade}
                >
                  {grades.map((item) => (
                    <button
                      key={item.id}
                      className={`grade grade-${item.id}`}
                      onClick={() => recordAnswer({ grade: item.id })}
                      disabled={isRecordingGrade}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </main>
    );
  }

  return (
    <>
      <TodayScreen
        displayName={profileCard?.firstName ?? null}
        avatarId={profileCard?.avatarId ?? null}
        onOpenProfile={leagueNavEnabled ? () => setScreen('profile') : undefined}
        leagueChip={
          leagueNavEnabled && league ? (
            <LeagueTodayChip data={league} onOpen={() => setScreen('league')} />
          ) : null
        }
        reviewCount={remainingTodayReviews}
        syncState={
          isServerOtp
            ? serverSyncState === 'server-backed' && serverStateOwner !== sessionUserId
              ? 'loading'
              : serverSyncState
            : 'local-only'
        }
        pendingReviewCount={pendingReviewCount}
        lastSyncedAt={serverLastSyncedAt}
        onRetryServerRead={retryServerStateRead}
        onBrowseWords={() => setScreen('words')}
        onStartReview={begin}
        primaryActionRef={startReviewRef}
        streakDays={streakDays}
        reviewedToday={reviewedToday}
        studyItems={studyItems.filter((item) => !contentAccessUnavailable(item.id))}
        soundEnabled={soundEnabled}
        onToggleSound={() => handleToggleSound(!soundEnabled)}
        onNavigate={(dest) => {
          setSlidePackId(null);
          setScreen(dest as typeof screen);
        }}
        onNavigateToPack={(packId) => {
          setSlidePackId(packId);
          setScreen('store');
        }}
      />
      <LearnerNav current="today" onNavigate={(destination) => setScreen(destination)} />
    </>
  );
}

function readStoredLearningGoal(
  storage: Pick<Storage, 'getItem'>,
  key: string,
): LearningGoal | null {
  try {
    const value = storage.getItem(key);
    return value === 'life' || value === 'career' || value === 'travel' ? value : null;
  } catch {
    return null;
  }
}

function getLocalDateKey(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getPreviousDateKey(now: Date): string {
  const previousDay = new Date(now);
  previousDay.setDate(previousDay.getDate() - 1);
  return getLocalDateKey(previousDay);
}

function isStartSliceItem(value: unknown): value is StartSliceItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    [
      'id',
      'article',
      'german',
      'germanDefinition',
      'persian',
      'exampleGerman',
      'examplePersian',
      'ipa',
      'cefr',
      'partOfSpeech',
      'grammarNote',
      'inflection',
    ].every((key) => typeof item[key] === 'string') &&
    Array.isArray(item.topicTags) &&
    item.topicTags.every((tag: unknown) => typeof tag === 'string')
  );
}
