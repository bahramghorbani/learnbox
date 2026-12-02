# Commerce core contract — single-pack sales (v1)

> **Status:** Proposed for owner review (2026-10-17). Nothing in this document is implemented,
> migrated or enabled. It governs the next implementation phase; it does not authorise a
> migration, a Production change, a provider activation or a real transaction.
>
> **Scope of v1:** one-time purchase of a single pack through Zarinpal (Web/PWA), an internal
> order with an immutable product/price snapshot, payment attempts, server verification,
> idempotency, purchase history, Admin search and timeline, and limited reconciliation.
> Cafe Bazaar gets only the interface and identifiers below. Subscriptions, coupons, wallet,
> settlement, refunds automation and any other sales model are out of scope.

## Approved extension — 2026-12-01

The owner-approved [subscription plan](../planning/ALL_PACK_SUBSCRIPTIONS_PLAN.md) extends, not
rewrites, the single-pack model below. Subscription price history is independent of pack prices;
future order snapshots and temporary rights must not fabricate permanent `user_packs` rows.
This first slice supplies immutable Admin price versions only, not subscription fulfillment or
activation. Historical v1 scope exclusions below remain the record of that contract, not a veto
on the separately approved extension. Production and external-provider gates remain closed.

## Retained-evidence reconciliation extension — repository candidate

Migration 0076 and `reconcileDeletedPurchaseClaims` extend machine reconciliation to retained
unresolved Zarinpal evidence only. Both the existing worker gate/token and the separate exact-true
`LEARNBOX_DELETED_CLAIM_RECONCILE_ENABLED` gate are required. The latter defaults off, so an
existing live-only worker does not query new columns on an old schema. No timer, credential,
provider activation or live migration is performed by this implementation.

- Verify only persisted Authority, positive safe IRR amount, matching toman conversion/currency and
  the active provider environment. Skip expired evidence and rows from other/unknown environments;
  mark missing or invalid commercial facts for review without contacting the provider.
- Lock each eligible claim with `FOR UPDATE SKIP LOCKED` during its bounded provider call; a second
  worker skips it. Check at most 25 claims by default (hard limit 100), with a 10-minute throttle
  and 20 automatic checks. Unknown transport outcomes and -51 remain unresolved: the original
  attempt time was not retained, so deletion age cannot prove an unpaid transaction.
- 100/101 may update evidence status/reference and check metadata only. An echoed order code
  cannot be matched after deletion, so such proof stays unresolved with `provider_mismatch`.
  Never invoke live
  settlement, recreate a learner/order/attempt or grant permanent/subscription access. Keep empty
  entitlement keys and a null purchase time. Definitive rejection or invalid commercial facts
  stops automatic retry for review; do not turn it into a refund or inferred payment failure.
- Keep existing privacy policy: **Admin and learner surfaces show no retained claims**. Return only
  additive `claimsChecked`/`claimsVerified` machine counts; no Authority, RefID, claim/deletion/user
  ID, subject hash or provider body. Runtime has column UPDATE only for reconciliation results,
  not money, identity, rights, retention or manual-request fields.
- If support has independently established a reason to retry a claim, an authorized database
  operator may queue it in an approved operation: in a transaction, lock the exact retained claim
  matching the known provider/Authority, confirm it is unexpired and unresolved without copying
  its contents into logs, then set only `recheck_requested_at=clock_timestamp()` and record a
  count-only operational audit. The worker consumes that request once, even at the automatic cap
  or after review. Do not edit status/reference, invent rights, or run this against Production
  without its separate approval. This is not a new Admin claim-inspection entitlement.
- Rollback: turn the retained-claim flag off; retain additive schema, paid rights and evidence.
  No purge or application-data rollback is needed.

## 1. What exists today (evidence: repository at `50aed560`)

