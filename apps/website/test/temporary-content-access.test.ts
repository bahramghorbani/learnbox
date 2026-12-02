import { describe, expect, it, vi } from 'vitest';
import {
  readTemporaryContentWindow,
  temporaryContentRemainingMs,
} from '../lib/temporary-content-access';

describe('temporary content UI window', () => {
  const ids = new Set(['temporary-card', 'lasting-card']);
  it('leaves legacy/free-only responses without a lifecycle', () => {
    expect(readTemporaryContentWindow(undefined, ids, 100)).toBeNull();
  });
  it('deducts network time rather than starting a fresh window at response receipt', () => {
    const result = readTemporaryContentWindow(
      { contentIds: ['temporary-card'], validForMs: 2000 },
      ids,
      100,
    );
    expect(result?.deadline).toBe(2100);
    expect([...result!.contentIds]).toEqual(['temporary-card']);
  });
  it('detects device sleep using wall time even if the monotonic clock paused', () => {
    const window = readTemporaryContentWindow(
      { contentIds: ['temporary-card'], validForMs: 2000 },
      ids,
      100,
      1000,
    )!;
    const wall = vi.spyOn(Date, 'now').mockReturnValue(4000);
    const monotonic = vi.spyOn(performance, 'now').mockReturnValue(100);
    try {
      expect(temporaryContentRemainingMs(window)).toBeLessThanOrEqual(0);
    } finally {
      wall.mockRestore();
      monotonic.mockRestore();
    }
  });
  it('does not extend access when the device wall clock is moved backwards', () => {
    const window = readTemporaryContentWindow(
      { contentIds: ['temporary-card'], validForMs: 2000 },
      ids,
      100,
      1000,
    )!;
    const wall = vi.spyOn(Date, 'now').mockReturnValue(0);
    const monotonic = vi.spyOn(performance, 'now').mockReturnValue(2200);
    try {
      expect(temporaryContentRemainingMs(window)).toBeLessThanOrEqual(0);
    } finally {
      wall.mockRestore();
      monotonic.mockRestore();
    }
  });
  it.each([
    null,
    {},
    { contentIds: [], validForMs: 1 },
    { contentIds: ['unknown'], validForMs: 1 },
    { contentIds: ['temporary-card', 'temporary-card'], validForMs: 1 },
    { contentIds: ['temporary-card'], validForMs: 0 },
    { contentIds: ['temporary-card'], validForMs: -1 },
    { contentIds: ['temporary-card'], validForMs: Infinity },
    { contentIds: ['temporary-card'], validForMs: NaN },
    { contentIds: ['temporary-card'], validForMs: '1000' },
    { contentIds: ['temporary-card'], validForMs: 366 * 24 * 60 * 60 * 1000 },
  ])('fails closed on malformed hint %j', (hint) => {
    expect(() => readTemporaryContentWindow(hint, ids, 100)).toThrow('invalid temporary access');
  });
});
