# Active agent brief

Use this brief after `AGENTS.md` and `AI_BOOTSTRAP.md`. The canonical product status is [`docs/PRODUCT_STATUS.md`](../../docs/PRODUCT_STATUS.md); this file is only an execution aid.

**This is the single provider-neutral entry point.** Hermes, Claude, Codex and any future agent start here to learn what is done, what is deployed, what is blocked, what is approved next and what it may actually do. It is a short index, not a second source of truth: every claim below links to the canonical document that owns it, and when the two disagree the canonical document wins.

**Current approved Bazaar work:** [`CAFE_BAZAAR_MULTICHANNEL_COMMERCE_ROADMAP.md`](../planning/CAFE_BAZAAR_MULTICHANNEL_COMMERCE_ROADMAP.md) owns the provider/channel architecture, Admin reporting scope, compatibility rules and Bazaar release gates. It authorizes roadmap/implementation planning only; it does **not** authorize SKU activation, APK upload, a production flag or a real transaction.

## Current subscription state (reviewed 2026-12-02)

All-pack subscription repository work is merged: immutable Admin-managed 180-day and 365-day pricing, access periods, settlement safeguards, receipts, monitoring, and evidence-only account-deletion reconciliation. The current capability truth is owned by [`PROJECT_STATE.md`](../../PROJECT_STATE.md) and [`docs/PRODUCT_STATUS.md`](../PRODUCT_STATUS.md).

Subscriptions are deliberately dormant and **not sellable**. HTTP offers and purchases remain hard-blocked by the checkout interlock. A trusted checkout boundary across web and already-distributed native shells, plus verified Café Bazaar and Sibapp lifecycle behaviour for the exact terms, remain pre-sale engineering work. No live migration, deployment, SKU/catalog mutation, paid transaction, activation, tag, or store submission is implied by merged code.

For current platform and publication facts, use [`VERSIONING.md`](../release/VERSIONING.md) and [`STORE_SUBMISSIONS.md`](../release/STORE_SUBMISSIONS.md). This brief does not authorize production, provider, or release actions.

## Historical snapshot (reviewed 2026-10-16; superseded as current status)

