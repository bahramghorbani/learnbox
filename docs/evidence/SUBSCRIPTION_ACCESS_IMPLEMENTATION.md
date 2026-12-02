# Subscription access-core implementation evidence

## Stable-main acceptance checkpoint — 2026-12-02

PR #609 is merged at `78406a22a0b457a8669a57b24a856f39b5bfdecd`; merge tree
`8050977000ec0855dddd92f32a024352f87b5584` equals tested head
`9aaf1576399810711da1062f2ecf6a78d69d380a`. Run `46825322218` passed all four
required contexts (`quality`, `secrets`, `mobile`, `production-stack`), verified through the
exact-head API. Local CI-transport full check/build, 74-migration validation and clean/unchanged
index assertions passed. The outgoing three-commit secret scan found no leaks; this does not
classify all historical broad-workspace findings. Runtime source is unchanged after the bounded
independent review; the later test-only transport correction is documented below.

After owner login, Vercel identity and authenticated GET-only settings inspection succeeded.
Projects `learnbox` (`prj_nrbYN6HAjoRidMzDwOQ9fwJTeIfd`) and `learnbox-admin-preview`
(`prj_aR4pRHFMfKfRmmYetVXNDA7RpWD0`) both report `paused=true`, production branch `main`,
and `gitProviderOptions.createDeployments=disabled`. Environment inventory emitted names,
targets and types only, never values. Repository hooks are empty; its workflow runs checks,
not deployments. After merge, both provider records for the exact merge SHA were `BLOCKED`
with target `production` and ref `main`; GitHub deployments for that SHA were zero. Optional
Vercel failure statuses mean blocked hosting, not failed application tests. App/Admin DNS points
to the CDN; that is blast-radius evidence, not the deployment-prevention control.

No hosting setting, live migration, deployment, runtime activation, external SKU, real payment,
tag or public release changed. Learner 1.9.0 and Admin 1.8.0 remain candidates. Checkout/banner,
atomic paid fulfillment, monitoring and native renewal/restore remain pending. Previously delivered
bytes cannot be retrospectively revoked; synthetic browser transport is not deployed E2E.
Earlier sections below are historical checkpoints, not the current gate status.

Date: 2026-12-01. In progress; not a release, migration or activation report.

## Restart and remote handoff — 2026-12-02

