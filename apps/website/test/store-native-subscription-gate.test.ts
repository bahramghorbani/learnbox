import { afterEach, describe, expect, it } from 'vitest';
import {
  nativeSubscriptionEnabled,
  nativeSubscriptionLaunchReady,
} from '../lib/store-native-subscription';

const keys = [
  'LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED',
  'LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED',
] as const;
const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of keys) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

describe('native subscription gate', () => {
  it('is launch-ready in code but stays closed until both server flags are explicitly true', () => {
    expect(nativeSubscriptionLaunchReady()).toBe(true);
    for (const key of keys) delete process.env[key];
    expect(nativeSubscriptionEnabled()).toBe(false);
    process.env.LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED = 'true';
    expect(nativeSubscriptionEnabled()).toBe(false);
    process.env.LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED = 'true';
    expect(nativeSubscriptionEnabled()).toBe(true);
    process.env.LEARNBOX_NATIVE_SUBSCRIPTIONS_ENABLED = 'false';
    expect(nativeSubscriptionEnabled()).toBe(false);
  });
});
