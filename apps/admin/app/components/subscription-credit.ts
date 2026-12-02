import type { AdminSubscription } from '../../lib/server/postgres-admin-payments-store';
import { faDateTime } from './fa-dates';
import { faNum } from './fa-digits';

/** Server-time snapshot only. A prepaid future renewal is not expired credit. */
export function subscriptionCreditLabel(subscription: AdminSubscription): string {
  if (!subscription.startsAt) return 'برای این تلاش دوره‌ای ایجاد نشده است';
  const checkedAt = Date.parse(subscription.checkedAt);
  const startsAt = Date.parse(subscription.startsAt);
  if (!Number.isFinite(checkedAt) || !Number.isFinite(startsAt))
    return 'زمان بررسی اعتبار نامشخص است';
  if (subscription.revokedAt && Date.parse(subscription.revokedAt) <= checkedAt)
    return 'دسترسی ابطال شده است';
  if (startsAt > checkedAt)
    return `دوره هنوز شروع نشده است؛ شروع در ${faDateTime(subscription.startsAt)}`;
  return `${faNum(Math.ceil(subscription.remainingSeconds / 86400))} روز`;
}