**Start here for current Production and content work:** [`ADMIN_PRODUCTION_STATUS.md`](./ADMIN_PRODUCTION_STATUS.md) — running release, rollback, capabilities, the Admin workflow from title to publication, and collaboration rules. Product rules for new packs: [`PDR-010`](../product-decisions/PDR-010-ARTICLE-AWARE-AUDIO-AND-MEDIA-STANDARDS.md#owner-pack-content-decisions-2026-10-16).

Host operations (access, backups, offsite, monitoring, Caddy and disaster recovery): [`IRAN_PRODUCTION_RUNBOOK.md`](./IRAN_PRODUCTION_RUNBOOK.md).

**Deployed and verified (Iran Production host, 2026-10-16)**

- Product source `15e6783` (PR #426). Learner App `sha256:87490d60…`, Admin `sha256:ba7cfcf5…`, both healthy, schema head `0038_card_media_completion`. Software rollback: App `175daeb8…`, Admin `6e77c2f7…` (image swap only; `0038` stays).
- `main` is `93794c3` (PR #429): release tooling and docs only on top of the deployed source. Do not deploy to equalize SHAs.
- Text AI and Media AI are on in the Admin only; Learner Profile Identity is on; payments are off; private Starter-media attachment is off and unrelated to new pack media.
- Open: #427 (Starter editorial values), #428 (Starter pack id rejected by Admin routes), #430 (cause of the earlier lost Profile flag unproven; live symptom fixed). The ArvanCloud timeout risk for long Admin AI requests is unverified.

**Not done, and not to be assumed**

- **Payments are inactive.** Zarinpal credentials have never been supplied and payment activation is pending an owner decision. `LEARNBOX_ZARINPAL_ENABLED` is absent in Production. Revenue and sales metrics are therefore `unavailable`, not zero-valued facts.
- **Android development has not started.** No `apps/mobile` or other Android directory exists. An earlier Flutter prototype held no shipped product (no build, signing key, store listing or placeholder artifact) and was removed 2026-10-24 by owner decision; the approved direction is a Kotlin native shell wrapping the existing Learner PWA, not a Flutter rewrite. None of it may be created without a separate owner start-approval.
- **No component has a published release under the new tag scheme.** Admin and Android have never published any release at all.

**Four distinct actions — never collapse them**

Merging a PR, creating a Git tag, publishing a GitHub Release, and deploying to Production are four separate actions. A merge authorizes none of the other three; a GitHub Release does not deploy anything; a deployment does not publish a release. The last three each need their own owner authorization. Rules and release contents: [`docs/release/VERSIONING.md`](../release/VERSIONING.md).

**Shared-backend invariant**

The Learner PWA and the future Android app are two clients of **one** backend. They share accounts, learning progress, entitlements and the review-sync contract. Android never gets its own database, account namespace or divergent sync protocol. Any change that would fork them is out of scope without an explicit architecture decision.

## Versions

| Product     | Version on `main` | Tag namespace    | Published releases                                                             |
| ----------- | ----------------- | ---------------- | ------------------------------------------------------------------------------ |
| Learner PWA | `1.4.0`           | `learner/vX.Y.Z` | `v1.0.0`–`v1.2.1` (legacy repository-wide tags, history); tag `learner/v1.2.2` |
| Admin Web   | `0.1.0`           | `admin/vX.Y.Z`   | none — deployed is not released                                                |
| Android     | `0.1.2+3`         | `android/vX.Y.Z` | tag `android/v0.1.1`                                                           |

Each version comes from that product's own file and is shown in its own UI (Learner: bottom of the Profile screen; Admin: bottom of the RTL sidebar). `pnpm verify:version-sources` fails if a product can display another's version.

## Next permitted task

Nothing in this brief authorizes new work. Before starting anything, read [`.ai/WORK_QUEUE.md`](../../.ai/WORK_QUEUE.md) for the authorized task and [`CURRENT_WORK.md`](../../CURRENT_WORK.md) for unmerged branches, and confirm no open PR already covers it. Work that is **explicitly not approved** right now: payment activation, Android implementation, Production deployment or configuration change, Merge, tag creation, GitHub Release publication, any change to the live Learner PWA, Starter changes, and any paid AI call by an agent. Each needs its own explicit owner authorization; paid generation is done by the owner in the Admin UI.

## Release rules

Release artifacts follow [`RELEASE_ARTIFACT_PREFLIGHT.md`](./RELEASE_ARTIFACT_PREFLIGHT.md): build from the exact pushed source SHA for `linux/amd64`, compare the public build-flag matrix against the running image, and stop on any missing or changed approved flag. Never bypass the preflight. Host operations (access, backups, offsite, monitoring, disaster recovery) are in [`IRAN_PRODUCTION_RUNBOOK.md`](./IRAN_PRODUCTION_RUNBOOK.md). [`ADMIN_RELEASE_HANDOFF.md`](./ADMIN_RELEASE_HANDOFF.md) describes the earlier Admin release and is historical.

## Current product truth

- LearnBox is an online-first German vocabulary Leitner product, not an offline-only app and not a prototype.
- Web/PWA v1 is live with the 35-word A1 Starter pack; Android and payment are not active. New packs are built in the Admin and published only by a human.
- Temporary connectivity loss is tolerated by a durable local queue and idempotent reconnect sync.
- `learnboxapp.com` is an independent informational landing site and must not be coupled to learner, admin, API or private media.
- Web is the current learner/iOS interim surface; Android is native; native iOS is a later App Store milestone.
- Future payments remain platform-specific (Web bank, Cafe Bazaar, Apple IAP) with shared server entitlement, but none is a Web v1.0 requirement.
- AI can generate pack drafts and media candidates; human review is required before publication.

## Read order

1. `AGENTS.md`
2. `AI_BOOTSTRAP.md`
3. `PROJECT_STATE.md`
4. `docs/PRODUCT_STATUS.md`
5. `ROADMAP.md`
6. `docs/release/VERSIONING.md` before anything that touches a version, tag, release or deployment
7. `.ai/WORK_QUEUE.md` and `.ai/WORKSTREAMS.md`
8. `CURRENT_WORK.md` for unmerged work
9. Task-specific design, tests and operations docs

## Delivery model

Work by the S0–S5 dates and exit gates in `ROADMAP.md`, not serial micro-tasks. Use at most two independent worktrees for genuinely disjoint paths. Auth/session, database, infrastructure and release remain serial with high-reasoning review.

## Safety

- Do not call paid providers, use real payment, send OTP, enable Production, mutate DNS, enter secrets or perform destructive actions without the relevant owner gate.
- Never claim prototype/test code is a released feature.
- Never present a deployed artifact as a published release, or a merged PR as a deployment.
- Never add secrets, receipts, phone numbers, OTPs or personal data to docs, logs or handoffs.
- Keep Splash, Profile, Settings, Progress, Purchases, Personal Vocabulary and Sync Status in product scope.
