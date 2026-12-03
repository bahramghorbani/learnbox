# ADR 0019 — Subscription checkout release interlock

- Status: accepted reversible safety default for repository implementation; not approval to sell.
- Date: 2026-12-02.
- Scope: all-pack subscriptions only; permanent-pack checkout and existing access are unchanged.

## Context

The authenticated browser and native WebViews share the public app origin and learner cookie.
`LearnBoxNative`, a client-provided channel and User-Agent are not trusted purchase-channel
credentials. Hiding a banner cannot stop an authenticated direct POST. Enabling only the sales and
access flags would therefore expose external web billing to unsupported native contexts.

## Decision

`subscriptionCheckoutChannelVerified()` is an unconditional false release interlock, with no
environment override. POST refuses checkout before database/provider construction, and GET hides
all purchasable offers while retaining existing access-period metadata. The independent flags
remain exact-true/default-off but are insufficient to enable HTTP subscription sales.

This is containment, not a completed channel-authentication solution. Protocol tests may explicitly
mock this interlock to exercise dormant route behavior; the separate channel-boundary suite MUST
use the real implementation and prove that authenticated requests cannot create orders or call the
gateway even when every sales flag is true and the client claims `web`.

## Consequences and exit conditions

- The web subscription flow is not sellable in this checkpoint; the feature remains partial.
- Do not use a client-supplied header, inferred User-Agent, or a new `VERIFIED=true` flag as a fix.
- New Android/iOS source releases restrict top-level WebView navigation to the exact learner app
  origin and hand other URLs to the system browser. This is defense-in-depth for a future native
  rollout; it neither proves the behavior of already-deployed clients nor authorizes checkout.
- Before removing the interlock, separately design and review a trusted channel/session boundary
  or genuine web-only checkout isolation, including checkout-host cookies and all deployed client
  versions. No domain/deployment/identity change is selected or performed by this ADR.
- Provider-confirmed native subscription contracts must establish exact duration, historical
  renewal prices, restore, cancellation, expiry, refund/revocation and authoritative updates.
- Retained deleted-account attempts still need an operational reconciliation/support path;
  preservation is not verification, account restoration, a refund, or an access grant.
- Owner approval remains necessary for live migrations, paid tests, external SKUs, deployment,
  activation and release. A merge or green CI does not remove any exit condition.

## Pre-implementation acceptance contract

The interlock stays unconditional `false` until a separately reviewed implementation proves every
item below. This is a release gate, not a feature flag or a request to select a host today.

1. **Attacker model:** an authenticated browser and every supported already-distributed native
   WebView may share the learner-origin cookie. A forged User-Agent, client channel header or
   `LearnBoxNative` bridge must not authorize checkout.
2. **Checkout isolation:** a checkout session must be host-scoped and unusable from the learner
   origin. Direct mutation from the learner origin, CORS/fetch attempts and callback-origin
   confusion must fail before database or provider construction.
3. **Shipped-client evidence:** inventory every supported distributed Android and iOS artifact,
   including signed iOS `webcredentials` entitlements and host association files where applicable.
   Source-only navigation changes do not prove already-published clients are excluded.
4. **Negative proof:** the real boundary suite must retain its all-flags-on, forged-client tests;
   the checkout implementation must add browser-success and native-WebView-denial tests without
   mocking the boundary.
5. **Operational proof:** the deployment, native rollout and rollback plan must identify the
   checkout host, callback origin, supported client versions and how an old client is prevented
   from using the checkout flow.

No domain, cookie, native behavior, flag or endpoint may be enabled merely because one acceptance
item is complete. The interlock changes only after the complete evidence set is reviewed alongside
separate approval for live payment and release actions.

## Implementation status (2026-12-03)

Repository code for the isolated checkout host exists and is dormant: `/api/checkout/*` routes return
404 unless `LEARNBOX_CHECKOUT_ORIGIN` is set and the `Host` matches it; checkout OTP issues a distinct
`__Host-` cookie signed with `LEARNBOX_CHECKOUT_SESSION_SECRET`; learner and checkout tokens are
mutually unreadable (`apps/website/test/checkout-session.test.ts`, `checkout-boundary.test.ts`).
Migration 0077 adds `checkout_sign_in` without removing `sign_in`, so the prior app binary can keep
issuing and verifying learner OTP during migration-first rollout and rollback. Both OTP routes
select their purpose server-side; isolated PostgreSQL tests prove cross-purpose verification fails
without consuming a challenge and request-rate limits stay purpose-scoped. The checkout result
route reads only the session subject's subscription attempt (no provider call); the result screen
reports verified status only from that authenticated read, with unknown/offline states kept
non-committal. These are repository tests, not deployed or browser/proxy evidence.

The sales interlock remains unconditionally false. Acceptance items 3 and 5 (shipped-client
inventory, host/rollout plan), Caddy/DNS/secret provisioning, reverse-proxy cross-host proof,
real browser RTL/accessibility/offline QA, native provider lifecycle and independent security
review remain open; no live migration, deployment or payment action is authorized.

## Native repository checkpoint (unmerged, dormant)

Migration 0078 and the Bazaar/Sibapp pack initiation path add a ten-minute single-use,
learner/provider/SKU-bound random nonce (only SHA-256 stored). When the default-off
`LEARNBOX_NATIVE_PACK_BINDING_REQUIRED` flag is true, a permanent-pack verify must present
that nonce and the independently verified provider response must echo it; absence or mismatch
fails closed. Existing permanent-pack clients without a nonce continue under the explicit
legacy rule while the flag is false; Myket and Zarinpal are unchanged. Bound receipts cannot
be replayed through the legacy route. A consumed nonce is never reused for another purchase.

This is NOT a native subscription implementation. No subscription SKU mapping, provider-expiry
settlement, native renewal, refund reconciliation, or production activation is proven here.
Bazaar's official and Postman documentation conflict about renewal-token acceptance by the
subscription-status endpoint. Do not use that endpoint as a renewal entitlement dependency;
verify each presented purchase/restore token and record only a provider-reported expiry from
its verified response. Sibapp's provider-verified developer-payload echo and expiry response
shape also require official confirmation/test evidence before enabling the binding flag or
native subscription sales. No client-supplied echo can substitute for provider evidence.

## Rollback

Keep new sales off. Retain the additive ledger and paid rights/evidence; do not roll back by deleting
payment/access records or disabling existing access. No automatic purge or refund is introduced.
