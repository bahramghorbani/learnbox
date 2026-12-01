import type { LearnerStateSnapshot } from '../../api/dist/learner-state/learner-state.service.js';

export type ServerSessionItem<T> = { item: T; cardId: string; contentId: string };

/**
 * Preserves the server plan order while rendering only content represented by a
 * canonical local face. Unknown IDs are reported, never substituted.
 */
export function deriveWebSessionItems<T>(
  snapshot: LearnerStateSnapshot,
  resolve: (contentId: string) => T | undefined,
): { items: ServerSessionItem<T>[]; unavailableContentIds: string[] } {
  const contentByCardId = new Map<string, string>();
  for (const schedule of snapshot.schedules)
    contentByCardId.set(schedule.cardId, schedule.contentId);
  for (const card of snapshot.newCards) contentByCardId.set(card.cardId, card.contentId);

  const selected = [...snapshot.plan.reviewCardIds, ...snapshot.plan.newCardIds];
  const seenContent = new Set<string>();
  const unavailableContentIds: string[] = [];
  const items: ServerSessionItem<T>[] = [];
  for (const cardId of selected) {
    const contentId = contentByCardId.get(cardId);
    if (!contentId || seenContent.has(contentId)) continue;
    seenContent.add(contentId);
    const item = resolve(contentId);
    if (!item) {
      unavailableContentIds.push(contentId);
      continue;
    }
    items.push({ item, cardId, contentId });
  }
  return { items, unavailableContentIds };
}

export type WebLearnerStateResult =
  | { status: 'ok'; snapshot: LearnerStateSnapshot }
  | { status: 'unauthorized' }
  | { status: 'unavailable' };

const SCHEDULE_STATES = [
  'new',
  'learning',
  'review',
  'relearning',
  'mastered',
  'suspended',
  'archived',
] as const;
type ScheduleState = (typeof SCHEDULE_STATES)[number];

const PLAN_MODES = ['normal', 'recovery'] as const;
type PlanMode = (typeof PLAN_MODES)[number];

interface ParsedSchedule {
  cardId: string;
  contentId: string;
  state: ScheduleState;
  stabilityDays: number;
  difficulty: number;
  lapses: number;
  dueAt: string;
}

interface ParsedNewCard {
  cardId: string;
  contentId: string;
  importance: number;
}

interface ParsedSnapshot {
  schedules: ParsedSchedule[];
  newCards: ParsedNewCard[];
  plan: {
    mode: PlanMode;
    reviewCardIds: string[];
    newCardIds: string[];
    message: string;
  };
  reviewEventsCount: number;
  /** Authoritative per-learner reconciliation cursor (ADR 0014); always a decimal string, never a number. */
  reconciliationCursor: string;
}

/**
 * Client-side read of the Web learner-state route. The route reads the signed
 * HttpOnly cookie itself; the client sends no Authorization header, user id,
 * phone or token. Only a parsed 200 response whose complete nested shape is
 * valid is treated as a server snapshot; every other outcome fails closed (no
 * server-backed claim).
 */
export async function fetchWebLearnerState(
  fetchFn: typeof fetch = fetch,
  ownerId?: string,
): Promise<WebLearnerStateResult> {
  let response: Response;
  try {
    response = await fetchFn('/api/learner/state', {
      method: 'GET',
      headers: {
        accept: 'application/json',
        ...(ownerId ? { 'x-learnbox-read-owner': ownerId } : {}),
      },
      cache: 'no-store',
    });
  } catch {
    return { status: 'unavailable' };
  }
  if (response.status !== 200) {
    return response.status === 401 ? { status: 'unauthorized' } : { status: 'unavailable' };
  }
  try {
    const body = (await response.json()) as unknown;
    if (!isSnapshot(body)) return { status: 'unavailable' };
    return { status: 'ok', snapshot: normalizeSnapshot(body) };
  } catch {
    return { status: 'unavailable' };
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonNegativeFiniteNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isInteger(value) && value >= 0;
}

/** Non-negative decimal-string only (BIGINT-as-string, ADR 0014); rejects numbers, signs, fractions, exponents. */
function isNonNegativeDecimalString(value: unknown): value is string {
  return typeof value === 'string' && /^(0|[1-9]\d*)$/.test(value);
}

function isValidIsoDate(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(new Date(value).getTime());
}

function isSchedule(value: unknown): value is ParsedSchedule {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    isNonEmptyString(candidate.cardId) &&
    isNonEmptyString(candidate.contentId) &&
    SCHEDULE_STATES.includes(candidate.state as ScheduleState) &&
    isNonNegativeFiniteNumber(candidate.stabilityDays) &&
    isFiniteNumber(candidate.difficulty) &&
    isNonNegativeFiniteNumber(candidate.lapses) &&
    isValidIsoDate(candidate.dueAt)
  );
}

function isNewCard(value: unknown): value is ParsedNewCard {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    isNonEmptyString(candidate.cardId) &&
    isNonEmptyString(candidate.contentId) &&
    isFiniteNumber(candidate.importance) &&
    candidate.importance > 0
  );
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

function isPlan(value: unknown): value is ParsedSnapshot['plan'] {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    PLAN_MODES.includes(candidate.mode as PlanMode) &&
    isStringArray(candidate.reviewCardIds) &&
    isStringArray(candidate.newCardIds) &&
    typeof candidate.message === 'string'
  );
}

function isSnapshot(body: unknown): body is ParsedSnapshot {
  if (typeof body !== 'object' || body === null) return false;
  const candidate = body as Record<string, unknown>;
  const schedules = candidate.schedules;
  const newCards = candidate.newCards;
  const plan = candidate.plan;
  if (
    !Array.isArray(schedules) ||
    !schedules.every(isSchedule) ||
    !Array.isArray(newCards) ||
    !newCards.every(isNewCard) ||
    !isPlan(plan)
  ) {
    return false;
  }
  if (
    newCards.length !== plan.newCardIds.length ||
    newCards.some((card, index) => card.cardId !== plan.newCardIds[index])
  ) {
    return false;
  }
  return (
    isNonNegativeInteger(candidate.reviewEventsCount) &&
    isNonNegativeDecimalString(candidate.reconciliationCursor)
  );
}

function normalizeSnapshot(body: ParsedSnapshot): LearnerStateSnapshot {
  return {
    schedules: body.schedules.map((schedule) => ({
      ...schedule,
      dueAt: new Date(schedule.dueAt),
    })),
    newCards: body.newCards,
    plan: body.plan,
    reviewEventsCount: body.reviewEventsCount,
    reconciliationCursor: body.reconciliationCursor,
  };
}