| Concern                        | Current home                            | Notes                                                                                                                                                                                        |
| ------------------------------ | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web price                      | `packs.price_tomans`                    | Set only through `admin_set_pack_price` (super_admin, audited); immutable after the first verified sale (`0036`).                                                                            |
| Listing / availability         | `store_listings` + `packs.status`       | `createPurchase` only offers listed, visible, paid packs.                                                                                                                                    |
| Order + attempt + verification | `purchase_events` (one row)             | One row per Zarinpal Authority: `provider_purchase_id` = Authority, `provider_reference` = RefID, `amount_tomans` snapshot, `environment`, status `pending → verified / failed / cancelled`. |
| Entitlement                    | `user_packs`                            | `acquisition_type` `free / purchased / support`; `purchased` carries `purchase_event_id`; `UNIQUE (user_id, pack_id)`.                                                                       |
| Manual support grant           | `user_packs` (`support`) + `audit_logs` | Never creates a `purchase_events` row.                                                                                                                                                       |
| Provider SKU catalogue         | `billing_products`                      | `kind`, `entitlement_keys`, `tier_id`; no pack link; unused by the web flow.                                                                                                                 |
| Deleted-account evidence       | `purchase_ownership_claims`             | Survives account deletion; keyed by `product_id`.                                                                                                                                            |
| Legacy                         | `payment_logs`, `payment_gateways`      | No current writer; read only by gated legacy Admin routes (`/api/transactions`, `/api/gateways`) and cleared by account deletion.                                                            |

Gaps this contract closes (derived from reading the code; not yet reproduced in a test or
against any data — Phase B adds the reproducing tests first):

1. **No order.** Every `initiate` inserts a new pending row with no idempotency key, so two
   parallel checkouts for the same learner and pack can both be paid. The second verified row then
   hits `ON CONFLICT DO NOTHING` on `user_packs`: money accepted, no new entitlement, no flag.
2. **Abandoned pending rows are never re-checked.** Without a callback a payment stays `pending`
   indefinitely; nothing asks Zarinpal again.
3. **Account deletion loses pack-purchase evidence.** The preservation query joins
   `billing_products` on `product_id`, which is `NULL` for pack purchases, so verified Zarinpal
   rows are deleted without a `purchase_ownership_claims` row. **Must be fixed before activation.**
4. **No timeline.** Only `created_at / updated_at / verified_at`; transitions are not recorded.
5. **Snapshot is amount only.** Pack name and composition at purchase time are not kept.
6. **Admin search** covers pack and status only; learner history covers one purchase by id.

## Amendments v1.1 (owner approval of direction, 2026-10-17)

These five rules override anything below that reads differently.

1. **Concurrency, abandoned orders, extra payments.** Order and attempt creation are safe under
   parallel and repeated requests (one open order per learner and pack, enforced by a partial
   unique index; one live attempt per order). An abandoned open order never blocks the learner: it
   expires after 24 hours, or at once when the price changed, and a new order opens. Every
   additional valid payment is kept as its own attempt with its own id and RefID and is flagged
   for Admin review (`review_reason = already_entitled`, order `needs_review`), even when the
   entitlement already exists. **No automatic refund in this phase.**
2. **Code 101.** Accepted only for the Authority of the attempt being checked, verified with that
   attempt's stored rial amount and merchant, and only when any order reference echoed by the
   provider equals that attempt's own order. A response code alone never proves a payment;
   anything else is recorded as `provider_mismatch`, grants nothing and is flagged for review.
3. **Amount unit.** Every request sends `currency: "IRR"` explicitly together with the rial amount;
   no default is relied on and no second conversion exists (`tomansToRials` at the provider
   boundary only; the database enforces `provider_amount = amount_tomans × 10`). Verify sends the
   same stored rial amount. Live official text confirmed — see §7.
4. **Purchase evidence on account deletion.** Only the minimum is copied into
   `purchase_ownership_claims`; the field list, its sensitivity and the open retention decision are
   in §10.3. Tests run on test accounts only.
5. **Legacy tables and routes.** Removal is not a sales prerequisite. `payment_logs` and
   `payment_gateways` are marked deprecated, receive no new writes, and stay. No physical removal
   is part of this phase's migration.

## 2. Data model

No second payment history, entitlement table or offer table is introduced. One new order table and
one append-only event table are added; the existing tables evolve.

