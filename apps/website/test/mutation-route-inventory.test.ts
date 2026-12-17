/**
 * LB-B29 route inventory.
 *
 * Every Next.js route that exports a state-changing method (anything but GET/HEAD/OPTIONS) must be
 * classified below. A new route that is not listed FAILS this test, so nobody can add a mutation
 * endpoint without deciding — in review, on purpose — how it defends against cross-site requests.
 *
 * Categories:
 *  - guarded:       cookie-authenticated; must run `guardMutation` BEFORE reading the session.
 *  - pre-login:     no session yet, but still a browser mutation; must run `guardMutation`.
 *  - bearer:        authenticated by an `Authorization: Bearer` token, never a cookie, so a
 *                   cross-site page cannot ride it. Must not read the session cookie at all.
 *  - hard-disabled: always 404 (or dev-only); must not read the request or the database.
 *  - provider-callback: a state-changing GET. Only a payment gateway's return URL qualifies: the
 *                   provider redirects the learner's BROWSER, so `guardMutation`'s same-origin
 *                   check would reject the gateway itself. Safety comes from elsewhere — the
 *                   outcome is re-verified with the provider and settlement is idempotent — so each
 *                   one is enumerated here and justified rather than merely permitted.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');
const APP = join(ROOT, 'app');
const LIB = join(ROOT, 'lib');

type Category =
  'guarded' | 'pre-login' | 'bearer' | 'hard-disabled' | 'provider-callback' | 'provider-recheck';
interface Entry {
  category: Category;
  /** File that must contain the `guardMutation` call (guarded / pre-login). Defaults to the route. */
  guardIn?: string;
  /** Substring that marks where authentication / body reading starts, to prove the guard is first. */
  authMarker?: string;
}

