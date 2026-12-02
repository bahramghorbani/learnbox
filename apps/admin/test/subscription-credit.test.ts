import { describe, expect, it } from 'vitest';
import { subscriptionCreditLabel } from '../app/components/subscription-credit';
import type { AdminSubscription } from '../lib/server/postgres-admin-payments-store';
const scheduled: AdminSubscription = {
  priceVersionId: '11111111-1111-4111-8111-111111111111',
  durationDays: 180,
  startsAt: '2027-01-01T00:00:00Z',
  expiresAt: '2027-06-30T00:00:00Z',
  revokedAt: null,
  remainingSeconds: 0,
  checkedAt: '2026-12-02T00:00:00Z',
  renewal: 'manual',
};
describe('subscription credit snapshot presentation', () => {
  it('does not present prepaid future renewals as zero credit', () => {
    expect(subscriptionCreditLabel(scheduled)).toContain('دوره هنوز شروع نشده است؛ شروع در');
    expect(subscriptionCreditLabel(scheduled)).not.toBe('۰ روز');
  });
  it('does not mistake an unfulfilled payment for an expired period', () =>
    expect(subscriptionCreditLabel({ ...scheduled, startsAt: null })).toContain(
      'دوره‌ای ایجاد نشده',
    ));
  it('revocation wins even before the scheduled start', () =>
    expect(subscriptionCreditLabel({ ...scheduled, revokedAt: '2026-12-01T00:00:00Z' })).toBe(
      'دسترسی ابطال شده است',
    ));
  it('uses the server snapshot, not the browser clock, for active credit', () =>
    expect(
      subscriptionCreditLabel({
        ...scheduled,
        startsAt: '2026-12-01T00:00:00Z',
        remainingSeconds: 86401,
      }),
    ).toBe('۲ روز'));
  it('unreadable server time is not presented as remaining credit', () =>
    expect(subscriptionCreditLabel({ ...scheduled, checkedAt: 'invalid' })).toContain('نامشخص'));
});
