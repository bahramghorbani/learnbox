# LearnBox current work

**Scope:** only unfinished work. Stable merged facts live in `PROJECT_STATE.md`; capability truth lives in `docs/PRODUCT_STATUS.md`; release sequencing lives in `ROADMAP.md`; the normalized v1.1 backlog lives in `BACKLOG.md`; task authorization lives in `.ai/WORK_QUEUE.md`.

## Active work

**All-pack subscriptions — commerce implementation in progress (2026-12-02).**
Pricing PR #608 and access-core [PR #609](https://github.com/bahramghorbani/learnbox/pull/609)
are merged; stable facts are in `PROJECT_STATE.md` and the
[checkpoint evidence](docs/evidence/SUBSCRIPTION_ACCESS_IMPLEMENTATION.md).
The [approved plan](docs/planning/ALL_PACK_SUBSCRIPTIONS_PLAN.md) still governs remaining work:
atomic paid fulfillment, checkout and Store subscription banner, subscriber monitoring,
Bazaar/Sibapp renewal/restore and native compatibility. None is claimed complete.
Existing permanent purchases, progress, frozen sessions and queued answers must remain intact.
No live migration, external SKU, paid test, store submission, deploy, activation, tag or public
release is authorized by repository implementation. Learner 1.9.0 and Admin 1.8.0 remain candidates.
Owner authorized continuing the remaining process to completion on 2026-12-02. Active branch
`feature/subscription-commerce-core` starts from checkpoint merge
`b25277ba27eb58be80d0f4a34e90bf90e0909f0e`. Parent owns mutations; a read-only native-provider
contract audit runs separately. First scope: additive order/attempt subjects and immutable
subscription snapshots, atomic verified-payment fulfillment, replay/race/rollback/privacy safety,
and the complete legacy purchase regression. No new capability is claimed yet. Repository tests
use disposable synthetic Postgres and fixture providers, never real transactions. Follow-on
checkout/banner/Admin/native work stays on the approved plan, with external and live gates intact.

Checkpoint update: immutable subscription order/attempt snapshots, atomic fulfillment, web checkout
protocol, top-of-Store banner and existing Admin payment monitoring are implemented on this branch.
Focused synthetic PostgreSQL commerce/privacy regressions pass (66 tests); HTTP/banner/interlock
regressions pass (30 tests), and Admin routes/credit presentation pass (38 tests). Draft
[PR #611](https://github.com/bahramghorbani/learnbox/pull/611) is pushed at
`d4f4c32041a58b43baf2c16a061af28ac6fbe0c6`; its four required CI contexts passed in run
`46879152835`. Full local check/build/migrations and bounded independent follow-ups passed on tree
`1b187caf79e8ccef363f20d055722c1d2dc519a5`; no merge or sales readiness is claimed here.
The CI pricing-fixture teardown error was corrected by awaiting actual client disconnects before
forced database drop, without swallowing errors or relaxing assertions/timeouts.
A separate local parallel cleanup timeout was reproduced on a disposable disk-backed PostgreSQL
fixture; sampled DROP DATABASE statements waited on CheckpointStart/CheckpointDone. Repeating the
ordinary parallel `pnpm test` with only the disposable data directory on bounded tmpfs passed
(98.7 seconds; API 188, Admin 1311, Website 1597 tests passed; the existing skips remain skips).
The failed disk-backed run remains recorded, and this is not a Production storage or hardware fix.
Owner reaffirmed autonomous technical execution: trusted channel design and retained-claim recovery
are engineering work to complete, not decisions to send back to the owner. Repository work
continues; paid/provider operations, live migrations, deployments and activation stay separately gated.
Deletion during external verification was reproduced for both subscriptions and permanent packs;
minimal unresolved evidence now survives with no entitlement keys or purchase timestamp.
Retained-claim provider reconciliation is implemented in the current candidate behind the separate
exact-true/default-off `LEARNBOX_DELETED_CLAIM_RECONCILE_ENABLED` gate and migration 0076.
It records evidence only, with environment/money validation, bounded retries, per-claim locks and
no account/access restoration; it preserves the existing no-claims Admin/learner privacy boundary.
The focused first pass (45 tests, Website typecheck and 76-migration validator) passed before the
additional restricted-role/deletion-race checks; full final-head validation is still required.
Learner receipt/history now includes its own
subscription attempts without manufacturing permanent-pack ownership.
All HTTP subscription sales/offers are unconditionally interlocked off, even with sales flags true:
[ADR 0019](docs/architecture/ADR/0019-subscription-checkout-release-interlock.md).
This contains native direct-POST leakage without pretending that User-Agent or the client bridge
is a trusted channel. Web/native channel architecture, retained-claim operational recovery and
Bazaar/Sibapp lifecycle proof remain pre-sale blockers. Current APIs and synthetic component QA are
not deployed/authenticated E2E or paid-provider evidence. No live system was changed.

**Admin phone sign-in visibility fix — IN REVIEW.** Production still has the OTP server route and
SMS configuration enabled, but the running Admin artifact was built without
`NEXT_PUBLIC_LEARNBOX_ADMIN_OTP_UI_ENABLED=true`, so its sign-in page exposes only Passkey. The fix
moves both public Admin sign-in surfaces into one tracked release-build matrix read from the exact
source commit; the official image builder now fails closed unless both Passkey and phone OTP are
compiled in. UI and deployment-contract regressions cover the phone toggle. No Production artifact
has been changed yet.

**LearnBox League — RELEASED 2026-11-02 (`learner/v1.4.0`).** Live for all learners. Open follow-ups:
league tables stay in the “forming” state until 10 learners are active in one week (3 at release);
league notifications/reminders are not built.

**Draft-only fix/media-image-url-deadline (2026-10-21):** Bounded fallback image URL download through body read; targeted mock regression. Independent of historical AvalAI timeouts; no provider call or Production change. PR link and CI are recorded in the PR itself.

**Flutter mobile prototype removed — 2026-10-24 (owner decision), CLOSED.** The `apps/mobile`
Flutter app (and its exclusive CI/scripts: `test:mobile-start-content`, `verify:mobile-start-content`,
`verify:mobile-visual-assets`, `test:mobile-android-storage`, `sync:review-sync-wire-contract`/
`verify:review-sync-wire-contract`) were deleted. It had never shipped — no build, signing key,
store listing or placeholder artifact — and auth/sync were dormant. Removed because the approved
Android direction is a thin Kotlin native shell (WebView) around the existing Learner PWA, not a
Flutter rewrite; see `docs/release/VERSIONING.md` ("Android releases") and
`docs/operations/AGENT_ACTIVE_BRIEF.md`. The `mobile` required CI check (`.github/workflows/quality.yml`)
is now a permanent no-op placeholder so branch protection's required-check list is unaffected.
`packages/learning-engine/src/review-sync-wire-contract.ts` was kept (still used by
`apps/website/lib/learner-review-web-http.ts` / `mobile-review-http.ts`); only its Dart-fixture sync
step was removed. Android implementation itself is **not started** and requires a separate owner
start-approval before any code, account, build or store action.

**Production release 2026-10-16 — DEPLOYED; next is the first real pack (owner-operated).**
Product source `15e6783` runs on the Iran host (App `87490d60…`, Admin `ba7cfcf5…`, schema `0038`);
`main` adds release tooling and documentation only (no deploy needed). Text AI and Media AI are on in the Admin. Payments
stay off. Current truth, the title-to-publication workflow, and rollback:
`docs/operations/ADMIN_PRODUCTION_STATUS.md`. Host operations, backups and disaster recovery:
`docs/operations/IRAN_PRODUCTION_RUNBOOK.md`, with host-mirrored files under
`infrastructure/production/iran/`. It replaced Draft PR #423, which is closed; its branch is kept as
history. Unfinished items:

- First real pack: owner runs it in the Admin; paid steps are owner clicks only.
- #427 Starter adjective values: open, owner editorial decision.
- #428 Admin rejects the Starter pack id: open, separate fix PR.
- ArvanCloud timeout on long Admin AI requests: unverified risk, not reproduced.
- Host leftover `secrets/neon-source.env`: unused; removal is a separate owner decision.
- The private media-smoke pack `internal-media-test-20261016` stays Draft with three unaccepted
  candidates until the owner reviews it.

The entries below are earlier work. They are history unless they say otherwise.

**Learner PWA v1.2.2 — DEPLOYED to Production (2026-10-12T17:48:55Z).** Enables four
previously merged and separately reviewed Learner client features in one coordinated build:
`NEXT_PUBLIC_LEARNBOX_QUEUE_QUARANTINE`, `NEXT_PUBLIC_LEARNBOX_SESSION_EXPIRY_UX`,
`NEXT_PUBLIC_LEARNBOX_SERVER_SESSION_PLAN` and `NEXT_PUBLIC_LEARNBOX_GOAL_UX_REMOVED`, all `true`
as Dockerfile/compose build-arg defaults and in `app.env.example`, with the Learner version source
`apps/website/package.json` at `1.2.2`. Their server counterparts were already enabled in
Production; no server configuration, migration, grant or learner row was touched. The already-live
binary review UI and every unrelated flag are unchanged. Because Next.js inlines `NEXT_PUBLIC_*` at
build time, the values were verified differentially in the built artifact (candidate vs a
live-equivalent control build), not only in configuration. **Production now runs this release** as
image `sha256:051f8697037fa4da68bb81499f4e0d4c220fff0a45cdf67e97487ab4a5adf190`
(`APP_SOURCE_SHA=54ba3042c02edd22c87872650ef2bdcb41836f2d`), built `linux/amd64` on the development
machine with all five client build args passed explicitly, transferred by `docker save` + `scp` with
`sha256 ae4ffc77…` identical on both ends, checked first as a throwaway container off the edge
network (`/api/health` 200 with `database: ok`, `/api/banners` 401, store purchase 403, clean logs),
then switched by digest pin: healthy, `RestartCount=0`, failing streak `0`, and the chunks Production
serves carry all five markers. Rollback remains `sha256:65cd7969…` (Learner 1.2.1), kept as image,
tar and `app/compose.yaml.pre-v122`; no migration shipped, so rollback is an image swap only.
**Tagging this release and publishing it on GitHub remain separate owner-authorized actions.**

**Versioning, GitHub Releases and AI continuity — merged as PR #419 (`main` at
`6aedc70f`, 2026-10-12).** Establishes independent Semantic Versioning for the Learner PWA, Admin
Web and the future Android app, each from its own authoritative source
(`apps/website/package.json`, now `1.2.2` for the v1.2.2 candidate; `apps/admin/package.json` =
`0.1.0`, `apps/mobile/pubspec.yaml` = `0.1.0+1`), with the component tag namespaces `learner/vX.Y.Z`,
`admin/vX.Y.Z` and `android/vX.Y.Z` and prerelease identifiers `-beta.N` / `-rc.N`. The existing
`v1.0.0`–`v1.2.1` tags and their GitHub Releases are preserved untouched as the historical
learner line; no published version was invented, and Admin and Android keep pre-release package
versions because neither has ever published a release. Subtle version labels now render at the
bottom of the Learner Profile screen and the bottom of the Admin RTL sidebar, each from its own
build-injected source (`NEXT_PUBLIC_LEARNBOX_LEARNER_VERSION`,
`NEXT_PUBLIC_LEARNBOX_ADMIN_VERSION`) with no shared constant and no hardcoded fallback — an
uninjected build renders no label rather than a placeholder.
`scripts/validate-version-sources.mjs` (`pnpm verify:version-sources`, wired into `pnpm check`)
fails if either product can display the other's version. The release architecture, including
Android `versionName`/`versionCode`, signed-artifact handling, shared-backend compatibility and
the separation of GitHub Release from Café Bazaar / Google Play publication, is in
`docs/release/VERSIONING.md`. `docs/operations/AGENT_ACTIVE_BRIEF.md` is now the single
provider-neutral entry point and records the unambiguous current state: Admin and Dashboard
deployed and operator-verified, Learner PWA Production separate and untouched, Zarinpal
credentials and payment activation pending, Android not started, and merge/tag/release/deploy as
four distinct owner-gated actions. **No tag was created, no GitHub Release published and nothing
deployed** — all three remain owner-authorized actions.

**Admin stabilization — two confirmed defects fixed, merged and now LIVE (2026-10-12).**
The Admin panel is deployed and reachable behind Passkey, the owner's real sign-in is recorded in
`admin_passkey_credentials`, and Support, content read, content review, presentation and store
administration are enabled. Two defects found by running real statements as the real
`learnbox_admin` role are fixed on `main` and, since the Admin deployment from `079a94a7` on
2026-10-12, **in Production**: `postgres-admin-payments-store.ts` read admin roles from a
non-existent `admin_user_roles`
(`42P01`), fixed in PR #394 (`f5c27a08`); and the content workspace had `SELECT`-only privileges, so
every content mutation would have been a `500`, addressed by `0033_admin_content_management_grants`
in PR #395 (`8631565a`) — applied to Production, whose head is now
`0034_admin_pack_metadata_grants` (34 ledger entries). Both carry regression tests that fail
without their fix. Content mutations, both AI capabilities, splash replacement and payments stay off;
AI needs `LEARNBOX_AI_API_KEY` and splash needs `BLOB_READ_WRITE_TOKEN`, both owner-supplied.
Capability states, flags, prerequisites and the exact owner authorizations still required:
`docs/operations/ADMIN_PRODUCTION_STATUS.md`. The Admin UI/UX redesign is a separate planned
workstream (`LB-B36` in `BACKLOG.md`) and was deliberately not started.

**Production synchronization — database migrations `0024`-`0032` APPLIED to Production
2026-10-09.** `main` could not be synchronized to Production because migrations `0024`-`0026`
create six tables and grant no privileges to any role: applying them as they stood would have
aborted the nightly `pg_dump` the same night (the 2026-10 outage, repeated) and left Admin reads
failing under the least-privilege roles, while `0026` could not be retried after an interrupted
apply and `0029` took transaction control away from the runner. `0032_role_grant_repair.sql` now
carries the whole privilege matrix — verb-level grants for the learner and Admin roles, `SELECT` on
all tables **and sequences** for the backup role, and `ALTER DEFAULT PRIVILEGES` so a future table
cannot repeat the failure — and `pnpm verify:migrations` enforces the three authoring rules from
`0024` onwards. The release-readiness checklist, stop conditions and rollback limits are in
`docs/release/PRODUCTION_SYNC_0024_0032.md`; the operational half is in
`docs/operations/BACKUP_RESTORE.md`.