const INVENTORY: Record<string, Entry> = {
  // cookie-authenticated
  'app/api/learner/reviews/route.ts': {
    category: 'guarded',
    guardIn: 'lib/learner-review-web-http.ts',
    authMarker: 'readSubject(request)',
  },
  'app/api/learner/account/route.ts': {
    category: 'guarded',
    guardIn: 'lib/account-deletion-http.ts',
    authMarker: 'readSubject(request)',
  },
  'app/api/learner/profile/update/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },
  'app/api/learner/support/tickets/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },
  'app/api/learner/learning-preferences/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },
  // بخش واژگان: the learner's saved dictionary words (add/remove/bulk-import on login transfer).
  'app/api/learner/saved-words/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },
  'app/api/learner/saved-words/remove/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },
  'app/api/learner/completion-offer/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },
  'app/api/learner/league/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },
  'app/api/learner/onboarding-tour/route.ts': {
    category: 'guarded',
    authMarker: 'getLearnerSession(request)',
  },
  'app/api/learner/notifications/subscribe/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },
  'app/api/learner/notifications/unsubscribe/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },
  'app/api/auth/logout/route.ts': {
    category: 'guarded',
    authMarker: 'readLearnerSession(request)',
  },
  // M2.4 paid acquisition: starting a purchase is a cookie-authenticated guarded mutation.
  'app/api/store/purchase/initiate/route.ts': {
    category: 'guarded',
    // The call site, not the bare identifier: the import line would otherwise match first.
    authMarker: 'authenticateLearner(request)',
  },
  // Subscription purchases are accepted only on checkout.learnboxapp.com with its isolated session.
  'app/api/store/subscriptions/purchase/route.ts': { category: 'hard-disabled' },
  'app/api/checkout/subscriptions/purchase/route.ts': {
    category: 'guarded',
    guardIn: 'lib/checkout-boundary.ts',
  },
  'app/api/checkout/auth/logout/route.ts': {
    category: 'guarded',
    guardIn: 'lib/checkout-boundary.ts',
  },
  // Native store (Myket/Bazaar) initiation resolves an offered pack to its database-approved SKU before launch.
  'app/api/store/purchase/[store]/initiate/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },
  // Dormant native subscription routes: guard first, default-off, learner-authenticated, provider-verified.
  'app/api/store/subscriptions/native/[store]/initiate/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },
  'app/api/store/subscriptions/native/[store]/restore/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },
  'app/api/store/subscriptions/native/[store]/verify/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },
  // Native store receipts remain cookie-authenticated browser mutations and verify provider state
  // server-side before any entitlement is granted.
  'app/api/store/purchase/[store]/verify/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },

  // M2.3 made free pack acquisition real; it is a cookie-authenticated guarded mutation.
  'app/api/store/activate/route.ts': {
    category: 'guarded',
    authMarker: 'authenticateLearner(request)',
  },

  // pre-login and owner-only browser mutations
  'app/api/auth/otp/request/route.ts': { category: 'pre-login', guardIn: 'lib/otp-http.ts' },
  'app/api/auth/otp/verify/route.ts': { category: 'pre-login', guardIn: 'lib/otp-http.ts' },
  // Checkout OTP uses its own canonical host policy before it can mint a checkout-only cookie.
  'app/api/checkout/auth/otp/request/route.ts': {
    category: 'pre-login',
    guardIn: 'lib/checkout-boundary.ts',
  },
  'app/api/checkout/auth/otp/verify/route.ts': {
    category: 'pre-login',
    guardIn: 'lib/checkout-boundary.ts',
  },
  'app/api/auth/invite/check/route.ts': { category: 'pre-login', guardIn: 'lib/alpha-http.ts' },
  'app/api/owner/alpha-invite/route.ts': {
    category: 'pre-login',
    guardIn: 'lib/owner-invite-http.ts',
  },

  // Bearer-token API for the native/mobile client: no cookie, so no ambient credential to forge.
  'app/api/auth/mobile/otp/request/route.ts': { category: 'bearer' },
  'app/api/auth/mobile/otp/verify/route.ts': { category: 'bearer' },
  'app/api/auth/mobile/session/refresh/route.ts': { category: 'bearer' },
  'app/api/auth/mobile/session/revoke/route.ts': { category: 'bearer' },
  'app/api/reviews/mobile/route.ts': { category: 'bearer' },

  // M2.4 Zarinpal return URL. A GET that settles a payment, by the gateway's contract.
  'app/api/store/purchase/callback/route.ts': { category: 'provider-callback' },
  // Commerce core §4: the learner's own receipt re-asks Zarinpal (throttled) and settles through
  // the same verification path. Authenticated, safe method, provider from configuration only.
  'app/api/store/purchase/status/route.ts': { category: 'provider-recheck' },
  // Commerce core §4: limited reconciliation, machine-to-machine, flag + bearer token.
  'app/api/internal/commerce/reconcile/route.ts': { category: 'bearer' },

  // Disabled for Web/PWA: answer 404 and touch nothing.
  'app/api/learner/reset-progress/route.ts': { category: 'hard-disabled' },
  'app/api/development-session/route.ts': { category: 'hard-disabled' },
};

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const HTTP_METHODS = ['GET', 'HEAD', 'OPTIONS', 'POST', 'PUT', 'PATCH', 'DELETE'];

function walk(directory: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) found.push(...walk(path));
    else found.push(path);
  }
  return found;
}

const rel = (path: string) => relative(ROOT, path).split('\\').join('/');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

/** Methods a route file exports, however it spells the export. */
function exportedMethods(source: string): string[] {
  const methods = new Set<string>();
  for (const method of HTTP_METHODS) {
    const patterns = [
      new RegExp(`export\\s+(?:async\\s+)?function\\s+${method}\\b`),
      new RegExp(`export\\s+(?:const|let|var)\\s+${method}\\b`),
      new RegExp(`export\\s*\\{[^}]*\\b${method}\\b[^}]*\\}`),
    ];
    if (patterns.some((pattern) => pattern.test(source))) methods.add(method);
  }
  return [...methods];
}

const routeFiles = walk(APP)
  .filter((path) => /[\\/]route\.(ts|tsx|js|mjs)$/.test(path))
  .map(rel)
  .sort();

const mutating = routeFiles.filter((file) =>
  exportedMethods(read(file)).some((method) => !SAFE_METHODS.has(method)),
);