The original implementation commit `f0abb34631844a054680ad47b91c7e6e39a3b061` and its clean
tree `0b438faf263dc6d81bbcbe830e7b5c51234a0cc2` survived the owner-requested MacBook restart.
The recorded immutable-tree full check/build, 74-migration and whitespace gates all exited zero.
The exact outgoing one-commit secret scan was repeated after restart and passed; the remote branch
was read back at that exact SHA. [PR #609](https://github.com/bahramghorbani/learnbox/pull/609)
is open. The next documentation-only handoff does not change application behavior; final-head
required CI and merge remain pending, separate from local validation.

Both Vercel statuses on this implementation SHA say `Deployment was blocked`; its GitHub deployment
lookup returned zero. These observations do not replace authenticated effective hosting settings:
the earlier inventory returned HTTP 403. No hosting setting, live migration, external catalog,
payment, production activation or deployment was changed. The older checkpoints below remain
historical evidence, not the current gate status.

## CI transport fixture correction — 2026-12-02

Run `46823342420` on documentation head `64d436d29d4f616b6388f81e99e309946072126b`
passed secrets/mobile/production-stack but failed quality: five card-window cases returned 503.
The exact failures reproduced against a fresh plaintext PostgreSQL 17 container. A direct query
through the unchanged production `requireVerifiedDatabaseTls` returned
`The server does not support SSL connections`; the native local gate had used verified TLS.

The correction is test-only: the card-window suite preserves its explicit `TEST_DATABASE_URL`
transport, guarded to the exact synthetic `subscription_faces_<uuid>` database and otherwise
identical connection parameters. Queries still execute against real PostgreSQL, auth is still
the existing synthetic fixture, and all route/SQL/media/runtime TLS code remains unchanged.
After correction, 6/6 cases pass with the plaintext CI-style service and 6/6 with native
verify-full TLS. Without the test URL the six cases skip cleanly; that is skip-safety, not
database coverage. The separate production TLS-policy/migration-runner suite passes 4/4.
The complete replacement-head gates and required CI must pass before merge.

## Baseline and authority

- Pricing PR #608 merged at `1fd1fc90a6099d0287909004c7b6d6292c98f685`; reviewed head
  `e4efaacded50d02b19782d08684af7443c78efca` and merge have identical Git trees.
- Four protected checks succeeded on that head. Deployment lookup for the merge SHA returned
  zero entries; no live migration/config/price entry, payment, SKU or release operation was run.
- Parent branch: `feature/subscription-access-core`. Approved product contract remains
  `docs/planning/ALL_PACK_SUBSCRIPTIONS_PLAN.md`; no policy changes are inferred from a reviewer.

## Verified bypass fixes in progress

The existing canonical predicate protected new-card selection but was absent from scheduled-card
reads, frozen daily-plan lookup and the Today due count. These are access rechecks, not a change
to the scheduler's algorithm, learning history or permanent ownership.

- Added actual PostgreSQL regressions to `m2.2-pack-access-enforcement-db.test.ts`: schedules and
  frozen IDs must follow current canonical access while retaining unchanged schedule/plan data.
  Both failed before the fix (four cards leaked instead of one).
- Added real Today-handler/SQL regression to `cp5-today-workload-db.test.ts`: inaccessible due
  cards must not inflate Today; acquiring independent permanent access makes the card countable,
  without rewriting a schedule. It failed before the fix (two due instead of one).
- `PostgresLearnerStateRepository` now shares a card-level SQL fragment across the three scoped
  read paths, delegating pack policy to its existing injected canonical predicate. Legacy callers
  without that injected policy retain their original approved/published Starter behavior.
- Today due count reuses the existing canonical curriculum CTE, with distinct card IDs, rather
  than adding a second access rule or multiplying counts across pack memberships/versions.
- After fixes: both PostgreSQL suites passed 42/42, existing API repository suite passed 6/6,
  API and website typechecks passed. This is not yet a full subscription-expiry end-to-end test:
  the subscription ledger and its canonical predicate integration are still pending.

## Rejected discovery assumptions before implementation

Read-only audit `deleg_cfc29fa4` supplied useful source pointers, not accepted implementation.
Parent verification rejected these suggestions:

- An index predicate containing `now()` is not immutable and cannot define a PostgreSQL partial
  index. Use an ordinary user/time index and evaluate current eligibility in the query.
- An unconditional immutable DELETE trigger plus a users FK conflicts with the actual hard-delete
  account flow. Deletion grants, privacy, retained purchase evidence and restoration must compose.
- Exact days cannot use timezone-dependent calendar arithmetic across DST. Prove 86,400-second
  days against different PostgreSQL session zones.
- Denying subscription-only archived packs without protecting active-term commitments violates
  approved plan §89–94. Withdrawal must be blocked or preserve existing paid access explicitly.

At that checkpoint, corrected schema implementation was still pending. The next checkpoint records
what was subsequently implemented and exercised; technical-removal protection remains pending.

## Intermediate ledger checkpoint (unmerged)

- Before adding ledger SQL, 12 new PostgreSQL tests failed with missing-relation errors (red).
- Added `0073_subscription_access.sql`: fixed-second 180/365-day periods, separate effective-time
  revocation facts, no runtime grant/renewal writer, ordinary lookup index and update rejection.
  App can read/delete live learner rows for privacy; it cannot insert/update entitlement facts.
- Canonical subscription access uses strict server SQL time and exact environment value
  `LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED=true`. Disabled SQL omits ledger relation references.
  Published-only subscription access remains provisional until technical-removal guards land;
  it must not activate without those guards. Historical archived packs are not newly granted.
- Ledger suite now passes 14/14, including exact equality at transaction time, future start,
  separate revocation, actual newly published packs, unchanged schedules, 180/365 fixed seconds
  in UTC/Berlin/New York, and the real owner-role account-deletion transaction including cascade.
- Five focused suites pass 97/97; website typecheck and validator for 73 migrations pass.
- The full root `pnpm check` and 72-migration validator passed BEFORE the ledger additions
  (`proc_59bfb4315b81`, exit 0); that is not full-gate evidence for the current dirty tree.
- A new real-credential role-matrix test uncovered a pre-existing privacy-flow failure:
  `deleteAccount` tries direct `DELETE support_tickets`, but migration 0070 explicitly denies that
  privilege to `learnbox_app`. Result: 17/18 pass, the new full deletion test fails with SQLSTATE
  42501 at `account-deletion-store.ts:58`. New table read/write-denial checks passed before it.
  Do not weaken the test, edit historical migration 0070, or claim restricted-role deletion works.
  A narrowly scoped, reviewed forward repair is required; no Production fix has been applied.
- Account-deletion registry and migration-head/table-count expectations updated for two tables.
  Real-role full deletion, removal guards, Store ownership semantics and review/offline outcomes
  remain open. No commit/CI/merge for this slice, no activation or Production mutation.

## Restricted-role privacy repair checkpoint (unmerged)

- Added forward migration `0074_account_deletion_support_cleanup.sql`, not an edit to 0070.
  It supplies a pinned-search-path, schema-qualified definer function scoped to one supplied
  account ID. PUBLIC and Admin cannot execute it; the trusted app service can. Direct app DELETE
  on tickets remains denied, including the negative assertions in historical migration 0070.
- The existing deletion transaction calls that function only for its static `support_tickets`
  deletion step. HTTP session-derived subject, recent authentication, privileged-account refusal,
  row locking, retained purchase evidence, atomicity and idempotency are unchanged.
- New real-credential test proves the actual app-role account deletion clears its period and
  cascading revocation plus its actual support ticket while preserving another learner's ticket.
  It also proves denied app ticket DELETE and denied Admin function execution. Role matrix 18/18
  and migration retry suite 7/7 passed, including actual backup-credential `pg_dump`; validator
  accepts 74 migrations. An intermediate test assertion referenced a nonexistent public count
  field; corrected it without changing the existing deletion result contract, and checked exact
  ticket rows instead.
- Further narrowed the app role to SELECT-only on revocations; period DELETE supplies the
  privacy cascade. The narrowed real-credential role matrix rerun passed 18/18. Six additional
  PostgreSQL suites (commerce, legacy migration/deletion, schema reconciliation, profile,
  account status and subscription) passed 69/69, and website typecheck passed. No table
  INSERT/UPDATE right or generic ticket DELETE was granted to app; no restoration writer exists.
- Independent read-only security/compatibility review `deleg_ff773367` found no actionable
  authorization, escalation, replay, transaction or compatibility blocker in this repair. It did
  not execute tests or approve release; parent credential/migration execution remains the proof.
  Deployment must use the schema owner or owner-equivalent migrator for definer authority.
  Full current-tree checks/build, Store semantics and review/offline outcomes remain open.

## Catalog-availability checkpoint (unmerged)

- Corrected the earlier archived-access proposal: subscription grants stay published-only;
  historical archived packs are not newly granted. Paid terms are protected by rejecting
  technical withdrawal, as permitted by the approved plan, rather than fabricating historical
  pack acquisition. Permanent archive access remains unchanged.
- Added acquisition/catalog serialization in migration 0073 with one transaction advisory lock,
  a narrow definer trigger (no Admin ledger SELECT), protection of pack status/deletion and
  membership delete/move, and deferred last-published-version checks. Existing atomic version
  replacement remains allowed. Fixed transaction snapshots fail closed for these writes; reads
  remain unchanged. Current eligibility is evaluated after the lock with server wall time.
- Tests first failed for absent archive protection and both absent advisory-lock races. After
  implementation, the subscription suite passes 19/19, including observed lock waits in both
  acquisition-first and archive-first ordering, expired/revoked release, version replacement,
  and fixed-snapshot refusal. Real credential matrix passes 19/19: actual restricted Admin store
  reports a conflict without having ledger visibility, and the pack remains published.
- Archive conflicts carry a specific SQL error tag, are rolled back without an audit success,
  and surface as HTTP 409 with a Persian reason through the existing UI message path. Unrelated
  SQL failures retain their error behavior. Two route/store regressions failed before handling;
  both Admin suites now pass 63/63 and Admin typecheck passes.
- Migration retry suite passes 7/7 with all 74 migrations and guard triggers. Current-tree root
  checks/build, independent privileged-SQL review and remaining Store/review/media contracts are
  still pending; this is not CI/merge or an activation verdict.

## Full-gate and privilege follow-up checkpoint (unmerged)

- The pre-Store-semantics full chain (`proc_63489ea9f71e`) exited 0: database-backed sequential
  `pnpm check`, workspace builds, 74-migration validator and diff check. This checkpoint predates
  the additive Store/library contract changes below; it is not exact-final-tree or GitHub CI proof.
- Independent guard inspection found no implementation blocker. Its two test gaps were closed:
  both REPEATABLE READ and SERIALIZABLE acquisition/withdrawal writes refuse with SQLSTATE 25000;
  actual app/Admin roles cannot execute the definer trigger directly. Focused subscription 20/20
  and credential matrix 19/19 passed, including an actual backup-role `pg_dump`.

## Store/library and queued-review checkpoint (unmerged)

- Reproduced the actual Store ambiguity before changing it: an active subscriber's paid pack
  was returned as `owned: true` and lacked a temporary-access label. Both new database and UI
  regressions failed for that reason before the implementation.
- Shared the lasting/free entitlement fragment with canonical authorization. Catalogue `owned`
  remains free/permanent only; additive `hasAccess` reports current actual access. Library adds
  `accessVia` (`free`, `permanent`, `subscription`), while a subscription-only paid pack keeps
  `acquisition: null` and `acquiredAt: null`: no fabricated permanent acquisition or date.
- Real SQL proves temporary access does not prevent reading the existing permanent-purchase
  eligibility path; ending the subscription removes access but does not create permanent rights.
  The actual mounted Store component labels `دسترسی با اشتراک` / `با اشتراک` and retains the
  separate `خرید دائمی بسته` action. Existing loading/error/empty states are preserved.
- Seven focused PostgreSQL/Store suites passed 139/139; website typecheck and diff check passed.
  An exact catalogue-key assertion initially failed on the new `hasAccess` field; extended its
  explicit allowlist without weakening its protected-content non-disclosure assertions.
- Two subsequent real-PostgreSQL regressions exercise expiry and revocation through the actual
  review service and Web HTTP boundary. New queued reviews return existing terminal `validation`
  outcomes (HTTP 200, no-store), even with a client timestamp inside the former paid period;
  schedule and review rows remain unchanged. Identical replay of an already accepted review
  remains an idempotent acknowledgement after revocation, not a new grant. Subscription 23/23
  plus existing review HTTP/sync suites passed 50/50 in this separate run.
- Browser QA used the actual Store component/CSS and explicitly synthetic transport, not real
  authentication or checkout. At 360/390/1440 widths all three fixture cards rendered with truthful
  labels, no runtime error and no horizontal overflow; empty/error states also had no overflow.
  This is bounded component visual evidence, not authenticated deployed end-to-end verification.
- Media cache/offline expiry is still OPEN: origin authorization alone does not close it. Existing
  content-media responses use one-year private immutable caching; both browser cache and service
  worker behavior need explicit disposition before activation. Delivered bytes are not revocable
  DRM. No cache policy or published asset was changed in this checkpoint.

## Owner-requested safe pause and latest worker-cache checkpoint

Work is PAUSED at the owner's request before the hourly AI limit. No automatic continuation,
commit, push, merge, live migration, deployment or activation was started as part of this pause.

- The Store/library/review full chain `proc_a7971cf9f074` exited 0 (sequential DB-backed root
  checks, workspace builds, 74-migration validator, diff check). It predates the final worker
  hardening below; do not call it exact-final-tree proof.
- Executing the actual old service-worker source against a synthetic legacy cache reproduced six
  failing boundary cases. New worker v11 applies the public-shell allowlist to reads as well as
  writes and reads only its named cache, not unscoped CacheStorage. Seven worker behavior tests,
  eight offline fallback tests and three registration tests passed (18/18); website TypeScript
  and diff checks also passed. Public asset precaching remains unchanged.
- A real local Chromium proof seeded synthetic protected bytes into an unrelated CacheStorage
  cache. With the local origin actually stopped, old v10 returned those bytes as HTTP 200.
  After v11 activation, the same request rejected with TypeError while the seeded bytes still
  existed. Public cached Bobo media still returned 200; an offline navigation rendered the
  Persian offline fallback. This proves a bounded read-boundary correction, not Production
  cache state, retrospective byte revocation or complete subscription expiry.
- Chromium page-target network emulation did not stop the worker's origin fetch; it returned
  the live origin's synthetic 401. The successful before/after proof therefore stopped the
  dedicated local origin process instead. No external service or real user data was used.
- Remaining OPEN: long-lived private HTTP media caches, in-memory/open study-session expiry,
  final independent review, final-tree full gates and CI. The service-worker correction is not
  substituted for these unresolved surfaces.

## Owner-authorized resumption and temporary media checkpoint (unmerged)

The owner explicitly authorized resumption after the hourly limit; the safe pause above is historical.

- Added subscription-only no-store regressions first: they failed against the unchanged one-year
  policy. With the subscription gate exactly true, one canonical database snapshot returns both
  authorization and lasting-right status. Subscription-only Starter and pinned Admin image/audio
  responses are private, no-store; denied requests do not read media bytes. Gate-off and lasting
  free/permanent behavior is intentionally unchanged. Legacy unversioned lasting-cache policy
  remains a separate known issue; this patch does not claim retrospective cache revocation.
- The first focused database attempt failed before executing assertions: the prior Docker database
  volume returned `could not open file "base/5/2601": Read-only file system`. A minimal disposable
  Docker run independently failed on containerd's `meta.db: read-only file system`. Host free space
  was 13 GiB; this is not evidence that disk exhaustion caused it. No Docker restart, repair,
  prune, volume deletion or production change was performed.
- Used a separate native PostgreSQL 17.6 cluster in local scratch, listening only on 127.0.0.1:55477,
  with synthetic test data. Binaries came from the pinned Zonky Maven Central darwin-arm64v8
  artifact, SHA-256 verified against its published checksum before extraction. No global install
  or existing Docker database mutation was required. This is a real PostgreSQL server, not a mock.
- Six focused suites passed 97/97, including subscription DB 24/24, media route 15/15,
  media authentication 9/9, media-source compatibility 22/22, canonical delegation 20/20 and
  executable service-worker boundary 7/7. Website typecheck and diff check passed.
- New SQL evidence proves no right, temporary-only right, permanent purchase during a paid period,
  surviving permanent access after the period is removed, unknown content and malformed subjects.
  The existing role/pg_dump and complete root gates have NOT been re-proven on this exact tree.
- Exact-tree root attempt `proc_f87ad22c72fd` exited 1. Website results were 1501 passed,
  1 failed, 8 skipped; the failure is the real backup-role pg_dump test attempting a fresh Docker
  container against read-only containerd metadata. This is a blocked gate, not a passed full check;
  the chained workspace build and later checks did not execute. No test was skipped or weakened
  to hide the failure. Native SQL tests do not substitute for the failed Docker dump proof.
- Independent read-only media/worker review `deleg_1a9a8671` inspected the seven targeted files:
  no actionable finding; no worker edits or test executions. It explicitly retained uncertainty
  about legacy browser HTTP-cache entries and worker activation timing. This is source review,
  not deployment approval or evidence about actual Production clients.
- Separate workspace build/migration/diff chain `proc_0474b8c0c98d` exited 0 after the blocked root
  attempt. All workspace builds and the 74-migration validator passed; this does not change the
  root pg_dump failure or the outstanding mounted-session work.
  Existing HTTP cache entries, old-client URL reuse and already-mounted study-session disposition
  remain OPEN. No complete expiry/offline guarantee or activation readiness is claimed.

## Mounted-session and whole-read lifecycle checkpoint (unmerged)

- Cards HTTP responses add a DB-relative temporary window only for temporary-only card faces.
  Legacy/permanent-only shapes remain readable; a shared free card is not classified as temporary.
  Real PostgreSQL proves strict gate-off behavior, scheduled revocation, overlapping terms and
  revoked-card removal through the actual cards GET route. This is a hint, not authorization.
- Client parsing rejects malformed/foreign/duplicate IDs and invalid duration, counts network
  latency from request start, and takes the minimum monotonic/wall-clock remaining time so sleep
  cannot extend a term. The mounted learner pauses affected temporary cards at cutoff/denial,
  revalidates renewal, and blocks offline continuation while retaining authentication and queue.
  Permanent-only responses create no subscription polling. Visible temporary sessions re-read on
  focus/visibility and at a bounded interval; revocation between refreshes is not instant push.
- Before review follow-ups, eight focused suites passed 107/107 with real TLS PostgreSQL, plus
  website typecheck/diff. A current-tree root attempt (`proc_8e6e10354522`) had CHECK=1,
  BUILD=0, MIGRATIONS=0, DIFF=0: pg_dump could not see the host-side CA file inside Docker.
  This is failed full-check evidence, not a passed gate or a production TLS failure.
- Independent pinned GPT-6.1 source review found two actionable issues: generation was assigned
  after /state completed, so older state/error responses could override a newer refresh; and
  same-origin cookie changes could return another account's snapshot under the old tab owner.
  Five new HTTP/DB/mounted assertions failed against that code before repair. Generation now
  spans the complete state-to-cards operation, including failure/unauthorized results. Optional
  x-learnbox-read-owner is comparison-only on both GET routes and never selects or authenticates
  an account. Mismatch refuses before reads; a card-boundary 401 ends the stale local session.
- After repair, six focused HTTP/DB/UI suites passed 66/66, website typecheck/lint/diff passed;
  expanded mounted races (late 200/401/503, late card response after denial, mid-read cookie
  change) and original client compatibility tests passed 49/49 (12 mounted, 37 client).
  Strong GPT-6.1 follow-up accepted both fixes, then found a presentation-only Today preview
  retaining frozen temporary content after exit. Two more mounted tests reproduced Apfel after
  denial/offline cutoff; filtering only Today presentation through the existing access predicate
  fixed both without altering sessionItems or queues. Latest mounted 15/15 plus legacy client
  37/37 pass (52/52) with typecheck; later renewal after denial is explicitly retry-driven.
  Narrow follow-up found no actionable issue. Its attempted Sonnet invocation actually used
  attribution-verified openai-codex/gpt-5.6-terra; the model guard failed, so it is NOT recorded as
  Sonnet evidence or a second full security audit. It is only bounded presentation source review.
- Docker subsequently accepted a real disposable write/run; this work did not restart or repair
  Docker. The dump test now read-only mounts an explicitly supplied public CA, retaining
  verify-full and every dump-content assertion. The synthetic local TLS fixture includes
  host.docker.internal as well as localhost/127.0.0.1. Real restricted-role tests pass 19/19,
  including complete pg_dump with the backup credential. No key/credential is committed.
- Local Chromium mounted the real LearnerHome/CSS with synthetic account/transport (not cookie
  authentication E2E). Active card, authoritative-denial pause and RTL layout were observed;
  A current-source browser probe observed active card -> elapsed 12-second window with failed
  synthetic transport -> paused/hidden card -> explicit renewal retry -> same visible card ->
  authoritative denial -> paused/hidden card. All six behavior assertions passed. At 360/390/1440,
  RTL layouts had no horizontal overflow/runtime error and every notice CTA target was at least
  44px tall. A real keyboard Tab exposed a visible focus ring. This is bounded component/browser
  evidence, not authenticated production/network-offline E2E or retrospective byte revocation.
- Already-delivered media, old HTTP cache entries and legacy clients are not retroactively erased.
  No complete DRM claim, checkout/fulfillment completion or production activation is implied.

## Latest full-gate integration follow-up (unmerged)

- Root run `proc_f0fabcc9a245` reached 1538 website tests passed / 8 unrelated skipped, and all
  workspace builds / 74 migrations / diff checks passed, but CHECK=1: the source-level security
  validator still required the old unscoped caches.match(event.request) behavior. Replaced that
  obsolete expectation with positive current-named-cache reads plus negative unscoped-cache
  and early public-boundary assertions. The validator and 22 worker/mounted tests now pass.
  This root run predates the final Today presentation repair and is not final-tree proof.
- An indiscriminate directory secrets scan includes generated dependency/build output and reported
  findings; it is not a clean secrets claim. Exact staged-source and commit-range scans remain
  required before push. No generated output, credentials or local TLS files belong in the PR.

- Subsequent exact-index checkpoint `81d7bdb617b22158b245f826a34dd2b8d8641e54` passed
  pnpm check, all workspace builds, migration validation and clean unstaged/diff checks. The index
  remained unchanged during execution. Exporting all 44 staged files (not node_modules/.next)
  produced a clean redacted secrets scan; the broad checkout scan is not used as a pass claim.
- Final candidate integration adds the missing default-off runtime flag in the repository Compose
  template and example environment. A real rendered-Compose regression failed first (undefined
  instead of false), then all 9 deployment tests passed, including explicit true passthrough and
  absence from public build args. No live Compose/env was changed. Learner 1.8.1 -> 1.9.0 is a minor
  candidate for the additive access capability; Admin remains the unreleased 1.8.0 candidate.
  Frozen install, version-source validation and high-severity production audit passed (3 moderate
  pre-existing Next.js advisories remain). Final whole-tree rerun/CI are still required.

- Final integration's 48-file full-content scan surfaced exactly one pre-existing public synthetic
  placeholder: infrastructure/production/app/app.env.example line 4, generic-api-key. That line is
  unchanged from main; the only example-file additions are a comment and the false access flag.
  No scanner rule was suppressed and no placeholder was silently rewritten. The actual staged
  zero-context patch scan (158.27 KB) is clean; exact commit-range scanning remains mandatory.

## Pending gates

Refresh full local checks/build on the final lifecycle/owner-bound-read tree; finish final browser QA,
independent follow-up review, exact-head required CI and merge. Atomic paid fulfillment
has no runtime writer yet. Checkout, Store subscription banner, subscriber monitoring and native
provider lifecycle remain subsequent work. Production, external products, real payments, store
submissions and release operations retain separate owner gates. Three existing moderate Next.js
advisories remain open.
