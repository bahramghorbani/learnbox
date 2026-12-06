# SibApp subscriptions: safe rollout architecture

## Scope and invariants

This adds native SibApp subscriptions for the iOS shell. It does not change web/Zarinpal checkout,
Cafe Bazaar subscriptions, Myket, permanent-pack IAB, or the shared cross-provider overlap rule.
An active, non-revoked entitlement remains the only source of access and blocks a second purchase on
every channel.

## Provider-authoritative protocol

1. An authenticated iOS learner chooses an offer.
2. The server verifies that the SibApp catalog mapping is confirmed and current, creates a random
   opaque 64-hex payload, and stores only its SHA-256 hash in a durable SibApp subscription intent
   bound to the learner, provider package ID, and price version.
3. The iOS shell opens exactly SibApp's documented `package_purchase` URL. The payload is a
   correlation value, never a credential or entitlement assertion.
4. On `learnbox://` return, the app supplies the SibApp purchase ID. The server calls Validate and
   Subscription APIs using its server-only SibApp Secret-Key; it requires the configured SibApp
   application ID, configured package ID, matching payload hash, and provider start/end timestamps.
5. The existing immutable-period settlement functions create entitlement only from the verified
   provider timestamps. Existing conflict handling records a cross-provider overlap for review and
   never creates a second active period.

## Restore after app termination or reinstall

Native in-memory state is not evidence. The authenticated server obtains the verified learner's
stored `phone_e164`, reads SibApp's documented purchases-by-phone API, and validates every candidate
subscription server-to-server. A candidate is restorable only when its returned payload hash matches
a durable intent for that same LearnBox user and its package is a confirmed current or historical
SibApp subscription mapping. The server does not accept a client-supplied phone number or user ID.

The restore request is idempotent and bounded: it paginates at most the documented safe server cap,
validates provider data, and reuses the existing unique provider-token and settlement transaction.
A transport/provider error never revokes an entitlement.

## Provider boundary

The existing permanent-pack SibApp verifier remains unchanged. A separate subscription verifier:

- calls `GET /purchase/{id}/validate` to bind exact application/package and read payload;
- calls `GET /purchase/{id}/subscription` for authoritative `start` and `end`;
- rejects missing, malformed, or timezone-ambiguous term values;
- returns `error`, not `not_paid`, for unknown response shapes and provider failures.

No local duration calculation is allowed. Before release, a controlled real purchase must confirm the
provider timestamp format. Until then, the SibApp subscription feature flag remains default-off.

## Catalog and release gates

SibApp package IDs are panel-created opaque IDs. A privileged, auditable confirmation maps each
package ID to one immutable LearnBox price version, records the provider price, and never remaps a
version. No offer is visible without a confirmed, price-matching mapping.

Production enablement requires all of:

1. server-only `SIBAPP_SECRET_KEY`, `SIBAPP_APPLICATION_ID`, and production egress-IP allowlisting;
2. published iOS build with the already-supported `learnbox://` return scheme;
3. confirmed 180/365 package mappings;
4. real-device proof for purchase, callback, restore after relaunch, duplicate callback, expiry,
   renewal, and cross-provider lock;
5. explicit activation of the SibApp-subscriptions flag.

## Rollback

Disable only the SibApp subscription feature flag. Existing verified periods remain readable and
continue to grant access until provider end time. Web, Cafe Bazaar, Myket, and permanent SibApp packs
are independent and unchanged.