describe('mutation route inventory (LB-B29)', () => {
  it('finds the route files (guards against the scan silently matching nothing)', () => {
    expect(routeFiles.length).toBeGreaterThan(20);
    expect(mutating.length).toBeGreaterThanOrEqual(15);
  });

  it('classifies every route that exports a state-changing method', () => {
    const unclassified = mutating.filter((file) => !(file in INVENTORY));
    expect(
      unclassified,
      `New state-changing route(s) without a security classification: ${unclassified.join(', ')}.\n` +
        'Add each to INVENTORY in test/mutation-route-inventory.test.ts as guarded, pre-login, bearer\n' +
        'or hard-disabled, and call guardMutation() from lib/mutation-guard.ts for the first two.',
    ).toEqual([]);
  });

  it('has no stale inventory entry for a route that no longer mutates', () => {
    const stale = Object.keys(INVENTORY).filter(
      (file) =>
        !mutating.includes(file) &&
        // A provider callback/re-check mutates behind a GET, so it is absent from `mutating` by design.
        INVENTORY[file].category !== 'provider-callback' &&
        INVENTORY[file].category !== 'provider-recheck',
    );
    expect(stale).toEqual([]);
  });

  /**
   * The scan above classifies by exported METHOD, so a route that writes behind a GET would slip
   * past it entirely. This closes that gap: any GET-only route that touches writing SQL or the
   * purchase settlement helper must be declared `provider-callback` and justified there.
   */
  it('classifies every route that changes state behind a safe method', () => {
    const writes =
      /\b(INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b|verifyPurchase\(|refreshPurchaseForLearner\(/i;
    const undeclared = routeFiles
      .filter((file) => !mutating.includes(file))
      .filter((file) => writes.test(read(file)))
      .filter(
        (file) =>
          INVENTORY[file]?.category !== 'provider-callback' &&
          INVENTORY[file]?.category !== 'provider-recheck',
      );
    expect(
      undeclared,
      `Route(s) changing state behind a safe method without a classification: ${undeclared.join(', ')}.\n` +
        "Declare each as 'provider-callback' in INVENTORY and justify why guardMutation cannot apply.",
    ).toEqual([]);
  });

  it('does not use Next.js server actions, which would bypass this inventory', () => {
    const offenders = walk(APP)
      .filter((path) => /\.(ts|tsx|js|jsx)$/.test(path))
      .filter((path) => /^\s*['"]use server['"]/m.test(readFileSync(path, 'utf8')))
      .map(rel);
    expect(offenders).toEqual([]);
  });

  it('checkout purchase guards before checkout authentication and body parsing', () => {
    const source = read('app/api/checkout/subscriptions/purchase/route.ts');
    const start = source.indexOf('export async function POST');
    const guard = source.indexOf('guardCheckoutMutation(request)', start);
    const auth = source.indexOf('authenticateCheckout(request)', start);
    const body = source.indexOf('request.json()', start);
    expect(start).toBeGreaterThan(-1);
    expect(guard).toBeGreaterThan(start);
    expect(auth).toBeGreaterThan(guard);
    expect(body).toBeGreaterThan(auth);
  });

  for (const [file, entry] of Object.entries(INVENTORY)) {
    describe(`${entry.category}: ${file}`, () => {
      if (entry.category === 'guarded' || entry.category === 'pre-login') {
        const guardFile = entry.guardIn ?? file;

        it('calls the shared guard', () => {
          expect(read(guardFile)).toMatch(
            /guardMutation\(request,\s*\{\s*method:\s*'(POST|PATCH|PUT|DELETE)'/,
          );
        });

        it('declares the same method the route exports', () => {
          const exported = exportedMethods(read(file)).filter((m) => !SAFE_METHODS.has(m));
          const declared = /guardMutation\(request,\s*\{\s*method:\s*'(\w+)'/.exec(
            read(guardFile),
          )?.[1];
          expect(exported).toEqual([declared]);
        });

        if (entry.category === 'guarded') {
          // Staging caught this: a handler-level guard is bypassed when the route file reads the
          // session (or short-circuits on a header) before delegating to that handler.
          it('runs the guard in the route file before any session read there', () => {
            const source = read(file);
            const mutationAt = source.indexOf('export async function POST');
            const authOffset = source
              .slice(mutationAt)
              .search(/authenticateLearner\(|readLearnerSession\(/);
            if (authOffset === -1) return;
            const authAt = mutationAt + authOffset;
            const guardAt = source.indexOf('guardMutation(request', mutationAt);
            expect(guardAt).toBeGreaterThan(-1);
            expect(guardAt).toBeLessThan(authAt);
          });
        }

        if (entry.authMarker) {
          it('runs the guard before authentication or body reading', () => {
            const source = read(guardFile);
            const mutationAt = source.indexOf('export async function POST');
            const guardAt = source.indexOf('guardMutation(request', mutationAt);
            const authAt = source.indexOf(entry.authMarker!, mutationAt);
            expect(guardAt).toBeGreaterThan(-1);
            expect(authAt).toBeGreaterThan(-1);
            expect(guardAt).toBeLessThan(authAt);
          });
        }
      }

      if (entry.category === 'provider-callback') {
        /**
         * A state-changing GET is only acceptable because its safety comes from elsewhere. These
         * assert that the "elsewhere" is actually present, so the category cannot become a place to
         * park an unprotected write.
         */
        it('exports only safe methods, so it is a callback and not a hidden mutation endpoint', () => {
          const exported = exportedMethods(read(file));
          expect(exported.every((method) => SAFE_METHODS.has(method))).toBe(true);
        });

        it('re-verifies the outcome with the provider instead of trusting the query string', () => {
          const source = read(file);
          expect(source).toMatch(/verifyPurchase\(/);
          // The provider adapter must come from configuration, never from request input.
          expect(source).toMatch(/zarinpalProviderFromEnvironment\(/);
        });

        it('never grants an entitlement directly from the callback file', () => {
          // Settlement belongs to the purchase module's single atomic statement; a direct write
          // here would bypass its `status = 'pending'` idempotency lock.
          expect(read(file)).not.toMatch(/INSERT\s+INTO\s+user_packs/i);
        });

        it('does not read the caller session, so a replayer cannot claim the purchase', () => {
          const source = read(file);
          expect(source).not.toMatch(/authenticateLearner\(|readLearnerSession\(/);
        });
      }

      if (entry.category === 'provider-recheck') {
        it('is a safe-method, authenticated re-check that never trusts request input', () => {
          const source = read(file);
          expect(exportedMethods(source).every((method) => SAFE_METHODS.has(method))).toBe(true);
          expect(source).toMatch(/authenticateLearner\(/);
          expect(source).toMatch(/zarinpalProviderFromEnvironment\(/);
          expect(source).not.toMatch(/INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM/i);
        });
      }

      if (entry.category === 'bearer') {
        it('never reads or sets the session cookie', () => {
          const sources = [read(file)];
          for (const match of read(file).matchAll(
            /from '((?:\.\.?\/)[^']*(?:mobile|reviews)[^']*)'/g,
          )) {
            // Follow the relative import into lib/ to inspect the actual handler.
            const target = join(join(ROOT, file, '..'), match[1]);
            for (const ext of ['.ts', '.tsx']) {
              try {
                sources.push(readFileSync(target + ext, 'utf8'));
              } catch {
                /* not this extension */
              }
            }
          }
          const joined = sources.join('\n');
          expect(joined).not.toMatch(
            /learnbox_alpha_session|readLearnerSession|authenticateLearner|set-cookie/i,
          );
        });
      }

      if (entry.category === 'hard-disabled') {
        it('answers 404 (or is development-only) and never reads the request or a database', () => {
          const source = read(file);
          expect(source).toMatch(/404/);
          expect(source).not.toMatch(/request\.(json|formData|text|headers)/);
          expect(source).not.toMatch(/\bPool\b|DATABASE_URL/);
        });
      }
    });
  }

  it('lets only lib/mutation-guard.ts consult the Origin policy directly', () => {
    const offenders = [...walk(APP), ...walk(LIB)]
      .filter((path) => /\.(ts|tsx)$/.test(path))
      .map(rel)
      .filter((file) => file !== 'lib/mutation-guard.ts' && file !== 'lib/trusted-origin.ts')
      .filter((file) =>
        /isTrustedRequestOrigin|isTrustedJsonMutation|isTrustedJsonPost/.test(read(file)),
      );
    expect(offenders).toEqual([]);
  });
});