Production schema head was `0032_role_grant_repair` (32 ledger entries, 45 tables) after this
synchronization, applied as
`neondb_owner` after a verified backup and isolated restore drill: `applied 9`, all 9 new ledger
checksums matching the repository, 0 objects unreadable by the backup role, `pg_dump` through the
restricted role succeeding, and every learner `xmin` digest unchanged. Full evidence:
`docs/release/PRODUCTION_SYNC_0024_0032_EXECUTION.md`.

**The learner application was then deployed from `fa44d21` on 2026-10-09T14:33Z** (separate owner
authorization, learner only). Production runs digest
`sha256:65cd79695c1c0352c49e5c2b69d7c31be058ac034f26a4355390c45bf0e7c495` with
`APP_SOURCE_SHA=fa44d21a0e0604960becd66a8ab6e2d935911700`, healthy, `RestartCount=0`, then on schema
head `0032` and still the running learner image today (schema has since moved to `0034`). The learner
fingerprint (counts, `md5`,
`xmin`) is identical before and after the switch, and the two sample banner rows that M4.3's wider
delivery predicate would newly have surfaced (`banner_sample1`, `banner_sample2`) were deactivated
with owner authorization, leaving `banner_sample3` as the only delivered slide, exactly as before.
Full evidence: `docs/release/LEARNER_DEPLOY_FA44D21.md`. Still open from that deployment:
device-level learner QA (OTP login, a review round trip, progress) was not exercised, and the first
unattended backup after the backup fix (`2026-10-10T02:32Z`) has not been observed. Admin
deployment, enabling any flag and activating payment remain separate owner approvals.

**Phase: Admin control plane (opened 2026-10-04).** The Learner/FV phase is closed; see the
closure record below. No fixed launch date exists — it was removed from the active plan on
2026-10-04 and is an explicit owner decision taken later. Active work is scoped to what
materially contributes to launch readiness.

Admin today: real Passkey/WebAuthn auth, a persisted content-review store, splash management and
a rendered RTL workspace shell — but a single page, placeholder navigation, and a legacy route
group (`banners`, `packs` write paths, `gateways`, `transactions`, `users`) that is
**fail-closed to 404 in any production build** and still carries raw SQL plus at least one real
schema mismatch (`users/[userId]` selects `rating`/`created_at`; the real columns are
`grade`/`occurred_at`). Admin **is reachable in Production** since the 2026-10-12 deployment
(`admin.learnboxapp.com`, Passkey-gated, bootstrap enrollment closed); the earlier fixed Caddy 404
no longer applies.

**Phase 3 — Users & Support Control — M3.1, M3.2 and M3.3 merged. Phase 3 development COMPLETE (implemented in repository, not activated).**
Admin can temporarily suspend a learner account and restore it. This is the first support _action_
in Admin: before it, the only user surfaces were a read-only prototype list and detail pair that
are hard-disabled to 404 in any production build, so an account could not be paused without direct
database access.

Account status is one additive column, `users.status` (migration `0028_user_account_status.sql`:
`ADD COLUMN IF NOT EXISTS … DEFAULT 'active'` plus a guarded CHECK, so every existing row is
already valid and no row is rewritten). A named state rather than a boolean, matching
`packs.status`, `card_versions.status` and `purchase_events.status`. No history column: who changed
it, when and why goes to the canonical `audit_logs` from `0003_content_review`, the same trail the
content, splash and Store listing actions write — there is one Admin audit trail, not a parallel
support log.

Enforcement is server-side at two doors, one guard each. `authenticateLearner` is already the single
place a learner request is authenticated, and the single revocation query it runs now also answers
"is this account suspended?" — one predicate added to one existing `SELECT`, so all 22 authenticated
learner routes are covered with no extra round trip and no per-page checks to forget (the function is
renamed `isSessionBlocked`, because "revoked session" stopped being the whole truth). The second door
is sign-in: the identity store that turns a verified phone into a session subject reads the status in
the UPSERT it already performs and returns `suspended` instead of a subject, so a suspended learner
is refused a session rather than handed one every later request would reject. The learner is told
«حساب شما موقتاً غیرفعال شده است؛ برای بررسی با پشتیبانی تماس بگیرید.» — a correct OTP code is not
reported as a wrong one.

Suspending writes the canonical session cutoff from `0020_session_revocation` in the same
transaction as the status change, so there is no instant where an account is suspended while its
30-day sessions still work. Reactivation deliberately does **not** move that cutoff back: sessions
killed during a suspension stay dead and the learner authenticates again. Nothing else is touched —
identity, learning progress, review history, Pack entitlements and purchase records are all
preserved, and this is asserted as a before/after snapshot rather than described.

The Admin surface is the existing «مدیریت کاربران» view, rebuilt onto the canonical pattern instead
of the hard-disabled legacy routes (which stay disabled, with their raw SQL and schema mismatch, for
the LB-B30 compatibility phase to delete). New canonical routes live under `/api/support/users`
behind a default-off `LEARNBOX_ADMIN_SUPPORT_ENABLED` gate and a `super_admin` role check, and the
mutation carries the same chain as publishing content or changing a price: trusted Origin, Admin
session, per-session CSRF token, recent re-authentication (`428` otherwise), an idempotency key, and
a required human-readable reason. The prototype's «حذف پیشرفت یادگیری» button is gone — learning
reset is explicitly out of pre-launch Phase 3 scope, and shipping a dead destructive control on a
surface that now works would be worse than the 404 it used to hit.

Evidence: a real-Postgres suite drives the real Admin store and the real learner auth predicate
against the same database (default-active migration, immediate cutoff, data preservation, scoped to
one account, idempotent retry, audit contents, reactivation without session resurrection, sign-in
refusal and restoration, constraint rejection, deletion lifecycle still separate and working), plus
route-boundary tests for every refusal. Ten mutations covering each guard were introduced and all
ten were killed.

M3.1 grants no capability in Production: migration `0028` is **not applied in Production**, the
support flag is off, nothing is deployed, and the pending `0024`–`0027` migrations remain pending.

**Phase 3 — M3.2 merged (implemented in repository, not activated).** Admin support staff can now
see a learner's canonical pack access and grant or revoke it by hand. Before this, compensating a
learner for a failed payment meant either direct database access or a fabricated purchase.

The entitlement model is unchanged: a learner owns a pack because a row exists in `user_packs`, and
`apps/website/lib/pack-access.ts` stays the one definition of access. There is no second entitlement
table, no parallel Store model and no mock business logic. What the canonical model could not express
was provenance: `acquisition_type` allowed only `'free'` (M2.3 self-service) and `'purchased'`
(M2.4, pointing at a verified transaction). A support-issued entitlement is neither, and writing it
as either one would be a lie with consequences — as `'purchased'` it would be a paid entitlement
with no payment behind it, and support could no longer tell a real purchase from a manual favour, so
revoke could not refuse to destroy one. Migration `0029_support_pack_entitlements.sql` therefore
widens the CHECK to admit `'support'` and adds the matching invariant: only a `'purchased'`
entitlement may carry a `purchase_event_id`, so a support grant linked to a transaction is
unwritable rather than merely discouraged. One constraint widened, one added, no column, no table,
no existing row rewritten.

A grant writes exactly one `user_packs` row with `acquisition_type = 'support'` and no payment link.
No `purchase_events` row is created, updated or deleted anywhere on this surface, and the Admin role
holds `SELECT` only on that table — support must recognise a verified payment in order to refuse to
revoke it, and must never be able to alter one. Granting to a suspended account is refused (the
entitlement would exist but the learner could not sign in to use it), and granting a published free
pack is refused as meaningless rather than recorded as if it changed something.

Revoke removes only a support-issued entitlement, and the `DELETE` statement itself carries the
`acquisition_type = 'support'` predicate — the guard is the write, not a check above it, so a request
that races past the pre-read still cannot remove anything else. A verified purchase is refused
explicitly: the learner paid, and withdrawing that access is a refund decision with a money movement
behind it, which M3.2 deliberately does not implement. A free self-activation is refused too,
because while the pack is published and free the canonical rule grants access with or without the
row, so deleting it would revoke nothing — the screen says that instead of reporting a success that
did not happen. Both directions require a 3–500 character reason, and both write the canonical
`audit_logs` trail (`user_pack.grant` / `user_pack.revoke`) with the reason, the pack, the previous
and resulting acquisition and access state, and the idempotency key.

The Admin surface is the existing «مدیریت کاربران» detail panel with one new section, not a redesign.
Each pack shows the canonical reason access exists — free for everyone, support-granted, purchased
with its verified amount and date, or nothing — and a control appears only where the server has
already ruled the action legitimate, with the refusal spelled out in words everywhere else. The
server re-decides on every request regardless of what the screen showed.

Evidence: a real-Postgres suite drives the real Admin store and then asks the real canonical access
rule whether the learner may read the pack — mocking either side would let the two agree while
production disagreed. It proves immediate access after a grant, access loss after a legitimate
revoke, a byte-identical payment snapshot across every operation, replay safety in both directions,
refusal on purchase and on free acquisition, blast radius limited to one learner, concurrent
duplicate grants collapsing to one row and one audit entry, and the Admin view agreeing with the
canonical rule on every pack it reports. Seventeen mutations of the safety properties were
introduced and all seventeen were killed (`scripts/m3.2-mutation-battery.mjs`).

M3.2 grants no capability in Production either: `0029` is **not applied in Production**, the support
flag is off, and nothing is deployed.

**Phase 3 — M3.3 merged. Phase 3 development is COMPLETE (implemented in repository, not
activated).** Authorized Admin operators can now review what support actually did: Admin →
«عملیات» reads the canonical `audit_logs` trail — timestamp, operator by name, action, target
entity and identifier, the reason the operator recorded, and the safe details the acting code
wrote. Filtering by action, operator, date range and target, and paging, happen entirely on the
server, so what an operator sees is a complete answer to the filter they set rather than one page
searched in their browser.

M3.3 adds **no migration and no grant**: the trail is the `audit_logs` table from
`0003_content_review`, and `learnbox_admin` already holds `SELECT` (and `INSERT`) on it with no
`UPDATE` and no `DELETE` (`infrastructure/database/db-roles-p0.sql`). Read-only is therefore
enforced three layers down and not as a UI convention: the route exports `GET` and no mutation
verb, the store issues nothing but `SELECT`, and the database role could not rewrite a record even
if asked. No second audit table, no projection, no audit event of its own — the viewer reads what
the six existing producers already write.

Stored metadata is treated as untrusted display data, because six independent producers write it
and future ones will too. One module decides what a reviewer may see: only a plain JSON object is
read, credential-shaped and internal correlation keys (`*_key`, token, secret, session, hash) are
listed but shown as «پنهان‌شده» so redaction cannot be mistaken for absence, and every key, value
and row count is bounded. Recorded values are never rewritten to be safe — React escapes them at
render time, so markup in a record displays as the characters that were recorded.

The same change wires «کاربران» to the M3.1/M3.2 support screen. That screen's only mount was the
superseded `AdminWorkspace` shell, so account suspension and manual pack entitlements existed as
working, tested APIs behind a destination the real router could not open — a nav entry that routes
nowhere is indistinguishable from an unbuilt feature, and Phase 3 cannot be complete while that is
true. `UsersManagement` itself is unchanged; it is framed in the approved shell.

Evidence: a real-Postgres suite produces genuine M3.1 and M3.2 events by calling the real
`setUserStatus` and `setPackEntitlement` — not hand-written rows, which would prove only that the
viewer can read its own assumptions and would stay green on the day a producer renamed an action
and left the trail unreadable. It then proves Phase 1 content-review and Phase 2 Store records stay
readable alongside Phase 3 records, that filters combine conjunctively and honour a date window,
that paging drops, repeats and reorders nothing, that page size is clamped, that an operator
without the role is refused, that an action survives its actor being anonymised by account
deletion, and that reading the trail writes nothing to it. Twenty-two mutations of the safety
properties were introduced and all twenty-two were killed
(`scripts/m3.3-mutation-battery.mjs`).

Support documentation for Phase 3 closure is `docs/operations/ADMIN_SUPPORT_RUNBOOK.md`: disable
versus permanent deletion, reactivation and session behaviour, manual pack grant/revoke, purchased
entitlement protection, required reasons, audit log usage, and escalation for the actions Admin
deliberately does not expose. The owner-approved audit retention policy — **minimum one year** — is
documented there; no retention scheduler was built, because nothing in the application prunes audit
records and retention beyond the minimum is an infrastructure concern.

M3.3 grants no capability in Production: nothing is deployed, the support flag is off, and
migrations `0024`–`0029` remain unapplied in Production.

**Phase 4 — App Presentation — M4.1 merged (implemented in repository, not activated).** Admin's
splash capability is now reachable and its learner delivery actually works. «نمایش اپ» was a
sidebar entry with no destination, the reviewed `SplashReplacementPanel` was mounted on the home
workspace underneath the content-review queue, and the learner endpoint answered `404` even though
Production holds a promoted splash: `readLaunchSplashConfig` refused to build the route without
`BLOB_READ_WRITE_TOKEN`, a credential the route does not need and Production does not have. The
owner had replaced the splash; no learner ever saw it.

The fix is wiring plus one deleted condition. «نمایش اپ» resolves to a new `PresentationWorkspace`
that mounts the existing panel — moved, not copied, so there is exactly one place where
presentation is managed and no second mutation surface for the same singleton. Vercel Blob becomes
what the route already treated it as: an optional legacy fallback behind the canonical
`splash_versions.image_data` read. A missing token now removes the fallback instead of the feature.
The cached launch image is bounded to a minute so a revert becomes visible promptly.

