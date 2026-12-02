/** UI refresh hint only. The database remains authoritative for every protected request. */
export type TemporaryContentWindow = {
  contentIds: Set<string>;
  deadline: number;
  wallDeadline: number;
};

export function readTemporaryContentWindow(
  value: unknown,
  itemIds: ReadonlySet<string>,
  requestStartedAt: number,
  requestStartedWallTime = Date.now(),
): TemporaryContentWindow | null {
  if (value === undefined) return null; // Existing flag-off responses stay compatible.
  if (!value || typeof value !== 'object') throw new Error('invalid temporary access');
  const { contentIds, validForMs } = value as { contentIds?: unknown; validForMs?: unknown };
  if (
    !Array.isArray(contentIds) ||
    contentIds.length === 0 ||
    !contentIds.every((id) => typeof id === 'string' && itemIds.has(id)) ||
    new Set(contentIds).size !== contentIds.length ||
    typeof validForMs !== 'number' ||
    !Number.isFinite(validForMs) ||
    validForMs <= 0 ||
    validForMs > 365 * 24 * 60 * 60 * 1000
  )
    throw new Error('invalid temporary access');
  // Start at request initiation, not receipt; network time must never extend the server window.
  return {
    contentIds: new Set(contentIds),
    deadline: requestStartedAt + validForMs,
    wallDeadline: requestStartedWallTime + validForMs,
  };
}

/** Some browsers pause the monotonic clock during device sleep. Either elapsed clock can close a UI window. */
export function temporaryContentRemainingMs(window: TemporaryContentWindow): number {
  return Math.min(window.deadline - performance.now(), window.wallDeadline - Date.now());
}