```text
packs (+ store_listings)          catalogue, web price source (price_tomans)
billing_products                  provider-store SKU → pack mapping (Bazaar phase only)
        │
purchase_orders        NEW        one learner intent to buy one pack; immutable snapshot
        │ 1..n
purchase_events        EVOLVED    one provider payment attempt (Zarinpal Authority / Bazaar token)
        │ 0..1 verified
user_packs             UNCHANGED  the only entitlement; purchased → purchase_event_id
purchase_order_events  NEW        append-only timeline for order and attempt transitions
purchase_ownership_claims EVOLVED durable evidence after account deletion, now pack-aware
audit_logs             UNCHANGED  Admin actor actions (repair, re-check, support grants)
```

### 2.1 `purchase_orders` (new)

| Column                                   | Rule                                                                                                                                               |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id UUID`                                | Internal identifier; never sequential.                                                                                                             |
| `public_code TEXT UNIQUE`                | Short opaque support code shown to the learner and Admin (e.g. `LB-7KQ4-M2XD`).                                                                    |
| `user_id`, `pack_id`                     | Canonical LearnBox account and pack.                                                                                                               |
| `channel`                                | `web_zarinpal` in v1; `android_bazaar` reserved.                                                                                                   |
| `environment`                            | `sandbox` / `production`, copied from runtime config.                                                                                              |
| `amount_tomans INTEGER > 0`              | Learner-facing price snapshot; the only display unit.                                                                                              |
| `snapshot JSONB`                         | `pack_display_name`, `target_item_count`, `target_cefr`, `price_source` (`packs.price_tomans`), `price_set_audit_id` when available. Written once. |
| `status`                                 | See §3.                                                                                                                                            |
| `idempotency_key`                        | Client key; `UNIQUE (user_id, idempotency_key)`.                                                                                                   |
| `created_at`, `updated_at`, `expires_at` | `expires_at` bounds new attempts only, never verification.                                                                                         |

A partial unique index allows **one open order per `(user_id, pack_id)`**. A second checkout
returns the open order instead of starting a parallel one.

### 2.2 `purchase_events` (evolves into the attempt record)

Kept as the attempt and provider-transaction table because `user_packs.purchase_event_id`,
the learner status route, Admin transactions and account deletion already reference it.

- Add `order_id UUID REFERENCES purchase_orders` (backfilled; then `NOT NULL` for pack rows).
- Add `provider_amount BIGINT` + `provider_currency TEXT CHECK ('IRR')`: the exact value sent to
  Zarinpal. `amount_tomans × 10 = provider_amount` is enforced by a `CHECK`; the conversion stays
  only in `tomansToRials` at the provider boundary.
- Add `last_checked_at`, `check_count`, `last_provider_code`, `review_reason`
  (`already_entitled / provider_mismatch`). No gateway body, card data or message text is stored.
- `UNIQUE (provider, provider_purchase_id)` stays the replay barrier for Authority/token.
- Bazaar (interface only): `provider_purchase_id` = SHA-256 of the purchase token (lookup and
  dedupe); the raw token goes to `provider_token_ciphertext`, encrypted with a runtime key, readable
  only by the verification service role, never selected by Admin, never logged. Admin shows the
  Bazaar order id and the last 6 characters of the hash; search by token hashes the pasted value
  server-side.

### 2.3 `purchase_order_events` (new, append-only)

`id, order_id, attempt_id?, kind, from_status, to_status, source, provider_code?, actor_user_id?,
reason?, created_at`. `source` ∈ `learner_initiate, provider_callback, server_verify,
reconciliation, admin_recheck, admin_repair, system_expiry`. App and Admin roles get
`INSERT, SELECT` only — no `UPDATE/DELETE`. Written in the same transaction as the transition.

### 2.4 `user_packs` — unchanged

It remains the single source of access. Archive, unlisting, price change and content revisions
never touch it. A purchase grants the pack id, i.e. the current and every later published revision
of that pack. Lightner progress (`card_schedules`, `review_events`) is keyed by user and card and
is not affected by any commerce state.

### 2.5 Roles of the remaining tables

| Table                       | Decision                                                                                                                                                                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `billing_products`          | Kept as the provider-store SKU catalogue. In the Bazaar phase it gains `pack_id`; it is **not** an offer table for the web, and no `PackOffer` table is created. The web offer is `packs.price_tomans` + `store_listings`.         |
| `payment_logs`              | **Deprecated, frozen.** No new writer. Removed by a later migration together with the gated legacy routes, after a read-only Production proof that it is empty. Until then account deletion keeps clearing it.                     |
| `payment_gateways`          | **Deprecated, frozen.** Provider activation stays in runtime configuration (default off), never in this table. Removed with `payment_logs`.                                                                                        |
| `purchase_ownership_claims` | Gains `pack_id`, `amount_tomans`, `provider_reference` and `retain_until`; `product_id` becomes nullable with a `CHECK` that exactly one of `product_id / pack_id` is set. The deletion query preserves both shapes (amendment 4). |

### 2.6 Existing rows

Migration backfills one `purchase_orders` row per existing pack `purchase_events` row
(status mapped per §3, snapshot from the current pack with `snapshot.backfilled = true`). Existing
`user_packs` rows and their `purchase_event_id` are not modified. Before the Production migration a
read-only count of `purchase_events`, `payment_logs` and `user_packs WHERE acquisition_type =
'purchased'` is recorded as evidence (expected: no paid rows, since payment was never enabled).

## 3. States and allowed transitions

### Attempt (`purchase_events.status`) — source of truth: provider server verification

```text
pending ──verify 100/101──▶ verified
pending ──callback NOK────▶ cancelled
pending ──definitive not-paid code──▶ failed
pending ──transport error / 5xx──▶ pending (last_check_outcome = unknown)
```

- Only `verifyPayment` with the stored `provider_amount` can produce `verified`. A callback never
  does. Late `NOK` or failures can never move a `verified` row (existing `WHERE status = 'pending'`
  guard is kept).
- `refunded / revoked / rejected` stay reserved; v1 writes none of them.
- Only `-51` ("session is not active paid try") fails an attempt, and only once the attempt is older
  than 30 minutes; every other non-100/101 code (e.g. `-50` amount mismatch, `-54` invalid
  Authority) keeps it open for reconciliation/review.

### Order (`purchase_orders.status`) — projection, updated in the attempt's transaction

```text
open ──attempt verified + entitlement inserted──▶ fulfilled
open ──attempt verified, learner already holds pack──▶ needs_review   (possible double charge)
open ──learner cancels / attempt failed, no pending attempt──▶ open (may retry)
open ──expires_at passed, no pending/unknown attempt──▶ expired
open / expired ──late verified attempt──▶ fulfilled or needs_review   (a valid payment always wins)
needs_review ──admin_repair or support decision (audited)──▶ fulfilled | needs_review
```

Rules: a new attempt on an open order is allowed only when no attempt is `pending`, or after the
pending attempt was re-verified and came back definitively not paid. An order is never deleted,
and an `expired`/`cancelled` order still accepts a late verified payment.

## 4. Recovery: verified payment, missing entitlement

Verification state, entitlement insert, order projection and timeline event commit in **one**
transaction. If that transaction fails after Zarinpal accepted the payment, the attempt is still
`pending`; the next verify (callback replay, reconciliation, or Admin re-check) receives code `101`
("already verified") and commits the same transaction. No new charge is ever created.

Reconciliation v1 (runtime flag, default off):

- Every 10 minutes: attempts `pending` older than 30 minutes and younger than 7 days, and
  `cancelled` attempts younger than 24 hours checked once → verify with the stored amount. The
  learner's status page may re-check their own unsettled attempt at most once a minute.
- Older than 7 days and still unknown → order `needs_review`; never auto-failed.
- Admin "re-check with provider" (super_admin, fresh re-authentication) appends one
  `recheck_requested` event; the next reconciliation run executes it. Admin never calls the gateway.
- Zarinpal `unVerified` is used as a cross-check for paid-but-unverified Authorities once its
  response is confirmed in sandbox.
- `admin_repair` is **deferred**: because verification and entitlement commit in one transaction, a
  `verified` attempt without an entitlement only arises when the learner already held the pack,
  which is a review case, not a repair. Reintroduce only with evidence of a real gap.

## 5. Archive and stopping sales

- Archive or unlist blocks new orders and new attempts (eligibility is re-read at attempt creation).
- Archive never blocks verification or reconciliation of an existing attempt; a verified payment for
  an archived pack still grants access (current `verifyPurchase` does not check visibility; a test
  pins this).
- Entitled learners keep archived packs (`pack-access.ts`: `published` or `archived` with
  entitlement). No hard delete of packs, purchases, orders, events or progress is added.

## 6. User and Admin surfaces (v1)

**Learner (Web/PWA):** checkout from the store → gateway → result page backed by the order
(`fulfilled` / `در حال بررسی` for unknown / `ناموفق` / `لغوشده`, with the public code) → a
"خریدهای من" list (pack name snapshot, amount in tomans, status, date, public code, RefID when
fulfilled) for the learner's own orders only.

**Admin (existing «فروشگاه» workspace, `PaymentOperationsPanel`; no new panel):**

- Search by public code, order id, user id or exact phone, Authority, RefID, Bazaar order id or
  pasted token (hashed server-side). Filters: status, pack, date, environment.
- Order detail: snapshot, attempts, timeline, linked entitlement, and any support grant for the same
  learner and pack shown separately and labelled "اعطای دستی — پرداخت نیست".
- Implemented search: Authority, RefID, public order code, attempt id, learner id; filter
  «نیازمند بررسی» (extra valid payment, provider mismatch, pending > 30 min). Phone and Bazaar
  search follow with the Bazaar phase.
- Actions: re-check with provider (queued). View: roles that read payments today; actions:
  `super_admin`. No refund, repair, edit or delete action in v1.

## 7. Provider requirements (official sources, reviewed 2026-10-17)

Review method: the live official pages rendered in a browser on 2026-10-17 (text quoted below),
plus calls to the official sandbox host with a random UUID merchant and no money.

- **Request** (`/pg/v4/payment/request.json`): `amount` Integer, required; `currency` optional,
  "تعیین واحد پولی ریال (IRR) یا تومان(IRT)"; `metadata.order_id` = "شماره سفارش".
- **Currency page:** use `currency` "to avoid problems recognising a rial or toman amount"; IRR = rial,
  IRT = toman. → We always send `IRR` explicitly.
- **Verify** (`/pg/v4/payment/verify.json`): `merchant_id`, `amount` — "مبلغ تراکنش به (ریال)",
  `authority`. Verify only when the callback carries `Status=OK`; `NOK` = failed or cancelled.
- **100 / 101:** "تنها یکبار کد100 رخ می‌دهد و در دفعات بعدی verify همان تراکنش، کد 101" — 101
  means that same transaction succeeded and was verified before. Errors include `-50` amount
  differs, `-51` not a paid try, `-53` not this merchant's session, `-54` invalid Authority.
- **Sandbox:** replace `payment.zarinpal.com` with `sandbox.zarinpal.com`; Authorities start with
  `S`; any UUID as merchant id. Observed: the payment page shows the IRR amount as rials and its
  toman equivalent; first verify `100`, second `101` with the same RefID.

| Requirement                                                                                            | Source                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request returns `authority`; payer is redirected; success codes `100`, verify `101` = already verified | [Zarinpal — connect to gateway](https://www.zarinpal.com/docs/paymentGateway/connectToGateway), [error list](https://www.zarinpal.com/docs/paymentGateway/errorList)   |
| Verify after the payer returns, server-side, with the same amount                                      | [Zarinpal — verify](https://www.zarinpal.com/docs/sdk/php/method/verify)                                                                                               |
| `unVerified` lists successful payments not yet verified                                                | [Zarinpal — unVerified](https://www.zarinpal.com/docs/paymentGateway/otherMethods/unVerified)                                                                          |
| Amount unit and sandbox host                                                                           | [currency](https://www.zarinpal.com/docs/paymentGateway/moreFeatures/currency), [sandbox](https://www.zarinpal.com/docs/paymentGateway/sandBox) — confirmed live above |
| Verify purchases on a remote server; use a developer payload                                           | [Bazaar — Security Notes](https://developers.cafebazaar.ir/en/guidelines/in-app-billing/security)                                                                      |
| Server access to purchase status through Developer API with OAuth 2.0                                  | [Bazaar — API](https://developers.cafebazaar.ir/en/guidelines/in-app-billing/api)                                                                                      |
| SKUs cannot be deleted or renamed, only deactivated; test purchases need an uploaded app               | [Bazaar — FAQ](https://developers.cafebazaar.ir/en/guidelines/in-app-billing/faq)                                                                                      |
| IAB v3 response keys                                                                                   | [Bazaar — Reference](https://developers.cafebazaar.ir/en/guidelines/in-app-billing/reference)                                                                          |

**Channel rule (owner decision, 2026-10-17):** the Cafe Bazaar build offers only Bazaar in-app
billing; it never shows the Zarinpal web checkout. SDK-specific details (Poolakey version,
payload size, consumption model) stay open until the Android release line is chosen.

## 8. Required tests (mock / sandbox only, no real money)

| Case                                             | Assertion                                                             |
| ------------------------------------------------ | --------------------------------------------------------------------- |
| Valid verify                                     | One `fulfilled` order, one entitlement, provider amount = tomans × 10 |
| Duplicate / concurrent callback                  | Same result; one entitlement; one `verified` timeline event           |
| Callback OK, verify rejects                      | No entitlement                                                        |
| Verify transport error                           | Attempt stays `pending`, `unknown`; reconciliation later settles it   |
| Verify succeeded, DB commit fails                | Re-check with code `101` grants once, no new attempt                  |
| Second checkout for the same pack                | Returns the open order; no parallel attempt                           |
| Learner already holds pack when payment verifies | `needs_review`, no silent drop                                        |
| Price change between order and verify            | Verify uses the snapshot                                              |
| Archive with an open attempt                     | New attempt refused; verification still grants                        |
| Account deletion after a pack purchase           | `purchase_ownership_claims` row with `pack_id`                        |
| Support grant                                    | Audit row, no order or attempt                                        |
| Admin role without `super_admin`                 | Re-check refused server-side                                          |
| Parallel checkouts                               | One order, one gateway session                                        |
| Extra valid payment after entitlement            | Own attempt id + RefID, flagged for review, no second entitlement     |
| 101 with a foreign order reference               | `provider_mismatch`, nothing granted                                  |
| Abandoned open order                             | Expires; a new order opens                                            |

## 9. Delivery phases and gates

| Phase | Content                                                                                              | Gate                                                       |
| ----- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| A     | This contract                                                                                        | Owner approval                                             |
| B     | Migration (local only) + core order/attempt/timeline + deletion fix + §8 DB tests with mock provider | Draft PR, required CI                                      |
| C     | Learner order flow, history, reconciliation behind flag (off)                                        | Draft PR, required CI                                      |
| D     | Admin search, detail, timeline, re-check, repair                                                     | Draft PR, browser check                                    |
| E     | Zarinpal sandbox run on personal staging                                                             | Evidence of §8 against sandbox                             |
| F     | Production migration + read-only pre-counts                                                          | Separate owner approval                                    |
| G     | One controlled real transaction, then activation                                                     | Separate owner approval, runbook, support/refund procedure |

Credentials never enter source, logs, screenshots or evidence; provider activation stays a runtime
flag that defaults to off.

## 10. Operations and data notes (v1.2, implementation review)

### 10.1 Who executes an Admin re-check, when, and where the result appears

- **Producer:** Admin «درخواست بررسی دوباره از درگاه» (`super_admin`, Origin + CSRF + fresh
  re-authentication) appends one `recheck_requested` event. Admin never calls the gateway.
- **Consumer:** the learner runtime's `reconcilePurchases` — the only code that reads those events —
  exposed as `POST /api/internal/commerce/reconcile` (Bearer token, off unless
  `LEARNBOX_COMMERCE_RECONCILE_ENABLED=true`). It verifies through the same `verifyPurchase` path
  as the callback, so provider calls stay in the payment service.
- **When:** on the next run of a host timer calling that route every 10 minutes. The timer is not
  installed anywhere yet; installing it is part of the activation gate, not this phase.
- **Disabled reconciliation:** Admin reads the same flag. When it is not `true` the button is
  hidden with an explanation and the API refuses (`409 reconciliation_disabled`); no dead request
  is queued.
- **Result:** the order timeline gains the outcome event with source «مدیر»; the attempt shows the
  new status, `last_checked_at`, `check_count`, last provider code and «بررسی بعدی». A request not
  executed within 20 minutes is shown as overdue.

### 10.2 Provider answer classification

| Answer                                                     | Attempt                                | Automatic retry                        |
| ---------------------------------------------------------- | -------------------------------------- | -------------------------------------- |
| 100 / 101 with the attempt's own data                      | `verified` (+ grant once)              | —                                      |
| 100 / 101 with a foreign order reference                   | open, `provider_mismatch`              | stopped; Admin review                  |
| network error, unreadable body, `-12` rate limit           | open, `check_unresolved`               | yes, every 10 min, max 20 checks / 7 d |
| `-51` on an attempt younger than 30 min                    | open                                   | yes (learner may still be paying)      |
| `-51` on an older attempt                                  | `failed` (only definitive fail)        | —                                      |
| `-50` amount, `-53` merchant, `-54` Authority, other codes | open, `provider_rejected` + exact code | stopped; Admin review                  |

Reaching the check cap leaves the attempt `pending` and shows «سقف دفعات» in Admin. Admin re-check
still works on every open or failed attempt.

### 10.3 Deletion evidence: fields kept and retention

A pack-purchase claim keeps exactly: `id`, `provider`, `provider_purchase_id` (Authority),
`provider_reference` (RefID), `pack_id`, `amount_tomans`, `status`, `purchased_at`, `recorded_at`,
`entitlement_keys` (`pack:<id>`), `subject_hash`, `retain_until`, `preserved_by_deletion_id`.
Not kept: phone, name, e-mail, profile, sessions, learning data, card PAN/hash, gateway bodies, order
snapshot, timeline. A user id is not kept as a column. The one exception is the `subject_hash`
fallback described below.

These are **pseudonymous, not anonymous**. Authority and RefID can be matched to the gateway's own
records (which hold card and payer data); `subject_hash` is a keyed hash of the phone number and is
re-identifiable by whoever holds the key or the phone; when no phone was on file it is
`unknown:<former user id>`, which links to other retained deletion records. Treat the table as
personal data.

**Retention (owner product decision, 2026-10-17; not a legal opinion).** Purchase evidence is kept
for **5 years from the time the account is deleted**.

- Where it is applied: `apps/website/lib/account-deletion-store.ts` writes
  `retain_until = now() + interval '5 years'` in the deletion transaction. That is the same instant as
  `recorded_at`, so the basis is the deletion time, not the purchase time. It is tested in
  `commerce-core-db.test.ts`: a purchase made 2 years before deletion is kept until deletion + 5 years.
- What is kept: only the fields listed above. Authority, RefID and `subject_hash` are protected
  pseudonymous data, not anonymous data. Access is the same as for other personal data: database
  roles only, no learner surface, and Admin shows no claims.
- After `retain_until`: **nothing happens automatically.** There is no purge job and no real data is
  deleted in this phase. Expired rows stay until the manual purge below is run with owner approval.
- Manual secure purge, for when it is approved: run it as the migrator role in one transaction.
  First count `SELECT count(*) FROM purchase_ownership_claims WHERE retain_until < now()` and record
  the number. Then delete exactly those rows with the same predicate. Check that the deleted count
  matches. Record only the count and the date in the operations log, never row contents. Copies in
  backups age out on their own schedule: local backups after 30 days, while the encrypted Dropbox
  offsite copies are copy-only and are never deleted remotely. The purge is therefore complete only
  after a backup-retention rule covers the offsite copies. That rule is a separate decision.
- Possible legal requirements (tax, e-commerce or Enamad record-keeping, and data-subject rights)
  must be checked separately before launch. They may change the period.

### 10.4 Test evidence limits

- Official sandbox end-to-end (create → pay on the sandbox page → verify 100 → single grant) ran
  once locally; its scenario is kept as a mock test. The live harness is not committed.
- Code 101 was observed live with direct sandbox calls only; LearnBox's 101 handling and the
  recovery after a failed entitlement commit are proven with mocks.