M4.1 also adds the revert the owner required: deactivate the dynamic splash and return the app to
its approved bundled image. Reverting deletes the single `current_splash` pointer row and nothing
else — every `splash_versions` row, its bytes, its object key, the replacement history and the
audit trail survive, so a reverted splash stays re-promotable and stays available as evidence. It
runs under the same advisory lock as promotion, writes `splash.reverted` to the canonical
`audit_logs` in the same transaction as the deactivation, and is idempotent by construction: a
repeated revert finds no pointer, writes nothing and reports `already_default` rather than claiming
a change it did not make. The route carries the replacement route's full guard chain — trusted
Origin, Admin session, per-session CSRF, recent re-authentication (`428` otherwise) — and no
idempotency key, because a key would add a failure mode to an operation that cannot double-apply.

Migration `0030_splash_revert_to_default.sql` is privilege-only: a guarded
`GRANT DELETE ON current_splash TO learnbox_admin`, mirroring
`infrastructure/database/db-roles-p0.sql`. No schema change, no data change, and no `DELETE` of its
own — the grant covers the pointer table only, never `splash_versions`.

Evidence: a real-Postgres suite applies every migration, promotes a version whose bytes live in
`image_data`, and drives the real learner route with no blob token configured — so "the Admin
promoted it" and "a learner receives it" are proven to be the same fact. It also proves an
uploaded-but-unpromoted version is never deliverable, that revert produces `404` with the version
row and its bytes intact, that a repeated revert adds no second audit record, and that a reverted
version can be promoted again. Seventeen mutations of the delivery, revert, guard and reachability
properties were introduced and all seventeen were killed
(`scripts/m4.1-mutation-battery.mjs`). `scripts/validate-owner-splash-boundary.mjs` now also fails
if the blob token is reintroduced as a delivery requirement or if the store gains a statement that
destroys a version or its history.

M4.1 grants no capability in Production: nothing is deployed, `0030` joins `0024`–`0029` as
unapplied, and `LEARNBOX_OWNER_SPLASH_REPLACEMENT_ENABLED` remains absent from the Production
environment, so `/api/launch/splash` still answers `404` there. Production delivery of the promoted
splash is a **release-gate item**, not an M4.1 claim. Admin splash _management_ additionally still
requires `BLOB_READ_WRITE_TOKEN` for uploads (`admin-splash-server.ts`), which is deliberately
unchanged in M4.1 and carried as release debt.

**Phase 4 — App Presentation — M4.2 merged (implemented in repository, not activated).** Admin can
now manage the learner home-screen slider: list, create, edit, activate, deactivate and reorder
real slides. Before M4.2 the only banner write path in the repository was the legacy prototype
route — raw SQL, no authentication, no guard, hard-disabled to `404` in any production build — so
the three sample banners Production serves could only be changed with direct database access.

The slider is the canonical `banners` table (`0022`), not a new model. That table already carried
title, description, `link_type`, `link_url`, `sort_order` and `is_active`; the one thing genuinely
missing was the image, because a slide image must be owner-supplied bytes rather than an external
URL a third party controls. `0031_m4_2_presentation_slides.sql` adds `image_data BYTEA` — the same
answer as `splash_versions.image_data`, so there is no new storage provider, no public object path
and no parallel media system — plus a guarded `GRANT INSERT, UPDATE ON banners TO learnbox_admin`
mirrored in `infrastructure/database/db-roles-p0.sql`. No `DELETE` privilege: a slide is retired by
deactivating it, so no operator action destroys a row or an image. The legacy prototype
`app/api/banners/route.ts` is deleted in the same change, because leaving an unguarded writer for
the same table would mean two banner systems and a path around the active-slide limit.

The owner's maximum of three active slides is a database invariant, not a UI rule. It is a
statement about the whole table, so it cannot be enforced by locking the row being written: two
transactions activating two different slides share no row and would both read "two active" and both
commit. Activation therefore takes one transaction-scoped advisory lock before counting, which is
proven against a real Postgres by firing five concurrent activations and observing exactly three
applied and two refused. An active slide must also have canonical image bytes, while deactivating
never requires an image — so a pre-existing row can always be switched off.

Destinations are validated server-side against the canonical kinds: a learner screen from a
five-value allowlist including the Store, a specific pack that must exist (checked in the same
transaction), or a plain public `https` URL — no credentials, no custom port, no IP literal and no
private-network suffix. Store and Pack destinations can be authored now and are delivered in M4.3;
the learner banner route is deliberately untouched, keeps its narrower four-screen allowlist, and
an existing learner build therefore receives neither. Creating, editing, activating and
deactivating are one upsert, because they are one fact — the state of one slide — and splitting
them would let the limit be checked on one path and skipped on another. Reorder rewrites the whole
order in one transaction and rejects a partial list rather than renumbering a subset.

Every mutation passes the splash replacement's own guard chain behind its own default-off
`LEARNBOX_ADMIN_PRESENTATION_ENABLED` flag: trusted Origin and Content-Type, Admin session,
`super_admin` resolved in-transaction from `admin_role_assignments`, per-session CSRF, recent
re-authentication (`428` otherwise) and a canonical idempotency key matched against the canonical
`audit_logs` — so a replay reports the first outcome and writes nothing, including a replayed
create, which reports the slide it originally created instead of making a second one. Writes audit
as `presentation_slide.created|updated|activated|deactivated|reordered` with actor, target and safe
metadata, in the same transaction as the change. Slide bytes have exactly one authenticated read
path, addressed by slide id rather than by object key or path, answered `private, no-store`, and
never present in a list response.

Evidence: a real-Postgres suite applies every migration and drives the real store — the concurrency
proof above, destination refusals, replay safety, the audit trail, deactivation preserving the row
and its bytes, a pre-existing sample banner left byte-identical including its external
`image_url`, and the whole Slider Manager running under a role holding only `SELECT`, `INSERT` and
`UPDATE` on `banners` while `DELETE` is denied. Thirty mutations of the limit, destination, audit,
idempotency, guard, image-path and wiring properties were introduced and all thirty were killed
(`scripts/m4.2-mutation-battery.mjs`).

M4.2 grants no capability in Production: nothing is deployed, `0031` joins `0024`–`0030` as
unapplied, `LEARNBOX_ADMIN_PRESENTATION_ENABLED` is absent from the Production environment, and the
three Production sample banners are untouched. M4.3 owns learner-side slide image rendering, Store
and Pack navigation, safe external navigation, the learner-side maximum of three and the carousel
accessibility correction.

**Phase 4 — App Presentation — M4.1, M4.2 and M4.3 merged. Phase 4 development COMPLETE (implemented in repository, not activated).**
The slider the Admin can author now reaches the learner. Before M4.3 the Slider Manager could
author slides no learner would ever see: `GET /api/banners` served four screen destinations only,
carried no image, and the carousel's pagination buttons sat inside `aria-hidden="true"`.

The delivery rule lives in ONE place. `apps/website/lib/learner-slider.ts` defines what a learner
receives — active, inside its scheduling window, a destination this product will navigate to,
deterministic order, at most three — and both learner routes plus the tests consume it. The route
carries no SQL of its own, and the Admin suite's M4.2 drift guard now asserts exactly that instead
of keeping a copy of the route's query, so the authoring half and the delivery half cannot drift
apart silently. More candidates are read than are delivered, so one unusable legacy row cannot cost
the learner a real slide.

Slide images are the Admin's own bytes. `GET /api/banners/:id/image` serves `banners.image_data` to
a signed-in learner as `image/webp`, `private, no-store`, `nosniff`, same-origin — no public static
path, no second storage system, no `next/image` proxy for protected bytes. The image obeys the SAME
delivery predicate as its slide, so retiring a slide in Admin also stops its image, and an id that
is no longer delivered is a plain `404` rather than a private object that lingers. Anonymous gets
`401` on both routes before any database access. Delivery needs no new privilege and no migration:
both queries run under `SELECT` on `banners` alone.

Destinations navigate for real. Internal screens including the Store; a specific pack opens the
Store with that pack scrolled into view and marked current — the Store's own catalogue and
entitlement reads are untouched, so a slide cannot surface a draft, unlisted or unentitled pack, and
a pack that is not on offer is simply not highlighted; an external link is revalidated server-side
at delivery (public `https` only, no credentials, no port, no IP literal, no private-network name,
identical to the Admin's own validator) and opened with `noopener,noreferrer`.

The carousel keeps its visual identity, auto-rotation, dots, order and responsiveness, and the
accessibility defect is fixed: the pagination container is no longer `aria-hidden` while holding
focusable buttons, each slide is a real button, off-screen slides leave both the tab order and the
accessibility tree, auto-rotation stops for `prefers-reduced-motion`, and swipe was added in a form
that cannot misfire as a tap. Everything degrades to less carousel, never a broken Today: no slides
renders nothing, a failed image falls back to the approved colour, an unreadable slider answers an
empty list, and an unavailable image answers `503`.

Evidence: a real-Postgres delivery suite driven by the real Admin store, a route-contract suite, a
carousel UI/accessibility suite and a Store pack-destination suite — website 1254 passed, Admin 734
passed — plus 53 mutations of the rule, the routes, the carousel and the wiring, all 53 killed
(`scripts/m4.3-mutation-battery.mjs`). Merged as PR #388, reviewed head
`1859ea6f4935041a7aee7115facfe7af75ecbcdb`, squash merge
`adf2cb5528e99974b3c15fabf5a659e346d95b2a` (now `main`); the merged tree
`885f6cfb5043b1c2a0663c91cf5b1cfb7f939a55` is byte-identical to the reviewed head and required CI
was 4/4 green before and after the merge.

M4.3 grants no capability in Production: nothing is deployed, no migration was added and none was
applied, `LEARNBOX_ADMIN_PRESENTATION_ENABLED` remains absent from the Production environment, and
the three Production sample banners are untouched. Re-verified after the merge:
`app.learnboxapp.com/api/banners` answers `401` to an anonymous caller on the pre-M4.1 build,
`/api/banners/<id>/image`, `/api/launch/splash` and `/api/presentation/slides` all answer `404`,
and `/api/health` reports `ok`.

**Phase 4 release gate — debts carried forward (not closed by development completion).** Phase 4 is
development complete, not released. Before any Production activation of Phase 2–4 work:

- Migrations `0024`–`0031` are all unapplied in Production and are a deploy prerequisite.
- `0026` and `0027` add **no** `learnbox_admin` grants, so Admin reads of `store_listings` and
  `purchase_events` fail under the least-privilege roles. Fix before the Production deploy.
- Admin splash **upload** still needs `BLOB_READ_WRITE_TOKEN`, which Production does not have; the
  M4.1 DB-first splash _delivery_ and revert do not need it.
- M2.4 Zarinpal **live** verification is still pending — no real Merchant ID has been exercised, so
  the paid path is proven only against the provider contract, not against production money.
- Every Admin capability flag (`LEARNBOX_ADMIN_PRESENTATION_ENABLED`,
  `LEARNBOX_ADMIN_SUPPORT_ENABLED`, `LEARNBOX_ADMIN_CONTENT_PACKS_MANAGE_ENABLED`) is default-off and
  absent in Production, and Admin itself is unreachable there (Caddy answers a fixed `404`, the
  container publishes no ports).

Phase 5 is not started and not authorized.

**Phase 2 — Store & Entitlements — M2.1–M2.4 merged (implemented in repository, not activated).**
M2.4 completes the canonical commercial path: a learner can now be charged for a paid pack through
Zarinpal and receive an entitlement only after the payment is verified server-side.

M2.4 extends the existing `purchase_events` table from `0004_billing_foundation` rather than adding
a payment table of its own (migration `0027_zarinpal_paid_acquisition.sql`, additive: new enum
values, four nullable columns, one relaxed `NOT NULL`, one CHECK, one index; nothing dropped or
rewritten). Reused unchanged: `id` as the internal LearnBox transaction identifier,
`provider`/`environment`, `provider_purchase_id` holding Zarinpal's Authority, and the existing
`UNIQUE (provider, provider_purchase_id)` which is the duplicate-payment guarantee. Added because
0004 could not express them: `pack_id` (0004 points a purchase at a `billing_products` row, while a
LearnBox entitlement references `packs.id` — without this, granting would require inventing a
billing product per pack, a second catalogue beside `packs`), `amount_tomans` (the immutable amount
snapshot; verification must send the amount the learner was actually charged, so an operator
re-pricing a pack mid-payment cannot invalidate a correct payment), `provider_reference` (Zarinpal's
RefID, issued only on success, distinct from the Authority which proves nothing), and `updated_at`
(a failure or cancellation has no date otherwise). No currency column: Zarinpal settles in Rial
only and prices are Tomans, so the unit stays in the column name as it already is on
`packs.price_tomans`. `product_id` loses its `NOT NULL` and the new CHECK makes the pack-purchase
and store-purchase shapes mutually exclusive and each internally complete.

Three learner routes. `POST /api/store/purchase/initiate` is authenticated and same-origin
(`guardMutation` before the session read); the body carries a pack id and nothing else, and the
server decides publication, listing, free/paid state and amount from the canonical tables — a
client-supplied price, flag or ownership claim is never read. It records a `pending` transaction and
returns the gateway URL; it grants nothing. `GET /api/store/purchase/callback` is the Zarinpal
return URL and is deliberately unauthenticated: the provider redirects the learner's browser, so a
same-origin check would reject the gateway itself. Its query parameters are a hint, never proof —
`Status=OK` triggers a verification call to Zarinpal with the stored amount, and only Zarinpal's
answer settles the transaction. It ignores the caller's session entirely and grants to
`purchase_events.user_id`, so a second learner replaying the URL acquires nothing. It redirects with
only the internal transaction id and never renders an outcome. `GET /api/store/purchase/status`
returns the learner's own receipt, with ownership enforced as a `WHERE` clause.

Settlement is one statement whose `UPDATE … WHERE status = 'pending'` is the idempotency lock, with
the entitlement inserted from that update's own result under `ON CONFLICT DO NOTHING`. A replayed or
concurrent callback therefore produces no second transaction and no second entitlement, and a late
non-OK callback cannot revoke a verified sale. A provider or network failure leaves the row
`pending` and reports an unresolved outcome — never a failure — because the learner may have paid.
Zarinpal's code 101 (already verified) is treated as success, not rejection. All gateway protocol
lives in one adapter behind an injectable `ZarinpalProvider`; the canonical pack-access rule from
M2.2 remains the single authority on access and imports nothing provider-specific.

The learner payment result is an in-app surface with five visually distinct states — success
(pack, amount, Zarinpal RefID, internal transaction id, date, «شروع یادگیری»), failed, cancelled,
verifying/pending, and unresolved. It never derives the outcome from its own input: it fetches the
receipt as the authenticated learner, so editing the URL cannot manufacture a success screen.

Admin gains two read-only surfaces inside the Store workspace: the real `purchase_events`
transaction list (internal id, learner, pack, amount, provider, canonical status, Zarinpal
reference, timestamps) and a Zarinpal configuration status panel. There is **no Admin write path
for the merchant credential**, and this is a decision rather than an omission: the repository keeps
third-party credentials in server environment variables (SMS.ir, database, object storage), so
accepting the merchant id through an Admin form would mean either a live payment secret in a
plaintext application table or a new encrypted-secrets subsystem with its own key management and
rotation story — both larger and weaker than the pattern already in use. Admin therefore never
reads `ZARINPAL_MERCHANT_ID` at all (it runs as its own deployment, so reading it would report on
the wrong environment, and provisioning a payment credential to a service with no use for it would
widen the secret's blast radius for a status label). Credential validity is reported from the only
thing that genuinely proves it — whether a payment has ever been verified in that environment —
giving «تنظیم نشده» / «تنظیم شده — در انتظار نخستین پرداخت موفق» / «آماده». No sales summary, no
revenue aggregation, no finance dashboard. The dead `payment_logs`/`payment_gateways` FinancePanel
stack is untouched and stays gated off.

**M2.4 implementation complete is NOT live-Zarinpal verified.** The owner does not yet hold a real
Merchant ID, so no real transaction has ever been performed and none was attempted: contacting the
live gateway with a fake credential is forbidden and would prove nothing. Every business rule is
proven against a real Postgres with a deterministic provider fixture implementing the same
interface the production adapter does. What remains for later, once the owner receives the real
Merchant ID: set `ZARINPAL_MERCHANT_ID`, `LEARNBOX_ZARINPAL_ENABLED=true`,
`LEARNBOX_PUBLIC_APP_ORIGIN` and `ZARINPAL_SANDBOX=false` on the learner runtime (server-side
only), register the callback URL `<origin>/api/store/purchase/callback` with Zarinpal, list a
genuine paid pack at a real owner-decided price, then complete ONE real end-to-end transaction and
confirm the verified transaction, the RefID and the granted entitlement. Until that transaction
exists the gateway status is «در انتظار نخستین پرداخت موفق» by design. `ZARINPAL_SANDBOX` defaults
to sandbox unless explicitly `false`, so a configuration mistake cannot silently take real money.

M2.4 grants no new capability in Production: migrations `0024`, `0025`, `0026` and now `0027` are
**not applied in Production**, nothing is deployed, no paid pack exists, no commercial price was
invented, and the paid flow is inert without the merchant credential. Cafe Bazaar and the Android
purchase flow remain out of scope and unimplemented, as Phase 2 requires.

M2.1–M2.3 as previously recorded: migration `0026_store_listings.sql` creates one additive
table keyed 1:1 on canonical `packs` (`pack_id` is both primary and foreign key, so a pack cannot
carry two listings and a listing cannot exist without a pack). The listing owns commercial state
only — `store_status`, `featured`, `display_order`, `cover_object_key`, `commercial_summary`,
`listed_at` — while `price_tomans`, `category` and `is_free` remain canonical on `packs` and are
read through the join, so no second source of truth for commercial facts exists. Admin `#store`
(«فروشگاه») is reachable through the real `AdminWorkspaceRouter`, replacing the frozen design's
route-less sidebar slot, and manages listing/unlisting, featured state, display order, cover and
commercial summary against real canonical packs. The store module writes exactly two tables,
`store_listings` and `audit_logs`, and never pack, card, media or ownership tables; content is
read-only on the Store surface and content fields in a Store request are ignored rather than
forwarded. Mutations require the `content_publisher` role — the same authority as publishing
content — plus Origin/Content-Type, session, per-session CSRF, fresh re-authentication, a uuid
idempotency key, and the store status the operator observed (stale writes return 409). `listed_at`
is server-owned. It rides a new default-off `LEARNBOX_ADMIN_STORE_ENABLED` gate, set nowhere in the
repository and absent in Production. M2.2 made pack access entitlement-aware through a single
canonical rule (`published AND (is_free OR entitled)`) in `apps/website/lib/pack-access.ts`, where
`store_listings` never grants content access. M2.3 made «فروشگاه» a primary learner destination in
the bottom navigation and made free acquisition real through one idempotent statement.

While validating M2.1, the M1.6 lifecycle mutation guard was found to read wall-clock time while
its own read path honoured the injected clock, even though its dependency contract already declared
`now?: () => Date`. That made session-expiry behaviour non-deterministic and had already broken 20
pre-existing lifecycle route tests on `main` once real time passed the fixture's fixed expiry. The
guard now honours the injected clock. Production behaviour is unchanged (no clock is injected in
production), and the full Admin suite returned to green.

**Phase 1 — Content & Packs — CLOSED 2026-10-06 (implemented in repository, not activated).** The
authoring, import, AI-generation and media layers were deliberately draft-only and nothing in the
repository could move canonical content to `published`; the sole publish path was the
hard-disabled legacy `PATCH /api/packs` prototype, which carried no role check, no readiness
evaluation and no audit, and would have published draft and rejected cards alike. The canonical
lifecycle now exists end to end: `draft/ai_generated → needs_review → approved → published`, plus
non-destructive `archived`/`deprecated` deactivation. Publication requires the
`content_publisher` role — distinct from the `content_reviewer` who approves — a fresh
re-authentication, an idempotency key and the status the operator acted on; readiness is
re-evaluated server-side on locked rows by the canonical domain layer, and every transition writes
`audit_logs`. Only canonical `packs` and `card_versions` rows are written, so Admin publish and
learner visibility cannot diverge, and no migration was required. It rides the existing default-off
`LEARNBOX_ADMIN_CONTENT_PACKS_MANAGE_ENABLED` gate, which is set nowhere in the repository and is
absent in Production. This milestone published no content itself. Production had already reached
the reviewed-and-published state before M1.6 by the earlier path: 35 persisted
`content_review_decisions`, 210 `content_review_checks`, and the `learnbox_start_a1_essentials`
pack published on 2026-09-25 with **35/35 card versions published**. Phase 1 therefore closes on
merged capability plus that pre-existing Production content state; the lifecycle code itself is
merged but **not deployed** (Production still runs `APP_SOURCE_SHA=6d6aa724`), and activation
remains a separate, separately-authorized release action. _(Superseded 2026-10-09: the learner
application now runs `fa44d21`, so this code is deployed; it stays inert because
`LEARNBOX_ADMIN_CONTENT_PACKS_MANAGE_ENABLED` is still set nowhere — see
`docs/release/LEARNER_DEPLOY_FA44D21.md`.)_

Mona's test account continues to receive real learner activity (3 events at 08:37Z on
2026-10-04, after FV closure). This is expected ongoing use, not a deployment side effect;
Bahram's control fingerprints remain byte-identical.

**Functional Validation — COMPLETE AND RELEASED (closed 2026-10-04).** The final post-FV gate
passed: Bahram's control account is **byte-identical** to the pinned pre-FV baseline on all 10
fingerprints including all three `xmin` digests (58 events / 16 schedules / 1 cursor, combined
`f6f477b2f42a957a15092871655eb277`), proving no row was ever rewritten. Mona sits at her expected
final state (3 events / 3 schedules / 1 plan / 0 rejections), totals reconcile exactly to the two
known accounts (58+3=61, 16+3=19) with zero foreign rows, and the learner fingerprint is identical
before and after the Production deployment. Schema head unchanged at `0023_learning_persistence`
(23 migrations). Closure evidence: `docs/evidence/functional-validation/FV_FINAL_CLOSURE.md`.
Verification was read-only (`BEGIN TRANSACTION READ ONLY … ROLLBACK`); no Production data modified.

**Functional Validation — COMPLETE and PASSED (2026-10-03/04).** The Mona-only learner-state
reset was owner-approved and executed as `neondb_owner` in a single fail-closed transaction
(56 rows, Mona only), then the full real-device journey was validated against Production on
Chrome/Android: login → fresh bootstrap → binary review (both branches) → persistence →
offline queueing → reconnect exactly-once flush → restart/re-login durability → relearning
loop. Bahram remained byte-identical as the isolation control
(`bah_combined=f6f477b2f42a957a15092871655eb277`). Evidence:
`docs/evidence/functional-validation/` — `MONA_RESET_EXECUTION_EVIDENCE.md`,
`FV_DEVICE_TEST_RESULTS.md`, `D_FV_1_OFFLINE_COMPLETION_IMAGE.md`.
Recovery assets `snap-ancient-band-asqfztci` and `br-purple-night-as1ji0k0` are **preserved**
(neither restored nor deleted).

Two UI defects were found; **both are now closed**:

- **D-FV-1** (completion mascot broke when first reached offline) — **FIXED**, PR #358 merged
  as `88c36bd890e61990d3bf6729ccb6665ad8f78b9d`, CI 4/4 green on PR head and `main`, merged
  tree byte-identical to the reviewed head.
- **D-FV-2** (`۶۷٪` under «دقت» misread as progress) — **closed with no code change**; the
  value and its label are correct and adjacent, so there is nothing to repair. Accepted as
  minor UX debt, to revisit only on real learner evidence or the next Today-screen rework.

**DEPLOYED to Production** 2026-10-04. Production runs digest `sha256:953b7b62…`,
`APP_SOURCE_SHA=6d6aa72489dd895299f8a1f4bedb2c205e32e31b`, healthy, restarts 0,
`LEARNBOX_SCHEDULER_V2` ABSENT, `LEARNBOX_BINARY_REVIEW=true` unchanged, health 200.
Production serves SW `v10` with `celebrate-v2.png` precached, so the D-FV-1 fix now reaches
learners. Owner explicitly authorized CP15/CP16/CP17 server runtime to ship in this release
(Production had been 12 commits behind). Rollback remains one line: digest `sha256:cb3090da…`
is still on the host with `compose.yaml.pre-dfv1`. Evidence:
`docs/evidence/functional-validation/D_FV_1_PRODUCTION_DEPLOYMENT_EVIDENCE.md`.

**No product feature work is active** (LB-B35 CP0–CP5 merged and closed; CP6 decision merged; CP7 implementation merged and closed; CP8 staging-activation evidence PASS and CLOSED, web only, below). CP9 (server-side Production cutover) is **CLOSED** as of 2026-10-02; its deferred **D-3** gate has since **PASSED in CP14** (see the CP14 section below); CP10 (D16 native 422 handling) is **CLOSED**; CP11 (documentation/evidence continuity) is **CLOSED**; CP12 (Binary Review UI activation readiness) is **CLOSED** — implementation merged (`51c6b552`) and **now ACTIVE in Production** via CP14; CP13 (replacement artifact build + verification) is **CLOSED**; CP14 (controlled Production deployment + D-3 real-browser observation) is **CLOSED and PASSED** as of 2026-10-02. **The learner Binary Review UI is ACTIVE IN PRODUCTION.** v1.2.0 and the v1.2.1 security patch (`LB-B29`) are released and
closed (below), and the Admin P0 credential cutover (`LB-B30`–`B33`) is complete (next section).
Nothing further is approved for implementation: P1 compatibility and Admin redesign have **not** started. Deferred but not cancelled:
`LB-B19` (reminders), `LB-B28b` (photo upload), `LB-B17` (Store).

## LB-B35 CP15 — Scheduler V2 Contract & Client-Parity Readiness — CLOSED 2026-10-03

**Owner closed CP15 on 2026-10-03** without expanding it into native implementation.

**Established:**

- **`schedulerRejected` 422 contract: CLOSED / mutation-proven.** One canonical definition
  (`packages/learning-engine/src/review-sync-wire-contract.ts`), four TypeScript boundaries bound to
  it, and a generated fixture (`apps/mobile/test/fixtures/review_sync_wire_contract.json`) consumed by
  a Dart conformance test.
- **Contract drift protection: CLOSED.** `verify:review-sync-wire-contract` runs inside `pnpm check`
  (required job `quality`); the Dart test runs in required job `mobile`. Mutations M1/M2/M3/M5/M6 each
  fail CI, including the case where a rename is propagated to the fixture.
- **Native binary semantic direction: OWNER DECISION RESOLVED — adopt known/unknown** (Decision A,
  2026-10-03), with mandatory backward compatibility.
- **Native implementation/parity:** implementation **MERGED in CP16** (2026-10-03, `dba892ad`), but
  **native semantic parity remains OPEN** — the native binary UI ships **default OFF** and Production
  native sync is still dormant, so there is no field evidence. See the CP16 section below.
- **Scheduler V2: OFF / NOT AUTHORIZED.** `LEARNBOX_SCHEDULER_V2` remains ABSENT.
- **Production: UNCHANGED** (`sha256:cb3090da…`, `APP_SOURCE_SHA=d4ea6558…`, RestartCount 0, healthy).
  Production was not deployed or modified to close CP15.

**Test-record correction (not a product defect).** A verification chain appeared to fail with exit 1.
Cause: the harness filtered Node's `--test` output with `grep -E '^# (pass|fail)'`, but the reporter
prefixes summary lines with `ℹ`, so the grep matched nothing, returned 1, and `&&` aborted the chain
before the remaining tests ran. Re-run directly, the attribution tests are **6/6 passing, exit 0**.
No product code was implicated.

**Commits:** `a919ab88` (contract + attribution tooling), `e98fc76` (pin-test hardening + verified
adversarial findings), plus this closure commit. Branch `feat/lb-b35-cp15-contract-parity`.

**Evidence:** `docs/planning/LB_B35_CP15_CONTRACT_PARITY_READINESS.md`.

## LB-B35 CP17 — Native Binary Rollout Readiness — MERGED / CLOSED — NOT ROLLED OUT 2026-10-03

**Owner approved repository merge only on 2026-10-03.** PR **#353** squash-merged
with head pinning: reviewed head `22c1351bcc7fcd15248284539bb598670121177a`
(code candidate `10bf37e31b6dcdca244d935cd8c2fb16f74745c6`, `apps/` and
`packages/` byte-identical between the two), base `5a12fcf5`, merge commit
**`e79b1f4fe083920c2578b50cbed4a6954e71bf12` = current `main`**. The merged
`main` tree `f481db38fe5642966f4b36d75d1ec8fc663654a1` is **byte-identical to the
reviewed head tree**, so the mutation and suite evidence below transfers without
re-running. Required CI was 4/4 green on the exact head; the
`learnbox-admin-preview` Vercel failure is pre-existing, non-required, and
Admin stays deliberately contained.

**The merge authorizes nothing beyond the repository.** It did NOT deploy, did
NOT change Production configuration, did NOT set
`LEARNBOX_BINARY_REVIEW_CREATION`, did NOT distribute a Native build, did NOT
enable the Native Binary UI or the real Native transport, and did NOT activate
Scheduler V2. Production re-verified read-only after merge and unchanged: digest
`sha256:cb3090da…`, `APP_SOURCE_SHA=d4ea6558…`, `RestartCount=0`,
`LEARNBOX_BINARY_REVIEW=true`, `LEARNBOX_BINARY_REVIEW_CREATION` absent,
Scheduler V2 absent, health 200.

**Final evidence (candidate `10bf37e3`, tree-identical to merged `main`):**
mutation **23 applicable / 23 killed / 0 survived / 0 aborted / 0 timed out**,
8/8 fingerprints restored byte-identical; suites learning-engine **188**, api
**178**, website **809** (+160 skipped), mobile **356**; `flutter analyze`,
`dart format`, `prettier --check` and `tsc -b` all clean with per-gate exit codes
captured. Independent reviewer of record: Codex `provider=openai-codex`,
`model=gpt-6-sol`, attribution mechanically verified.

**Final dispositions:** F1 server-side root cause FIXED · F2 end-to-end UI
consumption FIXED · F3 persistent production composition FIXED · F5 flag-blind
boundary FIXED (retryable 503) · H1 rollout decision, not a repository defect ·
H2/H3/H4 confirmed and FIXED with regressions · H5 REJECTED after reproduction
against CP10/D16 · M1/M4 parent-discovered, FIXED with regressions · **M18 filter
KEPT** (load-bearing: batch caps at 20 while the queue is unbounded, so "unknown
id" and "known but unsent" are different states) · **M20 FIXED** (creation
disable dominant) · **M21 FIXED** (production composes through the one covered
factory) · **R2 FIXED** (a creation disable survives server silence).

Full evidence: `docs/evidence/cp17/CP17_NATIVE_BINARY_ROLLOUT_READINESS.md`,
`docs/evidence/cp17/mutation-run-authoritative.txt`,
`docs/evidence/cp17/independent-review-2-narrow.md`.

### Blockers carried into the next checkpoint (rollout remains NOT authorized)

1. **`LEARNBOX_BINARY_REVIEW_CREATION=false` must be set explicitly in Production**
   before any binary-capable Native build is distributed. "Absent follows
   acceptance" is a safe library default, not an interlock: absent is
   indistinguishable from unconfigured and acceptance is already `true`.
2. **The Production Native path still wires `DisabledReviewSyncTransport`** and
   must be deliberately resolved and field-ready.
3. **Learner-facing Native binary behaviour/parity is unproven on a real device**
   through the intended production transport.
4. **The first genuinely created binary event remains the downgrade point of no
   return**; quarantine evidence alone does not cross it.
5. **Creation disable must remain dominant** over any local/compiled UI enable.
6. **Acceptance must remain available during drain-only mode** so already-created
   binary events can still synchronize.
7. Pre-first-sync the runtime switch is `unknown` and defers to the compile-time
   gate — harmless while the UI ships default OFF, and precisely why blocker 1 is
   mandatory rather than advisory.

**Corrected facts that durable state must carry (each cost a wrong first diagnosis):**

- **F1 root cause is server-side, not the client.** The poisoning was `items.map()`
  in the API batch parser rejecting the whole envelope for one bad item — not
  anything in the Dart `toWireJson()`. Per-item salvage emits `status: 'validation'`
  per item; envelope-level corruption remains whole-batch.
- **F2 required true end-to-end UI consumption, not merely response fields.**
  Parsing `binaryReview` into `ReviewUploadResponse` looked complete and did
  nothing: the UI gate never read it. A kill switch is only real where the
  interaction is rendered.
- **Creation disable dominates a local UI enable.** `(local ?? compiled) && creationEnabled`.
  The earlier `local ?? (...)` let an explicit local enable short-circuit the operator.
- **Silence is not consent.** An absent or garbage `binaryReview` block must not
  lift a known `creationEnabled: false`; only an explicit server `true` does.
- **Acceptance stays ON during drain.** Creation OFF + acceptance ON is the drain
  state; creation may never exceed acceptance.
- **F3 required persistent production composition, not memory-only tests.**
  Quarantine evidence is memory-only unless production supplies a durable store,
  and `main()` must call the one covered factory — an inline parallel path is
  invisible to tests.
- **F5: `/api/reviews/mobile` was not passing the binary parser option.** The
  boundary was flag-blind; a binary item against a flag-OFF server now returns a
  retryable **503**, never a destructive terminal rejection.
- **First genuinely created binary event is the downgrade point of no return.**
  Quarantine evidence alone no longer crosses that boundary.
- **`LEARNBOX_BINARY_REVIEW_CREATION=false` must be set explicitly in Production
  before any binary-capable Native build is distributed.** "Absent follows
  acceptance" is a safe library default but not an interlock: absent is
  indistinguishable from unconfigured, and acceptance is already `true`.

**Still open / not authorized:** Native UI DEFAULT OFF; Scheduler V2 OFF;
production composition still wires `DisabledReviewSyncTransport`; owner gate
required before `creating`; pre-first-sync switch is `unknown` (defers to the
compile-time gate — harmless while default OFF, documented not fixed).

---

## LB-B35 CP16 — Native Binary Review Migration — IMPLEMENTATION MERGED 2026-10-03

**Owner approved and merged CP16 implementation on 2026-10-03.** PR #350, reviewed head
`2145ed33a28f72f3bdaed044c7dd712bf9bfdb82`, squash-merged with head pinning to
`dba892ad3e621b7300cec14ae4ff92d85828e929`, which is current `main`. The resulting `main` tree
`51da3060f70716fd5dcbc33b5bbec31ee2b744bb` is **byte-identical** to the reviewed candidate tree
(verified by tree-hash comparison, not by diff alone). 17 files, mobile + scripts + docs only; no
server, scheduler, migration, infra, CI or compose changes entered `main`.

CP16 was reviewed while stacked on CP15, then rebased onto post-CP15 `main`
(`git rebase --onto`, no conflicts). Equivalence was proven rather than assumed: at the rebased head
all 17 file blobs were byte-identical to the previously reviewed head
`aedf18ab25f1154721ae8740db12972e06642490`; the final candidate differs in exactly **one** blob,
`scripts/cp16-mutation-pass.sh`, by a deliberate harness fix (below). Historical anchors retained:
tag `cp16-reviewed-stacked-aedf18a` and branch `backup/cp16-reviewed-aedf18a`.

**What merging does and does not do.** It lands the implementation only. The learner-facing native
binary interaction is **default OFF** at build time (`BinaryReviewUiConfig.enabled` is true only for an
exact `'true'` define, so a typo fails safe to four grades). Merging deploys nothing, activates no
flag, and changes no Production configuration.

**Guarantees established (mutation- and probe-proven on the exact merged head):** B-2 **CLOSED** (wire
emits `contentId`, and `response` XOR `grade`, never both); B-3 **CLOSED** (salvage-and-quarantine
replaces whole-queue discard, so one malformed event no longer destroys unrelated queued reviews);
legacy queued reviews survive upgrade with ordering, `clientEventId` and `occurredAt` intact; binary
and legacy events remain distinguishable via the existing per-event `response` discriminator — **no new
version discriminator was required**; old four-grade native clients remain compatible.

**Evidence on the merged head:** mobile 328/328 · `flutter analyze` clean · `dart format` 0 changed ·
TS 1,427 passed · `pnpm typecheck` clean · `pnpm format:check` clean · real compiled-parser
compatibility probe 16/16 · downgrade characterization 5/5 stable · hardened mutation pass 7 killed /
0 survived with the working tree byte-identical before and after · required GitHub CI 4/4 SUCCESS on
the exact head (quality, secrets, mobile, production-stack) · independent adversarial review of the
exact head returned **zero new defects**. Full evidence:
`docs/planning/LB_B35_CP16_IMPLEMENTATION_EVIDENCE.md`.

**Mutation-harness integrity fix (the one commit beyond the rebase).** The mobile suite _regenerates_
`apps/mobile/test/fixtures/cp16_downgrade_queue_states.json` from live queue code, so running it under
a mutant rewrote that committed fixture with corrupt bytes. Because the harness snapshotted only the
four directly-mutated files, the corruption survived the pass and leaked into the working tree as a
tracked modification while the run still reported a clean `killed=7 survived=0`. Snapshot/restore now
covers every file a run can touch (`TOUCHED_FILES`), while the applied-mutant guard still considers
only directly-mutated files (`MUTATED_FILES`) so a regenerated artifact can never be mistaken for an
applied mutant. Detection method worth reusing: fingerprint the relevant files before and after a pass
and compare — a changed fingerprint alongside `survived=0` means the harness is misreporting its own
cleanliness.

### Carried forward — still OPEN after this merge

- **Native semantic parity: OPEN.** Contract-level and probe-level proof is **not** field proof.
  Production native still uses `DisabledReviewSyncTransport`, so no real native client has exercised
  this path end to end. Parity stays OPEN until real rollout evidence exists.
- **Native Binary rollout: NOT AUTHORIZED.** Merging the implementation is not rollout approval.
- **Scheduler V2: NOT AUTHORIZED and remains OFF.** `LEARNBOX_SCHEDULER_V2` is absent in Production.
  CP16 is uncoupled from it: the only mentions inside merged CP16 files are a comment and documentation
  asserting that independence — there is no executable coupling.
- **Downgrade D/E limitation: OPEN rollout constraint.** Downgrade is one-way once binary queue state
  exists. Categories A/B/C are queue-safe; **D** (legacy-only queue written with a v2 envelope) and
  **E** (binary queue state) are **purged by an old parser**. A rollback after binary reviews have been
  queued loses those queued events.
- **Rollout ordering constraint.** The server flag must be enabled **before** shipping a
  binary-capable client. Production already has the pre-existing CP9 server-side
  `LEARNBOX_BINARY_REVIEW=true`; that flag was not modified by CP16.

### Known LOW findings — recorded, deliberately NOT fixed

Both were re-audited on the merged head by an independent adversarial review and remain accurately
characterised. Neither is a correctness or data-safety defect, and fixing either during the rebase
would have broken byte-equivalence with the reviewed implementation.

1. **Quarantine forensic granularity.** In `review_queue.dart`, when the stored envelope cannot be
   decoded as `Map<String, dynamic>` or `rawEvents` is not a `List`, `_quarantineWhole` appends the raw
   serialized string as one opaque blob. Quarantine sub-entries nested in a previously valid envelope
   are preserved inside that blob and recoverable by inspection, but are not promoted to individual
   top-level entries. Evidence is **not** destroyed; only forensic granularity is reduced.
2. **`binaryReviewUi` gate is convention-only.** `ReviewScreen` declares
   `final bool? binaryReviewUi;` with a prose doc comment ("Tests only; production passes null") but no
   `@visibleForTesting`, so the default-OFF gate has no compile-time enforcement. No production call
   site sets it.

**Design document:** `docs/planning/LB_B35_CP16_NATIVE_BINARY_REVIEW_MIGRATION.md`.

**Next checkpoint is NOT started and NOT authorized.** A Native Binary Rollout Readiness checkpoint
would need separate owner authorization; CP16 does not begin it.

## LB-B35 CP9 Production cutover — CLOSED 2026-10-02 (server-side complete; D-3 since PASSED in CP14)

> **Superseded status note (CP14, 2026-10-02).** This section records CP9 **as it stood at CP9
> closure** and is retained for history. Two of its statements are no longer current: the deferred
> **D-3** gate has since **PASSED** in CP14, and `NEXT_PUBLIC_LEARNBOX_BINARY_REVIEW_UI` is now
> **`true`** in the deployed artifact. For current Production truth see
> **LB-B35 CP14** below and `docs/PRODUCT_STATUS.md`.

**Result: CLOSED.** Stages 0–6 executed against Production. Stage 7 / Scheduler V2 **not authorized,
not started**.

**Production state at closure (re-verified 2026-10-02 at CP11):** image digest
`sha256:6318eb286ec3187bd3857389bab5e2b9de6b105ba76307f936d1257b958dfa0c`,
`APP_SOURCE_SHA=8b7b32905ccbae09977cd0c102df62cf79e58bd5`, migration ledger **0023**, container
healthy, health 200. Exactly five server flags ON: `LEARNBOX_TZ_PERSIST`,
`LEARNBOX_SERVER_SESSION_PLAN`, `LEARNBOX_TODAY_WORKLOAD`, `LEARNBOX_QUEUE_QUARANTINE`,
`LEARNBOX_BINARY_REVIEW`. `LEARNBOX_SCHEDULER_V2` **ABSENT**.
`NEXT_PUBLIC_LEARNBOX_BINARY_REVIEW_UI=false` baked into the deployed artifact (owner decision D-2).

**Zero learner-data movement across the whole cutover:** users 2, cards 35, schedules 31, events 90,
`events_md5 273f88ec…`, `scheds_md5 5f6282e2…`, `learner_daily_plans` 0, `review_event_rejections` 0.
No learner history was created, modified or deleted to produce evidence.

**D-3 was DEFERRED at CP9 closure; it has since PASSED in CP14 (2026-10-02).** The CP9 blocker was
**D-H**: because `NEXT_PUBLIC_LEARNBOX_BINARY_REVIEW_UI` is inlined by Next at build time and the
approved CP9 artifact was built with `false`, the binary branch was dead-code-eliminated —
`grade-grid-binary` appeared in **0** served JS bundles (only an unused CSS rule) and the binary
instruction string in **0** files. At CP9 the deployed learner UI was the legacy four-grade UI, so
the Production web client could not emit binary `known`/`unknown`, and **no Production browser
binary-review observation had been performed at that time**. The 21/21 isolated E2E/store/wire proof
was valid evidence for the **server-side** binary path only and was never a substitute for D-3.
**CP13 rebuilt the artifact with the flag `true` and CP14 deployed it and executed D-3 in the real
Production browser — see the CP14 section.**

**Mandatory future gate — Binary UI Activation: SATISFIED in CP13 + CP14 (2026-10-02).** D-3 was
deferred to the release that actually ships `NEXT_PUBLIC_LEARNBOX_BINARY_REVIEW_UI=true`; that
release is the CP13 artifact deployed in CP14, and **D-3 PASSED**. The ten mandatory requirements
recorded in `docs/evidence/LB_B35_CP9_IMPLEMENTATION_EVIDENCE.md` §19 were met, with one
owner-approved amendment: the sample size was **owner-reduced from N=20 to N=6 online + M=1
offline** (pre-registered before the first click) because exact per-row attribution — not volume —
is what proves the path, and the owner directed that unnecessary learner history not be manufactured.
`NEXT_PUBLIC_LEARNBOX_BINARY_REVIEW_UI=false` above describes the **CP9** artifact; the artifact
running in Production since CP14 has it **`true`**.

**Owner-approved accounts for the D-3 observation (baselines preserved, do NOT delete or reset):**
test `b4efb0a4…` (Mona) — CP9 baseline 32 events, md5 `d105b78e…`, 15 schedules md5 `8793e62b…`;
control `451b0433…` (Bahram) — 58 events, md5 `3da4b653…`, 16 schedules md5 `a6cd0e28…`.
**Post-CP14:** Mona now has **39** events (32 + 7 legitimate D-3 reviews) and 15 schedules, of which
7 were updated by D-3; **Bahram remains unchanged at 58 events, `events_md5 3da4b653…`.** Mona's
seven D-3 review events are valid Production learner history and **must not be altered or deleted.**

**Deferred findings carried forward (not fixed in CP9, do not remediate without approval):**
**P1** `learnbox_migrator` cannot `ALTER TABLE` (needs ownership; `neondb_owner` owns all tables) —
Stage 4 used a one-time elevated DSN. **P2** `learnbox_app` holds UPDATE/DELETE on
`users`/`review_events`/`card_schedules`, wider than the append-only intent; pre-dates CP9.
**D16** native 422 `schedulerRejected` handling is **CLOSED in CP10** (below); it no longer blocks,
but the remaining Scheduler V2 readiness items do.

**Rollback (available):** R0 image `learnbox-app:rollback-v121-20261002T103214Z`;
R1 `/home/ubuntu/learnbox/backups/cp9-20261002T103329Z.dump` (480780 B);
R3 `compose.yaml.cp9-pre`; R5 `.env` ladder (5 steps) in `/home/ubuntu/learnbox/cp9-stage5/`.

**Evidence:** `docs/evidence/LB_B35_CP9_IMPLEMENTATION_EVIDENCE.md` §11–§19.

## LB-B35 CP12 Binary Review UI activation readiness — CLOSED; now ACTIVE in Production via CP14

> **Superseded status note (CP14, 2026-10-02).** The paragraph below records CP12 **at its merge**,
> when the merge changed repository state only. That is no longer current Production truth: the CP12
> implementation is **ACTIVE IN PRODUCTION** since CP14 and **D-3 has PASSED**. The one CP12 item
> that remains unproven in a Production browser is the deterministic-422 `syncBlocked` notice, which
> is **TEST-COVERED ONLY** — see the CP14 section.

**Classification at merge time (historical).** The merge changed repository state only. The Binary
Review learner UI was **not activated** at that point, and **D-3 had not passed**.
`NEXT_PUBLIC_LEARNBOX_BINARY_REVIEW_UI` is inlined by Next at build time and was `false` in the
then-deployed artifact, so merging could not and did not change learner-visible Production behaviour.
**CP13 rebuilt the artifact with the flag `true`; CP14 deployed it.**

**Merged:** PR #347, approved head `ae37dc635f96641ddaa425b6041c961cc309c7b3` → squash merge
`51c6b552263d92cdeb644c863bbb0802624bd8b9` (now `main`). Merged with `--match-head-commit` head
pinning; merged-main tree `dbc1ca447f33fcd2d077f5f325146957d5ca38aa` is **byte-identical** to the
approved PR-head tree (verified by tree-hash comparison, not by diff alone). Required CI 4/4 SUCCESS
on the PR head and again 4/4 on the merge commit.

**Scope:** 4 files, all under `apps/website` (+249/−1). Product logic is two lines:
`learner-review-web-sync.ts` reports `syncBlocked: true` on the terminal `rejected` (422
`schedulerRejected`) outcome only, and `LearnerHome.tsx` renders a plain Persian notice instead of
the «همگام‌سازی امن نگه‌داری شد» reassurance, clearing as soon as a later flush is not refused.
Previously a deterministic 422 was indistinguishable from a transient failure, so the learner was
told an answer would sync when it never could.

**Deliberately unchanged:** queue bytes, retry-attempt accounting and backoff arming on the rejected
path (no attempt consumed, no retry scheduled); the 401 session-ended path; the 503 transient path;
the four-grade flow; `start-media.ts`; Scheduler V2; CP10/D16 native handling (blob-identical across
the merge). No `apps/api`, `apps/mobile`, `apps/admin`, `packages/`, `database/`,
`infrastructure/`, `.github/` or dependency change.

**Evidence:** 943 passed / 8 skipped (951) with the DB-backed suites **executed against a real
Postgres 17** — reproduced independently in CI, which runs its own `postgres:17-alpine` service.
Without `TEST_DATABASE_URL` those 14 suites silently skip (781/160), which would have made the
Scheduler-V2 independence evidence vacuous. The 2 residual skips need a production dataset and
separate DB roles, unrelated. Non-vacuity confirmed with 5 targeted mutants (flag never set, flag on
every failure, retry leakage, sticky state, inverted notice) — all killed; sticky state survived the
first pass and exposed a real gap, which added the reconnect test.

**Scheduler V2 independence:** zero server or HTTP-boundary reads of
`NEXT_PUBLIC_LEARNBOX_BINARY_REVIEW_UI`; `useV2 = options.schedulerV2 === true`. `LEARNBOX_SCHEDULER_V2`
remains **ABSENT in Production**.

**Production re-verified untouched after merge (read-only):** digest
`sha256:6318eb286ec3187bd3857389bab5e2b9de6b105ba76307f936d1257b958dfa0c`,
`APP_SOURCE_SHA=8b7b32905ccbae09977cd0c102df62cf79e58bd5`, `RestartCount=0`, `StartedAt`
`2026-10-02T14:27:34Z` unchanged, health 200, `LEARNBOX_SCHEDULER_V2` absent. No build, deployment
or restart occurred.

**Required before D-3 — ALL COMPLETED (CP13 + CP14, 2026-10-02):** a replacement `linux/amd64`
artifact was built from merged `main` with `NEXT_PUBLIC_LEARNBOX_BINARY_REVIEW_UI=true` and every
other live build arg preserved (CP13); it was deployed by immutable digest and the UI is live (CP14);
the D-3 real-browser observation was performed and **PASSED** (CP14). Each step was separately
owner-authorized.

## LB-B35 CP13 Binary UI replacement artifact — CLOSED (built + verified, not deployed) 2026-10-02

**Result: artifact approved.** Build-and-verification checkpoint only; no Production change occurred.

**Source:** `d4ea6558b708d055cda8c3aca5010064b1cec58c` (`main` after docs PR #348). Its runtime tree
is **byte-identical** to the CP12 merge `51c6b552…` across all five runtime subtrees (`apps`,
`packages`, `database`, `infrastructure`, `.github`); the only differences versus `51c6b552` are two
`.md` files, so the docs PR provably cannot affect deployed behaviour.

**Artifact:** `sha256:cb3090dada7b599ec2771fb6612fb14958bff24ab85fa72e8c4ee5ba05d10cc7`, 518 MB,
`linux/amd64` (confirmed by `Architecture=amd64` **and** ELF `e_machine=0x3e`/EM_X86_64, not by
Docker metadata alone). Build matrix: `PROFILE_IDENTITY_ENABLED=true`, `BINARY_REVIEW_UI=true`
(the only flip versus CP9), `QUEUE_QUARANTINE=false`, `SESSION_EXPIRY_UX=false`,
`SERVER_SESSION_PLAN=false`, `GOAL_UX_REMOVED=false`, `APP_SOURCE_SHA=d4ea6558…`.

**Verified:** `grade-grid-binary` present in client **and** server bundles; `binaryAnswers` exactly
2 (`known`, `unknown`); four-grade instruction «چقدر یادت آمد؟» **0** hits; plain `grade-grid` **0**;
`/api/learner/profile/details` in 5 bundles; **zero** residual `process.env.NEXT_PUBLIC_*`; **zero**
server-side `LEARNBOX_*` baked into the image (Production `.env` stays authoritative);
`LEARNBOX_SCHEDULER_V2` absent from client and image; CP10/D16 mobile transport blob identical;
CP12 `syncBlocked` present. Boot proved in isolation (own network + throwaway Postgres): health 200
`{"status":"ok"}`, `restarts=0`. Tests **943 passed / 8 skipped (951)** with 10 DB-backed suites
confirmed executed against real Postgres 17.

**Method lesson — differential control build.** A second image was built from the same source with
`BINARY_REVIEW_UI=false`. The Persian labels «بلد بودم»/«بلد نیستم» survive in **both** images
(they are referenced outside the JSX branch), so **labels alone prove nothing about flag state**.
Only the branch-only `grade-grid-binary` class and the four-grade instruction string discriminate.
Also confirmed: `engine_version` appears in server bundles in **both** images — pre-existing
V2-aware SQL, gated and dormant, not introduced by CP13.

## LB-B35 CP14 Production deployment + D-3 — CLOSED and PASSED 2026-10-02

**Result: PASS.** The CP13 artifact is deployed to Production and the **D-3 real-browser observation
PASSED**. No rollback was triggered; no rollback criterion was met.

**Canonical classification:**

| Item                                                      | Status                                                |
| --------------------------------------------------------- | ----------------------------------------------------- |
| Binary Review UI                                          | **ACTIVE IN PRODUCTION**                              |
| D-3 real-browser observation                              | **PASSED**                                            |
| End-to-end binary review path                             | **PRODUCTION-PROVEN**                                 |
| Binary mapping (`known`→`remembered`, `unknown`→`forgot`) | **PRODUCTION-PROVEN**                                 |
| Offline queue / reconnect for binary review               | **PRODUCTION-PROVEN**                                 |
| Duplicate/loss protection in the observed path            | **PRODUCTION-PROVEN**                                 |
| Scheduler V2                                              | **OFF / NOT AUTHORIZED**                              |
| `review_events.engine_version`                            | **NULL for all 97 events**                            |
| CP12 deterministic-422 blocked-sync UX                    | **TEST-COVERED ONLY — NOT Production-browser-proven** |
| 401 / session-expiry learner UX                           | **TEST-COVERED ONLY — NOT Production-browser-proven** |

**Final Production state:** image
`sha256:cb3090dada7b599ec2771fb6612fb14958bff24ab85fa72e8c4ee5ba05d10cc7`,
`APP_SOURCE_SHA=d4ea6558b708d055cda8c3aca5010064b1cec58c`, migration ledger **23 /
`0023_learning_persistence`**, container healthy, `RestartCount=0`, health 200 with `database: ok`.
Exactly the five pre-existing server flags ON (`LEARNBOX_TZ_PERSIST`,
`LEARNBOX_SERVER_SESSION_PLAN`, `LEARNBOX_TODAY_WORKLOAD`, `LEARNBOX_QUEUE_QUARANTINE`,
`LEARNBOX_BINARY_REVIEW`); **`LEARNBOX_SCHEDULER_V2` ABSENT**;
`NEXT_PUBLIC_LEARNBOX_BINARY_REVIEW_UI=true` baked ON. Production DB: **2 users / 35 cards /
31 schedules / 97 review events**. Anonymous boundary unchanged (`/api/learner/today` 401,
`/api/learner/profile/details` 401, `/api/health` 200). Zero errors in the deployment/D-3 log window.

**Deployment discipline.** The approved artifact was **transferred, never rebuilt** (`docker save`
→ `scp` → `docker load`; tar SHA-256 identical on both ends) and the host-side digest, platform and
OCI source revision were re-verified **after** load. Compose pins the **immutable digest**, never a
mutable tag. A ten-point gate (digest, `APP_SOURCE_SHA`, health, restart stability, flag set,
`SCHEDULER_V2` absence, security probes, DB fingerprints, served-bundle binary branch, log errors)
was passed **before** any D-3 click.

**D-3 execution.** Real Production browser at `app.learnboxapp.com` (DNS confirmed → the VPS, not
Vercel), real SMS OTP authentication as Mona, real learner workflow — no direct API calls, synthetic
SQL, in-process substitution or staging results. **Pre-answer UI proof:** 1 binary container,
**exactly 2** controls («بلد بودم», «بلد نیستم»), **0** plain four-grade grids, four-grade
instruction absent. **Sample pre-registered before the first click:** N=6 online (3 known / 3
unknown) + M=1 offline = **7**.

| #   | content              | chosen          | persisted | grade      | `engine_version` | cursor |
| --- | -------------------- | --------------- | --------- | ---------- | ---------------- | ------ |
| 1   | `start-a1-klein`     | known           | known     | remembered | NULL             | 33     |
| 2   | `start-a1-neu`       | unknown         | unknown   | forgot     | NULL             | 34     |
| 3   | `start-a1-schule`    | known           | known     | remembered | NULL             | 35     |
| 4   | `start-a1-stadt`     | unknown         | unknown   | forgot     | NULL             | 36     |
| 5   | `start-a1-bahnhof`   | known           | known     | remembered | NULL             | 37     |
| 6   | `start-a1-danke`     | unknown         | unknown   | forgot     | NULL             | 38     |
| 7   | `start-a1-guten-tag` | known (offline) | known     | remembered | NULL             | 39     |

**Mapping is exact and total:** `known`×4 → `remembered`×4, `unknown`×3 → `forgot`×3; no other
combination exists. Every outcome `acknowledged` with `idempotent:false`; duplicate
`client_event_id` count **0**. Schedules: exactly **7** touched, all Mona's — `known` → `review`,
`unknown` → `relearning` with lapse increments.

**Offline/reconnect proof:** answered with `navigator.onLine=false` — **zero** network calls fired,
the answer queued locally and progress advanced; on reconnect it flushed as a **single** event
(cursor 39), neither lost nor duplicated. A full page reload afterwards showed the reviews persisted
server-side.

**Global reconciliation:** baseline `2/35/31/90` + **7** explicitly attributed D-3 writes = final
`2/35/31/97`. `engine_version` **NULL for 97/97** rows. **No writes outside Mona.** Migration ledger
unchanged. **Bahram control byte-identical before and after:** 58 events,
`events_md5 3da4b6537766f8b285ef256a46f477a7`,
`sched_md5 3c1c93e32fbb3636e91c3e1b7d60299c` — no clicks, no writes.

**Mona's seven D-3 review events are valid Production learner history and evidence of the activated
feature. They must not be altered, reverted or deleted.**

**Stated limitations (not glossed).** The CP12 deterministic-422 `syncBlocked` terminal UX is
**test-covered only**: no 422 was artificially forced in Production by owner instruction, and the
offline cycle exercised the _transient_ queue path, a different branch. The 401/session-expiry
learner UX is **test-covered only**: `SESSION_EXPIRY_UX` remains `false` and untouched. Content
identity was recorded via `content_id`; the binary controls carry no `data-testid`, so UI proof rests
on the branch-only class plus the instruction string rather than labels.

**Retained for rollback — do NOT delete:** rollback image
`sha256:6318eb286ec3187bd3857389bab5e2b9de6b105ba76307f936d1257b958dfa0c`, present on the
Production host and tagged `learnbox-app:cp14-rollback`; compose/`.env` backups in
`/home/ubuntu/learnbox/backups/cp14-20261002T212538Z`.

**Schema note (corrects an earlier working error):** `engine_version` belongs to **`review_events`**,
**not** `card_schedules`. `card_schedules` is keyed `(user_id, card_id)` and carries
`due_at`/`state`/`stability_days`/`lapses`. Migration `0023` adds `engine_version` to
`review_events` only. Repository schema documentation was audited and already stated this correctly.

**Scheduler V2 remains OFF and NOT AUTHORIZED.** No V2 flag, build, deploy, DB write or migration
may occur without a new owner authorization.

## LB-B35 CP11 source-continuity incident — runtime source restored 2026-10-02

CP9's cutover was executed from a local branch (`feat/lb-b35-cp9-n1-preflight`) that was **never
pushed**, so for a period Production ran runtime source that did not exist on `origin/main`. This was
found while preparing CP11 and treated as a source-continuity incident.

- **Forensic audit (read-only)** confirmed the material was legitimate, secret-free and complete:
  all runtime changes sit in the single deployed commit `8b7b3290…`; the deployed artifact is
  reproducible from it **byte-for-byte** (27/27 compiled API modules md5-identical, 0 files present
  in the image but absent from source); the staging DSN lived only in `tools/cp8/cp9-probe-run.sh`,
  which was correctly gitignored and **never committed**.
- **Root cause:** the CP9 branch was closed and CP10 was branched from `main` eleven minutes later
  with no intervening `push`, orphaning the work on a local ref. A process slip, not a decision.
- **Remediation:** the five runtime files plus their proving test were **forward-ported onto current
  `main`** (PR #345, head `d58076cd…`, squash merge `49958941…`) — the historical branch was **not**
  merged, so CP10 was preserved byte-for-byte. The five runtime files on `main` are byte-identical to
  their `8b7b3290…` originals. The test file carries two disclosed test-only fixes (an unused-variable
  lint error and a `TS2339` union-cast error) that CP9 never hit because the branch never ran CI.
- **No Production change.** Merging the continuity PR did **not** and must **not** trigger a build,
  deploy, restart, flag change or migration. Production already contains this runtime; the repository
  was brought forward to match Production, never the reverse. **Do not attempt to equalize
  Production's SHA with `main`.**
- `.dockerignore` (added on the CP9 branch _after_ the deployed commit) is deliberately **excluded**
  and reserved for a separate build-hygiene checkpoint.
- The historical CP9 branch and its preservation bundle are **retained** until the owner formally
  closes this incident.

## LB-B35 Learning system unification — CP0–CP7 merged and closed; CP8 evidence PASS and CLOSED (web only)

- **CP0** (#328), **CP1** (#329), **CP2** (#330), **CP3** (#331), **CP4 plan** (#332) and **CP4 implementation** (#333) are merged. Owner decisions: ENG-CLAMP; Box 5 ×3 capped at 180 days; Unknown = one Box down; difficulty/lapses/lateness removed from scheduling (not implemented or activated).
- **CP4 closure.** PR #333 final head `f04031cafebff7dd4b6a25295b3be57636dfdd52`, squash-merge `9c9c69ce08603ea289fbf2f676a112f049909f00`; required checks `mobile`, `production-stack`, `quality`, `secrets` all SUCCESS on that head. CP4 development and staging verification are **CLOSED**; the tested source was `9c83bbfb…` and the final delta was documentation-only. Evidence: `docs/evidence/LB_B35_CP4_PERSISTENCE_EVIDENCE.md` (section 9 carries the staging report, limitations and deferred findings). Release-tag provenance: `docs/evidence/RELEASE_PROVENANCE_RECONCILIATION_2026-10-01.md`.
- **CP5 closure (web learner UI, flags default OFF).** PR #336 final head `afc98bda5ccd709846f917221ebf71f127f95d02` (runtime `e3c33a36213d0fd4608a2423117b729056138fec`, docs-only commit on top), squash-merge `7da1cea5cead64dd9c3f80865cdfe84257bad16a` (tree identical to the approved head); required checks `mobile`, `production-stack`, `quality`, `secrets` all SUCCESS on that exact head and on the runtime head. Delivered behind four flags: binary «بلد بودم» → `known` / «بلد نیستم» → `unknown` buttons; Today uses canonical `cardsForToday` (12-card session, up to 3 new cards only in spare capacity); onboarding/Profile/Settings learning-goal UX removed (client-only, no data change); Persian session-expired re-login that keeps unsynced answers and flushes them after sign-in (no Discard action, by owner decision); keyboard-operable flip card (role=button, Enter/Space, visible focus). `card_schedules.state` is still written; mobile stays on the legacy four-grade client; scheduler v1 unchanged; no migration. Evidence: `docs/evidence/LB_B35_CP5_LEARNER_UI_EVIDENCE.md`. CP5 development and staging CLOSED (disposable stack, images and fake clock removed).
- **CP5 deferred findings.** Answer buttons start below the fold on a 390×844 viewport (UX finding, not changed). Full screen-reader / contrast audit is B14. No real iPhone/Safari pass; browser sessions used minted test cookies, not a real OTP login. `state` column retirement and mobile binary UX are separate later checkpoints. Nothing from CP4 or CP5 is enabled in Production.
- **CP6 closure (scheduler / progression decision; evidence only).** PR #338 final head `df28535a86bb8dc9f41a7454417fc31fe1238d41`, squash-merge `e483caee90a6b65b722e46102c9f01da199ed501`; required checks `mobile`, `production-stack`, `quality`, `secrets` all SUCCESS on that head. Owner decision 2026-10-01: **Option 2, GR-1.8** (Known ×1.8, a Known from Box 1 enters Box 2, at most one Box up; max 1 consecutive Known without visible progression); **ENG-DROP replaces ENG-CLAMP** (the CP6 sweep found plain ENG-CLAMP leaves the Box unchanged on an Unknown in 742 of 4,036 states, so it broke the approved rule); Unknown moves exactly one Box down, Box 1 stays Box 1; Box transitions become an explicit scheduler invariant; forward-only activation (existing Box-1 cards move to Box 2 on their first future Known; no schedule or history rewrite); post-launch recall probe is telemetry only and must never tune or select policy. **Simulation is decision support only:** GR-1.8's simulated day-365 knowledge (0.242) was lower than ENG-DROP's (0.308) and no real learner-retention dataset establishes pedagogical superiority. Report `docs/evidence/LB_B35_CP6_PROGRESSION_DECISION_REPORT.md`; raw outputs `docs/evidence/cp6/`. No runtime, scheduler, migration, Production, Admin or Store change.
- **CP7 closure (GR-1.8 + ENG-DROP implementation).** PR #340 approved head `096a5cdaced75ee53838ac7af92b28b2af046abd`, squash-merge `713a9a941481965f74f905c9bee4226de442e0a5` (resulting `main` tree byte-identical to the approved head, verified by tree hash); docs closure PR #341 squash-merge `f1a85fd5cf7e1ea9dbbc017da7fee0d2ccefc643`. Both 4/4 CI SUCCESS. `scheduleBinaryReview` sits behind a default-OFF `LEARNBOX_SCHEDULER_V2` and fails closed without migration `0023`.
- **CP8 closure (Scheduler V2 staging activation — evidence checkpoint, WEB ONLY).** Candidate/source SHA `f1a85fd5cf7e1ea9dbbc017da7fee0d2ccefc643`; authoritative evidence run `r2-20261001T234638Z`; **87/87 assertions PASSED**, write accounting `EVERY_WRITE_ACCOUNTED` (49 ledgered inserts, 0 deletions, all 9 schedule chains reconciled). Evidence `docs/evidence/LB_B35_CP8_STAGING_ACTIVATION_EVIDENCE.md`; artifacts `docs/evidence/cp8/`; harness `tools/cp8/`. Proven on an isolated Docker staging database only: discriminating Box-1 graduation (V1 0.075/Box 1 vs V2 1.0/Box 2), the pinned CP6 GR-1.8 trace parsed from `docs/evidence/cp6/traces.txt` and matched Box-for-Box, one-Box Unknown drop across 11 boundary points with Box 1 staying Box 1, the 180-day cap, forward-only activation, idempotency, deterministic 422 `schedulerRejected` with nothing persisted, transient 503 `serverUnavailable` with queue preserved, fail-closed preflight on missing/wrong `0023` columns, and rollback (V2 stability retained, post-rollback writes take the V1 path). Migration `0023` re-proved additive/forward-only, no backfill, `response`/`engine_version` NULL on pre-existing events, re-apply a no-op. **Two adversarial review passes** were run; 14 defects were found and fixed, including five found in the remediated package itself (stale-fingerprint guard, a non-discriminating rollback assertion, a one-sided Box-skip check, regex-based engine attribution, and an unverifiable CP6-pin provenance claim). **No runtime or product source changed in CP8.**
- **CP8 does NOT authorize Production migration or flag activation.** `0023` must not be applied to Production and `LEARNBOX_SCHEDULER_V2` / `LEARNBOX_BINARY_REVIEW` must stay OFF there. Scope explicitly excluded Admin, Store, native/Dart behaviour and `card_schedules.state` retirement.
- **CP8 unresolved findings (carried forward, not fixed).** **N1:** `LEARNBOX_BINARY_REVIEW=true` on a pre-`0023` schema returns 503; operational rule — apply `0023` **before** enabling binary review. **N2:** after a memoised preflight success, a schema regression returns 503 instead of 422; nothing is persisted and it self-heals, so it is a classification imperfection only. Both need product-code changes and are out of CP8 scope.
- **CP10 closure (D16 — native 422 `schedulerRejected` compatibility).** PR #343 approved head `59c149a54dbdb9bfe9884a327732dd43024e677d`, squash-merge `5e4e13b5aa64fe4f875e2c3540fa4e141c0f9405`; resulting `main` tree `866de97a8e384ea02b9bb8e3fe60045846fc6749` is byte-identical to the approved head (verified by tree hash). Required checks `quality`, `secrets`, `mobile`, `production-stack` all SUCCESS on that exact head (`Vercel – learnbox-admin-preview` fails identically on #340/#341/#342 — pre-existing, Admin deliberately contained, no admin file touched). Dart/test only: 5 files under `apps/mobile`, nothing outside.
- **D16 is CLOSED.** `apps/mobile/lib/features/sync/http_review_sync_transport.dart` now treats HTTP **422** with body exactly `{"error":"schedulerRejected"}` as a **deterministic, non-retryable** terminal refusal (new `retryable` getter), and `review_sync_coordinator.dart` maps it to the new terminal `ReviewSyncResult.SchedulerRejected` variant instead of `RetryableFailure`. The matcher is strict (single key, exact code, parseable JSON), so any other 422 shape — and the reconciliation GET path — keeps the retryable `serverUnavailable` classification; `authenticationRequired`, `validation` and network faults are unchanged. **Queue preservation and concurrency are covered:** a refusal never mutates the queue (the unsynced learner answer is retained), introduces no retry/backoff/timer, and concurrent `synchronize()` calls collapse onto one request and still release the in-flight future. Evidence: focused 22/22, full mobile suite 293/293, `dart format` and `flutter analyze` clean, mutation 5/5 killed with 0 survivors and 0 skips, plus an independent read-only adversarial review (8/8 categories PASS, 0 blockers/majors/minors).
- **Native binary review remains DISABLED.** The uploaded payload stays legacy four-grade (`clientEventId`, `cardId`, `grade`, `occurredAt`); `PendingReviewEvent` has no `response` field and `ReviewGrade` has exactly four values. CP10 added no binary capability.
- **Production was NOT changed by CP10.** No rebuild, no deploy, no flag change, no migration, no Production configuration or database change; verification was read-only.
- **Scheduler V2 is NOT ready for activation.** CP10 removed the D16 compatibility blocker only. Remaining readiness items stay open: (1) the **native sync path is currently dormant** — production wires `DisabledReviewSyncTransport` with `MobileIdentityState.signedOut` and `synchronize()` has no production caller, so the fix is correct but unexercised end-to-end; (2) **learner-facing handling of a terminal `schedulerRejected` is not yet defined or proven** — `SchedulerRejected` is returned but nothing consumes it, and no UX decision has been made; (3) the **server-side 422 contract should be pinned end-to-end before activation** — the strict matcher degrades safely to retryable if the body shape changes, which would silently regress D16. Any Scheduler V2 activation remains a separate owner decision.
- **Production state (reconciled at CP11, 2026-10-02).** Migration `0023` **IS applied to
  Production** (ledger `0023`), and Production runs the CP9 learner image
  `sha256:6318eb286ec3187bd3857389bab5e2b9de6b105ba76307f936d1257b958dfa0c`
  (`APP_SOURCE_SHA` `8b7b3290…`), not the v1.2.1 image. Five server flags are ON
  (`LEARNBOX_TZ_PERSIST`, `LEARNBOX_SERVER_SESSION_PLAN`, `LEARNBOX_TODAY_WORKLOAD`,
  `LEARNBOX_QUEUE_QUARANTINE`, `LEARNBOX_BINARY_REVIEW`); `LEARNBOX_SCHEDULER_V2` is **ABSENT**. The
  learner **Binary Review UI is dormant** (`NEXT_PUBLIC_LEARNBOX_BINARY_REVIEW_UI=false` baked into
  the artifact, branch dead-code-eliminated) and **native binary review remains disabled**, so
  server capability does **not** mean learner-visible capability. Earlier statements in this file
  describing `0023` as unapplied and the v1.2.1 image as live were pre-CP9 and are superseded here;
  the v1.2.1 release record below is retained as **historical evidence**, not a current-state claim.
- **The `0023` Production gate is CLOSED (CP9, 2026-10-02).** Migration `0023` was applied to Production under owner approval with a pre-migration dump and restore check; this gate is historical and no longer pending. What remains gated is **activation**, not schema: see the Binary UI activation gate and the Scheduler V2 readiness items above.
- **Still blocked / pending:** O1 and scheduler v2 stay an activation gate (not authorized); **R8** (timer fires) is pending independently, checked via `ExecMainStartTimestamp` after 2026-10-05 03:36 UTC; Admin stays contained; Store deferred. `Today.newCount` semantics is a recorded finding for a later checkpoint.

## Admin P0 (LB-B30–B33) — cut over, Admin still contained

Merged as PR #326 at `e601d8a118ec915d1a3c18cca7fb018025ad9a1c`; executed on Production 2026-09-30.
Full evidence: [`docs/evidence/ADMIN_P0_CUTOVER_EVIDENCE.md`](docs/evidence/ADMIN_P0_CUTOVER_EVIDENCE.md).

- **Learner:** same v1.2.1 image (`sha256:5370578d187c`); `DATABASE_URL` now the `learnbox_app` role.
  Production regression matrix 79 PASS / 0 FAIL. Rollback: `.env.bak-pre-p0-dsn` plus image tag
  `rollback-pre-p0-dsn-5370578d187c`.
- **Admin:** image `sha256:f9f117bb…` (label, runtime SHA = `e601d8a…`), role `learnbox_admin`,
  legacy routes disabled, **Caddy 404 and paused Vercel preview retained**. Do not enable the passkey
  or content-review flags just to satisfy a test matrix.
- **Production Admin anonymous matrix is 60/93, not 93/93.** All 33 mismatches are expected 404
  statuses in the disabled configuration; no leak, caching defect or unexpected public route. Guard
  ordering is **unproven on Production**.
- **Exposure gate (pending, owner-approved, required before Admin is ever public):** run on the exact
  intended public configuration and Production candidate; prove Origin/Content-Type/session guard
  ordering and authenticated/anonymous behaviour.
- **Test-write provenance:** `review_events` +2 and `revoked_sessions` +4 since Step 0 are the two
  learner-matrix runs against synthetic user `b4efb0a4…` (one review event and two revocations per
  run). Kept; not to be deleted to restore counts. Owner `451b0433…` untouched.

## v1.2.1 LB-B29 — released

Shipped to Production on 2026-09-30. Security hardening only: **no migrations, no schema or data
change.** `main` is documentation-only ahead of the shipped commit; that is not application drift and
must never trigger a deploy.

**Superseded as the live artifact by the CP9 cutover (2026-10-02).** The table below is the v1.2.1
release record and is accurate as history; it is **not** the currently deployed state. Production now
runs `8b7b3290…` / `sha256:6318eb28…` on migration ledger `0023` — see the CP9 closure section above
and `PROJECT_STATE.md`. The `v1.2.1` tag and image remain the documented rollback lineage.

|                    |                                                                                |
| ------------------ | ------------------------------------------------------------------------------ |
| Application commit | `4ade0a885fa93a418db8cde94b81a206bcd80860`                                     |
| Tag                | `v1.2.1` (annotated, fixed to the commit above; **not** on the `main` tip)     |
| GitHub Release     | `v1.2.1`                                                                       |
| Image digest       | `sha256:5370578d187cd51cdecf230bc5c0f1e06a6df4c6a6358ce93da62ce7d6b86957`      |
| Database           | unchanged — ledger `0022`, 22 rows, 38 tables                                  |
| Rollback target    | v1.2.0 image `sha256:358cd50c05b3` (`learnbox-app:rollback-pre-v121-358cd50c`) |

Delivered: one shared `guardMutation` (`apps/website/lib/mutation-guard.ts`) for every
cookie-authenticated browser mutation, running in the `route.ts` file before authentication and before
any body read; `logout` and `profile/update` now enforce Origin; a rejected request returns
`403 request_rejected` + `no-store` and changes nothing; a route-inventory test fails the build on any
unclassified, unguarded, guard-after-auth or self-implemented-Origin route; `undici` resolves to

> = 6.28.1 (GHSA-rfgv-xxqx-mfg5, PR #323).

Verified live: source/tag/label/image/container/`APP_SOURCE_SHA` agree, container healthy with 0
restarts; anonymous and authenticated mutation-guard matrix, protected media and logout revocation
pass on Production; owner row, schedule and review history byte-identical before and after.
Staging found that the first build guarded the handlers but not the `route.ts` entry points; that was
fixed before merge and is now covered by the inventory test.

## v1.2.0 Option B — released

Shipped to Production on 2026-09-29. `main` is documentation-only ahead of the shipped commit;
that is not application drift and must never trigger a deploy.

|                    |                                                                            |
| ------------------ | -------------------------------------------------------------------------- |
| Application commit | `468f05463df94cf47e088960640c2b6b95f0e370`                                 |
| Tag                | `v1.2.0` (annotated, fixed to the commit above; **not** on the `main` tip) |
| GitHub Release     | `v1.2.0` (same convention as `v1.0.0`)                                     |
| Image digest       | `sha256:358cd50c05b3df7f90691af6e5c84d2b14f046e40cf29d87d57f36c68225d174`  |
| Database           | `0019` ledger row back-filled, then `0020`–`0022` applied, forward-only    |

Provenance chain, verified live after the deploy: tag `v1.2.0` → commit `468f054` (`git archive` of
the tag is byte-identical to that of the SHA and to the tarball built on the host) → OCI
`org.opencontainers.image.revision` label → the image the running container uses → runtime
`APP_SOURCE_SHA`. All agree; the container is healthy with 0 restarts.

Delivered: LB-B11 server/DB-authoritative progress and streak, LB-B26 persistent session (30-day
absolute, 14-day inactivity, sliding renewal, server-side revocation), LB-B27 sign out, LB-B23 audio
button no longer flips the card, LB-B22 login/OTP redesign, LB-B24 + LB-B25 layout and Bobo
placement, LB-B28a optional profile fields and prebuilt avatars.

Database cutover: a fresh backup (`learnbox-20260929T200453Z.sql.gz`) and a successful restore into a
disposable container came before the first write. The `0019` back-fill ran as one transaction with
every precondition asserted (file hash, exact ledger `0001`–`0018`, expected columns/enum labels/
indexes), then the runner applied exactly three migrations; the ledger has 22 rows. No pre-existing
table changed a row count; the 12 new tables are empty. The `account_deletion_events` audit row is
untouched.

Production verification: a real-OTP phone login on iOS Safari (greeting, avatar, LTR phone, profile
save reaching the database), plus a server-side session for a second account: review, idempotent
replay, foreign-Origin `403`, no-Origin `403`, review-owner mismatch `403`, protected media
`200 private, no-store` for image/word audio/sentence audio and `401` without a session, logout `204`
and revocation (the same token then gets `401` on session, today, profile, media and review), and the
«یادگیرنده عزیز» fallback. The owner's learning data was byte-identical before and after.

Left behind by verification: one `remembered` review for the second (test) account on
`start-a1-apfel` and two `revoked_sessions` rows for it. Nothing else.

Rollback assets, all retained: image `learnbox-app:rollback-pre-v120-a985b81d` (the v1.1.0 image),
`.env.bak-pre-v120-deploy`, and the backup above (sha256 `31581bf3…e597b1`). `0020`–`0022` are
additive, so the v1.1.0 image runs against the new schema.

## v1.1.0 Option B — released

Shipped to Production on 2026-09-28 and merged to `main` in PR #303.

|                    |                                                                           |
| ------------------ | ------------------------------------------------------------------------- |
| Application commit | `46cc45e24bfd54fc1f3f23dd0429c2d4ebb3744f`                                |
| Tag                | `v1.1.0` (annotated, fixed to the commit above)                           |
| Image digest       | `sha256:a985b81d463b15694282355e7b87a0a91a885fdd470bdf12b45e31caee76ef7c` |
| Database           | migration `0019` applied, forward-only                                    |

The tag, the OCI `org.opencontainers.image.revision` label, the runtime `APP_SOURCE_SHA` and the deployed source agree on one commit. Provenance was previously unverifiable: `APP_VERSION` was passed as a build argument the Dockerfile never declared, so it was silently discarded and images carried no labels.

Delivered: LB-B01 support channel, LB-B02 operations timers and `/api/health`, LB-B03 learner profile with one canonical phone mask, LB-B04 account deletion, LB-B08 truthful privacy notice, LB-B09 media manifest lifecycle model, LB-B21 documentation reconciliation. Untouched and still out of scope: LB-B05, LB-B06, the LB-B10 residual, LB-B11–LB-B20, Android, payments, premium packs, iOS, notifications, media migration, audio regeneration and Git history cleanup.

Migration `0019` added `account_deletion_events` and `purchase_ownership_claims` (34 → 36 tables) and changed no row of existing data: users 2, review events 62, card schedules 31, identical before and after.

### Account deletion — Production-proven

Proven end-to-end in Production with a dedicated disposable account. No real account was used and no real learner data was touched.

Full UI/API/DB path returns 200; a mismatched phone confirmation is rejected with 403; the session cookie is expired on success and the prior cookie is then rejected with 401; learner rows are removed; the audit record is retained with counters matching exactly what was seeded and with no phone number, only a non-reversible `subject_hash`; the same phone can register again into a clean account; a recreated account resolves to the same `subject_hash`, so purchase reclaim remains possible; a duplicate `request_id` is rejected by the live unique index.

One privacy-minimized audit row remains from that exercise. It contains no phone number and no learner content. It is retained deliberately as legitimate deletion audit evidence and is **not** a permanent exception: it is subject to the same retention policy as every other deletion audit record. Its `request_id` is the literal `e2e-del-1`, which no learner row can collide with because the client generates `crypto.randomUUID()` values — so release provenance is already recorded non-sensitively in the existing schema, and no schema change was made for it.

## Pending evidence

**The scheduled backup has now genuinely executed.** The first real timer-driven run started
`2026-09-29 02:31:01 UTC` and finished two seconds later, producing
`learnbox-20260929T023101Z.sql.gz`: 36 tables, 36 data blocks, a clean `gzip -t`, an intact
`PostgreSQL database dump complete` marker and 812 KB uncompressed. The unit reports
`ExecMainStatus=0` with `NRestarts=0`, and the script logged `retained=3 pruned=0` against a
30-day retention window. Recurring backup is therefore proven by execution, not by configuration.

**The scheduled restore drill has never executed.** `ExecMainStartTimestamp` is empty for
`learnbox-restore-drill.service`; the first real run is due `2026-10-05 03:36 UTC`. It is proven
only by a manual drill (0 orphans), which shows the procedure works but not that the schedule
fires. Until that run happens, recurring _recovery_ remains unproven even though recurring backup
no longer is.

An active timer is not a successful execution, and neither is a green `Result`: systemd reports
`Result=success` and `ExecMainStatus=0` for a unit that has never started. Only a non-empty
`ExecMainStartTimestamp` distinguishes the two. The uptime monitor and the error scan have both
really executed and succeeded.

## Standing constraints

1. Keep Production change, database mutation, credential rotation and SMS configuration behind their existing owner gates; a live release does not open them.
2. Preserve rollback and backup evidence; deletion requires explicit owner authorization naming the specific artifacts.
3. The repository stays private, `v1.0.0`, `v1.1.0`, `v1.2.0` and `v1.2.1` do not move, history is not rewritten, media is not purged, and protected-media authentication is not weakened.
