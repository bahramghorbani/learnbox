# LearnBox AI work queue

Read `.ai/WORKER_PROTOCOL.md` before this file. `blocked` tasks are context, not authorization to
start. Historical tasks remain for traceability and must not be duplicated.

## Active work registry

### All-pack subscriptions — owner-authorized grouped implementation (2026-12-01)

- Executor: parent supervisor; independent reviewers are read-only.
- Branch: `feature/subscription-commerce-core`; base merged checkpoint `b25277ba27eb58be80d0f4a34e90bf90e0909f0e` (PR #610). Pricing/access implementation branches are accepted history, not active work.
- Scope and acceptance: [approved plan](../docs/planning/ALL_PACK_SUBSCRIPTIONS_PLAN.md).
- First boundary: immutable Admin prices, protected API/UI and actual PostgreSQL safety tests.
- Follow-up boundaries: independent temporary access and atomic fulfillment; web checkout and
  learner banner/Admin monitoring; Bazaar/Sibapp lifecycle and native compatibility.
- Preserve permanent pack rights, progress, existing checkout and all default-off activation gates.
- Prohibited without separate owner approval: live migration, external catalog changes, real
  payment, store submission, Production deployment/activation, tag and public release.
- Accepted access-core: PR #609 merged at `78406a22a0b457a8669a57b24a856f39b5bfdecd`, with tree equality to tested head `9aaf1576399810711da1062f2ecf6a78d69d380a`, all four exact-head required checks green and full local check/build/74 migrations passing. Test-only transport parity was verified against plaintext and verify-full PostgreSQL. Independent runtime review and mounted/browser expiry/renewal/denial evidence remain linked in `docs/evidence/SUBSCRIPTION_ACCESS_IMPLEMENTATION.md`.
- Status: pricing and access-core accepted/merged, not deployed or activated. Following owner login, authenticated GET-only Vercel inspection verified both projects paused/Git deployments disabled; merge events were BLOCKED and GitHub deployment count zero. On 2026-12-02 the owner authorized continuing to completion. Atomic paid fulfillment is now the active slice; checkout/banner/monitoring/native lifecycle remain pending. A read-only native-contract audit runs separately; parent remains the sole mutator. The branch now contains dormant commerce/checkout/banner/Admin implementation with targeted test evidence; full candidate gates/review are additional requirements before merge. A real-channel release interlock denies all HTTP subscription sales/offers even with flags true (ADR 0019); no trusted native/web channel is claimed. Both subscription and pack deletion-during-verification evidence-loss regressions are reproduced and covered. Operational reconciliation of retained claims and verified native contracts remain pre-sale blockers. Nothing is deployed, activated or released.
- Continuation checkpoint: Draft PR #611 at `d4f4c32041a58b43baf2c16a061af28ac6fbe0c6` passed all four required checks (run `46879152835`). A separate disk-backed local parallel cleanup timeout was reproduced and tied to observed PostgreSQL checkpoint waits; ordinary-parallel tests passed with only a bounded disposable tmpfs fixture. Current uncommitted continuation adds 0076 and an independently default-off machine retained-claim reconciliation path, preserving no-claims Admin/learner visibility and no identity/access resurrection. First focused pass: 45 tests/typecheck/validator green; added role/race coverage and full final-head review/gates remain required. Owner reaffirmed autonomous engineering decisions: do not stop for technical design or fixture questions; actual live/paid/provider gates remain separate.
- Risk-based model selection remains delegated. All mutation remains with parent; live/external/payment/release gates are unchanged.

### Current release execution

- **S0 — 30-day finish-line reset:** accepted in PR #278 at `34d0d6dbd85bb42c07a8aaee1576505b0eb8db72`. Official Web/PWA-first v1.0 has no fixed calendar date (date removed 2026-10-04; owner decides it later); Android, commerce and premium packs are v1.1+.
- **S1 — Private media + 35-item release batch:** in progress. PR #286 merged the reviewed JPEG source-truth correction, after which the owner-authorized guarded upload placed exactly 105 assets in the isolated target and verified each by cache-disabled download, byte count and SHA-256. PR #288 merged the decision-free review packet; PR #289 merged the owner's 210/210 `passed` checks and 35 `approve` decisions as repository intent only. PR #292 added protected staging delivery/attestation without changing the canonical source attestation state `private_storage_verified_not_attached`. LB-DS-080 now records `private_media_attached` as owner-authorized repository evidence only, with publication, delivery, database and provider gates closed; it also discloses that 60/105 attested assets across 20/35 content IDs have byte-identical copies in the public repository, while 45/105 across 15/35 do not. Admin outcomes remain 0 recorded / 210 pending; 0/35 items are release-approved. Nothing is operationally attached, seeded, activated or published; those gates remain separately owner-authorized.
- **S2 — Server-authoritative Web loop:** partial/dormant. PR #293 replaced eager all-catalog schedule bootstrap with one approved submitted-card schedule, and PR #294 added bounded learner-scoped approved Start-card intake to the authenticated learner-state read. Runtime flags remain default-off; staging/Production activation is separately gated.
- **S3 — Web release essentials:** partial foundations; account/privacy/support/operations work may overlap S2 with disjoint paths.
- **S4 — Closed alpha:** planned after S1–S3 integration evidence.
- **S5 — Public Web/PWA v1.0:** planned after S4; production/public activation remains owner-gated, with the launch date decided by the owner at that point.
- **v1.1+:** native Android/Cafe Bazaar, every payment path, premium packs/shared paid entitlements, native iOS and the general AI factory. These are not v1.0 tasks.

The M0–M8 records below retain implementation provenance only; they do not override the active season exit gates.

- **M0 — Product truth and delivery reset:** accepted and merged in PR #146.
- **D0 — Visual language:** accepted and merged in PR #150. Contract: `docs/design/D0_VISUAL_LANGUAGE.md`.
- **D1 — Learner UI kit:** accepted and merged in PR #153. State board: `docs/design/D1_LEARNER_UI_KIT.md`.
- **M1 — Online Learning Core:** **slice-1 QA complete, milestone remains partial/not production-ready**. M1-B Web and M1-C Mobile Today slices are merged with truthful local-only boundaries; M1-D cursor slices (server-core, client capture/persistence, read-side exposure, per-event binding, request serialization and server request-boundary parsing) and the dormant route request-boundary integration (Slice 1d, PR #192 at `9c6c5e0`) are merged, while network sync remains dormant; server wiring and full learning loop remain queued.
- **M1-A — Online learning contract audit:** accepted and merged in PR #151. Contract: `docs/architecture/M1_ONLINE_LEARNING_CONTRACT.md`.
- **M1-D slice 1 — Learner state snapshot:** accepted and merged in PR #152. Implementation: `GET /api/learner/state`, fail-closed and not Web-wired yet.
- **M1-B server-wiring contract — Web learner state:** accepted design (ADR 0012). Web HttpOnly learner cookie → Next.js `GET /api/learner/state` route → server-side identity mapping → existing `LearnerStateService`/`repository` is approved; route implementation merged in PR #163 (LB-DS-022) behind the fail-closed `WEB_LEARNER_STATE_ENABLED` runtime; Web session → `users.id` mapping is merged (PR #162); Start Pack seed/release remains a separate owner/review-gated decision.
- **M1-B slice 1 — Web Today truth label:** accepted and merged in PR #156; server wiring merged in LB-DS-022 (PR #163, merge commit `73cdb62`) behind the fail-closed `WEB_LEARNER_STATE_ENABLED` runtime.
- **M1-B slice 2 — Web learner-state read route + truthful Today fetch:** accepted and merged in PR #163 at merge commit `73cdb62`; server-backed figures only after a successful cookie-authenticated read; Today figure stays local until the approved/published Start Pack seed/catalog rows are implemented and released; Start Pack ↔ canonical `contentId` contract is recorded in ADR 0013 (bundled IDs are canonical immutable `cards.content_id`; clients send `contentId`, server resolves `cards.id`); seed/catalog/reconciliation remain separate review-gated tasks.
- **M1-C slice 1 — Mobile Today states:** accepted and merged in PR #155; local queue chip is truthful, sync coordinator remains dormant.
- **M1-Q — Independent QA:** accepted and merged in PR #157; current server-wired follow-up QA accepted and merged in PR #175; report: `.ai/qa-reports/M1-Q3-CURRENT-WEB-SERVER-WIRED.md`. Functional checks are green; browser visual/AX/keyboard acceptance is not claimed — it can be verified only against a staging deployment running the current merged build (staging is not confirmed current; the Chrome permission dialog blocker also remains).
- **M2 content-review safety gate:** accepted and merged in PR #177 at merge commit `ae54cee`; approval requires all six `content_review_checks` dimensions to be `passed`. PDR-008 now authorizes LB-DS-049 to ingest all 35 drafts as non-learner-visible `needs_review` candidates and add default-off authenticated Admin queue/check/decision persistence. Publication, migration execution and runtime activation remain separate gates.
- **M2 Admin identity boundary:** ADR 0015 records that `admin_sessions.owner_singleton_id` cannot substitute for canonical `users.id`; migration `0016` adds the approved nullable unique `admin_owner.user_id → users(id)` binding, session lookup returns it fail-closed, and the one-shot server-side binding operation is implemented; the binding slices are merged (PRs #187–#188). Owner bootstrap, canonical-user binding, one `super_admin` role assignment and Passkey sign-in are now verified on isolated staging; bootstrap is disabled and its secret removed. Server-backed Admin content reads/writes remain a separate gated implementation/activation slice.
- **Starter Catalog 35 slice (LB-DS-STARTER-CATALOG-35):** accepted and merged in PR #193 at merge commit `73adc02` (2026-09-04) per ADR 0016. Adds the reusable seed gate `apps/api/src/catalog/start-catalog-seed-gate.ts`, its tests, and the derived snapshot `content/packs/learnbox-start/validation/start-a1-35-catalog-slice.json`. The separately authorized missing-drafts task merged in PR #200 at `2aa5931`; the snapshot now records 35/35 drafted, 35 linguistically reviewed, 0 release-approved, `seedable: false`, `publicationBlocked: true`. PDR-008 authorizes only `needs_review` candidate ingestion and Admin persistence; learner catalog seeding and publication remain blocked.
- **Next:** M1-D push reconciliation cursor/watermark **policy** is approved in ADR 0014
  (per-learner monotonic version, incremented only on newly applied events, same transaction
  as event+schedule); the server-core implementation merged in PR #169 and the client-side
  cursor capture/persistence merged in PR #170; the read-side cursor exposure in
  `GET /api/learner/state` **merged** in PR #171 (LB-DS-024, merge commit `0057419`) and the
  per-event cursor binding **merged** in PR #172 (LB-DS-025, merge commit `caa3a39`); request serialization and server request-boundary parsing are merged; route/client flag enablement remain
  separate serial, review-gated M1-D queue tasks; client transport serialization now accepts and sends the stored valid decimal-string cursor without enabling production sync; the dormant review POST route request-boundary parser integration (Slice 1d) is merged in PR #192 at merge commit `9c6c5e0` (report `.ai/worker-reports/LB-DS-M1D-ROUTE-INTEGRATION.md`, appendix Slice 1d in `docs/architecture/M1D_SYNC_PERSISTENCE_SLICE1.md`); network sync remains dormant — the bounded reconciliation GET and hardened response semantics are merged in PRs #209 and #219, while native composition and all route/client flag enablement remain separate review-gated M1-D tasks; seed/catalog implementation remains a
  separate owner/review-gated task; independent functional QA of the merged server-wired slice is accepted in PR #175;
  browser visual/AX/keyboard acceptance is not claimed — it can be verified only against a staging deployment running the current merged build (staging is not confirmed current; the Chrome permission dialog blocker also remains).

### Active grouped workstreams

## LB-DS-081

- Status: accepted
- Executor: supervisor with independent exact-head security/data-flow review required before readiness
- Base: exact `7277e00f903b468d39678710deefb59a18c03654` (`origin/main`, PR #295 merge)
- Branch: `feat/v1-web-vertical-loop`
- Risk: authenticated-server-authoritative-web-review-write-and-lossless-reconnect
- Specification: owner-approved accelerated two-lane launch execution on 2026-09-20; `ROADMAP.md` S2; ADR 0012; ADR 0013; ADR 0014; `docs/architecture/M1_ONLINE_LEARNING_CONTRACT.md`; `docs/architecture/M1D_SYNC_WIRE_CONTRACT.md`
- Outcome: complete one coherent Web vertical slice so a cookie-authenticated learner sees the server-selected due/new Start cards, submits idempotent review events through a Web-scoped route, keeps unacknowledged events durably queued offline, retries them after reconnect, and refreshes authoritative learner state without loss, duplication or mobile-token coupling.
- Allowed paths: `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-081.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `docs/PRODUCT_STATUS.md`; `ROADMAP.md`; `BACKLOG.md`; `apps/website/app/LearnerHome.tsx`; `apps/website/app/start-slice.ts`; `apps/website/app/api/learner/**`; `apps/website/lib/learner-state-web-client.ts`; `apps/website/lib/learner-review-web-*.ts`; `apps/website/test/learner-state-web-client.test.ts`; `apps/website/test/learner-review-web-*.test.ts`; `apps/website/test/learner-today-server-states.test.tsx`; `apps/website/test/start-slice.test.ts`; `package.json`
- Dependencies: merged cookie-authenticated Web learner-state read; merged approved/published Start-card intake; merged idempotent review-event store/service and reconciliation cursor semantics; canonical 35-item repository drafts.
- Owner gates: repository implementation, tests, branch push, Draft PR and merge after exact-head PASS/current-main reconciliation/green CI were authorized. No database mutation, migration execution, provider call, OTP send, staging/Production activation, DNS change, deployment, private-media attachment, seed operation, publication or public release is authorized.
- Must not touch: native Android; Admin decision rows; database migrations; production composition; private provider credentials/locators/receipts; payments/entitlements; premium packs; public landing; Bobo assets; unrelated refactors.
- Acceptance: local-prototype behavior remains local; server-OTP mode renders only server-selected canonical Start content after a valid snapshot; unknown server content fails closed; Web review identity comes only from the signed HttpOnly learner cookie; request validation, no-store, HTTPS and same-origin/CSRF defenses fail closed; acknowledged/idempotent events leave the durable queue while rejected/unavailable events remain; reconnect retries due events and refreshes state; duplicate submissions cannot double-apply; no mobile bearer token/secret is used; no activation or external mutation occurs.
- Required checks: focused RED/GREEN unit/route/component tests; Website and API typecheck/tests; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm check` or truthful pre-existing failure isolation; Prettier; ESLint; `git diff --check`; Gitleaks; independent exact-head security/data-flow review; required GitHub/Vercel contexts before any merge decision.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Head commit: `952c3e41ac136cc6980c9e5463ff28806befd134`
- Draft PR: #297 — https://github.com/bahramghorbani/learnbox/pull/297 (merged)
- Merge commit: `f727ce5204b04852844fbd4f0cfc79826d5d757e`
- Blocked on: no repository blocker. Admin outcome persistence, operational database/provider attachment, learner delivery activation, seed, deployment and publication remain separately owner-gated.
- Accepted evidence: owner-authorized sequential merge after current-main reconciliation; independent implementation-head review passed; all GitHub/Vercel contexts were terminal-success; PR #297 merged at `f727ce5204b04852844fbd4f0cfc79826d5d757e`; remote `main` was verified equal.

## LB-DS-080

- Status: accepted
- Executor: supervisor
- Base: exact `7277e00f903b468d39678710deefb59a18c03654` (`origin/main`, PR #295 merge)
- Branch: `feat/s1-start35-private-media-attachment`
- Risk: repository-attachment-truth-and-public-asset-disclosure
- Specification: owner authorization in the originating request; `ROADMAP.md` S1; `docs/architecture/PRIVATE_MEDIA_DELIVERY.md`; `docs/operations/ISOLATED_PRIVATE_MEDIA_STORAGE.md`; `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`
- Outcome: add one canonical, deterministic repository attachment record for the 35-item/105-asset Start package, digest-anchor the immutable source manifest and source attestation, disclose byte-identical tracked public copies truthfully, and keep every operational/release gate default-off.
- Allowed paths: `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-080.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `BACKLOG.md`; `ROADMAP.md`; `docs/PRODUCT_STATUS.md`; `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`; `docs/architecture/PRIVATE_MEDIA_DELIVERY.md`; `docs/operations/ISOLATED_PRIVATE_MEDIA_STORAGE.md`; `content/packs/learnbox-start/validation/start-a1-35-final-private-media-attachment.json`; `scripts/build-start-35-final-private-media-attachment.mjs`; `scripts/build-start-35-final-private-media-attachment.test.mjs`; `scripts/tracked-git-blob-digests.mjs`; `scripts/validate-start-35-final-private-media-attachment.mjs`; `scripts/validate-start-35-final-private-media-attachment.test.mjs`; `package.json`
- Required checks: focused attachment tests and validator; byte-identical deterministic rebuild; existing final manifest and source-attestation validators; private-media delivery validator; queue/documentation/security/continuity validators; full `pnpm check`; Prettier; ESLint; `git diff --check`; Gitleaks; local commit verification.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Head commit: `b0518d359ece45bf06c87f5ab34ad4fbaa8d6280`
- Draft PR: #296 — https://github.com/bahramghorbani/learnbox/pull/296 (merged)
- Merge commit: `3edc699f4133b7def2a28639fb03ebe312db6953`
- Blocked on: no repository blocker. Admin outcome persistence, operational database/provider attachment, learner delivery activation, seed, deployment and publication remain separately owner-gated.
- Accepted evidence: owner-authorized sequential merge; exact-head independent review passed; all seven GitHub/Vercel contexts were terminal-success; PR #296 merged at `3edc699f4133b7def2a28639fb03ebe312db6953`; remote `main` was verified equal.
- Must not touch: provider resources or credentials; private receipt or private locators; database/migrations; Admin review outcomes; routes; runtime flags or environments; staging/Preview/Production; seed; deployment; publication; Bobo assets.
- Acceptance: the record has state `private_media_attached` qualified as repository evidence only; binds exactly 35 content IDs/105 assets and three exact kind counts; anchors the committed manifest and attestation by SHA-256; records no per-asset locator, checksum, byte size or secret; independently re-derives that 60 assets across 20 content IDs have byte-identical tracked public copies and 45 assets across 15 content IDs do not; rejects missing/extra/duplicate/drifted sources and exposure counts; keeps publication blocked and learner delivery, database writes and provider calls false; performs no network or external mutation.

## LB-DS-079

- Status: accepted
- Executor: supervisor with independent S2 data-flow reviewer and final exact-head QA
- Base: exact `6f1eb9e81acb35c183f1d330a87ed43a07690ca1` (`origin/main`, PR #293 merge)
- Branch: `feat/s2-start35-new-card-intake`
- Risk: learner-scoped-server-authoritative-new-card-intake
- Specification: `ROADMAP.md` S2; ADR 0012; ADR 0013; ADR 0014; ADR 0016; `docs/architecture/M1D_SYNC_PERSISTENCE_SLICE1.md`; `docs/architecture/M1D_SYNC_WIRE_CONTRACT.md`
- Outcome: expose a bounded set of approved/published, learner-unscheduled Start Pack candidates through the server-authoritative learner-state read, carry canonical `contentId` beside each selected card, preserve review-first capacity and recovery-mode behavior, and perform no read-side schedule writes.
- Allowed paths: `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-079.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `docs/PRODUCT_STATUS.md`; `docs/architecture/M1D_SYNC_PERSISTENCE_SLICE1.md`; `docs/architecture/M1D_SYNC_WIRE_CONTRACT.md`; `docs/architecture/ADR/0012-web-learner-state-server-wiring.md`; `apps/api/src/learner-state/**`; `apps/api/test/learner-state-http.test.ts`; `apps/api/test/learner-state.service.test.ts`; `apps/api/test/postgres-learner-state.repository.test.ts`; `apps/website/README-M1B-WEB-SLICE1.md`; `apps/website/lib/learner-state-web-client.ts`; `apps/website/lib/learner-state-web-http.ts`; `apps/website/test/learner-state-web-client.test.ts`; `apps/website/test/learner-state-web-http.test.ts`; `apps/website/test/learner-today-server-states.test.tsx`
- Dependencies: merged LB-DS-078 targeted schedule creation; existing canonical `cards.content_id`; approved/published card-version gate; existing authenticated API and Web learner-state boundaries.
- Owner gates: repository implementation and tests are authorized. No Production/public activation, DNS/provider/payment change, secret mutation, OTP send, database migration execution, staging deployment, catalog decision mutation, private-media attachment, or publication is authorized by this item.
- Must not touch: native Android; payments/entitlements; premium packs; private provider credentials or locators; public landing; Production composition; Admin decision history; existing Start-35 approval outcomes; private-media receipt.
- Acceptance: the repository returns at most 12 approved/published `start-a1-%` cards not scheduled for the authenticated learner; another learner's schedule does not hide a candidate; the engine admits at most three after due reviews and none in recovery mode; API and Web responses bind each selected card UUID to its canonical `contentId`; reads create no schedules; existing auth, no-store, review idempotency and reconciliation semantics remain green; no migration, runtime flag or environment changes.
- Required checks: focused learner-state repository/service/API/Web tests; API and Website typecheck/test; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm check`; `gitleaks`; `git diff --check`; independent exact-head review; seven terminal GitHub/Vercel contexts before merge.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Head commit: `9a218855744f2bfdd22fefc5f62dfd75879802da`
- Draft PR: #294 — https://github.com/bahramghorbani/learnbox/pull/294 (merged)
- Merge commit: `21c624ad2e08a6ba8997b9c4563bd16823792232`
- Blocked on: none for repository scope; staging/Production activation remains a separate owner gate.
- Accepted evidence: exact-head independent review passed; all seven GitHub/Vercel contexts were terminal-success; PR #294 merged at `21c624ad2e08a6ba8997b9c4563bd16823792232`; remote `main` was verified equal and the remote feature branch was deleted.

## LB-DS-078

- Status: accepted
- Executor: supervisor with independent S2 data-flow reviewer and final exact-head QA
- Base: exact `ad0b1583bc7f1ef0b825aa7f0fefb7e0149752a8` (`origin/main`, PR #292 merge)
- Branch: `feat/s2-start35-seed-release`
- Risk: server-authoritative-new-card-intake-and-schedule-idempotency
- Specification: `ROADMAP.md` S2; ADR 0012; ADR 0013; ADR 0014; ADR 0016; `docs/architecture/M1D_SYNC_PERSISTENCE_SLICE1.md`
- Outcome: remove the unsafe all-catalog schedule bootstrap from review submission and idempotently create a schedule only for the submitted approved/published canonical content ID. The separate read-side new-card intake remains a follow-up after this write-path correction lands.
- Allowed paths: `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-078.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `docs/PRODUCT_STATUS.md`; `docs/architecture/M1D_SYNC_PERSISTENCE_SLICE1.md`; `docs/architecture/M1D_SYNC_WIRE_CONTRACT.md`; `docs/architecture/M1_ONLINE_LEARNING_CONTRACT.md`; `docs/architecture/ADR/0012-web-learner-state-server-wiring.md`; `docs/architecture/ADR/0013-start-pack-contentid-contract.md`; `docs/architecture/ADR/0016-starter-catalog-35-seed-gate.md`; `apps/api/src/reviews/**`; `apps/api/test/**`; `package.json`
- Dependencies: merged S1 Admin approval persistence and staging-only private-media delivery through PR #292; existing canonical `cards.content_id`; approved/published card-version gate; existing Web learner session identity.
- Owner gates: repository implementation and tests are authorized. No Production/public activation, DNS/provider/payment change, secret mutation, OTP send, database migration execution, staging deployment, or catalog publication is authorized by this item.
- Must not touch: native Android; payments/entitlements; premium packs; private provider credentials or locators; public landing; Production composition; Admin decision history; existing Start-35 approval outcomes; private-media receipt.
- Acceptance: malformed, stale, future-skewed, unknown, draft and rejected submissions create no schedule; a valid first submission creates only its approved/published canonical card schedule; retries and concurrent insert conflicts reuse that same schedule through `(user_id, card_id)` uniqueness; no unrelated approved card is inserted; existing review idempotency and reconciliation semantics remain green; no migration, runtime flag or environment changes.
- Required checks: focused mobile-review store/service tests written RED first; API typecheck/test; migration validator unchanged; `pnpm check`; `gitleaks`; `git diff --check`; independent exact-head review; seven terminal GitHub/Vercel contexts before merge.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Head commit: `5cf8e1485ab70109783a4b95b95a7cee17784fdf`
- Draft PR: #293 — https://github.com/bahramghorbani/learnbox/pull/293 (merged)
- Merge commit: `6f1eb9e81acb35c183f1d330a87ed43a07690ca1`
- Blocked on: none; exact-head independent review passed and all seven GitHub/Vercel contexts were terminal-success before merge.
- Accepted evidence: PR #293 merged at `6f1eb9e81acb35c183f1d330a87ed43a07690ca1`; `origin/main` and the reported squash merge were verified equal, and the remote feature branch was deleted.

## LB-DS-065

- Status: accepted
- Executor: supervisor plus independent product/architecture and release-estimation reviewers
- Base: exact `dfede397a9f2ffdccdd7e7fe916688f9fdc6685e` (`origin/main`, PR #275 merge)
- Branch: `docs/release-seasons-finish-line`
- Risk: product-architecture-scope-and-release-forecast
- Specification: `docs/PRODUCT_STATUS.md`; `ROADMAP.md`; `docs/product/PRD.md`; `docs/DOCUMENTATION_GOVERNANCE.md`; `docs/product/MASTER_SPEC.md`; `.ai/WORKSTREAMS.md`
- Outcome: replace contradictory milestone/storyboard/release definitions with one bounded S0–S5 critical path, a measurable public-v1.0 finish line, explicit post-v1 exclusions and an evidence-based forecast that exposes owner/provider uncertainty.
- Allowed paths: `AGENTS.md`; `ROADMAP.md`; `BACKLOG.md`; `CURRENT_WORK.md`; `.ai/WORKSTREAMS.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-065.md`; `docs/PRODUCT_STATUS.md`; `docs/DOCUMENTATION_GOVERNANCE.md`; `docs/storyboard/STATUS.md`; `docs/storyboard/MASTER_PROJECT_STORYBOARD.md`; `docs/product/PRD.md`; `docs/product/MASTER_SPEC.md`; `docs/website/08_ROADMAP_AND_DEFINITION_OF_DONE.md`; `docs/operations/ISOLATED_PRIVATE_MEDIA_STORAGE.md`; `content/packs/learnbox-start/README.md`
- Documentation updates: make the named canonical and historical-scope documents agree; do not alter product code, flags, providers or runtime state.
- Owner gates: none for documentation architecture. Production, provider, payment, upload, content approval and publication remain separately gated.
- Handoff evidence: live origin/PR baseline; independent architecture and critical-path audits; contradiction checklist; deterministic forecast dates; documentation/queue/security/continuity validators; Prettier; dashboard tests; `git diff --check`; independent exact-head review.
- Required checks: `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; Prettier on all changed files; `git diff --check`; independent exact-head product/architecture review; seven terminal GitHub/Vercel contexts before merge.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Head commit: `e0b8d61c6c49a28ac8255f6f377a4fb408b8d0c8`
- Draft PR: #276 — https://github.com/bahramghorbani/learnbox/pull/276 (merged)
- Merge commit: `4742a1c06d5ee5fcb0b45721cd95341463a414e6`
- Blocked on: none; exact-head independent review passed and all seven GitHub/Vercel checks passed before PR #276 merged.
- Must not touch: application code; package manifests/lockfiles; content/media records; database/migrations; auth/session; provider configuration; credentials; runtime flags; deployment; staging/Preview/Production; Bobo assets.
- Acceptance: one canonical public-v1.0 definition names included/excluded scope, S0–S5 tasks, dependency order, measurable exit gates, owner/provider blockers, best/target/outer forecast and a reforecast method; the 30-stage, payment-in-alpha, iOS-in-v1 and 300–500-word authority contradictions no longer govern delivery; current LB-DS-060/064 status is reconciled without external side effects.
- Accepted evidence: PR #276 merged at `4742a1c06d5ee5fcb0b45721cd95341463a414e6` on 2026-09-12T09:17:29Z after replacement independent exact-head PASS for `e0b8d61c6c49a28ac8255f6f377a4fb408b8d0c8`, seven terminal-success checks and a full local `pnpm check`.

## LB-DS-066

> **Historical record.** Dates below describe the plan as accepted at the time. The fixed
> 2026-10-12 launch date was removed from the active plan on 2026-10-04; the launch date is now an
> explicit owner decision taken later. Retained for provenance only — it does not govern delivery.

- Status: accepted
- Executor: supervisor plus independent release-architecture reviewer
- Base: exact `32aad4c4cffdbdd6211263d9fe5f7ed2d9f191ee` (`origin/main`, PR #277 merge)
- Branch: `docs/web-first-30-day-release`
- Risk: product-scope-and-aggressive-release-forecast
- Specification: `ROADMAP.md`; `docs/product/PRD.md`; `docs/PRODUCT_STATUS.md`; `BACKLOG.md`; `CURRENT_WORK.md`; `.ai/WORKSTREAMS.md`
- Outcome: replace the multi-surface commercial v1.0 finish line with the owner-selected official Web/PWA-first release (originally dated 2026-10-12; that fixed date was removed on 2026-10-04 and the launch date is now an explicit owner decision taken later), define owner gates and measurable S0–S5 exits, and move Android, payments and premium packs to v1.1+.
- Allowed paths: `ROADMAP.md`; `BACKLOG.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `PRODUCT.md`; `.ai/WORKSTREAMS.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-066.md`; `docs/PRODUCT_STATUS.md`; `docs/product/PRD.md`; `docs/product/MASTER_SPEC.md`; `docs/product/FEATURE_CATALOG.md`; `docs/product/MONETIZATION.md`; `docs/storyboard/STATUS.md`; `docs/storyboard/MASTER_PROJECT_STORYBOARD.md`; `docs/operations/AGENT_ACTIVE_BRIEF.md`
- Documentation updates: make every current release view agree on the Web/PWA-only v1.0 deadline and v1.1 deferrals; preserve long-horizon product vision as non-authoritative context.
- Owner gates: isolated storage target by 2026-09-14; distinct upload/attachment authorization by 2026-09-16; 35-item human approval by 2026-09-22; staging/seed activation by 2026-09-26; public rollout approval by 2026-10-11.
- Handoff evidence: owner scope choice; exact main baseline; deterministic calendar; canonical contradiction scan; documentation/queue/security/continuity validators; Prettier; dashboard tests; `git diff --check`; independent exact-head review.
- Required checks: `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; Prettier on all changed files; `git diff --check`; independent exact-head review; seven terminal GitHub/Vercel contexts before merge.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Head commit: `7384a53493f699994a4278e5d5f95a281e6d4988`
- Draft PR: #278 — https://github.com/bahramghorbani/learnbox/pull/278 (merged)
- Merge commit: `34d0d6dbd85bb42c07a8aaee1576505b0eb8db72`
- Blocked on: none; accepted and merged through PR #278 after independent exact-head review and seven terminal-success contexts.
- Must not touch: application code; tests; package manifests/lockfiles; content/media records; database/migrations; auth/session; provider configuration; credentials; runtime flags; deployment; staging/Preview/Production; Bobo assets.
- Acceptance: all canonical release documents define official Web/PWA v1.0 by 2026-10-12 with 35/35 human-approved starter items, server-authoritative learning/lossless reconnect, account/privacy/support, exercised operations, explicit owner-gate deadlines and no Android/payment/premium dependency; arithmetic and overlap rules reconstruct the deadline.
- Accepted evidence: exact head `7384a53493f699994a4278e5d5f95a281e6d4988` passed independent exact-head review and all seven GitHub/Vercel contexts, then PR #278 merged at `34d0d6dbd85bb42c07a8aaee1576505b0eb8db72` on 2026-09-12T11:33:50Z.

## LB-DS-026

- Status: accepted
- Executor: subagent (W6, design-only sync contract)
- Base: main at `4718f93` (PR #204 merged)
- Branch: docs/m1d-wire-contract-design
- Head commit: `b372f03`; merge commit: `a6b50b6` (PR #205 merged)
- Risk: security-sensitive-sync-wire-contract
- Specification: docs/architecture/M1D_SYNC_WIRE_CONTRACT.md; docs/architecture/ADR/0014-push-reconciliation-cursor-policy.md; docs/architecture/M1_ONLINE_LEARNING_CONTRACT.md; docs/architecture/M1D_SYNC_PERSISTENCE_SLICE1.md
- Allowed paths: docs/architecture/M1D_SYNC_WIRE_CONTRACT.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-026.md; CURRENT_WORK.md
- Required checks: markdown/prettier; pnpm verify:ai-worker-queue; pnpm verify:documentation-governance; pnpm verify:ai-continuity; pnpm test:dashboard; git diff --check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Accepted and merged through PR #205 at merge commit `a6b50b6`. Decision-ready proposed contract only. No reconciliation endpoint exists yet; no code, route, migration, flag, auth, mobile/web composition, sync activation, seed, deployment or production change is authorized. The design records a recommended pull-based GET contract, explicit cursor/idempotency/no-data-loss invariants, and open owner decisions O-1 through O-5. A separate serial implementation task and security/API review are required before any route or flag enablement.

## LB-DS-029

- Status: accepted
- Executor: serial implementation worker (M1-D reconciliation read)
- Base: main at `3647814` (O-1/O-2 decisions merged in PR #208)
- Branch: feature/m1d-reconciliation-read-direct
- Head commit: `95e6c13`; merged by PR #209 at `14ccaee`
- Risk: security-sensitive-sync-read
- Specification: docs/architecture/M1D_SYNC_WIRE_CONTRACT.md; docs/architecture/ADR/0014-push-reconciliation-cursor-policy.md
- Allowed paths: apps/api/src/reviews/postgres-review-event.store.ts; apps/api/test/postgres-review-event.store.test.ts; apps/website/lib/mobile-review-http.ts; apps/website/test/mobile-review-http.test.ts; apps/website/app/api/reviews/mobile/reconciliation/route.ts; apps/website/lib/mobile-review-runtime.ts; apps/website/test/mobile-review-route.test.ts; CURRENT_WORK.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-029.md
- Required checks: focused API/Website tests; API and Website typecheck/build; prettier; documentation governance; continuity; dashboard; git diff --check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Accepted and merged in PR #209 at `14ccaee`. The read-only reconciliation GET exists but remains fail-closed behind the unchanged disabled `MOBILE_REVIEW_SYNC_ENABLED` boundary. No flag enablement, migration, auth redesign, mobile composition, client sync activation, production route activation, deployment or production change is included. Independent API/security review and a separate activation/composition decision remain required.

## LB-DS-030

- Status: accepted
- Executor: supervisor (Admin authenticated-preview truthfulness)
- Base: `origin/main` at `d81f7b5`
- Branch: `fix/admin-authenticated-preview-truth`
- Risk: low-risk-truthful-admin-ui
- Specification: ADR 0015; ADR 0016; `docs/PRODUCT_STATUS.md`
- Allowed paths: `apps/admin/app/components/AdminAuthGate.tsx`; `apps/admin/app/components/ContentReviewWorkspace.tsx`; `apps/admin/test/admin-auth-ui.test.tsx`; `apps/admin/test/content-review-workspace.test.tsx`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-030.md`
- Required checks: focused Admin auth/workspace tests; full Admin tests; Admin typecheck/build; format; queue/documentation/continuity/dashboard validators; `git diff --check`
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Accepted and merged in PR #213 at merge commit `14eb8ef`. The authenticated workspace label and complete 35-draft queue are merged; publication, review persistence, schema, migrations, content approvals, seed and Production remain unchanged. Staging cutover exposed a separate fail-closed Docker build-contract blocker and was stopped before the running service changed.

## LB-DS-031

- Status: accepted
- Executor: supervisor (Admin Passkey Docker build contract)
- Base: `origin/main` at `14eb8ef`
- Branch: `fix/admin-passkey-build-contract`
- Head commit: `2d5eb546db0b9a16a70587d3385d4c41228586da`; merge commit: `254276e0ed314f5a20a5d030a11c2f56bdb28560` (PR #214)
- Risk: security-sensitive-deployment-contract
- Specification: ADR 0015; `infrastructure/production/admin/Dockerfile`; `infrastructure/production/admin/compose.yaml`
- Allowed paths: `infrastructure/production/admin/Dockerfile`; `infrastructure/production/admin/compose.yaml`; `apps/admin/test/deployment-contract.test.ts`; `docs/operations/ADMIN_PASSKEY_ACTIVATION.md`; `CURRENT_WORK.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-031.md`
- Required checks: focused/full Admin tests; Admin typecheck/build; Docker build with the public flag; isolated candidate probe; compose config; format; queue/documentation/continuity/dashboard validators; `git diff --check`
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Accepted and merged in PR #214 at `254276e`; the same merged source was built with the true public flag, verified in an isolated server candidate (`login_ui=true`, `workspace_ui=false`, root `200`, anonymous session `401`, bootstrap `404`) and deployed only to Admin staging. The running container is healthy and public checks stabilized at the same `200`/`401`/`404` contract after Caddy marked the recreated host healthy. The previous image remains available for rollback. Only the non-secret public boolean enters Docker build args; token keys, bootstrap secrets and all other credentials remain runtime-only. Production, seed, publication and data are unchanged.

## LB-DS-032

- Status: accepted
- Executor: supervisor (Web Words truthfulness)
- Base: `origin/main` at `900f43a`
- Branch: `fix/web-words-truth`
- Head commit: `f1794abead1aec93ffffffd5a7854a516e3d55ed`
- Merge commit: `66e449d8b8487596ccd2ea83bfa15520939e9481` (PR #217)
- Risk: routine-web-ui-truth
- Specification: D1 learner UI kit; `docs/PRODUCT_STATUS.md`
- Allowed paths: `apps/website/app/LearnerHome.tsx`; `apps/website/app/globals.css`; `apps/website/test/learner-core-flows.test.tsx`; `apps/website/test/screens.test.tsx`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`; `docs/design/DESIGN_STATUS.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-032.md`
- Required checks: focused/full Website tests; Website typecheck/build; format; queue/documentation/continuity/dashboard validators; `git diff --check`; browser RTL/accessibility smoke if the local build is available
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Separate the three canonical Start words from device-local personal additions. Canonical words must not consume the personal-word quota; duplicate detection must still cover both groups; fabricated static mastery percentages must be removed; search and empty results must remain accessible and truthful. Use only existing device-local facts. No API, server snapshot, auth, database, migration, seed, content, payment, deployment, publication or Production change.

Implementation is complete and locally verified: canonical and personal rows are separate, the
30-word quota uses personal entries only, canonical duplicates remain blocked, static mastery
percentages are gone and a no-result search exposes a semantic status. Focused flow tests pass
9/9; the full Website suite passes 224/224 across 35 files; Website typecheck/build, formatting,
queue/documentation/continuity/dashboard validators and `git diff --check` pass. Browser smoke at
390×844 and 1440×900 confirmed RTL, no horizontal overflow, three official rows, zero fabricated
rings and the truthful search-empty status. No server or release boundary changed.

Accepted and merged in PR #217 at `66e449d` after all seven GitHub checks passed. The merge changed
only the scoped Website Words UI/test paths and canonical documentation; API, auth, database,
migration, seed, content, payment, deployment, publication and Production remained unchanged.

## LB-DS-033

- Status: accepted
- Executor: supervisor (GPT-5.6 Sol security/contract review and hardening)
- Base: `origin/main` at `fd81158`
- Branch: `review/m1d-reconciliation-read-security`
- Head commit: `b719235c5277f4d502eea68f69acc7eb59667e50`
- Merge commit: `82afe3b0149fc93d28a769ffb5d7f560b18daa41` (PR #219)
- Risk: security-sensitive-sync-read
- Specification: ADR 0014; `docs/architecture/M1D_SYNC_WIRE_CONTRACT.md`
- Allowed paths: `apps/api/src/reviews/postgres-review-event.store.ts`; `apps/api/test/postgres-review-event.store.test.ts`; `apps/website/lib/mobile-review-http.ts`; `apps/website/test/mobile-review-http.test.ts`; `docs/architecture/M1D_SYNC_WIRE_CONTRACT.md`; `docs/PRODUCT_STATUS.md`; `CURRENT_WORK.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-033.md`
- Required checks: focused API/Website reconciliation tests; full API and Website tests; API build; Website typecheck/build; migration validation; formatting; queue/documentation/continuity/dashboard validators; `git diff --check`; secret scan
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Review and harden the dormant reconciliation GET before any activation decision. Prevent a
concurrent POST from advancing `nextCursor` beyond the last event represented in the response, and
reject decimal cursors outside PostgreSQL's non-negative BIGINT range at the HTTP boundary. Preserve
Bearer-subject learner scoping, HTTPS/no-store/generic errors and the disabled-by-default runtime.
No flag activation, client composition, database migration, deployment or Production change.

Implementation and Sol security review are complete. `nextCursor` is now derived only from the last
event emitted in the page (or echoes `after` for an empty page), removing the two-statement race.
The HTTP boundary rejects values above signed PostgreSQL BIGINT before storage access. Focused API
store tests pass 13/13; focused Website review boundary tests pass 14/14; full API passes 133/133
and full Website passes 225/225. Builds, typecheck, migration validation, formatting, governance
validators, diff check and secret scan pass. Runtime flags remain false and no client is composed.

Accepted and merged in PR #219 at `82afe3b` after all seven GitHub checks passed. The two activation
blockers are resolved in the dormant server read; client composition and activation remain separate
gates. No migration, database data, deployment, seed, publication, payment or Production state
changed.

## LB-DS-034

- Status: accepted
- Executor: supervisor (Web review-session keyboard/SR accessibility)
- Base: `origin/main` at `2e2d7a36e4f2abf6ab5ed4a04edadcfdda15c1a8`
- Branch: `fix/web-review-session-focus`
- Head commit: `ab93453f2d4696a104fc6696d49ebd579dd9db73`
- Merge commit: `e7069b8d8e86c143179fecad0b181b900309dc57` (PR #221)
- Risk: routine-web-accessibility
- Specification: `docs/design/D1_LEARNER_UI_KIT.md`; `docs/design/ACCESSIBILITY.md`; `docs/design/UI_QA.md`
- Allowed paths: `apps/website/app/LearnerHome.tsx`; `apps/website/test/learner-core-flows.test.tsx`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`; `docs/design/UI_QA.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-034.md`
- Required checks: focused/full Website tests; Website typecheck/build; format; queue/documentation/continuity/dashboard validators; `git diff --check`; local browser keyboard smoke
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Restore keyboard focus after review-session DOM transitions that remove the focused control. Focus
only moves when the active element has been removed: start/next-card front → flip control; card back
→ return control; completion → heading; exit/return → Today review CTA. No API, auth, flag, schema,
migration, seed, content, payment, deployment, publication or Production change.

Accepted and merged in PR #221 at `e7069b8` after all seven GitHub checks passed. Focus recovery is
verified for start, both flip directions, next-card grade, completion and return-to-Today transitions.
No API, auth, sync flag, schema, migration, seed, payment, deployment, publication or Production
state changed.

## LB-DS-035

- Status: accepted
- Executor: supervisor (Web Words source filters and search recovery)
- Base: `origin/main` at `1634744a1929edd31f68c90af8d41228e3df4c27`
- Branch: `feat/web-words-source-filters`
- Head commit: `0066af2749653246fff865aa91e2571de744946c`
- Merge commit: `bd4491563a69fdc0aca44160889c41c6c2339488` (PR #223)
- Risk: routine-web-ui-accessibility
- Specification: `docs/design/D1_LEARNER_UI_KIT.md` §7; `docs/PRODUCT_STATUS.md`
- Allowed paths: `apps/website/app/LearnerHome.tsx`; `apps/website/app/globals.css`; `apps/website/test/learner-core-flows.test.tsx`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`; `docs/design/DESIGN_STATUS.md`; `docs/design/UI_QA.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-035.md`
- Required checks: focused/full Website tests; Website typecheck/build; format; queue/documentation/continuity/dashboard validators; `git diff --check`; browser RTL/keyboard/responsive smoke
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Implement the D1 Words source chips (`همه` / `رسمی` / `شخصی`) as keyboard-reachable pressed-state
buttons. Search composes with the selected source; visible count and section headings reflect only
displayed rows. A no-result query provides a clear-search recovery action that returns focus to the
search input. Keep canonical/personal identity and quota truth unchanged. No API, auth, sync flag,
schema, migration, seed, content, payment, deployment, publication or Production change.

Accepted and merged in PR #223 at `bd44915` after all seven GitHub checks passed. The source filter,
search composition, visible counts, pressed state and clear-search focus recovery are verified. No
API, auth, sync flag, schema, migration, seed, payment, deployment, publication or Production state
changed.

## LB-DS-036

- Status: accepted
- Executor: supervisor (Android Words offline search and recovery)
- Base: `origin/main` at `58a6590a872d94ccda9c02846a1c06a4fba37e01`
- Branch: `feat/mobile-words-search`
- Head commit: `2845ae128a9d620eb0d76a24b3ed714e8300f8fe`
- Merge commit: `6efc2dfd0fb6cbc5cf7b5bd18dec9b33d3b1e97b` (PR #225)
- Risk: routine-mobile-ui-accessibility
- Specification: `docs/design/D1_LEARNER_UI_KIT.md` §7; `docs/PRODUCT_STATUS.md`
- Allowed paths: `apps/mobile/lib/features/review/words_screen.dart`; `apps/mobile/test/mobile_visual_parity_test.dart`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`; `docs/design/DESIGN_STATUS.md`; `docs/design/UI_QA.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-036.md`
- Required checks: focused/full Flutter tests; Dart format; Flutter analyze; Android debug build; queue/documentation/continuity/dashboard validators; `git diff --check`; Android-sized RTL/large-text smoke
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Add offline German/Persian search to the bundled canonical Android Words list, a truthful no-result
state and a clear-search action that restores focus. Keep the visible count explicitly official; do
not invent personal vocabulary, synchronization or server state. No API, auth, sync flag, schema,
migration, seed, payment, deployment, publication or Production change.

Accepted and merged in PR #225 at `6efc2df` after all seven GitHub checks passed and independent
review returned PASS with no blocking findings. Search remains local to bundled official content;
personal vocabulary and every server/activation gate remain unchanged.

## LB-DS-037

- Status: accepted
- Executor: supervisor (Android device-local personal vocabulary parity)
- Base: `origin/main` at `388ff670479a4b943279d1e9cf6bde3e4d00a2e4`
- Branch: `feat/mobile-personal-vocabulary`
- Head commit: `b51f5b4f9f36fc187ac47dc9992d8e2676c68008`
- Merge commit: `eda763066bbe08c2931858898e68b4560d882c30` (PR #227)
- Risk: routine-mobile-ui-secure-local-data
- Specification: `docs/design/D1_LEARNER_UI_KIT.md` §7; `docs/PRODUCT_STATUS.md`
- Allowed paths: `apps/mobile/lib/app.dart`; `apps/mobile/lib/features/review/learner_home_shell.dart`; `apps/mobile/lib/features/review/words_screen.dart`; `apps/mobile/lib/features/review/personal_vocabulary_store.dart`; `apps/mobile/test/mobile_visual_parity_test.dart`; `apps/mobile/test/personal_vocabulary_store_test.dart`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`; `docs/design/DESIGN_STATUS.md`; `docs/design/UI_QA.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-037.md`
- Required checks: focused/full Flutter tests; Dart format; Flutter analyze; Android debug build; queue/documentation/continuity/dashboard validators; `git diff --check`; Android-sized RTL/large-text smoke
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Add secure device-local personal vocabulary to Android Words: separate official/personal groups,
normalized duplicate prevention across both sources, a real 30-record local quota, combined
German/Persian search and truthful load/save/empty/quota recovery states. Keep all personal entries
explicitly device-local; do not claim synchronization or server acknowledgement. No API, auth, sync
flag, schema, migration, seed, payment, deployment, publication or Production change.

Implementation and hardening are merged through PR #227 at `eda7630`. Dart format, Flutter analyze, 193/193 Flutter tests, the Android debug APK, independent re-review and all seven GitHub PR checks passed. No sync, server acknowledgement, API, auth, migration, seed, deployment or Production change is included.

## LB-DS-044

- Status: accepted
- Executor: supervisor (fail-closed business-readiness audit)
- Base: `origin/main` at `bb6c6d6ca1b0af1b0a96a771c4f29a6aabe73d4e`
- Branch: `docs/starter-catalog-release-readiness-audit`
- Worktree: `/Volumes/LearnBox-Dev/LearnBox-final/lb-next-safe-checkpoint`
- Head commit: `d1841956132b814d2982790b67e6d88bdeeb2585`
- Draft PR: #240 (merged) — https://github.com/bahramghorbani/learnbox/pull/240
- Merge commit: `9771dde78a1cec60bdefb8ba05864e3b4a7ad699`
- Risk: content-release-truth-and-owner-gates
- Specification: ADR 0013; ADR 0016; `content/packs/learnbox-start/README.md`; `docs/PRODUCT_STATUS.md`
- Allowed paths: `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-044.md`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`
- Required checks: structured audit of all 35 item IDs and gate artifacts; Prettier; queue/documentation/continuity validators; dashboard tests; `git diff --check`; independent truthfulness review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none for the audit; candidate-media production requires separate cost authorization; attachment, seed, approval, invitation, activation and publication remain owner-gated
- Must not touch: content drafts or review ledgers; media generation/upload/attachment; `cards`/`card_versions`; migrations; seed runners; auth/session; providers/secrets; runtime flags; Preview/Production; participant invitations; publication
- Acceptance: repository contains a decision-ready 20/15 readiness matrix, exact missing gates, stale-evidence warnings and a safe next-workstream boundary without inferring approval or changing release state.

Audit baseline: 35/35 drafted; 35/35 approved only for German linguistic and Persian translation;
the original 20 have candidate-stage provenance/visual/audio/app-flow evidence and privately attested
but unattached media; the remaining 15 have no media candidates or app-flow approval; no item has an
approved/published `card_versions` row. Seed and publication remain blocked. See
`docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`.

## LB-DS-045

- Status: accepted
- Executor: supervisor (W4 content-evidence reconciliation)
- Base: `origin/main` at `9771dde78a1cec60bdefb8ba05864e3b4a7ad699`
- Branch: `docs/starter-catalog-evidence-reconcile`
- Head commit: `ce9fb2aafe8536108999bc798cce639bba0e90e4`
- Draft PR: #241 (merged) — https://github.com/bahramghorbani/learnbox/pull/241
- Merge commit: `95c704b2258f85b943e6874da29ccf57b6e51e82`
- Worktree: `/Volumes/LearnBox-Dev/LearnBox-final/lb-starter-evidence-reconcile`
- Risk: fail-closed-content-evidence-and-validator-truth
- Specification: LB-DS-044 audit; ADR 0013; ADR 0016; `content/packs/learnbox-start/README.md`
- Allowed paths: `content/packs/learnbox-start/validation/start-a1-slice-candidates.json`; `content/packs/learnbox-start/validation/start-a1-catalog-35-pending-candidates.json`; `content/packs/learnbox-start/vocabulary/start-a1-vertical-slice-drafts.json`; `content/packs/learnbox-start/vocabulary/start-a1-catalog-35-pending-drafts.json`; `content/packs/learnbox-start/validation/start-a1-catalog-35-pending-provenance-ledger.json`; `content/packs/learnbox-start/validation/start-a1-35-catalog-slice.json`; `content/packs/learnbox-start/validation/start-a1-issue59-audio-gate.json`; `scripts/validate-start-slice-candidates.mjs`; `scripts/validate-start-slice-drafts.mjs`; `scripts/validate-issue59-audio-gate.mjs`; `scripts/validate-issue59-audio-gate.test.mjs`; `apps/admin/test/content-review-workspace.test.tsx`; `package.json`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-044.md`; `.ai/worker-reports/LB-DS-045.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `docs/PRODUCT_STATUS.md`; `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`
- Required checks: Issue #59 RED/GREEN tests; Start candidate/draft/linguistic/provenance/media validators; deterministic catalog/hash audit; `pnpm check`; `pnpm build`; migration validation; Prettier; queue/documentation/continuity validators; `git diff --check`; independent truthfulness/fail-closed review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none for evidence reconciliation; paid candidate generation and all human media/app-flow/release approval remain outside scope and owner-gated
- Must not touch: generated/private media blobs; media generation/upload/attachment; approval dimensions or approval events; `cards`/`card_versions`; migrations; seed runners; auth/session; providers/secrets; runtime flags; Preview/Production; invitations; publication
- Acceptance: the two candidate and draft batches truthfully link the existing two-dimensional linguistic approvals while preserving overall `needs_review`; the 15-item provenance ledger stops listing those approved dimensions as pending; the Issue #59 gate deterministically derives 36 transcription matches, four regeneration failures, six listening approvals and 34 pending reviews from its ledger and stays non-releaseable; the catalog remains 0/35 release-approved, non-seedable and publication-blocked.

Accepted and merged through PR #241 at `95c704b`. Independent review returned PASS on the full
implementation/evidence diff and the final metadata-only delta. The exact final head `ce9fb2a` passed
five GitHub check runs and both Vercel commit-status contexts. No media, seed, approval, activation,
Preview/Production or publication state changed.

## LB-DS-046

- Status: accepted
- Executor: Hermes Web implementation worker (M3-S1 Web)
- Base: `origin/main` at `7dba5adab77b0b90a228ac8c7aabab0bc54e3830` (M3-S1 coordination merge)
- Branch: `feature/m3-web-sound-preference`
- Worktree: `/Volumes/LearnBox-Dev/LearnBox-final/lb-m3-web-sound-preference`
- Risk: learner-web-device-local-preference-and-audio-gating
- Specification: `docs/design/M3_PROFILE_SETTINGS_CONTRACT.md` §§3-6, 8, 10 (M3-S1 only); `docs/product-decisions/PDR-006-PROFILE-SETTINGS-ALPHA-POLICIES.md`
- Allowed paths: `apps/website/app/LearnerHome.tsx`; `apps/website/app/components/SettingsScreen.tsx`; `apps/website/app/components/PronunciationButton.tsx`; `apps/website/app/globals.css`; `apps/website/app/sound-preference.ts`; `apps/website/test/learner-profile-settings.test.tsx`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-046.md`; `CURRENT_WORK.md`; `docs/design/DESIGN_STATUS.md`; `docs/PRODUCT_STATUS.md`
- Required checks: RED/GREEN sound-preference tests; focused Web Profile/Settings tests; full website tests; website typecheck/build; Prettier; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; `git diff --check`; responsive RTL/accessibility review; independent code/product review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none; merged in PR #244 at `b5b07fca2fe102c0d8f68880d25154fc35df7d76`
- Must not touch: Android/mobile; Profile sound rows; sign out; account deletion; profile/server APIs; auth/session; review-sync activation; reminders; purchases/packs; provider/config; flags; deployment; Production; landing; Admin; Bobo assets; learning-engine package
- Acceptance: Web persists one versioned device-local pronunciation preference with default-on compatibility; malformed or unknown records recover to enabled without touching unrelated keys; denied durable storage remains usable through the existing memory fallback; Settings exposes an accessible labelled switch and save status; disabled sound prevents Audio and speech-synthesis calls; no server, sync, auth or release claim is introduced.

Web M3-S1 merged in PR #244 at `b5b07fca2fe102c0d8f68880d25154fc35df7d76`. Strict RED→GREEN evidence
(focused Profile/Settings suite 30/30, full Web suite 259/259, website typecheck and production
build) was independently re-run on head `2dcf2ffbf5aeef9bfb4e5b6082a97cad8052215f`; the independent
code/product review returned PASS with no blocking findings. All seven GitHub/Vercel contexts on
that reviewed head completed successfully. The final metadata delta also passed independent review,
and all seven final-head CI/Vercel contexts completed successfully before merge.

## LB-DS-047

- Status: accepted
- Executor: Hermes Android implementation worker (M3-S1 Android)
- Base: `origin/main` at `7dba5adab77b0b90a228ac8c7aabab0bc54e3830` (M3-S1 coordination PR #243 merge)
- Head commit: `8ec12b598164d1caf8cabc43b2dc598e03a8f9a8`
- Draft PR: #245 (merged) — https://github.com/bahramghorbani/learnbox/pull/245
- Merge commit: `610441a18644616b79704ef40fd9349efc1a80ed`
- Branch: `feature/m3-android-sound-preference`
- Worktree: `/Volumes/LearnBox-Dev/LearnBox-final/lb-m3-android-sound-preference`
- Risk: learner-android-device-local-preference-storage-and-audio-gating
- Specification: `docs/design/M3_PROFILE_SETTINGS_CONTRACT.md` §§3-6, 8, 10 (M3-S1 only); `docs/product-decisions/PDR-006-PROFILE-SETTINGS-ALPHA-POLICIES.md`
- Allowed paths: `apps/mobile/lib/app.dart`; `apps/mobile/lib/features/review/learner_home_shell.dart`; `apps/mobile/lib/features/review/today_screen.dart`; `apps/mobile/lib/features/review/review_screen.dart`; `apps/mobile/lib/features/review/settings_screen.dart`; `apps/mobile/lib/features/review/sound_preference_store.dart`; `apps/mobile/test/sound_preference_store_test.dart`; `apps/mobile/test/learner_profile_settings_test.dart`; `apps/mobile/test/mobile_learning_loop_test.dart`; `apps/mobile/test/mobile_visual_parity_test.dart`; `apps/mobile/test/today_screen_states_test.dart`; `apps/mobile/test/mobile_auth_composition_test.dart`; `apps/mobile/test/support/mobile_test_app.dart`; `apps/mobile/test/support/sound_preference_test_storage.dart`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-047.md`; `CURRENT_WORK.md`; `docs/design/DESIGN_STATUS.md`; `docs/PRODUCT_STATUS.md`
- Required checks: RED/GREEN sound-preference store and audio-gate tests; focused Flutter Settings/learning-loop tests; full Flutter tests; Flutter analyze; Dart format; debug APK build; queue/documentation/continuity/dashboard validators; `git diff --check`; Android emulator RTL/accessibility review; independent code/product review
- Simulator required: yes
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none; merged in PR #245 at `610441a18644616b79704ef40fd9349efc1a80ed`
- Must not touch: Web; native Android host/manifest/Gradle; iOS; existing auth/sync/personal-vocabulary stores; sign out; account deletion; profile/server APIs; reminders; purchases/packs; provider/config; flags; deployment; Production; landing; Admin; Bobo assets
- Acceptance: Android persists one versioned device-local pronunciation preference in a dedicated existing secure-storage-backed store with default-on compatibility; corrupt v1 data self-heals, unknown newer versions remain untouched, and storage failures never crash; Settings exposes an accessible labelled switch with save/revert status; disabled sound prevents `PronunciationPlayer.playAsset`; no new dependency, server, sync, auth or release claim is introduced.

Supervisor allowlist amendment: the five additional `apps/mobile/test` helper/support paths are approved only for hermetic test-store injection after the required full suite exposed 39 pending-timer failures from the real secure-storage channel. They do not widen product scope or production code.

Android M3-S1 merged in PR #245 at `610441a18644616b79704ef40fd9349efc1a80ed` after
independent code/product review found no blocking implementation issue and requested only truthful
metadata correction. The correction landed at final PR head
`8ec12b598164d1caf8cabc43b2dc598e03a8f9a8`; all seven GitHub/Vercel contexts completed
successfully on that exact head before merge.

## LB-DS-050

- Status: accepted
- Executor: supervisor (M2 staging-preflight preparation; no activation)
- Base: `origin/main` at `a3f472012d653dee26ad40c64258abd70065cef6` (PR #254 merged)
- Head commit: `83b6c1bb4a7fcbb22612e211a20c06b692a8e367`
- Draft PR: #255 (merged) — https://github.com/bahramghorbani/learnbox/pull/255
- Merge commit: `7861354ebfd2eb63dfb4de4d5d2f655c16258fb8`
- Branch: `ops/admin-content-review-staging-preflight`
- Risk: security-sensitive-staging-preflight-and-migration-runner-packaging
- Specification: `docs/operations/ADMIN_CONTENT_REVIEW_STAGING_ACTIVATION.md`; PDR-008; ADR 0016; `docs/DOCUMENTATION_GOVERNANCE.md`
- Allowed paths: `docs/operations/ADMIN_CONTENT_REVIEW_STAGING_ACTIVATION.md`; `infrastructure/production/admin/compose.yaml`; `infrastructure/production/admin/tests/deployment-boundary.test.mjs`; `infrastructure/production/app/Dockerfile`; `infrastructure/production/app/tests/deployment-boundary.test.mjs`; `package.json`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-050.md`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`
- Required checks: both production deployment-boundary suites; `pnpm check`; `pnpm build`; `node scripts/validate-migrations.mjs`; `pnpm audit --prod --audit-level=high`; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; `git diff --check`; secret scan; independent review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none for preparation; a separate explicit owner approval remains required before any staging operation
- Must not touch: migration content or execution; staging/Preview/Production deployment; runtime flag activation; secrets; database data; human review or approval; seed; pack membership; publication; learner delivery; invitations; billing or Vercel configuration; Bobo assets
- Acceptance: Compose exposes `LEARNBOX_ADMIN_CONTENT_REVIEW_ENABLED` as a runtime-only default-false value; deployment-boundary tests prove the default-off/explicit-on mapping and migration-runner dependency resolution; the runbook defines exact-release, backup, checksum, fail-closed, activation-verification and rollback gates without performing them; no environment is changed and no migration, review, seed, publication or learner delivery occurs.

This task merged in PR #255 at `7861354`. Independent infrastructure/migration review and both
reviewer-hardening deltas passed, and all seven final-head GitHub/Vercel contexts succeeded. The
preflight only prepares a reviewed, reversible staging operation. It does not authorize the operator
phases documented by the runbook. Migration `0017`, the Admin review flag, human attestations,
deployment and all release paths remain unchanged and gated.

## LB-DS-051

- Status: accepted
- Executor: Hermes Web implementation worker (M1-B Today no-due state)
- Base: `origin/main` at `05222eeab3b3c144bb6effb2d4d1a726cb6b99d6` (PR #256 merge commit)
- Head commit: `5968cbb308b4f91fe4a965e3cc0c186b703df9d8`
- PR: #257 (merged) — https://github.com/bahramghorbani/learnbox/pull/257
- Merge commit: `d80c37ea05b796e947e9e97533a90a07c5a5ea28`
- Branch: `feature/web-today-no-due-state`
- Risk: routine-web-ui-truth-accessibility
- Specification: `docs/design/D1_LEARNER_UI_KIT.md` §5 Today empty/no-due state; `docs/PRODUCT_STATUS.md`
- Allowed paths: `apps/website/app/components/TodayScreen.tsx`; `apps/website/app/LearnerHome.tsx`; `apps/website/app/globals.css`; `apps/website/test/learner-core-flows.test.tsx`; `apps/website/test/learner-today-server-states.test.tsx`; `apps/website/test/learner-today-empty.test.tsx`; `apps/website/README-M1B-WEB-SLICE1.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-051.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `docs/PRODUCT_STATUS.md`; `docs/design/DESIGN_STATUS.md`; `docs/design/UI_QA.md`
- Required checks: strict RED/GREEN focused Today no-due tests; full Website tests; Website typecheck and production build; Prettier; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; `git diff --check`; responsive RTL/keyboard/large-text browser evidence; independent code/product/accessibility review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none
- Must not touch: Android/mobile/iOS; API, route, auth or session behavior; learner-state parsing; sync composition or activation; `WEB_LEARNER_STATE_ENABLED`; migration, seed, catalog membership, publication, deployment, Preview/Production, provider, secret, Admin, commerce or Bobo canonical assets
- Acceptance: when the truthful device-local Today session has no remaining cards, Web renders the D1 no-due message `کارتی برای مرور نیست`, does not render the zero-card start prompt or `شروع مرور`, and exposes one accessible action to Words; non-empty sessions and existing loading/error/offline/server-backed labels remain unchanged; the state is verified in local-only, offline/error and server-backed label conditions without claiming server due counts, acknowledgement or catalog activation.

This task merged in PR #257 at `d80c37e` after an exact-head independent code/product/accessibility
PASS on `5968cbb` and all seven required GitHub/Vercel contexts succeeded. Focused Today tests passed
17/17, the affected Today/core-flow set 30/30 and the full Website suite 276/276; Website typecheck,
production build, repository validators and 390×844/200% reflow browser probes passed. No server
state, sync, catalog seed, publication, deployment, migration or runtime flag was activated.

## LB-DS-052

- Status: accepted
- Executor: supervisor (milestone execution coordination)
- Base: `origin/main` at `0e36fb7466aa746cc0f322309fa399a81a005197` (PR #258 merge commit)
- Branch: `docs/next-milestone-execution-queue`
- Head commit: `7ca6ba7fea3b99ff25a6b63f5ccf54897bd0f381`
- Draft PR: #259 — https://github.com/bahramghorbani/learnbox/pull/259 (merged)
- Merge commit: `acc9a4c33ebef846ae1e7e66598e6427adcc40e8`
- Risk: documentation-only-milestone-sequencing
- Specification: `ROADMAP.md`; `.ai/WORKSTREAMS.md`; `docs/architecture/M1D_SYNC_WIRE_CONTRACT.md`; `docs/operations/ADMIN_CONTENT_REVIEW_STAGING_ACTIVATION.md`; `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`
- Outcome: one ready critical-path M1 task and later M2 owner/cost-gated tasks are committed as resumable queue records.
- Allowed paths: `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-052.md`; `CURRENT_WORK.md`
- Documentation updates: queue, worker report and active-work registry only.
- Owner gates: none for this documentation-only task; it must record but cannot satisfy LB-DS-054 or LB-DS-055 gates.
- Handoff evidence: exact base/head/PR, changed-file list, validator output, independent review and terminal CI in `.ai/worker-reports/LB-DS-052.md` and PR #259.
- Required checks: Prettier on changed Markdown; `node scripts/validate-ai-worker-queue.mjs`; `node scripts/validate-documentation-governance.test.mjs`; `node scripts/validate-ai-continuity.mjs`; `git diff --check`; independent milestone/dependency/scope review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none; accepted in PR #259 after independent review and successful terminal CI
- Must not touch: product code; tests; content or generated media; migrations or database data; auth/session behavior; provider or secret configuration; runtime flags; staging/Preview/Production; deployment; seed; pack membership; human approval; publication; payments; landing; Bobo assets
- Acceptance: the repository has one continuously executable next M1 task and records later owner/cost-gated M2 tasks without treating them as ready; scopes remain coherent milestone outcomes rather than microtasks; no product, environment, content-release or provider state changes.

## LB-DS-053

- Status: accepted
- Dependencies: LB-DS-052 must merge; executor fetches the resulting exact `origin/main` merge SHA before any change.
- Executor: substantial Android/M1-D sync worker with independent high-reasoning review
- Base: current `origin/main` after PR #259 merges; the executor must fetch and record that exact SHA before creating the branch
- Branch: `feature/m1d-mobile-reconciliation-client`
- Head commit: `e97893a5d2ba2d11cdcfab7a1b01398e35adab58`
- Draft PR: #260 — https://github.com/bahramghorbani/learnbox/pull/260 (merged)
- Merge commit: `38e03bd2a5358c7c7d77723cce7d9203e6ad074b`
- Risk: security-sensitive-no-data-loss-mobile-sync-client-composition
- Specification: `docs/architecture/M1D_SYNC_WIRE_CONTRACT.md` §§3.2, 4-7, 9-11, 13, 15-17; ADR 0014; `docs/architecture/OFFLINE_SYNC.md`
- Outcome: the dormant mobile client can strictly consume paged reconciliation responses and invoke the reconnect sequence through learner composition without changing activation state or queue-removal authority.
- Allowed paths: `apps/mobile/lib/features/sync/reconciliation_cursor_store.dart`; `apps/mobile/lib/features/sync/review_sync_result.dart`; `apps/mobile/lib/features/sync/review_sync_transport.dart`; `apps/mobile/lib/features/sync/http_review_sync_transport.dart`; `apps/mobile/lib/features/sync/review_sync_coordinator.dart`; `apps/mobile/lib/main.dart`; `apps/mobile/lib/app.dart`; `apps/mobile/lib/features/review/learner_home_shell.dart`; `apps/mobile/lib/features/review/today_screen.dart`; `apps/mobile/test/reconciliation_cursor_store_test.dart`; `apps/mobile/test/reconciliation_cursor_transport_test.dart`; `apps/mobile/test/reconciliation_cursor_coordinator_test.dart`; `apps/mobile/test/review_sync_coordinator_test.dart`; `apps/mobile/test/http_review_sync_transport_test.dart`; `apps/mobile/test/review_sync_contract_test.dart`; `apps/mobile/test/mobile_sync_composition_test.dart`; `apps/mobile/test/mobile_auth_composition_test.dart`; `apps/mobile/test/app_test.dart`; `apps/mobile/test/today_screen_states_test.dart`; `apps/mobile/test/mobile_learning_loop_test.dart`; `apps/mobile/test/support/mobile_test_app.dart`; `docs/architecture/M1D_SYNC_WIRE_CONTRACT.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-053.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `docs/PRODUCT_STATUS.md`
- Documentation updates: reconcile the wire contract only if implementation clarifies it; update queue/report/current-work during review and stable project/product status only after merge.
- Owner gates: none while all auth/network/sync flags remain disabled; any gateway, flag, staging or Production activation is a separate owner-gated task.
- Handoff evidence: RED/GREEN commit sequence, exact response/queue invariants, focused/full Flutter command results, debug APK result, actual model/provider usage, independent high-reasoning verdict, PR checks and exact merge SHA.
- Required checks: strict RED/GREEN tests for reconciliation response parsing, paging, lost POST response, malformed/partial response, cursor persistence and exact-POST-ack removal invariant; all focused sync tests; full Flutter test suite; `flutter analyze`; `dart format --output=none --set-exit-if-changed`; debug APK build; Prettier on changed docs; queue/documentation/continuity/dashboard validators; `git diff --check`; independent high-reasoning security/no-data-loss review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none; accepted in PR #260 after an independent read-only gate bound to final head `e97893a5d2ba2d11cdcfab7a1b01398e35adab58` and seven successful CI contexts on that head
- Must not touch: API/server implementation or migrations; Web/Admin/landing/iOS; auth/session redesign; native gateway; runtime flag enablement; deployment; staging/Preview/Production; secrets/providers; content seed/publication; payments; Bobo assets
- Acceptance: the mobile sync transport strictly parses the existing dormant reconciliation GET contract and the learner composition can invoke the documented reconnect sequence through the coordinator without deleting any local event from a cursor or GET result; malformed, partial, failed and paged responses preserve the queue and prior cursor; production composition remains fail-closed with signed-out identity and disabled transport, all sync flags remain false, and no network route is activated or deployed.

## LB-DS-054

- Status: accepted
- Dependencies: LB-DS-053 is accepted; the owner authorized the exact staging-only operation and release SHA.
- Executor: high-reasoning serial staging operator plus independent security/data-integrity reviewer
- Base: approved exact `origin/main` release `801c532630d42042ebbd27b4fac158e294938075`, containing PRs #252 and #255
- Branch: `ops/admin-content-review-staging-activation` (deleted after merge)
- Draft PR: #262 — https://github.com/bahramghorbani/learnbox/pull/262 (merged)
- Merge commit: `7d2d6151653c92634c6102d916e912ddfba8897d`
- Risk: owner-gated-staging-backup-database-migration-and-runtime-activation
- Specification: `docs/operations/ADMIN_CONTENT_REVIEW_STAGING_ACTIVATION.md`; PDR-008; ADR 0016
- Outcome: isolated Admin staging has a verified backup, migration `0017`, exact candidate/check counts, protected review runtime and proven rollback while every release/publication boundary remains closed.
- Allowed paths: `docs/operations/ADMIN_CONTENT_REVIEW_STAGING_ACTIVATION.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-054.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `docs/PRODUCT_STATUS.md`
- Documentation updates: executed runbook phases and post-merge truth are recorded in the runbook/report/current-work and stable product status.
- Owner gates: explicit authorization of the exact release commit, staging backup, migration `0017`, Admin image rollout, runtime flag and trusted out-of-chat secret entry; no broader authority is implied.
- Handoff evidence: encrypted backup/restore proof, migration ledger/checksum, `35 / 210 / 210 / 0 / 0` query evidence, protected route/Passkey/bootstrap probes, rollback proof, independent review PASS and seven terminal-success CI contexts.
- Required checks: complete.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none
- Must not touch: Production; learner applications or sync flags; seed; pack membership; media attachment; human check outcomes or decisions; approval/publication; participant invitation; payment; DNS/TLS; landing; Bobo assets
- Acceptance: accepted in PR #262. Only isolated Admin staging was backed up, migrated and activated exactly per the reviewed runbook; database truth is `35 / 210 / 210 / 0 / 0`, Passkey protection remains intact, rollback is proven, and Production, learner delivery, content decisions and publication remain unchanged.

## LB-DS-056

- Status: accepted
- Dependencies: LB-DS-049 (server-truthful review states) and LB-DS-054 (isolated Admin staging activation) are merged; both deliberately left the authenticated review interior as primitive sequential markup. No dependency on new content, media, migration, runtime-flag or deployment work.
- Executor: W5 Admin UI worker (single serial worker) plus required independent exact-head fail-closed review
- Base: exact `dd2200759cc0319f7429cc29e91fb20aa96aa5b6` (fresh `origin/main`, PR #265 merge)
- Branch: `feature/admin-review-visual-completion`
- Risk: admin-ui-product-accessibility
- Specification: `docs/design/D0_VISUAL_LANGUAGE.md`; `docs/design/DESIGN_STATUS.md`; `docs/design/UI_QA.md`; `docs/design/concepts/admin-content-review-concept-v1.png`; PDR-008; ADR 0016
- Outcome: the authenticated Admin content-review interior becomes a production-quality Persian-first RTL operations dashboard — server-connected, publication-disabled context, queue panel, selected-content panel and six-dimension review/decision panel — aligned to the D0 visual language, with every fetch, CSRF, idempotency, check, decision and server-state behaviour preserved exactly.
- Allowed paths: `apps/admin/app/components/ContentReviewWorkspace.tsx`; `apps/admin/app/globals.css`; `apps/admin/test/content-review-workspace.test.tsx`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-056.md`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`; `docs/design/DESIGN_STATUS.md`; `docs/design/UI_QA.md`
- Documentation updates: record the merged implementation, exact staging image/probes and owner visual acceptance without elevating that acceptance into any content check, decision, attachment, seed or publication approval.
- Owner gates: none beyond the standing exact-head review, CI and deployment gate. The worker must not self-approve visual quality; browser/staging visual and accessibility acceptance remains a separate owner-reviewed gate.
- Handoff evidence: recorded RED then GREEN focused test output, full Admin test/typecheck/build output, touched-file Prettier check, queue/documentation-governance/continuity/dashboard validator output and `git diff --check`, with the exact changed paths and the honest list of what was not verified.
- Required checks: focused Admin content-review workspace test (RED then GREEN); full Admin tests; Admin typecheck and build; Prettier check on touched files; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; `git diff --check`; independent fail-closed exact-head review of the unmerged branch
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none for LB-DS-056. Any content/media check, editorial decision, attachment, seed, release or publication mutation remains separately unauthorized.
- Must not touch: API routes, auth/session, database/migrations, content/media/evidence JSON, package manifests/lockfile, deployment/infrastructure, flags/secrets, learner apps, landing, Bobo assets, Production/staging
- Acceptance: the authenticated ready state renders a labeled queue/content/decision composition whose only figures derive from the current server `items`, the selected row's checks and its media count, with German IDs/text kept LTR, visible focus, ≥44px controls, reduced-motion support and no horizontal overflow at 390px; loading/disabled/unauthorized/error/empty states stay truthful and visually coherent; the six-dimension gate keeps its exact semantics and final approval stays disabled until all six dimensions pass; no fabricated metric, thumbnail, readiness claim, bulk approval or automatic check write is introduced.
- Accepted evidence: final PR head `1632ead2fcbf3d12b1b451e3f6af2c8c8574a8de` passed independent fail-closed review and seven terminal GitHub/Vercel checks, then merged as PR #266 at `e4e80dcc74794f66312993853c4545bb678b8bd9`. That exact merge was built as immutable image `learnbox-admin:e4e80dcc74794f66312993853c4545bb678b8bd9` and deployed only to isolated Admin staging, where it was healthy and served the authenticated interior rules; PR #268 later replaced it with `351f8e3`, and `e4e80dcc` is retained for rollback. No check, decision, media attachment, seed or publication was written.

## LB-DS-055

- Status: accepted
- Dependencies: completed. The bounded `$1.25` provider budget was authorized; private candidate generation and renewed human review are complete. Attachment, release, seed and publication remain separate gates.
- Executor: W4 content-factory worker plus mandatory human visual/audio/content reviewers
- Base: `9913538e47a78dee52486f8f175d2e54dd746071`
- Branch: `content/start-15-candidate-media-readiness`
- Head commit: `d33007caac5b8d6dbd8a2d7e44fa8a5fdf9ff419`
- Draft PR: #264 — https://github.com/bahramghorbani/learnbox/pull/264 (merged)
- Merge commit: `394fbd3275670f5777b47c3e99b600ac7cb44f30`
- Risk: cost-gated-generated-media-and-human-content-quality
- Specification: `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`; ADR 0013; ADR 0016; PDR-003; PDR-008
- Outcome: the remaining 15 Start items have immutable candidate-only media/provenance/QA evidence sufficient for a truthful 35-item release decision package, without attachment, approval, seed or publication.
- Allowed paths: `content/packs/learnbox-start/prompts/start-a1-slice-media-production-spec.json`; `content/packs/learnbox-start/prompts/start-a1-v2-visual-contract.json`; `content/packs/learnbox-start/validation/start-a1-catalog-35-pending-candidates.json`; `content/packs/learnbox-start/validation/start-a1-catalog-35-pending-provenance-ledger.json`; `content/packs/learnbox-start/validation/start-a1-35-catalog-slice.json`; `content/packs/learnbox-start/validation/start-a1-candidate-qa.json`; `content/packs/learnbox-start/validation/start-a1-v2-candidate-qa.json`; `content/packs/learnbox-start/validation/start-a1-issue59-audio-ledger.json`; `content/packs/learnbox-start/validation/start-a1-issue59-audio-gate.json`; `scripts/build-issue59-audio-ledger.mjs`; `scripts/validate-issue59-audio-gate.mjs`; `scripts/validate-issue59-audio-gate.test.mjs`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-055.md`; `CURRENT_WORK.md`; `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`; `docs/PRODUCT_STATUS.md`; `docs/design/DESIGN_STATUS.md`; `docs/design/UI_QA.md`
- Documentation updates: update only the named candidate/provenance/QA ledgers, release-readiness/status documents, queue/report and current-work; generated binary candidates stay in a separately recorded local/private workspace and are not committed or attached.
- Owner gates: separate authorization for the bounded paid generation budget and confirmed human visual/audio/content review capacity; attachment, approval, seed and publication require later independent gates.
- Handoff evidence: provider usage/cost summary without secrets, immutable candidate IDs/checksums, provenance, visual/audio/app-flow human review records, validator/test/build output, independent fail-closed review, PR checks and exact merge SHA.
- Required checks: immutable ID/checksum and provenance validation; candidate visual QA; word/sentence audio transcription plus human listening QA; local learner app-flow QA; all Start Pack validators; `pnpm check`; `pnpm build`; migration validation; Prettier; queue/documentation/continuity/dashboard validators; `git diff --check`; independent fail-closed content/product review
- Simulator required: yes
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none in LB-DS-055. PR #264 merged after exact-head review and seven successful GitHub/Vercel contexts. Existing candidates remain private and unattached; attachment, approval, seed and publication still require their separate gates.
- Must not touch: existing approved canonical Bobo appearance; database migration/execution; media attachment; `card_versions` approval/publication; catalog seed; pack membership; runtime flags; invitations; staging/Preview/Production; payments; auth/session/sync; landing
- Acceptance: candidate-only image/audio evidence for the remaining 15 items is complete, immutable and human-reviewed enough to produce a truthful 35-item decision package while `seedable: false`, `publicationBlocked: true`, and 0/35 release-approved versions remain unchanged; no asset is attached or delivered to learners.

## LB-DS-059

- Status: accepted
- Executor: orchestrator (docs-only coordination)
- Base: exact `c39fd610bce0fa793aea77996f6c9b4a389c0442` (`origin/main`, PR #269 merge)
- Branch: `docs/queue-next-workstreams`
- Head commit: `f234baf5695e4cd9a3cbe566ac2902b28dfa0126`
- Draft PR: #270 — https://github.com/bahramghorbani/learnbox/pull/270 (merged)
- Merge commit: `b1ecb700db1ccfd1c6f7c3c039ec87887bfcc85c`
- Risk: low — coordination truth only; no code, content, infrastructure or runtime mutation
- Specification: `AI_BOOTSTRAP.md`; `.ai/WORKER_PROTOCOL.md`; `.ai/ORCHESTRATION_POLICY.md`; `.ai/WORKSTREAMS.md`; `docs/PRODUCT_STATUS.md`; `ROADMAP.md`
- Outcome: reconcile stale LB-DS-055 and LB-DS-017 statuses against verified merged history and register the next bounded offline-media and isolated-storage workstreams without authorizing upload, attachment, database writes, activation, release or Production changes.
- Allowed paths: `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-059.md`; `CURRENT_WORK.md`
- Documentation updates: queue, worker report and current-work execution order only
- Owner gates: none for this documentation-only reconciliation; private-media upload, attachment, approval, seed, release, publication, credentials and Production remain separately owner-gated
- Handoff evidence: live PR #130/#264 merge identity and checks; task-status enumeration; exact diff; queue/documentation/continuity/security validators; Prettier; dashboard tests; `git diff --check`; independent exact-head review
- Required checks: `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:ai-continuity`; `pnpm verify:security`; `pnpm test:dashboard`; Prettier on touched files; `git diff --check`; independent fail-closed exact-head review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none
- Must not touch: application code; content/media evidence; private candidates; database/migrations; auth/session; provider configuration; credentials; runtime flags; deployments; staging/Preview/Production; Bobo assets
- Acceptance: LB-DS-055 records exact PR #264 head/merge evidence and becomes accepted; LB-DS-017 records exact PR #130 merge evidence and becomes accepted/superseded by its accepted implementation chain; `CURRENT_WORK.md` no longer requests an already-completed LB-DS-055 review; the stale M1-D no-delta claim is corrected; LB-DS-060, LB-DS-061 and LB-DS-062 are bounded with explicit dependencies and closed external side effects.
- Accepted evidence: exact head `f234baf5695e4cd9a3cbe566ac2902b28dfa0126` passed independent fail-closed review and all seven GitHub/Vercel contexts in Actions run `34628258415`, then merged as PR #270 at `b1ecb700db1ccfd1c6f7c3c039ec87887bfcc85c`. No application, content, provider, credential, upload, database, runtime, deployment, staging, Preview, Production, approval, seed, release or publication state changed.

## LB-DS-063

- Status: accepted
- Executor: orchestrator (docs-only post-merge reconciliation)
- Base: exact `a13862f1c9ee7f57adcde7547c960038f1cbff75` (`origin/main`, PR #272 merge)
- Branch: `docs/post272-reconcile`
- Risk: low — coordination truth only; no application, provider, content or runtime mutation
- Specification: LB-DS-061; `docs/operations/ISOLATED_PRIVATE_MEDIA_STORAGE.md`; `.ai/WORKER_PROTOCOL.md`; `.ai/ORCHESTRATION_POLICY.md`
- Outcome: record PR #272's reviewed merge truth, close LB-DS-061, remove stale active-review prose, and keep LB-DS-060/LB-DS-062 blocked until this reconciliation supplies their exact new-main execution baseline.
- Allowed paths: `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-061.md`; `.ai/worker-reports/LB-DS-063.md`; `CURRENT_WORK.md`
- Documentation updates: queue, LB-DS-061/063 reports and current-work execution order only
- Owner gates: none for this docs-only reconciliation. Provider target creation/cost acceptance, credentials, upload, attachment, runtime activation, review writes, seed, release and publication remain separate owner gates.
- Handoff evidence: exact PR #272 head/merge identity; seven terminal-success checks; independent exact-head reviews; task-status enumeration; validators; Prettier; `git diff --check`
- Required checks: `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; Prettier on touched files; `git diff --check`; independent exact-head review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none; exact head `8aeb01b1d865b9e6e73fe5b1343641a03edd496d` passed independent review and all seven GitHub/Vercel contexts before PR #273 merged.
- Must not touch: application code; package manifests; content/media evidence; provider resources; credentials; uploads; database/migrations; auth/session; runtime flags; deployment; staging/Preview/Production; Bobo assets
- Acceptance: LB-DS-061 records exact reviewed head `ac50c712604387c759560f25bf0c18bdcf31852e` and PR #272 merge `a13862f1c9ee7f57adcde7547c960038f1cbff75` as accepted; `CURRENT_WORK.md` no longer requests its completed review; LB-DS-060/LB-DS-062 remain fail-closed and point to this reconciliation as their final baseline dependency.
- Head commit: `8aeb01b1d865b9e6e73fe5b1343641a03edd496d`
- Draft PR: #273 — https://github.com/bahramghorbani/learnbox/pull/273 (merged)
- Merge commit: `199791feb08d41f36979a476920f006ff54a1b7c`
- Accepted evidence: exact head `8aeb01b1d865b9e6e73fe5b1343641a03edd496d` passed independent fail-closed review and all seven GitHub/Vercel contexts, then merged as PR #273 at `199791feb08d41f36979a476920f006ff54a1b7c`. No application, provider, credential, object, database, runtime, deployment, staging, Preview, Production, approval, attachment, seed, release or publication state changed.

## LB-DS-064

- Status: accepted
- Executor: orchestrator (docs-only post-merge reconciliation)
- Base: exact `63898012741335bb33f3ab4a8ad2fafe796c767b` (`origin/main`, PR #274 merge)
- Branch: `docs/post274-reconcile`
- Risk: low — coordination truth only; no application, provider, content or runtime mutation
- Specification: LB-DS-062; `.ai/WORKER_PROTOCOL.md`; `.ai/ORCHESTRATION_POLICY.md`
- Outcome: record PR #274's reviewed merge truth, close LB-DS-062, remove stale active-review prose, and establish the exact local-only baseline for LB-DS-060.
- Allowed paths: `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-062.md`; `.ai/worker-reports/LB-DS-064.md`; `CURRENT_WORK.md`
- Documentation updates: queue, LB-DS-062/064 reports and current-work execution order only
- Owner gates: none for this docs-only reconciliation. Provider target creation/cost acceptance, credentials, upload, attachment, runtime activation, review writes, seed, release and publication remain separate owner gates.
- Handoff evidence: exact PR #274 head/merge identity; seven terminal-success checks; independent exact-head and high-reasoning reviews; validators; Prettier; `git diff --check`
- Required checks: `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; Prettier on touched files; `git diff --check`; independent exact-head review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Head commit: `8f73398e30a69a1c0d082c39f53455e1df105231`
- Draft PR: #275 — https://github.com/bahramghorbani/learnbox/pull/275 (merged)
- Merge commit: `dfede397a9f2ffdccdd7e7fe916688f9fdc6685e`
- Blocked on: none; PR #275 merged after exact-head review and seven successful checks. No external or runtime action was authorized.
- Must not touch: application code; package manifests; content/media evidence; provider resources; credentials; uploads; database/migrations; auth/session; runtime flags; deployment; staging/Preview/Production; Bobo assets
- Acceptance: LB-DS-062 records exact reviewed head `2c900da9641c990d89bd25c2a0c7c8804110ca05` and PR #274 merge `63898012741335bb33f3ab4a8ad2fafe796c767b` as accepted; `CURRENT_WORK.md` no longer requests its completed review; LB-DS-060 receives the exact merged baseline and remains local-only.
- Accepted evidence: exact head `8f73398e30a69a1c0d082c39f53455e1df105231` passed independent exact-head review and all seven GitHub/Vercel checks, then merged as PR #275 at `dfede397a9f2ffdccdd7e7fe916688f9fdc6685e` on 2026-09-11T22:38:00Z.

## LB-DS-060

- Status: accepted
- Executor: orchestrator plus W4 content-factory worker
- Base: exact `dfede397a9f2ffdccdd7e7fe916688f9fdc6685e` (`origin/main`, PR #275 merge)
- Branch: local-only `local/start15-media-attachment-rebased` at reviewed head `aec94daf678322430cfe3ab34db44cd24b65d3b9`; no upstream, push or PR
- Risk: content-media-preparation-boundary
- Specification: `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`; `docs/architecture/PRIVATE_MEDIA_DELIVERY.md`; ADR 0013; ADR 0016; PDR-003; PDR-008; `.ai/worker-reports/LB-DS-055.md`
- Outcome: extract the already-reviewed LB-DS-057 deterministic offline attachment-preparation snapshot onto a clean local main-based branch without inherited sidebar lineage, upload, attachment, private locator data or learner exposure.
- Allowed paths: `scripts/build-start-15-candidate-media-attachment-draft.mjs`; `scripts/validate-start-15-candidate-media-attachment.mjs`; `scripts/validate-start-15-candidate-media-attachment.test.mjs`; `content/packs/learnbox-start/validation/start-a1-15-candidate-media-attachment-draft.json`; `package.json`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-057.md`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`
- Documentation updates: update only the queue, LB-DS-057 report, current-work and product-status records to identify the clean baseline and preserve the offline-only boundary
- Owner gates: no gate for clean local extraction and deterministic verification. Push and merge remain unauthorized for this task; upload is prohibited until an isolated owner-approved private-storage target exists. Attachment, approval, seed, release and publication remain separate owner gates.
- Handoff evidence: exact current-main base; parent-to-head changed paths; recorded focused RED/GREEN lineage; deterministic record regeneration; queue/documentation/continuity/security validators; Prettier/ESLint; `git diff --check`; independent exact-head review
- Required checks: `pnpm test:start-15-candidate-attachment`; `pnpm verify:start-15-candidate-attachment`; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; Prettier and ESLint on touched files; `git diff --check`; independent fail-closed exact-head review
- Simulator required: no
- Draft PR required: no
- Merge allowed: no
- Blocked on: none for the deterministic local extraction, which passed independent exact-head fail-closed review. LB-DS-067 supersedes its no-upstream boundary after the separately owner-authorized isolated target was created; the owner attests its boundary and repository evidence contains no provider identifier or live-state proof. Upload still requires a distinct owner approval.
- Must not touch: private package files or manifest; delivery routes; private-media attestation imports; database/migrations; Admin review stores/routes; card attachments; review checks/decisions; catalog seed; runtime flags/secrets; deployment or any staging/Preview/Production configuration; learner apps; Bobo assets
- Acceptance: the clean local branch differs from its exact current-main base only by the nine listed preparation/status paths; the generated record describes 15 items/45 expected assets with `prepared_awaiting_private_upload`, `attachmentAllowed: false`, `uploadPerformed: false`, zero attached assets and no private URL/path/checksum/size; all focused and governance checks pass; no push, upload or external mutation occurs.

## LB-DS-067

- Status: accepted
- Executor: orchestrator plus W4 content-factory worker
- Base: exact `34d0d6dbd85bb42c07a8aaee1576505b0eb8db72` (`origin/main`, PR #278 merge)
- Branch: `feat/s1-final15-media-prep`
- Risk: content-media-preparation-boundary
- Specification: `ROADMAP.md`; `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`; `docs/operations/ISOLATED_PRIVATE_MEDIA_STORAGE.md`; ADR 0013; ADR 0016; PDR-008; LB-DS-060
- Outcome: promote the independently reviewed, deterministic 15-item/45-asset offline preparation onto the Web-v1 current main so the complete 35-item release batch can proceed without uploading, attaching or exposing private media.
- Allowed paths: `scripts/build-start-15-candidate-media-attachment-draft.mjs`; `scripts/validate-start-15-candidate-media-attachment.mjs`; `scripts/validate-start-15-candidate-media-attachment.test.mjs`; `content/packs/learnbox-start/validation/start-a1-15-candidate-media-attachment-draft.json`; `package.json`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-057.md`; `.ai/worker-reports/LB-DS-067.md`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`
- Documentation updates: accept LB-DS-060 as preserved local provenance; identify the current branch/base; record only non-secret target-shape evidence and retain every downstream owner gate.
- Owner gates: target creation only was authorized and completed within the existing plan. This task grants no OIDC-token pull, upload, attachment, review decision, seed, runtime activation, deployment or publication.
- Handoff evidence: exact PR #278 base; parent-to-head changed paths; source-head provenance; deterministic double-build; focused tests; queue/documentation/continuity/security validators; full `pnpm check`; Prettier; `git diff --check`; independent exact-head fail-closed review.
- Required checks: `pnpm test:start-15-candidate-attachment`; `pnpm verify:start-15-candidate-attachment`; deterministic double-build; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; `pnpm check`; Prettier; `git diff --check`; independent exact-head review; seven terminal GitHub/Vercel contexts.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none for offline preparation. The first upload is separately blocked on an exact final-asset manifest, owner-authenticated short-lived OIDC and distinct owner approval.
- Must not touch: media binaries; provider credentials/IDs/URLs; upload receipt; delivery routes; database/migrations; Admin review stores/routes; card attachments; review decisions; catalog seed; runtime flags; deployment; Preview/Production; learner app; Bobo assets.
- Acceptance: exactly the ten allowed paths differ from the base; the generated record describes 15 canonical items and 45 expected local assets with `prepared_awaiting_private_upload`, `attachmentAllowed: false`, `uploadPerformed: false`, no locator/size/hash copied into release docs, deterministic regeneration and all required checks green.
- Head commit: `d2e39d0f34cf35a992bd8feb11c4703a992d1ad2`
- Draft PR: #279 — https://github.com/bahramghorbani/learnbox/pull/279 (merged)
- Merge commit: `7e987219a278316b25816dd883b76888c269ba29`
- Accepted evidence: exact head `d2e39d0f34cf35a992bd8feb11c4703a992d1ad2` passed replacement independent exact-head review, all seven GitHub/Vercel contexts and full local `pnpm check`, then merged as PR #279 at `7e987219a278316b25816dd883b76888c269ba29` on 2026-09-12T12:56:50Z. No upload, attachment, review decision, seed, runtime activation, deployment or publication occurred.

## LB-DS-068

- Status: accepted
- Executor: orchestrator
- Base: exact `7e987219a278316b25816dd883b76888c269ba29` (`origin/main`, PR #279 merge)
- Branch: `docs/post279-s1-prep-reconcile`
- Risk: documentation-truth-and-task-authorization
- Specification: repository PR lifecycle; `.ai/WORKER_PROTOCOL.md`; `ROADMAP.md`; LB-DS-067
- Outcome: reconcile PR #279's accepted exact-head/merge evidence and authorize the next upload-free final-manifest slice from the eventual reconciliation merge baseline.
- Allowed paths: `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-067.md`; `.ai/worker-reports/LB-DS-068.md`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`
- Documentation updates: accept LB-DS-067 with exact PR evidence, remove stale active lifecycle prose, and register LB-DS-069 without changing product runtime or external state.
- Owner gates: none for truthful reconciliation and repository-only task authorization. Upload, attachment, human approval, seed, runtime activation, deployment and publication remain separately owner-gated and prohibited.
- Handoff evidence: exact PR #279 merge base; docs-only changed-path equality; live PR/CI evidence; queue/documentation/continuity/security validators; Prettier; `git diff --check`; independent exact-head review; seven terminal GitHub/Vercel contexts.
- Required checks: `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; Prettier; `git diff --check`; independent exact-head review; seven terminal GitHub/Vercel contexts.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none; PR #280 passed replacement exact-head review and all seven GitHub/Vercel contexts after the sole `quality` flake was rerun successfully on the unchanged head.
- Must not touch: application code; package manifests/lockfiles; generated content/media records; provider configuration/credentials/IDs/URLs; upload/attachment/review/seed/runtime/deployment/Preview/Production state; Bobo assets.
- Acceptance: PR #279 is recorded accepted at exact head `d2e39d0f34cf35a992bd8feb11c4703a992d1ad2` and merge `7e987219a278316b25816dd883b76888c269ba29`; no stale LB-DS-067 active prose remains; LB-DS-069 is authorized from the exact reconciliation merge baseline; all required checks pass with no external mutation.
- Head commit: `2844ba5f1c460931bc2d6dd2c84d96287b6d2fbc`
- Draft PR: #280 — https://github.com/bahramghorbani/learnbox/pull/280 (merged)
- Merge commit: `d594cc557886de44a5a9fbb9a4163ea1c1b0952b`
- Accepted evidence: exact head `2844ba5f1c460931bc2d6dd2c84d96287b6d2fbc` passed replacement independent exact-head review after its sole same-head `quality` flake was rerun successfully; all seven GitHub/Vercel contexts were terminal-success before PR #280 merged at `d594cc557886de44a5a9fbb9a4163ea1c1b0952b` on 2026-09-12T18:23:58Z. No application, provider, credential, upload, attachment, review, seed, runtime, deployment, Preview, Production or publication state changed.

## LB-DS-069

- Status: accepted
- Executor: orchestrator plus W4 content-factory worker
- Base: exact `d594cc557886de44a5a9fbb9a4163ea1c1b0952b` (`origin/main`, PR #280 merge)
- Branch: `feat/s1-final35-media-manifest`
- Risk: content-media-manifest-boundary
- Specification: `ROADMAP.md`; `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`; ADR 0013; ADR 0016; PDR-008; LB-DS-055; LB-DS-067
- Outcome: build one deterministic, upload-free final manifest for exactly 35 starter items and 105 selected assets, choosing the current V2 image for each original 20-item entry and excluding superseded images while preserving the final 15-item package and every publication block.
- Allowed paths: `scripts/build-start-35-final-media-manifest.mjs`; `scripts/validate-start-35-final-media-manifest.mjs`; `scripts/validate-start-35-final-media-manifest.test.mjs`; `content/packs/learnbox-start/validation/start-a1-35-final-media-manifest.json`; `package.json`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-069.md`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`
- Documentation updates: record the exact selected counts, source generations, retained transcription exceptions and offline-only/default-off boundary without provider identifiers or release approval claims.
- Owner gates: none for deterministic repository-only manifest preparation. OIDC-token pull, upload, attachment, human approval, seed, runtime activation, deployment and publication remain separately owner-gated and prohibited.
- Handoff evidence: exact merged base; complete changed-path equality; TDD RED/GREEN; deterministic byte-identical regeneration; independent source-to-manifest cardinality and superseded-image exclusion checks; queue/documentation/continuity/security validators; full `pnpm check`; Prettier; `git diff --check`; independent exact-head review.
- Required checks: `pnpm test:start-35-final-media-manifest`; `pnpm verify:start-35-final-media-manifest`; deterministic double-build; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; `pnpm check`; Prettier; `git diff --check`; independent exact-head review; seven terminal GitHub/Vercel contexts.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none; accepted and merged through PR #281.
- Must not touch: media binaries; provider credentials/IDs/URLs; upload receipts; delivery routes; database/migrations; Admin review stores/routes; card attachments; review checks/decisions; catalog seed; runtime flags; deployment; Preview/Production; learner apps; Bobo assets.
- Acceptance: one generated record contains exactly 35 canonical content IDs and exactly 105 selected assets (35 current images, 35 word-audio and 35 sentence-audio), excludes every superseded original image, retains both known transcription exceptions as explicit review inputs, remains deterministic and carries only local candidate references plus fail-closed default-off state; no provider or runtime mutation occurs.
- Head commit: `08b9384f0679a54d147c59a34db1b0e926956c4a`
- Draft PR: #281 — https://github.com/bahramghorbani/learnbox/pull/281 (merged)
- Merge commit: `b49f325c0fa328a90b7e1da0f53e0e509d69cc5a`
- Accepted evidence: exact head `08b9384f0679a54d147c59a34db1b0e926956c4a` passed replacement independent exact-head review and all seven terminal-success GitHub/Vercel contexts before PR #281 merged at `b49f325c0fa328a90b7e1da0f53e0e509d69cc5a` on 2026-09-12T19:21:41Z. `pnpm test:start-35-final-media-manifest` passed 14/14; validation reported `items=35 assets=105 images=35 word_audio=35 sentence_audio=35 superseded_images_excluded=20 uploaded=0`; no upload, attachment, human approval, seed, runtime activation, deployment or publication occurred.

## LB-DS-073

- Status: accepted
- Executor: isolated storage-boundary implementation worker plus independent security reviewer
- Base: exact `399cba37742e548d172623773fc2bc025b5567cc` (`origin/main`, PR #284 merge)
- Branch: `feat/start35-private-upload-command`
- Risk: security-sensitive-provider-upload-tooling
- Specification: `content/packs/learnbox-start/validation/start-a1-35-final-media-manifest.json`; `docs/operations/ISOLATED_PRIVATE_MEDIA_STORAGE.md`; `scripts/upload-start-slice-private-media.mjs`; `.ai/WORKER_PROTOCOL.md`
- Outcome: add a deterministic, fail-closed uploader mode for exactly the final 35-item/105-asset selection, prove every selected source file and MIME/checksum before mutation, and preserve receipt-only output outside Git. No upload occurs until the implementation passes independent exact-head review and required CI.
- Allowed paths: `scripts/upload-start-slice-private-media.mjs`; `scripts/upload-start-slice-private-media.test.mjs`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-073.md`; `CURRENT_WORK.md`
- Documentation updates: register LB-DS-073, record real RED/GREEN and exact-head evidence, and state the bounded owner authorization without provider identifiers, private URLs, credentials or receipt payloads in Git.
- Owner gates: guarded private upload plus integrity verification is authorized for exactly 105 selected assets after target verification. Attachment, content approval/return decisions, seed, runtime activation, deployment, Preview/Production and publication remain prohibited.
- Handoff evidence: exact merged base; genuine RED before implementation; deterministic 105-asset selection tests; wrong/missing/superseded-file rejection; MIME/checksum validation; private cache-disabled streaming download SHA-256 verification for every fresh or resumed object; same-length tamper and partial-failure rerun rejection; URL-free external receipt schema; upload-boundary validator; final-manifest validator; security/queue/documentation/continuity checks; Prettier; `git diff --check`; independent exact-head security review; seven terminal GitHub/Vercel contexts.
- Required checks: `node --test scripts/upload-start-slice-private-media.test.mjs`; `pnpm verify:private-media-upload-boundary`; `pnpm test:start-35-final-media-manifest`; `pnpm verify:start-35-final-media-manifest`; `pnpm verify:security`; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:ai-continuity`; Prettier; `git diff --check`; independent exact-head review; seven terminal GitHub/Vercel contexts.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none; accepted and merged through PR #285. LB-DS-074 subsequently corrected V2 JPEG source truth and merged through PR #286. The bounded owner-authorized exact-105 upload then completed with initial and complete resume cache-disabled private-download byte-count/SHA-256 verification; attachment and downstream gates remain closed.
- Must not touch: media binaries; final manifest; provider configuration; credentials/tokens; tracked provider IDs/URLs/receipts; delivery routes; database/migrations; Admin review stores/routes; card attachments; review checks/decisions; catalog seed; runtime flags; deployment; Preview/Production; learner apps; Bobo assets.
- Acceptance: the uploader resolves exactly the final manifest's 105 storage keys to the intended 35 current images, 35 word-audio and 35 sentence-audio files; excludes all superseded V1 images for the original 20; rejects any source, MIME, count, key or checksum mismatch before the first write; remains dry-run by default; and, when `--execute` is supplied, streams every fresh or resumed private object back with caching disabled, requires exact byte count and SHA-256, and writes a URL-free complete receipt only to an explicitly ignored external path after all 105 pass. No attachment or runtime action occurs.
- Head commit: `2e3b49e437db9f57273aaa8cf4bcce851ca8db06`
- Draft PR: #285 — https://github.com/bahramghorbani/learnbox/pull/285 (merged)
- Merge commit: `ba9454de8d13a482a59acbb77f9006aa34e65735`
- Accepted evidence: exact head `2e3b49e437db9f57273aaa8cf4bcce851ca8db06` passed independent security/correctness review and all seven GitHub/Vercel contexts completed successfully; PR #285 merged at `ba9454de8d13a482a59acbb77f9006aa34e65735` on 2026-09-14T08:53:45Z. At task acceptance no upload had occurred; the later bounded owner-authorized exact-105 operation completed only after LB-DS-074 merged, without attachment, seed, runtime activation, deployment or publication.

## LB-DS-074

- Status: accepted
- Executor: deepseek-flash
- Base: exact `ba9454de8d13a482a59acbb77f9006aa34e65735` (`origin/main`, PR #285 merge)
- Branch: `fix/start-v2-jpeg-source-truth`
- Risk: substantial-cross-surface-media-contract-correction
- Specification: LB-DS-073 byte-signature blocker; `content/packs/learnbox-start/validation/start-a1-v2-image-attachment-draft.json`; `content/packs/learnbox-start/validation/start-a1-35-final-media-manifest.json`; private-media delivery contract
- Allowed paths: `content/packs/learnbox-start/images/start-a1-*-image-v2.png`; `content/packs/learnbox-start/images/start-a1-*-image-v2.jpg`; `content/packs/learnbox-start/validation/start-a1-v2-image-attachment-draft.json`; `content/packs/learnbox-start/validation/start-a1-35-final-media-manifest.json`; `content/packs/learnbox-start/validation/start-a1-v2-images-private-media-attestation.json`; `content/packs/learnbox-start/validation/start-a1-v2-candidate-qa.json`; `scripts/build-start-v2-image-attachment-draft.mjs`; `scripts/build-start-35-final-media-manifest.mjs`; `scripts/build-start-private-media-attestation.mjs`; `scripts/validate-start-35-final-media-manifest.test.mjs`; `scripts/upload-start-slice-private-media.test.mjs`; `scripts/mobile-start-content.mjs`; `scripts/mobile-start-content.test.mjs`; `scripts/sync-mobile-start-content.mjs`; `apps/mobile/assets/cards/start-a1-haus.png`; `apps/mobile/assets/cards/start-a1-haus.jpg`; `apps/mobile/assets/cards/start-a1-tisch.png`; `apps/mobile/assets/cards/start-a1-tisch.jpg`; `apps/mobile/assets/cards/start-a1-tuer.png`; `apps/mobile/assets/cards/start-a1-tuer.jpg`; `apps/mobile/assets/content/start-a1-v1.json`; `apps/mobile/test/mobile_learning_loop_test.dart`; `apps/mobile/test/learner_profile_settings_test.dart`; `apps/mobile/test/support/mobile_test_app.dart`; `apps/website/app/api/private-media/[contentId]/[kind]/route.ts`; `apps/website/test/start-media.test.ts`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-074.md`; `CURRENT_WORK.md`
- Must not touch: media bytes; V1/superseded images; external final-15 package; provider credentials/configuration; object stores; upload receipts; card attachments; review decisions; seed; flags; deployment; Preview/Production; publication; Bobo assets.
- Required checks: genuine RED proving the real exact-105 preflight and website MIME route fail on current V2 metadata; byte-identical `git mv` verification for all 20 canonical and three mobile copies; `node --test scripts/upload-start-slice-private-media.test.mjs`; `pnpm test:start-35-final-media-manifest`; `pnpm verify:start-35-final-media-manifest`; `pnpm verify:start-v2-image-attachment-draft`; `pnpm verify:start-v2-images-private-media-attestation`; `pnpm verify:start-v2-images-private-media-upload`; `pnpm test:mobile-start-content`; `pnpm verify:mobile-start-content`; `pnpm verify:private-media-delivery`; focused website private-media route tests; `pnpm --filter @learnbox/website build`; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; `pnpm check`; Prettier; ESLint; `git diff --check`; independent exact-head review; seven terminal-success GitHub contexts.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Head commit: read the exact live final head from the draft PR; replacement review must bind to that pushed SHA
- Reviewed implementation head: `2f6da82bd9ebfc124b860e50d54596a57c985847` passed replacement independent security/correctness review and all seven terminal-success GitHub/Vercel contexts before this documentation-only lifecycle reconciliation.
- Draft PR: #286 — https://github.com/bahramghorbani/learnbox/pull/286 (merged)
- Merge commit: `da51c9ecb28f3e731590f3be3991fb128ff3ac25`
- Blocked on: none; accepted and merged through PR #286.
- Acceptance: all 20 canonical V2 images and three mobile copies retain identical bytes and SHA-256 values while using truthful `.jpg` paths and `image/jpeg`; generated contracts, mobile sync and private Web delivery agree; the exact-105 dry run passes; unknown Web media extensions fail closed before Blob access; full repository and clean Flutter checks pass without provider mutation.
- Accepted evidence: exact head `16ebe46b07169689d2fd4c87bc69bb6b33bb7c01` passed independent exact-head review and all seven GitHub/Vercel contexts completed successfully before PR #286 merged at `da51c9ecb28f3e731590f3be3991fb128ff3ac25` on 2026-09-14. The subsequent bounded owner-authorized operation uploaded exactly 105 private assets to the verified isolated target; all 105 passed cache-disabled private-download size and SHA-256 verification on both the initial run and a complete resume run. The URL-free complete receipt remains outside Git. No attachment, content decision, seed, runtime activation, deployment or publication occurred.

After PR #285 merges, correct the 20 selected V2 images from false PNG metadata/pathnames to their
actual JPEG MIME and `.jpg` extension without changing a byte, regenerate the deterministic drafts,
manifest and attestation, and preserve SHA-256 values. Apply the same truthful extension to the three
byte-identical mobile copies and make the authenticated website delivery route derive the selected
asset MIME instead of hardcoding PNG. Use TDD: first prove the real 105-asset preflight and route
contract fail on the current tree, then make them pass. No provider call, upload, attachment, seed,
flag, deployment or publication is authorized by this task.

## LB-DS-075

- Status: accepted
- Executor: orchestrator plus independent documentation reviewer
- Base: exact `da51c9ecb28f3e731590f3be3991fb128ff3ac25` (`origin/main`, PR #286 merge)
- Branch: `docs/post286-private-upload-reconcile`
- Risk: documentation-truth-and-release-gate-sequencing
- Specification: repository PR lifecycle; `.ai/WORKER_PROTOCOL.md`; `ROADMAP.md`; LB-DS-073; LB-DS-074
- Outcome: reconcile PR #286 and the completed owner-authorized exact-105 private upload into stable release truth, while keeping attachment and all downstream gates closed, then authorize repository-only preparation of the batched 35-item/six-dimension human-review packet.
- Allowed paths: `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-074.md`; `.ai/worker-reports/LB-DS-075.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `docs/PRODUCT_STATUS.md`; `ROADMAP.md`; `BACKLOG.md`
- Documentation updates: record exact PR #286 head/merge evidence and exact-105 upload/integrity evidence without provider identifiers, private URLs, credentials or receipt payloads; remove stale no-upload prose; register LB-DS-076 as repository-only review-packet preparation.
- Owner gates: none for truthful reconciliation or repository-only preparation authorization. Attachment, review approve/return decisions, seed, runtime activation, deployment, Preview/Production and publication remain separately owner-gated and prohibited.
- Handoff evidence: exact PR #286 head and merge; seven terminal-success contexts; external URL-free receipt schema/count evidence; cache-disabled private-download size/SHA-256 initial and resume verification; docs-only changed-path equality; queue/documentation/continuity/security validators; Prettier; `git diff --check`; independent exact-head review.
- Required checks: `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; Prettier on touched files; `git diff --check`; independent exact-head review; seven terminal GitHub/Vercel contexts.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none.
- Must not touch: application code; tests; package manifests/lockfiles; generated content/media records; provider configuration/credentials/IDs/URLs; receipt payloads; object stores; card attachments; review checks/decisions; catalog seed; runtime flags; deployment; Preview/Production; publication; Bobo assets.
- Acceptance: stable documents agree that PR #286 is merged and accepted and exactly 105 private assets passed initial plus resume download/SHA-256 integrity verification; they also agree that attachment and all later gates remain closed and LB-DS-076 is the next authorized repository-only task.
- Head commit: `0a147a72d2a5986c82ae168f554cb107dcf4372d`
- Draft PR: #287 — https://github.com/bahramghorbani/learnbox/pull/287 (merged)
- Merge commit: `9a98197ffeee98f4069a690a59caebd0df4b053f`
- Accepted evidence: exact head `0a147a72d2a5986c82ae168f554cb107dcf4372d` passed two independent final reviews and all seven GitHub/Vercel contexts; PR #287 merged at `9a98197ffeee98f4069a690a59caebd0df4b053f` on 2026-09-14T15:34:03Z.

## LB-DS-076

- Status: accepted
- Executor: W4 content-review worker plus independent product/content reviewer
- Base: exact `9a98197ffeee98f4069a690a59caebd0df4b053f` (`origin/main`, PR #287 merge)
- Branch: `feat/start35-human-review-packet`
- Risk: substantial-content-review-evidence-composition
- Specification: `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`; PDR-008; `content/packs/learnbox-start/validation/start-a1-35-catalog-slice.json`; `content/packs/learnbox-start/vocabulary/start-a1-vertical-slice-drafts.json`; `content/packs/learnbox-start/vocabulary/start-a1-catalog-35-pending-drafts.json`; `content/packs/learnbox-start/validation/start-a1-35-final-media-manifest.json`; `content/packs/learnbox-start/validation/start-a1-slice-linguistic-approval.json`; `content/packs/learnbox-start/validation/start-a1-provenance-ledger.json`; `content/packs/learnbox-start/validation/start-a1-catalog-35-pending-provenance-ledger.json`; `content/packs/learnbox-start/validation/start-a1-candidate-qa.json`; `content/packs/learnbox-start/validation/start-a1-v2-candidate-qa.json`; `content/packs/learnbox-start/validation/start-a1-15-candidate-media-attachment-draft.json`; `database/migrations/0006_content_review_quality_gates.sql`; `database/migrations/0017_start_catalog_review_candidates.sql`; `apps/admin/lib/server/postgres-content-review-store.ts`; `apps/admin/lib/server/admin-content-review-routes.ts`
- Outcome: generate one deterministic, human-readable batched review packet for exactly 35 canonical starter items and the canonical dimension IDs `german_linguistic`, `persian_translation`, `provenance`, `visual`, `audio`, `app_flow`. Preserve candidate-stage evidence where present, but represent release-level `app_flow` as pending/unproven for all 35 rather than fabricating evidence. Include selected-image alt text, rollback/version linkage, check outcomes `passed | failed` and decision inputs `approve | reject | return_for_revision` without making or persisting any human decision.
- Allowed paths: `scripts/build-start-35-human-review-packet.mjs`; `scripts/validate-start-35-human-review-packet.mjs`; `scripts/validate-start-35-human-review-packet.test.mjs`; `content/packs/learnbox-start/validation/start-a1-35-human-review-packet.json`; `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`; `package.json`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-076.md`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`
- Documentation updates: refresh the release-readiness audit to the post-upload baseline; record evidence completeness, known exceptions, selected-image alt text, rollback/version linkage and the exact manual check/decision vocabulary; do not claim approval before the owner completes the review and do not copy the final manifest's pre-upload lifecycle state as current truth.
- Owner gates: none for deterministic repository-only packet preparation. Every approve/return decision, attachment, database mutation, seed, runtime activation, deployment and publication remains separately owner-gated and prohibited.
- Handoff evidence: exact merged base; genuine RED/GREEN; packet IDs set-equal to `start-a1-35-catalog-slice.json` `draftedItemIds`; dimension IDs set-equal to migration `0006`/`contentReviewDimensions`; deterministic byte-identical regeneration; build writes only allowed paths; explicit exception and pending-app-flow coverage; no provider locator/credential leakage; queue/documentation/continuity/security validators; full `pnpm check`; Prettier; `git diff --check`; independent exact-head product/content review; seven terminal GitHub/Vercel contexts.
- Required checks: focused packet tests and validator; wire `test:start-35-human-review-packet` and `verify:start-35-human-review-packet` into `pnpm check`; assert exact item-ID set equality with the catalog slice and exact dimension-ID equality with the canonical Admin/migration enum; run two builds and prove byte-identical output plus allowed-path-only writes; `pnpm verify:start-35-final-media-manifest`; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; `pnpm check`; Prettier; `git diff --check`; independent exact-head review; seven terminal GitHub/Vercel contexts.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none; LB-DS-075 merged through PR #287 at `9a98197ffeee98f4069a690a59caebd0df4b053f`.
- Must not touch: draft/media bytes; provider configuration/credentials/IDs/URLs; receipts; object stores; attachment records; database/migrations; Admin runtime/routes; review decisions; catalog seed; flags; deployment; Preview/Production; publication; learner apps; Bobo assets.
- Acceptance: one deterministic packet contains exactly 35 canonical items and exactly the six canonical review dimensions for each; includes final German/Persian text, provenance, selected image and alt text, visual/audio evidence, explicit pending release-level app-flow status, decision vocabulary and rollback/version linkage; points only to repository-local evidence; preserves publication blocking; represents known exceptions explicitly; and offers no automatic approval or provider/runtime mutation path.
- Implementation: two local commits on `feat/start35-human-review-packet`, direct descendants of the recorded starting head `626cc2aee1451f40e7b4fee86606cfb86d02b084`: the initial deterministic packet deliverable and a truthfulness hardening commit that makes the packet's alt-text, database, repository-media and per-dimension evidence-scope limits explicit and validator-enforced; the worker did not push, so the orchestrator pushes the branch and opens the draft PR.
- Handoff: `.ai/worker-reports/LB-DS-076.md` records the RED then GREEN evidence, the check results, the explicit-path commits and the open review work.
- Head commit: `40633cae30093e7020c432330fd0c84eae9d6400`
- Draft PR: #288 — https://github.com/bahramghorbani/learnbox/pull/288 (merged)
- Merge commit: `f0f413bca32317e0bca25e55c54e950a37a95830`
- Accepted evidence: exact head `40633cae30093e7020c432330fd0c84eae9d6400` passed two independent final reviews and all seven GitHub/Vercel contexts; PR #288 merged at `f0f413bca32317e0bca25e55c54e950a37a95830` on 2026-09-14T16:46:51Z.

## LB-DS-077

- Status: accepted
- Executor: content-review evidence worker plus independent product/security reviewer
- Base: exact `f0f413bca32317e0bca25e55c54e950a37a95830` (`origin/main`, PR #288 merge)
- Branch: `feat/start35-owner-review-decisions`
- Risk: security-sensitive-human-release-decision-record
- Specification: owner-submitted `LearnBox-Start-35-Owner-Decisions.json` bound to source merge `f0f413bca32317e0bca25e55c54e950a37a95830`; `content/packs/learnbox-start/validation/start-a1-35-human-review-packet.json`; migration `0006`; `apps/admin/lib/server/postgres-content-review-store.ts`; `apps/admin/lib/server/admin-content-review-routes.ts`; PDR-008
- Outcome: validate and normalize the owner's submitted batched review as an auditable repository record for exactly 35 canonical items, 210 passed checks and 35 `approve` decisions, while preserving the distinction between recorded owner intent and unexecuted Admin/database persistence. Keep attachment, seedability, learner exposure and publication blocked.
- Allowed paths: `scripts/validate-start-35-owner-review-decisions.mjs`; `scripts/validate-start-35-owner-review-decisions.test.mjs`; `content/packs/learnbox-start/validation/start-a1-35-owner-review-decisions.json`; `package.json`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-077.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `ROADMAP.md`; `BACKLOG.md`; `docs/PRODUCT_STATUS.md`; `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`
- Documentation updates: record the owner's 35/35 approve decision and 210/210 passed checks, the exact source merge and submitted review time, and the remaining separation between repository evidence, Admin/database persistence, private-media attachment, seedability, activation and publication. Do not store provider locators, credentials, media digests or the external receipt.
- Owner gates: the submitted artifact explicitly authorizes recording the 35 review decisions as repository evidence. It does not authorize Admin/database mutation, private-media attachment, seed/catalog release, runtime activation, deployment, Preview/Production or publication; all remain separately gated and prohibited.
- Handoff evidence: exact merged base; submitted artifact SHA-256 captured outside the canonical decision JSON; genuine RED/GREEN; strict schema/key/vocabulary validation; item IDs and ordering set-equal to the merged human-review packet; exactly six canonical dimensions per item; exactly 210 `passed` outcomes; exactly 35 `approve` decisions; source merge exact; timestamp valid; no forbidden locator/provider/credential/receipt fields; deterministic canonical serialization; queue/documentation/continuity/security checks; full `pnpm check`; Prettier; `git diff --check`; independent exact-head review; seven terminal GitHub/Vercel contexts.
- Required checks: focused validator tests; validator over the canonical owner-decision record; source item/dimension/decision set equality; mutation and malformed-input fail-closed cases; `pnpm verify:start-35-human-review-packet`; `pnpm verify:start-35-final-media-manifest`; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; `pnpm check`; Prettier; `git diff --check`; independent exact-head product/security review; seven terminal GitHub/Vercel contexts.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none; owner submission validated locally against exact source merge `f0f413bca32317e0bca25e55c54e950a37a95830` with 35 unique items, six dimensions each, 210 passed checks and 35 approve decisions.
- Must not touch: provider configuration/credentials/IDs/URLs; external upload receipt; media bytes; object stores; attachment records; database/migrations; Admin runtime/routes or live review rows; catalog seed; flags; deployment; Preview/Production; publication; learner apps; Bobo assets.
- Acceptance: the committed canonical decision record is byte-deterministic, set-equal to the merged 35-item packet, bound to source merge `f0f413bca32317e0bca25e55c54e950a37a95830`, contains exactly 210 passed checks and 35 owner approve decisions with no forbidden external state, and truthfully keeps Admin persistence, attachment, seedability, learner exposure and publication unperformed and blocked.
- Implementation: commits on `feat/start35-owner-review-decisions`, direct descendants of the recorded starting head `04748fbe25f1de13bb836ce54b89d21ed91147a4`: the deterministic owner-decision record with its validator, focused tests and `pnpm check` wiring plus the truth-reconciled documentation, then the handoff report, then the semantic-separation hardening commit. The owner-submitted `LearnBox-Start-35-Owner-Decisions.json` binds to source merge `f0f413bca32317e0bca25e55c54e950a37a95830` and hashes to `fb39250a75a34356954dfb4577fa1639cf3e611e3627f4cc5f7165c9118e23c6`, which is retained here and in the handoff report outside the canonical decision JSON; PR #289 merged without executing any downstream gate.
- Semantic separation hardening: independent adversarial audit found that submitted `checks.*.outcome: passed` could be misread as a persisted Admin/release-level outcome, that the accepted app flow was the self-contained offline card-flow review artifact rather than Production runtime behavior, and that the two prior transcription exceptions must not disappear because the owner accepted the audio. The hardening commit normalizes every check to `ownerSubmittedOutcome` with `adminOutcomeRecorded: false` and no bare `outcome` anywhere, adds packet-level `reviewPresentation` (self-contained offline 35-card owner-review artifact, content/card-flow acceptance only) and per-check `ownerEvidenceBasis` plus repeated `sourcePacketStatus`/`sourcePacketEvidenceScope`, preserves both exceptions verbatim as `priorEvidenceExceptions` derived from the packet with disposition `accepted_as_presented_unpersisted_to_admin` and `resolved: false`, and states `reviewerRoleBasis: 'owner_asserted_through_submitted_review_artifact'` with no identity, cryptographic or session proof. Counts stay truthful to owner intent: 35 owner approvals, 210 owner-submitted `passed`, 0 Admin outcomes recorded, 210 pending, 0 release-approved, attachment/seed/runtime/provider/publication false.
- Semantic separation fail-closed cases: app-flow Production/runtime overclaim, app-flow production-verified evidence basis, app-flow source status or release-level scope alteration, review artifact production/runtime/activation/Admin-persistence/live-database claim, weakened review presentation scope or artifact kind, dropped or duplicated or altered or resolved prior transcription exception, weakened exception disposition, Admin outcome claim inside a check or in the release position, cleared pending Admin count, reviewer identity or session-proof overclaim, weakened reviewer role basis, reintroduced bare `outcome` field or bare `outcomeCounts` field.
- Handoff: `.ai/worker-reports/LB-DS-077.md` records the RED then GREEN evidence, final review/CI evidence, exact merged lifecycle metadata and the still-closed downstream gates.
- Head commit: `d3924f8d0748df73c3c2460ccfe6f55ca0fcad15`
- Draft PR: #289 — https://github.com/bahramghorbani/learnbox/pull/289 (merged)
- Merge commit: `00d8b988a02aedf189f9588df5e1697c7bcea135`
- Accepted evidence: exact head `d3924f8d0748df73c3c2460ccfe6f55ca0fcad15` passed independent exact-head review and all seven GitHub/Vercel contexts; PR #289 merged at `00d8b988a02aedf189f9588df5e1697c7bcea135` on 2026-09-15T09:28:06Z. The merge records owner intent only: Admin persistence, private-media attachment, seed, activation, deployment and publication remain separately gated and unperformed.

## LB-DS-072

- Status: accepted
- Executor: orchestrator plus independent documentation reviewer
- Base: exact `c67433c1867cb8eac720a73b469ca6d42fdd8cf0` (`origin/main`, PR #282 merge)
- Branch: `docs/post282-reconcile`
- Risk: documentation-truth-and-release-sequencing
- Specification: repository PR lifecycle; `.ai/WORKER_PROTOCOL.md`; `ROADMAP.md`; LB-DS-069; LB-DS-071
- Outcome: reconcile the accepted PR #281 final media manifest and PR #282 Web failure-state accessibility evidence into stable queue, product, design and active-work truth without changing runtime or crossing the private-upload owner gate.
- Allowed paths: `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-061.md`; `.ai/worker-reports/LB-DS-063.md`; `.ai/worker-reports/LB-DS-064.md`; `.ai/worker-reports/LB-DS-066.md`; `.ai/worker-reports/LB-DS-067.md`; `.ai/worker-reports/LB-DS-068.md`; `.ai/worker-reports/LB-DS-069.md`; `.ai/worker-reports/LB-DS-071.md`; `.ai/worker-reports/LB-DS-072.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `docs/PRODUCT_STATUS.md`; `docs/design/DESIGN_STATUS.md`; `docs/storyboard/STATUS.md`
- Documentation updates: accept LB-DS-069 and LB-DS-071 with exact PR evidence, remove stale active lifecycle prose, record merged offline/error accessibility and current 35-item/105-asset preparation truth, and expose the private-upload authorization as the next genuine owner gate.
- Owner gates: none for truthful repository-only reconciliation. Credential access, private upload, attachment, human review decisions, seed, runtime activation, deployment, Preview/Production and publication remain separately owner-gated and prohibited.
- Handoff evidence: exact PR #281/#282 heads, merge commits and seven-context terminal-success evidence; changed-path equality; queue/documentation/continuity/security validators; Prettier; `git diff --check`; independent exact-head review.
- Required checks: `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; Prettier; `git diff --check`; independent exact-head review; seven terminal GitHub/Vercel contexts.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none for the accepted LB-DS-072 outcome; final lifecycle metadata is tracked by documentation-only PR #284 (`docs/post283-close`) and must pass exact-head review plus seven terminal-success contexts before merge. Its live state is authoritative, and its merge terminates this reconciliation chain without another task.
- Must not touch: application code; tests; package manifests/lockfiles; generated content/media records; provider configuration/credentials/IDs/URLs; upload/attachment/review/seed/runtime/deployment/Preview/Production state; Bobo assets.
- Acceptance: stable documents agree that PR #281 and PR #282 are merged and accepted with exact evidence; no stale active-PR prose remains; the next step is the explicit owner-gated private upload/attachment decision; all required checks pass without runtime or external provider mutation.
- Head commit: `e6fb96e352eb0d78134ca3af593b2ddf090c0825`
- Draft PR: #283 — https://github.com/bahramghorbani/learnbox/pull/283 (merged)
- Merge commit: `b9efa8a3b06fecc25bb63aa96e2c544519d568ee`
- Accepted evidence: replacement independent exact-head review passed after lifecycle cleanup; all seven GitHub/Vercel contexts were terminal-success on unchanged head `e6fb96e352eb0d78134ca3af593b2ddf090c0825`; PR #283 merged at `b9efa8a3b06fecc25bb63aa96e2c544519d568ee` on 2026-09-13T20:49:10Z with no runtime/provider mutation.
- Lifecycle closure: PR #284 — https://github.com/bahramghorbani/learnbox/pull/284; read its head and state live. This docs-only closure adds no product/runtime outcome and requires no successor reconciliation after merge.

## LB-DS-071

- Status: accepted
- Executor: isolated Web accessibility worker plus independent reviewer
- Base: exact `b49f325c0fa328a90b7e1da0f53e0e509d69cc5a` (`origin/main`, PR #281 merge)
- Branch: `fix/web-offline-error-recovery-a11y`
- Risk: routine-web-error-state-accessibility
- Specification: `ROADMAP.md` S3; `docs/design/DESIGN_STATUS.md`; `docs/design/ACCESSIBILITY.md`; `AGENTS.md`
- Outcome: make the Next `/offline` route, global error boundary and service-worker static offline fallback accessible, Persian-RTL correct and truthful about reconnect state, without touching learning, sync, identity or any server boundary.
- Allowed paths: `apps/website/app/offline/page.tsx`; `apps/website/app/error.tsx`; `apps/website/public/offline.html`; `apps/website/public/sw.js` (cache-version literal only); `apps/website/test/offline-route.test.tsx`; `apps/website/test/error-state.test.tsx`; `apps/website/test/offline-fallback.test.tsx`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-071.md`; `CURRENT_WORK.md`
- Documentation updates: update this task record, handoff report and `CURRENT_WORK.md` after the LB-DS-070/PR #281 merge baseline; shared stable/product status will be reconciled only after merge.
- Owner gates: none for repository-only default behavior and accessibility tests. Deployment, Preview/Production activation, provider state and public claims remain prohibited.
- Handoff evidence: exact merged base; genuine RED before production edits; accessible-name, announcement, keyboard, reconnect and reduced-motion tests; service-worker cache bump proof; website tests/typecheck/build; security validator; full check; Prettier; `git diff --check`; independent exact-head review.
- Required checks: focused offline/error/fallback tests; `pnpm --filter @learnbox/website test`; `pnpm --filter @learnbox/website typecheck`; `pnpm --filter @learnbox/website build`; `pnpm verify:security`; `pnpm check`; Prettier; `git diff --check`; independent exact-head review; seven terminal GitHub/Vercel contexts.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none; accepted and merged through PR #282.
- Must not touch: `apps/website/app/globals.css`; `package.json`; components; API routes; `apps/website/lib/**`; learner/auth/sync/server state; database/migrations; mobile/Admin/content/infrastructure; env files; Bobo assets; providers; credentials; flags; deployments; Preview/Production; legal or release decisions.
- Acceptance: the three Web failure surfaces have valid accessible names, decorative imagery is hidden from assistive technology, failure/reconnect status is announced truthfully, retry remains keyboard-operable, Persian RTL and reduced-motion behavior remain intact, and the static fallback update is delivered by a single cache-version increment with no caching-strategy change.
- Local evidence: implementation commit `d6541a3` on base `b49f325`; original focused tests produced genuine RED then GREEN 16/16. Independent exact-head review at `3034715` found that an already-online mount stayed falsely offline and the reconnect message contradicted the unchanged heading. Remediation tests failed genuinely 3/6 before production edits and pass 7/7, including composed live-region coverage; the full focused slice passes 18/18. `pnpm --filter @learnbox/website test` passes 43 files/294 tests; website typecheck, website build (`/offline` prerendered static), `pnpm verify:security` and full `pnpm check` pass. Independent exact-code-head review passed at `fde9272`; final exact-head review passed at `e107e87fa6baa6969ed07f2167418d20a9d058bd`, followed by all seven terminal-success GitHub/Vercel contexts and PR #282 merge. Scope stayed inside the allowed paths: `sw.js` changed only `${CACHE_PREFIX}v8` to `v9`, and no copy claims sync or recovery of learner events.
- Head commit: `e107e87fa6baa6969ed07f2167418d20a9d058bd`
- Draft PR: #282 — https://github.com/bahramghorbani/learnbox/pull/282 (merged)
- Merge commit: `c67433c1867cb8eac720a73b469ca6d42fdd8cf0`
- Accepted evidence: exact head `e107e87fa6baa6969ed07f2167418d20a9d058bd` passed final independent accessibility/correctness review and all seven terminal-success GitHub/Vercel contexts before PR #282 merged at `c67433c1867cb8eac720a73b469ca6d42fdd8cf0` on 2026-09-13T20:17:44Z. Focused tests passed 18/18, Website tests 43 files/294 tests, typecheck/build/security/full check passed, `/offline` remained statically prerendered, and no runtime flag, provider, Preview or Production state changed.

## LB-DS-061

- Status: accepted
- Executor: W7 infrastructure/release worker with high-reasoning security review
- Base: exact `24eafe7b5eb12ff7786546e97a30dd95137a1bac` (`origin/main`, PR #271 merge)
- Branch: `docs/isolated-private-media-storage-contract`
- Risk: security-sensitive-production-adjacent-object-storage-boundary
- Specification: `docs/architecture/PRIVATE_MEDIA_DELIVERY.md`; `docs/content/STARTER_CATALOG_35_RELEASE_READINESS.md`; infrastructure deployment contracts
- Outcome: produce a decision-ready isolated private-storage contract and read-only preflight that proves namespace/account/project separation, least-privilege credentials, retention, rollback and no Production reach before any media upload is authorized.
- Allowed paths: `docs/architecture/PRIVATE_MEDIA_DELIVERY.md`; `docs/operations/ISOLATED_PRIVATE_MEDIA_STORAGE.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-061.md`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`
- Documentation updates: record only verified current-state findings, proposed isolation options, explicit unknowns and the exact later owner decision; do not record secrets, provider tokens, object locators or private URLs
- Owner gates: selecting/creating the isolated provider target, entering credentials, any paid plan, upload, attachment, runtime activation, deployment and Production-adjacent mutation require later explicit owner approval
- Handoff evidence: live read-only inventory of repository and server configuration without secret values; shared-store risk proof; option matrix; failure/rollback criteria; validators; Prettier; `git diff --check`; independent security review
- Required checks: secret-free repository scan; `pnpm verify:documentation-governance`; `pnpm verify:ai-worker-queue`; `pnpm verify:security`; `pnpm verify:ai-continuity`; Prettier on touched files; `git diff --check`; independent high-reasoning security/architecture review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Head commit: `ac50c712604387c759560f25bf0c18bdcf31852e`
- Draft PR: #272 — https://github.com/bahramghorbani/learnbox/pull/272 (merged)
- Merge commit: `a13862f1c9ee7f57adcde7547c960038f1cbff75`
- Blocked on: none for the contract. Provider selection/creation, plan or cost acceptance, credentials and every external mutation remain separately owner-gated.
- Must not touch: provider resources; credentials; object uploads/deletes; existing shared Blob store; database/migrations; delivery routes; attachment records; review decisions; runtime flags; deployments; DNS/TLS; staging/Preview/Production; Bobo assets
- Acceptance: the contract distinguishes provider target creation, private upload, receipt/attestation, persisted attachment, guarded delivery, review approval, seed and publication as separate transitions; proves how isolation will be verified before upload; exposes no secret or object locator; ends with one minimum consequential owner decision and a rollback-safe execution checklist.
- Accepted evidence: exact head `ac50c712604387c759560f25bf0c18bdcf31852e` passed a bounded independent review and a high-reasoning supervisor security/architecture review, plus all seven GitHub/Vercel contexts, then merged as PR #272 at `a13862f1c9ee7f57adcde7547c960038f1cbff75`. The PR was docs-only; no provider, credential, object, database, runtime, deployment, staging, Preview, Production, attachment, review, seed, release or publication state changed.

## LB-DS-062

- Status: accepted
- Executor: W4 content-factory worker with independent high-reasoning security review
- Base: exact `199791feb08d41f36979a476920f006ff54a1b7c` (`origin/main`, PR #273 merge)
- Branch: `fix/private-media-store-identity-guard`
- Risk: security-sensitive-private-object-write-boundary
- Specification: LB-DS-061 isolated-storage contract; `docs/architecture/PRIVATE_MEDIA_DELIVERY.md`; `scripts/upload-start-slice-private-media.mjs`
- Outcome: make the private-media upload command fail closed before importing or invoking Blob write APIs unless explicit local-only isolated-store identity and owner-approval attestations match the resolved runtime store identity and reject the known shared Production-attached target.
- Allowed paths: `scripts/upload-start-slice-private-media.mjs`; `scripts/upload-start-slice-private-media.test.mjs`; `scripts/validate-private-media-upload-boundary.mjs`; `.env.example`; `package.json`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-062.md`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`
- Documentation updates: record the default-off guard, exact tested failure modes and unexecuted upload path; do not record any store ID, token, object locator or private URL
- Owner gates: no gate for test-first fail-closed implementation. Any provider target creation, credentials, paid plan, upload execution, attachment, activation, deployment, approval, seed, release or publication remains separately owner-gated.
- Handoff evidence: RED then GREEN missing/mismatched/shared-target tests proving exit before Blob import/write; dry-run inventory check; existing private-media delivery validator; queue/documentation/continuity/security validators; Prettier/ESLint; `git diff --check`; independent security review
- Required checks: focused RED/GREEN Node tests; `pnpm verify:private-media-upload-boundary`; `pnpm verify:private-media-delivery`; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; Prettier/ESLint on touched files; `git diff --check`; independent fail-closed security review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Head commit: `2c900da9641c990d89bd25c2a0c7c8804110ca05`
- Draft PR: #274 — https://github.com/bahramghorbani/learnbox/pull/274 (merged)
- Merge commit: `63898012741335bb33f3ab4a8ad2fafe796c767b`
- Blocked on: none for the default-off guard. Executing the upload remains blocked on a separately approved isolated target, owner-authenticated OIDC credentials, exact local target identities and a distinct owner approval.
- Must not touch: provider resources; real credentials/store IDs/object locators; candidate binaries; actual upload/list/head/delete calls in tests; existing shared store; database/migrations; delivery routes; card attachments; review decisions; runtime flags; deployments; DNS/TLS; staging/Preview/Production; Bobo assets
- Acceptance: without every explicit isolated-target attestation the execute path exits before loading Blob write capabilities; mismatched or known-shared identity is rejected; tests prove zero write invocation; dry-run remains non-mutating; no real secret, provider call, object or environment change occurs.
- Accepted evidence: exact head `2c900da9641c990d89bd25c2a0c7c8804110ca05` passed independent exact-head and high-reasoning security reviews, all seven GitHub/Vercel contexts, full `pnpm check`, and the 9/9 focused boundary suite, then merged as PR #274 at `63898012741335bb33f3ab4a8ad2fafe796c767b`. No provider, credential, target, object, upload, attachment, database, runtime, deployment, staging, Preview, Production, review, seed, release or publication state changed.

## LB-DS-058

- Status: accepted
- Executor: orchestrator
- Base: exact `6553de6112c042471866439b09aa2161bcfa8f6c` (`origin/main`, PR #267 merge)
- Branch: `fix/admin-sidebar-icons`
- Head commit: `e446daaad19766c059b3a61cdd85bb147d46c964`
- Draft PR: #268 — https://github.com/bahramghorbani/learnbox/pull/268 (merged)
- Merge commit: `351f8e3bfbb512bd36c3b43346f496ce0003200e`
- Risk: low — authenticated Admin shell iconography and semantics only; no auth, data, review, release, media, learner or deployment behavior
- Specification: replace the five Unicode/font-glyph Admin navigation placeholders and collapse glyph with consistent inline line SVGs derived from the approved Admin concept; preserve labels, destinations, RTL placement, active treatment, responsive behavior and default-off operational boundaries.
- Allowed paths: `apps/admin/app/components/AdminSidebar.tsx`; `apps/admin/app/globals.css`; `apps/admin/test/admin-sidebar-icons.test.tsx`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-058.md`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`; `docs/design/UI_QA.md`
- Required checks: recorded focused RED then GREEN `pnpm --filter @learnbox/admin exec vitest run test/admin-sidebar-icons.test.tsx`; full Admin tests; Admin typecheck and build; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:security`; `pnpm verify:ai-continuity`; Prettier/ESLint; desktop 1536×960, compact 1280×800 and mobile 390×844 browser evidence; independent exact-head review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none; authenticated owner visual confirmation on isolated staging is complete.
- Must not touch: Admin authentication/session/passkey logic; review APIs/stores; cards/media/data; database/migrations; runtime flags/secrets; learner surfaces; Bobo assets
- Acceptance: each of the five Admin menu items renders a stable 24×24 inline SVG using `currentColor`, the active item exposes `aria-current="page"`, the collapse action uses a vector chevron, no Unicode menu/collapse placeholder remains, desktop/compact/mobile layouts have zero document overflow, and all required checks plus independent review pass.
- Accepted evidence: exact head `e446daaad19766c059b3a61cdd85bb147d46c964` passed independent fail-closed review and all seven GitHub/Vercel contexts, then merged as PR #268 at `351f8e3bfbb512bd36c3b43346f496ce0003200e`. That exact merge was built as immutable image `learnbox-admin:351f8e3bfbb512bd36c3b43346f496ce0003200e` (`sha256:2f4f772318370753bab81065a64cabdf9631c9f9a63cbbb9bc9ecd420f1bb435`) and deployed only to isolated Admin staging. The container is healthy; anonymous session and review read probes remain `401` with `no-store`, bootstrap options remain `404`, landing and learner staging return `200`, the prior `e4e80dcc` image is retained for rollback, and Production is unchanged. The owner authenticated with Passkey, visually confirmed all five line icons and the collapse chevron, and accepted the deployed result. Axe and the full assistive-technology matrix remain unclaimed.

## LB-DS-049

- Status: accepted
- Executor: high-reasoning serial Admin/content-persistence worker (M2)
- Base: `origin/main` at `dc92fe2fbf1381bb98dcf8a81f7f11079252d785` (PR #250 scope authorization plus merged PR #253 dependency-security prerequisite)
- Branch: `feature/admin-starter-review-persistence-clean`
- Head commit: `bb2ee717a5e88481f36d1125b0ce6c151affcb09` (reviewed implementation and migration hardening; base merge and metadata-only delta follow)
- Draft PR: #252 — https://github.com/bahramghorbani/learnbox/pull/252 (merged; replaces closed PR #251)
- Merge commit: `a2a75e9789ebffffffe50e80067ccd0d23c5926a`
- Risk: security-sensitive-admin-write-and-content-data-migration
- Specification: `docs/product-decisions/PDR-008-ADMIN-STARTER-REVIEW-PERSISTENCE.md`; ADR 0015; ADR 0016; `docs/product-decisions/PDR-005-LEARNING-CONTENT-FACTORY.md`
- Allowed paths: `database/migrations/0017_start_catalog_review_candidates.sql`; `scripts/validate-migrations.mjs`; `apps/api/src/admin/content-review.service.ts`; `apps/api/src/admin/postgres-content-review.store.ts`; `apps/api/test/postgres-content-review.store.test.ts`; `apps/admin/app/api/content/review/route.ts`; `apps/admin/app/api/content/review/check/route.ts`; `apps/admin/app/api/content/review/decision/route.ts`; `apps/admin/lib/server/admin-content-review-config.ts`; `apps/admin/lib/server/admin-content-review-routes.ts`; `apps/admin/lib/server/admin-content-review-server.ts`; `apps/admin/lib/server/postgres-content-review-store.ts`; `apps/admin/app/components/ContentReviewWorkspace.tsx`; `apps/admin/test/admin-content-review-routes.test.ts`; `apps/admin/test/postgres-content-review-store.test.ts`; `apps/admin/test/content-review-workspace.test.tsx`; `docs/architecture/ADR/0016-starter-catalog-35-seed-gate.md`; `docs/product-decisions/PDR-008-ADMIN-STARTER-REVIEW-PERSISTENCE.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-049.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `docs/PRODUCT_STATUS.md`; `docs/design/DESIGN_STATUS.md`
- Required checks: strict RED/GREEN migration, Admin store, route-security and UI-state tests; migration validation; full API and Admin tests/typecheck/build; Prettier; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; `git diff --check`; independent high-reasoning security/data-integrity/product review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none for implementation; migration execution and any staging/Preview/Production flag activation require separate approval
- Must not touch: learner Web/mobile/iOS or landing; learner auth/session/review-sync routes; pack membership; learner schedule bootstrap; status `published`; prices, purchases or entitlements; provider/media generation; secrets; deployment; staging/Preview/Production configuration or activation; Bobo assets
- Acceptance: all 35 committed draft IDs are inserted idempotently as canonical `cards.content_id` values with deterministic identities and immutable version-1 `card_versions.status = 'needs_review'`; exactly six pending checks exist per candidate and repository evidence is not forged as a database-user attestation; enabled Admin reads derive actor identity only from the canonical Passkey session, authorize only through `admin_role_assignments`, return `no-store`, and strictly validate output; check and final-decision mutations require trusted origin, CSRF, recent authentication, target locking, idempotency and atomic audit attribution; final approval remains impossible until all six checks pass and never publishes; a dedicated default-off runtime boundary returns 404 without reading review data when disabled; UI state is server-truthful when enabled and never treats local preview state as persisted; candidate rows remain invisible to all learner paths; no migration execution, deployment or activation is included.

The first draft PR #251 exposed two CI blockers (lint and generic-secret false positives) plus an
incorrect MD5 implementation behind the runtime's uuid5 label. The clean replacement merged in PR
#252 at `a2a75e9`: it removes scanner-triggering test/comment syntax without an allowlist or bypass, uses RFC
uuid5 SHA-1 for future runtime check keys, resets all six attestations when a version is returned for
revision, maps cross-target idempotency collisions to conflict and clears stale client keys after
conflicts. Migration 0017 still ingests the same 35 committed drafts with six pending checks each and
no decision/reviewer/release values. Learner resolution, schedule bootstrap, publication, migration
execution and runtime/deployment state remain unchanged. Evidence is in
`.ai/worker-reports/LB-DS-049.md`; independent reviews passed and all seven final-head checks were green.

## LB-DS-048

- Status: accepted
- Executor: high-reasoning Web/API identity worker (M3-A1)
- Base: `origin/main` at `5d7a71720522611e03e8e2cef7a9b16b2a16b4df` (M3-A1 scope-coordination merge)
- Head commit: `f8563bdb4d42de8995eaef4d96f5f83b62f5d4d4` (final PR head)
- Draft PR: #248 (merged) — https://github.com/bahramghorbani/learnbox/pull/248
- Merge commit: `b580d599c2a2b90c5fb505b8c54245e3f582cf5c`
- Branch: `feature/m3-web-masked-identity`
- Worktree: `/Volumes/LearnBox-Dev/LearnBox-final/lb-m3-web-masked-identity`
- Risk: security-and-privacy-sensitive-authenticated-identity-read
- Specification: `docs/design/M3_PROFILE_SETTINGS_CONTRACT.md` §§4-5, 6, 9-10 (M3-A1 only); `docs/product-decisions/PDR-007-WEB-MASKED-IDENTITY-READ.md`
- Allowed paths: `apps/api/src/profile/learner-profile.service.ts`; `apps/api/src/profile/postgres-learner-profile.repository.ts`; `apps/api/test/learner-profile.service.test.ts`; `apps/api/test/postgres-learner-profile.repository.test.ts`; `apps/website/app/api/learner/profile/route.ts`; `apps/website/lib/learner-profile-web-http.ts`; `apps/website/lib/learner-profile-web-runtime.ts`; `apps/website/lib/learner-profile-web-client.ts`; `apps/website/app/LearnerHome.tsx`; `apps/website/app/components/ProfileScreen.tsx`; `apps/website/app/globals.css`; `apps/website/test/learner-profile-web-http.test.ts`; `apps/website/test/learner-profile-web-route.test.ts`; `apps/website/test/learner-profile-web-client.test.ts`; `apps/website/test/learner-profile-settings.test.tsx`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-048.md`; `CURRENT_WORK.md`; `PROJECT_STATE.md`; `docs/design/DESIGN_STATUS.md`; `docs/PRODUCT_STATUS.md`
- Required checks: strict RED/GREEN API repository/service, HTTP boundary, route, client and Profile state tests; API build/typecheck and focused tests; full website tests, typecheck and production build; Prettier; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; `git diff --check`; responsive RTL/accessibility review; independent high-reasoning security/product review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none; implementation merged in PR #248 at `b580d599c2a2b90c5fb505b8c54245e3f582cf5c`
- Must not touch: Android/mobile/iOS; database migrations or schema; raw phone serialization; first-name/display-name/avatar presentation; auth, OTP, session or cookie behavior; sign out; account deletion; account-scoped local storage; review-sync activation; server preference sync; reminders; purchases/packs; analytics; providers/secrets; deployment; Preview/Production flags or activation; landing; Admin; Bobo assets
- Acceptance: an authenticated Web-only `GET /api/learner/profile` derives canonical `users.id` solely from the existing signed HttpOnly learner cookie; reads the matching `users` row; returns only a strictly validated server-masked Iranian phone value with `cache-control: no-store`; never returns raw phone, first name, internal IDs or session data; dedicated runtime config defaults off and fails closed; invalid/expired session, missing learner, malformed data, offline and server failure expose no identity; Web Profile keeps local goal/pending facts usable through identity loading/error/offline states and offers bounded retry; no auth redesign, migration, Android path, deployment or activation is included.

## LB-DS-042

- Status: accepted
- Executor: Hermes web implementation worker (M3 Web P1)
- Base: `origin/main` at `0f4feb71dc01b878519cae58765284a6028b5daf` (LB-DS-041 post-merge reconciliation)
- Head commit: `7b58ff2` (Profile/Settings implementation and review hardening)
- Draft PR: #238 (merged) — https://github.com/bahramghorbani/learnbox/pull/238
- Merge commit: `3f6db8ffc81c07afb5c576ce0469e8746a13110a`
- Branch: `feature/m3-web-profile-settings`
- Risk: learner-web-ui-and-device-local-state
- Specification: `docs/design/M3_PROFILE_SETTINGS_CONTRACT.md` §§3-6, 8, 10 (M3-P1 only); `docs/product-decisions/PDR-006-PROFILE-SETTINGS-ALPHA-POLICIES.md`
- Allowed paths: `apps/website/app/LearnerHome.tsx`; `apps/website/app/components/LearnerNav.tsx`; `apps/website/app/components/ProgressScreen.tsx`; `apps/website/app/components/ProfileScreen.tsx`; `apps/website/app/components/SettingsScreen.tsx`; `apps/website/app/globals.css`; `apps/website/test/learner-profile-settings.test.tsx`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-042.md`; `CURRENT_WORK.md`; `docs/design/DESIGN_STATUS.md`; `docs/PRODUCT_STATUS.md`
- Required checks: focused Web Profile/Settings test; full website test suite; website typecheck/build; Prettier; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; `git diff --check`; responsive RTL/accessibility screenshot review; independent code/product review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none
- Must not touch: sign out; account deletion; profile/server APIs; auth/session; review-sync activation; sound preference persistence (M3-S1); reminders; purchases/packs; provider/config; flags; deployment; Production; landing; Admin; Bobo assets
- Acceptance: Web exposes Profile as the fourth persistent destination; Profile and child Settings show only real device-local goal/pending facts and truthful informational rows; no sign-out/deletion/fake account/commerce/reminder state; all relevant loading/offline/error/keyboard/focus/RTL/responsive states are tested and independently reviewed.
- Note: the shared bottom `LearnerNav` is one component rendered on Today, Words, Progress and Profile, so `ProgressScreen.tsx` is included in the allowed paths for a single type-only widening of its `onNavigate` prop to the shared `LearnerDestination` union (no behavior change).

Implementation and review hardening were accepted and merged in PR #238 at `3f6db8f`. Focused Web
tests pass 16/16 and the full website suite passes 245/245; typecheck, production build, full Flutter
203/203, Flutter analyze, formatting, governance validators and all seven GitHub checks passed after
integrating Android PR #237. No activation, deployment, Production or server-boundary change was included.

## LB-DS-043

- Status: accepted
- Executor: Android implementation worker
- Base: `origin/main` at `0f4feb71dc01b878519cae58765284a6028b5daf`
- Branch: `feature/m3-android-profile-settings`
- Worktree: `/Volumes/LearnBox-Dev/LearnBox-final/lb-m3-android-profile-settings`
- Head commit: `ebbe8b15fa110cd9d5b4c548e235a1fa51b06da9` (stable implementation commit; review-test and status hardening follow on the same branch)
- Draft PR: #237 (merged) — https://github.com/bahramghorbani/learnbox/pull/237
- Merge commit: `6c6f4b6cd89ed7c4d668c75925c1e1145e2f6156`
- Risk: learner-android-ui-and-device-local-state
- Specification: `docs/design/M3_PROFILE_SETTINGS_CONTRACT.md` §§3-6, 8, 10 (M3-P1 only); `docs/product-decisions/PDR-006-PROFILE-SETTINGS-ALPHA-POLICIES.md`
- Allowed paths: `apps/mobile/lib/features/review/learner_home_shell.dart`; `apps/mobile/lib/features/review/profile_screen.dart`; `apps/mobile/lib/features/review/settings_screen.dart`; `apps/mobile/lib/ui/learner_bottom_navigation.dart`; `apps/mobile/test/learner_bottom_navigation_test.dart`; `apps/mobile/test/learner_profile_settings_test.dart`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-043.md`; `CURRENT_WORK.md`; `docs/design/DESIGN_STATUS.md`; `docs/PRODUCT_STATUS.md`
- Required checks: focused Flutter Profile/Settings/navigation widget tests; full Flutter tests; Flutter analyze; debug APK build; format check; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; `git diff --check`; Android emulator RTL/accessibility screenshot review; independent code/product review
- Simulator required: yes
- Draft PR required: yes
- Merge allowed: yes
- Blocked on: none
- Must not touch: sign out; account deletion; profile/server APIs; auth/session; review-sync activation; sound preference persistence (M3-S1); reminders; purchases/packs; provider/config; flags; deployment; Production; landing; Admin; Bobo assets
- Acceptance: Android exposes Profile as the fourth persistent destination; Profile and child Settings show only real device-local pending facts and truthful informational rows; no sign-out/deletion/fake account/commerce/reminder state; navigation/focus/back/RTL/accessibility and target-device layout are verified without activating dormant native auth.

Implementation was accepted and merged in PR #237 at `6c6f4b6` from
`feature/m3-android-profile-settings`. Profile is the fourth persistent destination after Today,
Words and Progress (PDR-006). Profile shows the neutral `حساب LearnBox` account label and the real
device-local pending review count (zero, positive and failed-read/retry states, complete Persian
phrases). Settings is a child surface opened from Profile with approved informational rows only
(text size follows the device; language فارسی); no preference is persisted or toggled. No goal row
is shown because Android has no device-local goal store. No sign-out, deletion, identity/avatar,
phone, purchase, reminder or sync state is fabricated. Focused widget tests pass 11/11; the full
Flutter suite passes 203/203; `flutter analyze`, `dart format`, the debug APK build, `git diff
--check` and the queue/documentation/continuity/dashboard validators pass. Emulator RTL visual
evidence is recorded in the report. No flag, auth/session, API, migration, deployment, Production,
commerce or Bobo change is included; native auth remains dormant and untouched. Independent review
returned PASS with no blocker; review hardening covers loading, retry recovery and initial child focus.

## LB-DS-041

- Status: accepted
- Executor: supervisor (M3 Profile/Settings design contract)
- Base: `origin/main` at `e074ccfaa9b078609a9942398a79d37c5e79261c`
- Branch: `design/m3-profile-settings-contract`
- Risk: product-and-privacy-sensitive-design-only
- Specification: `docs/design/D1_LEARNER_UI_KIT.md` §9; `docs/design/INFORMATION_ARCHITECTURE.md`; `docs/product/PRD.md`; `docs/PRODUCT_STATUS.md`
- Allowed paths: `docs/design/M3_PROFILE_SETTINGS_CONTRACT.md`; `docs/design/DESIGN_STATUS.md`; `docs/product-decisions/PDR-006-PROFILE-SETTINGS-ALPHA-POLICIES.md`; `CURRENT_WORK.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-041.md`
- Required checks: Markdown/Prettier; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; `git diff --check`; independent product/accessibility review
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Produce a decision-ready, design-only Profile and Settings interaction contract before any new M3
surface implementation. Resolve the existing navigation contradiction as an explicit owner decision;
define truthful local/server data boundaries, complete states, accessibility, safe preference scope
and the cross-account pending-data blocker for sign out. No product code, API, auth/session change,
database, migration, notification provider, payment, deployment, publication or Production change.
Merging the proposal must not claim owner approval or authorize implementation.

## LB-DS-040

- Status: accepted
- Executor: supervisor
- Lane: O
- Base: `origin/main` at `a8354a58ebeb5eac3a3a6c2364dbcb3d81f70c6c`
- Branch: `docs/learner-auth-preview-revalidation`
- Worktree: `/Volumes/LearnBox-Dev/LearnBox-final/lb-learner-auth-preview-revalidation`
- Head commit: `3c6fe9d0f6675d99dc21fb2fcc6ee517a565f6de`
- Merge commit: `26525dad294a743ce42d48e0c28edbb3d445338b` (PR #233)
- Scope: record the bounded protected Preview validation of the real learner-facing OTP login flow, including authenticated post-login onboarding evidence and full rollback/removal.
- Allowed paths: `docs/operations/OTP_PROVIDER_ACTIVATION.md`, `.ai/WORK_QUEUE.md`, `CURRENT_WORK.md`, `.ai/worker-reports/LB-DS-040.md`
- Forbidden paths: runtime code; package manifests; database migrations; deployment configuration; unrelated docs
- Risk: medium — security-sensitive operational evidence, with no runtime mutation in this branch
- Specification: `docs/operations/OTP_PROVIDER_ACTIVATION.md`
- TDD required: no (documentation-only operational evidence)
- Simulator required: no
- Draft PR required: no
- Merge allowed: yes
- Required checks: `pnpm exec prettier --check .ai/WORK_QUEUE.md .ai/worker-reports/LB-DS-040.md CURRENT_WORK.md docs/operations/OTP_PROVIDER_ACTIVATION.md`; `pnpm verify:ai-worker-queue`; `pnpm verify:documentation-governance`; `pnpm verify:ai-continuity`; `pnpm test:dashboard`; `git diff --check`
- Review method: focused review of the bounded flag changes, authenticated browser outcome, SSO posture, rollback deployment, and removal of the temporarily enabled deployment; no phone number, OTP, session token, or secret value may enter evidence.
- Acceptance contract: learner OTP request and verification reach onboarding in the SSO-protected Preview; `NEXT_PUBLIC_LEARNBOX_OTP_UI_ENABLED` and `SMS_IR_ENABLED` return to `false`; the rollback deployment is Ready and still SSO-protected; the enabled deployment is removed and verified absent; Production, `WEB_LEARNER_STATE_ENABLED`, mobile auth, and review sync remain unchanged.
- Independent reviewer: required — Security Review Agent (isolated context; final evidence/rollback review)
- Evidence destination: `.ai/worker-reports/LB-DS-040.md`
- Dependencies: merged LB-DS-039 OTP provider revalidation; owner-operated phone/OTP entry; no dependency on device-debug access because this task validates the learner Web flow.
- Follow-up: authenticated learner shell is now verified in bounded Preview; persistent server-backed learner-state activation still depends on canonical starter-catalog publication approval and a separate guarded rollout.

## LB-DS-039

- Status: accepted
- Executor: supervisor (protected Preview OTP revalidation)
- Base: `origin/main` at `514ab09919307756dda576fa83c91e5ac0d7d9e5`
- Branch: `docs/otp-preview-revalidation`
- Head commit: `16668542514cec845c9ef7bb1979e373a96ca59f`; merge commit: `a7f2185043e8e95193d56a449770d032e6245a07` (PR #231)
- Risk: protected-preview-operations-security
- Specification: `docs/operations/OTP_PROVIDER_ACTIVATION.md`; `docs/superpowers/specs/2026-08-08-owner-otp-preview-test-design.md`
- Allowed paths: `docs/operations/OTP_PROVIDER_ACTIVATION.md`; `CURRENT_WORK.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-039.md`
- Required checks: queue/documentation/continuity/dashboard validators; format; `git diff --check`; live Preview protection and fail-closed rollback probes
- Simulator required: no
- Draft PR required: no
- Merge allowed: yes

Revalidate the existing owner-only SMS.ir request/verification flow in Vercel Preview without exposing personal data or secret values. Enable only `LEARNBOX_OTP_TEST_UI_ENABLED` and `SMS_IR_ENABLED` for the bounded test, retain Vercel Authentication, accept only the owner's generic outcome, then immediately return both flags to `false`, redeploy, and verify the protected route returns authenticated `404`. Production, public learner auth, Web learner state, native auth, review sync, private media, analytics and content publication remain unchanged.

## LB-DS-038

- Status: accepted
- Executor: supervisor (Learner Web Progress local-data truthfulness)
- Base: `origin/main` at `b46867c57daf2d4657b2573411c50f015fc4d221`
- Branch: `fix/web-progress-local-truth`
- Head commit: `93bf1de970c18a1b0b696ed450d72231bda76e56`; merge commit: `506b334098cebc71e15537c6758882b8fe52527a` (PR #229)
- Risk: routine-web-ui-truth-accessibility
- Specification: `docs/design/D1_LEARNER_UI_KIT.md` §8; `docs/PRODUCT_STATUS.md`
- Allowed paths: `apps/website/app/LearnerHome.tsx`; `apps/website/app/components/ProgressScreen.tsx`; `apps/website/test/screens.test.tsx`; `apps/website/test/learner-core-flows.test.tsx`; `CURRENT_WORK.md`; `docs/PRODUCT_STATUS.md`; `docs/design/DESIGN_STATUS.md`; `docs/design/UI_QA.md`; `.ai/WORK_QUEUE.md`; `.ai/worker-reports/LB-DS-038.md`
- Required checks: focused/full Website tests; Website typecheck/build; format; queue/documentation/continuity/dashboard validators; `git diff --check`; browser RTL/responsive/large-text smoke
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Label every current Progress figure as device-local, expose the existing unacknowledged review-event count without claiming server acknowledgement, and state that server weekly history is not active. Preserve the calm empty state and hide the pending notice at zero. No API, route, auth, sync flag/client composition, schema, migration, seed, content, payment, deployment, publication or Production change.

Accepted and merged in PR #229 at `506b334`. Focused Progress/core-flow tests pass 18/18; full Website tests pass 229/229; Website typecheck and production build pass. Browser smoke confirms the empty Progress state at desktop and 390×844 with 200% root text scaling, RTL and no horizontal overflow. All seven GitHub checks passed at final head `93bf1de`, and an independent DeepSeek V4 Flash review returned PASS with no blocking findings. No server history, acknowledgement, sync activation or Production state is claimed.

| ID   | Workstream                         | Worker role                | Allowed scope                                                 | Depends on                 | Parallel rule                                                                                |
| ---- | ---------------------------------- | -------------------------- | ------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------- |
| D0   | Visual language and token contract | W1 + design-capable worker | `docs/design/**`, shared visual token docs, design evidence   | M0                         | Can run alongside M1 contract audit; no overlapping implementation paths                     |
| D1   | Learner UI kit and state boards    | design-capable worker + W8 | `docs/design/**`, UI acceptance/spec artifacts                | D0                         | Can run alongside backend contract audit; implementation waits for affected surface approval |
| M1-A | Online learning contract audit     | W1 + W6                    | API/domain/schema docs and tests only                         | M0                         | Can overlap D0/D1; no mobile/Web surface edits                                               |
| M1-B | Web learning core                  | W2                         | learner Web components/routes/tests                           | M1-A + relevant D1 surface | Must not edit API, mobile, Admin or design token paths                                       |
| M1-C | Mobile learning core               | W3                         | Flutter learner screens/tests/assets                          | M1-A + relevant D1 surface | Must not edit Web, API or Admin paths                                                        |
| M1-D | Sync and persistence               | W6                         | API, persistence, migrations, sync tests                      | M1-A                       | Serial for migrations/auth; separate worktree required                                       |
| M1-Q | Independent product QA             | W8                         | QA evidence, screenshots, accessibility and acceptance review | D1 + M1 deliverables       | Cannot approve its own implementation                                                        |

### Start conditions

- [x] D0 contract is reviewed and linked from `docs/design/DESIGN_STATUS.md`.
- [x] D1 surface/state boards exist for learner screens entering implementation.
- [x] M1-A records API/domain contracts and conflict/idempotency rules.
- [x] M1-B Web and M1-C Mobile have separate worktrees and disjoint allowed paths.
- [x] M1-Q independent QA evidence is complete (`.ai/qa-reports/M1-Q-INDEPENDENT-QA.md`).
- [x] Safety boundary remains: no production, payment, provider credential, real OTP or server activation is implied by this queue.

The historical LB-DS and NI records below remain for traceability. They are not authorization to duplicate or reopen completed work.

## LB-DS-STARTER-CATALOG-35

- Status: accepted
- Executor: subagent (starter catalog slice, ADR 0016)
- Base: main at `d20b46a` plus branch commits `0fcdcaf` and `94cb729` (35-word free starter target)
- Branch: feature/starter-catalog-35
- Risk: routine-content-catalog-boundary
- Specification: ADR 0013 (start-a1-* ids are canonical `cards.content_id`; approved/published `card_versions` required before resolution); ADR 0016 (35-word catalog slice and fail-closed seed gate); PDR-004; docs/content/START_A1_EDITORIAL_REVIEW_PACKET.md
- Allowed paths: content/packs/learnbox-start/**; apps/api/src/catalog/**; apps/api/test/start-catalog-seed-gate.test.ts; docs/architecture/ADR/0016-starter-catalog-35-seed-gate.md; docs/PRODUCT_STATUS.md; CURRENT_WORK.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-STARTER-CATALOG-35.md
- Required checks: focused API seed-gate tests; API typecheck; node scripts/validate-migrations.mjs; pnpm verify:ai-worker-queue; pnpm verify:documentation-governance; pnpm verify:ai-continuity; pnpm verify:start-drafts; pnpm verify:review-gates; pnpm verify:linguistic-approval; pnpm format:check; git diff --check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: no

Bounded, additive, fail-closed Starter Catalog slice for the 35-word target (ADR 0016). Adds a
reusable seed gate that can only report a catalog as seedable when every target item exists and
is release-approved, plus a derived, SHA-256-anchored catalog snapshot recording the exact
limitation: 20 of 35 target items drafted, 20 linguistically reviewed (German + Persian only),
0 release-approved, seed blocked. No migration, DB seed, approval, publication, media
attestation, price, flag or production activation. DB seeding stays blocked by ADR 0013 until
the missing 15 reviewed drafts and approved/published card versions exist. Report:
`.ai/worker-reports/LB-DS-STARTER-CATALOG-35.md`.

Accepted and merged through PR #193 at merge commit `73adc02` on 2026-09-04. The merged branch
was `feature/starter-catalog-35-clean`; its snapshot, seed gate, tests and ADR 0016 are
byte-identical to the recorded head `6d5dcb5` artifacts, and the record's `Merge allowed: no`
field reflected the original slice instruction, not a blocker on this later reviewed merge.
The derived snapshot still records the exact fail-closed limitation: target 35, drafted 20,
linguistically reviewed 20 (German + Persian only), release-approved 0, `seedable: false`,
15 target drafts missing. No migration, DB seed, approval or publication was merged; DB
seeding stays blocked by ADR 0013 until the missing 15 reviewed drafts and approved/published
card versions exist. Do not reopen or duplicate this task.

## LB-DS-STARTER-DRAFTS-15

- Status: accepted
- Executor: subagent (starter catalog 15 pending drafts, ADR 0016)
- Base: main at `f63538c` (PR #199 merged)
- Branch: content/starter-drafts-15
- Merge commit: `2aa5931` (PR #200 merged 2026-09-04)
- Risk: routine-content-catalog-boundary
- Specification: ADR 0013 (start-a1-* ids are canonical `cards.content_id`; approved/published `card_versions` required before resolution); ADR 0016 (35-word catalog slice and fail-closed seed gate); docs/content/START_A1_EDITORIAL_REVIEW_PACKET.md
- Allowed paths: content/packs/learnbox-start/vocabulary/start-a1-catalog-35-pending-drafts.json; content/packs/learnbox-start/validation/start-a1-catalog-35-pending-candidates.json; content/packs/learnbox-start/validation/start-a1-catalog-35-pending-provenance-ledger.json; content/packs/learnbox-start/validation/start-a1-35-catalog-slice.json; apps/api/test/start-catalog-seed-gate.test.ts; CURRENT_WORK.md; .ai/worker-reports/LB-DS-STARTER-DRAFTS-15.md
- Required checks: focused seed-gate vitest (RED then 10/10 GREEN); content-factory batch validation 13/13; Start Pack validators (verify:start-slice/start-drafts/linguistic-approval/source-scope/start-provenance-ledger/start-candidate-qa/media-handoff/start-attachment-draft/start-v2-image-attachment-draft/start-private-media-attestation/start-v2-images-private-media-attestation/private-media-delivery/website-start-slice/start-local-media-preview/start-pack-v2-contract); test:mobile-start-content; JSON structural sanity; git diff --check; prettier check on changed files
- Simulator required: no
- Draft PR required: no
- Merge allowed: yes

Accepted and merged through PR #200 at merge commit `2aa5931` on 2026-09-04. The record was
handed off as a local review-requested branch (report `.ai/worker-reports/LB-DS-STARTER-DRAFTS-15.md`:
branch `content/starter-drafts-15`, head `8010de7b`); the branch was then merged through PR #200.
Adds 15 Goethe-evidenced pending Start A1 drafts (Fenster, Zimmer, Uhr, Milch, Kaffee, Ei, Tee,
Stadt, Supermarkt, gehen, essen, trinken, groß, kalt, neu; status `needs_review`, `media: []`,
every review dimension pending) as a dedicated batch consumed only by the catalog-35 gate and
snapshot, with candidate-intake and provenance-ledger records; the seed-gate test expectations were
updated to the 35-draft union. The derived snapshot now records 35/35 drafted, 20 linguistically
reviewed, 0 release-approved, `seedable: false`, `publicationBlocked: true`; no DB seed, migration,
approval, media, auth or publication was merged. The 15 pending drafts still need product-owner
linguistic review and all remaining review dimensions before any ADR 0013 seed of
`cards`/`card_versions`. Do not reopen or duplicate this task.

## LB-DS-025

- Status: accepted
- Executor: subagent (W6, server persistence)
- Base: main at `0057419` (PR #171 merged)
- Branch: worker/m1d-event-cursor
- Merge commit: `caa3a39` (PR #172 merged 2026-08-31)
- Risk: routine-offline-sync-persistence-boundary
- Specification: docs/architecture/ADR/0014-push-reconciliation-cursor-policy.md; docs/architecture/M1D_SYNC_PERSISTENCE_SLICE1.md (appendix Slice 1b/1c)
- Allowed paths: database/migrations/0015_event_reconciliation_cursor.sql; apps/api/src/reviews/postgres-review-event.store.ts; apps/api/test/postgres-review-event.store.test.ts; apps/api/test/event-reconciliation-cursor-migration.test.ts; CURRENT_WORK.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-025.md
- Required checks: focused API review-event store + migration tests; full API tests; API typecheck; pnpm check; node scripts/validate-migrations.mjs; pnpm format:check; pnpm verify:ai-worker-queue; pnpm verify:documentation-governance; pnpm verify:ai-continuity; git diff --check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Accepted and merged through PR #172 at merge commit `caa3a39` on 2026-08-31.
Per-event cursor binding only (ADR 0014). Additive migration 0015 adds nullable
`review_events.reconciliation_cursor BIGINT` with a non-negative check and an
index on `(user_id, reconciliation_cursor)` for learner+cursor reads; legacy
rows are NOT backfilled (NULL means "applied before 0015"). After the atomic
cursor advance, `PostgresReviewEventStore.writeAtomically` records the
returned cursor on the newly claimed event in the same transaction and returns
that exact event cursor. Idempotent replay returns the cursor stored on that
event (`COALESCE(e.reconciliation_cursor, 0)`, never the current learner
cursor); conflicts/retries/missing-schedule never bump the cursor and never
rebind the event. No route, flag, auth, mobile or request-shape change;
sync stays dormant. Sending the stored cursor in a request and route/client
flag enablement remain separate serial, review-gated M1-D queue tasks.
Do not reopen or duplicate this task.

## LB-DS-024

- Status: accepted
- Executor: subagent (W6, server read-side)
- Base: main at `246779d` (PR #170 merged)
- Branch: worker/m1d-cursor-read
- Merge commit: `0057419` (PR #171 merged 2026-08-31)
- Risk: routine-offline-sync-read-boundary
- Specification: docs/architecture/ADR/0014-push-reconciliation-cursor-policy.md; docs/architecture/M1D_SYNC_PERSISTENCE_SLICE1.md (appendix Slice 1b/1c)
- Allowed paths: apps/api/src/learner-state/**; apps/api/test/learner-state*.test.ts; apps/api/test/postgres-learner-state.repository.test.ts; apps/website/lib/learner-state-web-http.ts; apps/website/lib/learner-state-web-client.ts; apps/website/test/learner-state-web-http.test.ts; apps/website/test/learner-state-web-client.test.ts; apps/website/test/learner-today-server-states.test.tsx; CURRENT_WORK.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-024.md
- Required checks: focused API learner-state tests; focused Website learner-state tests; API/Website typecheck; pnpm check; node scripts/validate-migrations.mjs; pnpm format:check; git diff --check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Accepted and merged through PR #171 at merge commit `0057419` on 2026-08-31.
Read-side reconciliation cursor exposure only (ADR 0014). `LearnerStateSnapshot`
gains the authoritative per-learner `reconciliationCursor` decimal string;
`LearnerStateRepository.readReconciliationCursor` reads
`learner_reconciliation_cursors` via a parameterized `$1` user-scoped query with
`cursor::text`, defaulting to `'0'` when no row exists; the snapshot is
serialized in both the API Bearer route and the Web cookie route
(`GET /api/learner/state`), and the Web client strictly parses the cursor as a
non-negative decimal string (never a JS number). No request sends a cursor, no
network sync is activated, flags/defaults are untouched, and mobile/auth/
main.dart/migrations/seed/production are not modified. Sending the stored
cursor in a request and route/client flag enablement remain separate serial,
review-gated M1-D queue tasks. Do not reopen or duplicate this task.

## LB-DS-023

- Status: accepted
- Executor: mobile-worker (W3)
- Base: main at `9ff7c99` (PR #169, server-core reconciliation cursor merged)
- Branch: worker/m1d-client-cursor-slice
- Merge commit: `246779d` (PR #170 merged 2026-08-30)
- Risk: routine-offline-mobile-sync-boundary
- Specification: docs/architecture/ADR/0014-push-reconciliation-cursor-policy.md; docs/architecture/M1D_SYNC_PERSISTENCE_SLICE1.md (appendix Slice 1c)
- Allowed paths: apps/mobile/lib/features/sync/**; apps/mobile/test/** sync-related tests; docs/architecture/M1D_SYNC_PERSISTENCE_SLICE1.md; CURRENT_WORK.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-023.md
- Required checks: flutter pub get (offline if possible); dart format --output=none --set-exit-if-changed; flutter analyze; focused sync tests; flutter test; git diff --check
- Simulator required: no
- Draft PR required: no
- Merge allowed: yes

Accepted and merged through PR #170 at merge commit `246779d` on
2026-08-30. No request cursor or network sync activation: this record closes
the stale `review_requested` state truthfully from live GitHub evidence;
no code, test, schema, flag or product behavior was modified.

Client-side cursor capture/persistence for the existing dormant foreground sync
boundary (ADR 0014). `ReviewUploadResponse` gains an optional decimal-string
`reconciliationCursor`; `HttpReviewSyncTransport` strictly parses the existing
single-key `{ "outcomes": [...] }` response (acknowledged outcomes must carry a
non-empty exact `clientEventId` and a valid non-negative decimal-string cursor;
malformed acknowledged cursor or response is retryable with no acknowledgements;
non-acknowledged outcomes stay non-acknowledged; request keeps exactly one
`items` key and sends no cursor). New injected `ReconciliationCursorStore` seam
(fail-closed invalid stored cursor; write only after exact acknowledgement
validation and successful queue acknowledgement). `ReviewSyncCoordinator` reads
the prior cursor, persists the response cursor only after exact ack validation
and a successful queue acknowledge; a cursor alone never removes queue entries;
no-ack means no cursor write; in-flight serialization unchanged.
`ReviewSyncResult.Synchronized` carries the persisted cursor (decimal string,
null when absent) and never claims server sync beyond exact acknowledgements.
Cursor write failure returns retryable failure and never reports Synchronized;
queue acknowledgement is durable first, so no acknowledged event is lost
(documented and tested). No API/server/schema/route/auth/main.dart/UI/flag
change; production sync remains disabled and no request carries a cursor yet.
Do not reopen or duplicate this task.

## LB-DS-022

- Status: accepted
- Executor: web-worker (W2)
- Base: main at `5616d0d` (PR #162 merged; cookie subject = canonical users.id)
- Branch: worker/m1b-web-learner-state-read (removed after merge)
- Merge commit: `73cdb62` (PR #163 merged 2026-08-30)
- Fix head: branch head after review-finding fixes
- Risk: security-sensitive-web-learner-session-boundary
- Specification: docs/architecture/ADR/0012-web-learner-state-server-wiring.md; docs/architecture/M1_ONLINE_LEARNING_CONTRACT.md §9/§12
- Allowed paths: apps/website/app/api/learner/state/route.ts; apps/website/lib/learner-state-web-http.ts; apps/website/lib/learner-state-web-runtime.ts; apps/website/lib/learner-state-web-client.ts; apps/website/app/components/TodayScreen.tsx; apps/website/app/LearnerHome.tsx; apps/website/app/learner-sync-state.ts; apps/website/test/learner-state-web-route.test.ts; apps/website/test/learner-state-web-http.test.ts; apps/website/test/learner-state-web-client.test.ts; apps/website/test/learner-today-server-states.test.tsx; apps/website/README-M1B-WEB-SLICE1.md; .env.example; docs/architecture/ADR/0012-web-learner-state-server-wiring.md; docs/PRODUCT_STATUS.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-022.md; CURRENT_WORK.md
- Required checks: focused website learner-state tests; full website tests; website typecheck; website build; pnpm check; pnpm build; node scripts/validate-migrations.mjs; git diff --check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Accepted and merged through PR #163 at merge commit `73cdb62` on 2026-08-30. ADR 0012
Web learner-state read implemented: `GET /api/learner/state` Next.js route reusing the
existing API `LearnerStateService`/`PostgresLearnerStateRepository` via the `api/dist`
mount pattern and verified-TLS pool; identity only from the signed Web learner cookie
(`readLearnerSession`, subject = canonical `users.id`); fail-closed 503 `serverUnavailable`
unless `WEB_LEARNER_STATE_ENABLED=true` plus complete `DATABASE_URL` and
`LEARNBOX_SESSION_SECRET`; 401 `invalidToken` on cookie miss/invalid; 400 `validation` on
non-GET or insecure transport; all responses `no-store`. Today fetches the route only in
`server-otp` mode after authentication, treats the snapshot as server-backed only after a
successful fetch/parse, keeps the local pending-sync chip and truthful loading/error/offline
fallbacks, and never claims server acknowledgement. No Start Pack ↔ canonical `contentId`
join was invented; server `contentId` is authoritative and the local review path is unchanged.
No migrations, schema, seed, catalog, mobile, API source contract, payment, deployment,
secret, OTP delivery, push reconciliation or auth activation work was merged.
Remaining: Start Pack ↔ canonical `contentId` contract is recorded in ADR 0013;
seed/catalog implementation and release remain separate owner/review-gated tasks;
push-reconciliation cursor/watermark remains blocked pending policy
approval; independent acceptance/visual/accessibility QA of the merged server-wired slice
remains pending. Do not reopen or duplicate this task.

## LB-DS-020

- Status: accepted
- Executor: high-reasoning-worker
- Base: main at `8667cab`
- Merge commit: `4eca7dd` (PR #142 merged)
- Branch: worker/lb-ds-020-preview-auth-runtime
- Risk: security-sensitive-mobile-auth-runtime
- Specification: docs/superpowers/specs/2026-08-25-native-preview-auth-verification-design.md; docs/superpowers/specs/2026-08-22-native-identity-authenticated-transport-design.md
- Allowed paths: apps/mobile/lib/main.dart; apps/mobile/lib/features/identity/mobile_preview_auth_runtime.dart; apps/mobile/lib/features/identity/mobile_auth_http_transport.dart; apps/mobile/lib/features/identity/mobile_installation_id_store.dart; apps/mobile/lib/features/identity/secure_mobile_session_store.dart; apps/mobile/test/mobile_preview_auth_runtime_test.dart; apps/mobile/test/mobile_auth_http_transport_test.dart; apps/mobile/test/mobile_installation_id_store_test.dart; apps/mobile/README.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-020.md; CURRENT_WORK.md
- Required checks: focused tests; full Flutter tests; Flutter analyze; debug APK; pnpm check; pnpm build; migration validation; diff check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Implement only fail-closed runtime composition for the owner-controlled native Preview verification. Production/default builds must remain unchanged; no review sync, background work, analytics, Production origin, secret or provider credential may reach the client. Use exact compile-time Preview origin validation, HTTPS-only injected transport, secure installation ID and existing secure session store. The Preview server flags remain unchanged until a separately verified build is ready. Start with failing tests and stop at Draft PR for review.

## LB-DS-019

- Status: accepted
- Executor: high-reasoning-worker
- Base: main at `8ff6384` (LB-DS-018 merged and registry clean)
- Merge commit: `1a96e61` (PR #140 merged)
- Branch: worker/lb-ds-019-dormant-auth-composition
- Risk: security-sensitive-mobile-composition
- Specification: docs/superpowers/specs/2026-08-26-native-auth-ui-design-brief.md; apps/mobile/lib/features/identity/mobile_auth_config.dart
- Allowed paths: apps/mobile/lib/app.dart; apps/mobile/lib/main.dart; apps/mobile/lib/features/identity/mobile_auth_config.dart; apps/mobile/lib/features/identity/mobile_auth_screen.dart; apps/mobile/test/mobile_auth_composition_test.dart; apps/mobile/test/mobile_auth_screen_test.dart; apps/mobile/README.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-019.md; CURRENT_WORK.md
- Required checks: dart format --output=none --set-exit-if-changed; cd apps/mobile && flutter analyze; cd apps/mobile && flutter test test/mobile_auth_composition_test.dart test/mobile_auth_screen_test.dart; cd apps/mobile && flutter test; cd apps/mobile && flutter build apk --debug; pnpm check; pnpm build; node scripts/validate-migrations.mjs; git diff --check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Implement only dormant composition of the already-reviewed native auth UI. The default `MobileAuthConfig.defaults()` must remain auth-disabled, signed-out, and review-sync-disabled. Inject an optional auth surface/builder without creating a provider, endpoint, secret, real OTP, background trigger, analytics, sync upload, Preview or Production path. Start with failing composition tests. `main.dart` must remain default-safe and must not activate the surface.

## LB-DS-018

- Status: accepted
- Executor: high-reasoning-worker
- Base: main at `e284169` (NI-008B and registry synchronization merged)
- Merge commit: `60e3046` (PR #137 merged)
- Branch: worker/lb-ds-018-native-auth-ui-clean
- Risk: critical-mobile-ui-ux
- Specification: docs/superpowers/specs/2026-08-26-native-auth-ui-design-brief.md; apps/mobile/lib/features/identity/mobile_auth_client.dart
- Allowed paths: apps/mobile/lib/features/identity/mobile_auth_screen.dart; apps/mobile/test/mobile_auth_screen_test.dart; apps/mobile/README.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-018.md; CURRENT_WORK.md
- Required checks: dart format --output=none --set-exit-if-changed; cd apps/mobile && flutter analyze; cd apps/mobile && flutter test test/mobile_auth_screen_test.dart; cd apps/mobile && flutter test; cd apps/mobile && flutter build apk --debug; pnpm check; pnpm build; node scripts/validate-migrations.mjs; git diff --check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Implement the dormant Persian-first native auth UI surface only: phone entry and OTP entry, injected `MobileAuthClient`, explicit initial/focused/valid/requesting/invalid/expired/rate-limited/offline/server-error/verified/back states, RTL accessibility, LTR isolation for phone/OTP, minimum 44dp controls, keyboard-safe responsive layout and no secret/token display. Start with failing widget tests. Keep `main.dart` and production composition untouched; no direct network, provider, flag, Preview, Production, background, analytics, review-sync or real OTP work. UI must remain unreachable in default builds until a separate composition task.

## LB-DS-017

- Status: accepted
- Executor: high-reasoning design review, followed by the separately accepted LB-DS-018 through LB-DS-020 implementation chain
- Base: main at `d6bacdf`
- Branch: `docs/lb-ds-017-native-auth-ui-brief`
- Merge commit: `fd141cc981459a8ff740faf684f98e1011dd087d` (PR #130 merged)
- Risk: critical-mobile-ui-ux
- Specification: `docs/superpowers/specs/2026-08-26-native-auth-ui-design-brief.md`
- Allowed paths: `docs/superpowers/specs/2026-08-26-native-auth-ui-design-brief.md`; `CURRENT_WORK.md`
- Required checks: `pnpm test:dashboard`; `pnpm verify:ai-worker-queue`; `pnpm verify:ai-continuity`; `pnpm format:check`; `git diff --check`
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes
- Future implementation paths require a new queue record and must not overlap NI-008B identity client work.
- Required design review: web/mobile visual parity, RTL/accessibility, 320/360/412dp responsive behavior, all auth states, default-disabled reachability.
- Blockers: NI-008B merge, explicit UI implementation authorization, and separate approval before `main.dart` composition.

## LB-DS-016

- Status: accepted
- Executor: high-reasoning-worker
- Base: main at `fd141cc` (NI-008B merged through PR #131)
- Branch: worker/lb-ds-016-native-auth-client (removed after merge)
- Risk: security-sensitive-native-auth-client
- Merge commit: `fb30400` (PR #131 merged)
- Specification: docs/superpowers/specs/2026-08-25-native-preview-auth-verification-design.md; docs/superpowers/specs/2026-08-22-native-identity-authenticated-transport-design.md; docs/architecture/ADR/0011-native-mobile-session-and-transport.md
- Allowed paths: apps/mobile/lib/features/identity/mobile_auth_http_client.dart; apps/mobile/lib/features/identity/mobile_auth_client.dart; apps/mobile/test/mobile_auth_http_client_test.dart; apps/mobile/test/mobile_auth_client_test.dart; apps/mobile/README.md; docs/architecture/OFFLINE_SYNC.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-016.md; CURRENT_WORK.md
- Required checks: all passed locally and on GitHub; focused native auth tests `23/23`, full Flutter tests `117`, analyzer, format, pnpm build, migrations and debug APK validation passed.
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Implemented and merged through PR #131. The dormant provider-neutral native auth client provides strict injected request/verify/refresh/revoke transport, typed errors, bounded timeout and injected secure-session persistence. No UI, endpoint activation, real OTP, provider call, secret, deployment, Preview execution, Production, background work or review-sync upload was enabled.

## LB-DS-015

- Status: accepted
- Executor: high-reasoning-worker
- Base: main at `30673a2` (NI-008 design merged through PR #126)
- Branch: docs/activate-lb-ds-015
- Merge commit: `cc0125a` (activation/queue docs PR #127 merged) and `d5b5fa0` (implementation PR #128 merged)
- Risk: security-sensitive-native-host-config
- Specification: docs/superpowers/specs/2026-08-25-native-preview-auth-verification-design.md; docs/architecture/ADR/0011-native-mobile-session-and-transport.md
- Allowed paths: apps/mobile/android/app/src/main/AndroidManifest.xml; apps/mobile/lib/features/identity/mobile_preview_auth_config.dart; apps/mobile/test/android_network_permission_test.dart; apps/mobile/test/mobile_preview_auth_config_test.dart; apps/mobile/README.md; docs/architecture/OFFLINE_SYNC.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-015.md; CURRENT_WORK.md
- Required checks: dart format --output=none --set-exit-if-changed; cd apps/mobile && flutter analyze; cd apps/mobile && flutter test; cd apps/mobile && flutter build apk --debug; pnpm check; pnpm build; node scripts/validate-migrations.mjs; git diff --check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Implement only NI-008A. Add Android INTERNET permission and immutable compile-time Preview origin/verification configuration. Defaults remain signed out/disabled; no endpoint, HTTP client, token/session composition, UI, provider, secret, deployment, Preview request, Production, background work or review-sync upload. Start with a failing test, stop at Draft PR for independent security review, and preserve all unrelated worktrees.

Accepted and merged 2026-08-26: activation/queue docs through PR #127 at merge commit `cc0125a`
(branch `docs/activate-lb-ds-015`), then the dormant NI-008A implementation through PR #128 at
merge commit `d5b5fa0` (branch `worker/lb-ds-015-native-preview-host-config`, head `88e63b2`).
Implementation added only the Android `INTERNET` permission, immutable compile-time
`LEARNBOX_MOBILE_PREVIEW_ORIGIN` / `LEARNBOX_MOBILE_PREVIEW_VERIFY_ENABLED` config seam with
direct config/manifest tests, and mobile/offline-sync docs; defaults stay signed out and disabled
and the config is fail-closed. No endpoint, HTTP client, token/session composition, UI, provider,
secret, deployment, Preview request, Production, background work or review-sync upload was added
or activated. Local `flutter build apk --debug` remains blocked by a Flutter embedding artifact
HTTP 403 from `storage.googleapis.com`; GitHub mobile CI completed the debug APK build
successfully and passed (`mobile`, `production-stack`, `quality`, `secrets`). Later serial NI-008
slices (auth client, UI, composition, Preview auth runtime) are recorded separately in this queue
(LB-DS-016/018/019/020). Do not reopen or duplicate this task.

## LB-DS-014

- Status: accepted
- Executor: high-reasoning-worker
- Base: main at `ffc403f` (S2 native audio QA evidence merged through PR #125)
- Branch: docs/lb-ds-014-native-preview-design
- Merge commit: `30673a2` (PR #126 merged)
- Risk: security-sensitive-native-auth-activation-design
- Specification: docs/superpowers/specs/2026-08-22-native-identity-authenticated-transport-design.md; docs/architecture/ADR/0011-native-mobile-session-and-transport.md; docs/operations/OTP_PROVIDER_ACTIVATION.md
- Allowed paths: docs/superpowers/specs/2026-08-25-native-preview-auth-verification-design.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-014.md; CURRENT_WORK.md
- Required checks: pnpm test:dashboard; pnpm verify:ai-worker-queue; pnpm verify:ai-continuity; pnpm format:check; git diff --check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Owner authorized autonomous planning for future native Preview verification. This task is design-only and must preserve all current fail-closed behavior. It must specify later implementation as serial slices: native host transport permission and compile-time Preview endpoint selection; disabled-by-default native OTP/session composition; owner-entered device verification; rollback flags to false; then a separate owner authorization before any review-sync upload. No code, permission, endpoint, deployment, secret, provider call, Preview, Production, real OTP message, background work, UI activation or NI-009+ implementation is allowed in LB-DS-014.

Accepted and merged 2026-08-26 through PR #126 at merge commit `30673a2` (branch
`docs/lb-ds-014-native-preview-design`, head `950ad99`). Merged artifact:
`docs/superpowers/specs/2026-08-25-native-preview-auth-verification-design.md` plus this queue
registry, the LB-DS-014 report and `CURRENT_WORK.md`. Design-only; no code, permission, endpoint,
deployment, secret, provider call, Preview execution, Production, real OTP message, background
work or UI activation merged. The serial implementation slices defined by the design (NI-008A host
config, then client/UI/composition/runtime slices) are recorded separately in this queue
(LB-DS-015/016/018/019/020); a separate owner authorization remains required before any real
device verification or review-sync upload. Do not reopen or duplicate this task.

## LB-DS-013

- Status: accepted
- Executor: high-reasoning-worker
- Base: main at `8fe519b` (NI-007 activation PR #119 merged)
- Branch: worker/lb-ds-013-dormant-composition
- Risk: security-sensitive-mobile-composition
- Merge commit: `dc032d2` (PR #120 merged)
- Specification: docs/superpowers/specs/2026-08-22-native-identity-authenticated-transport-design.md (NI-007 only); docs/architecture/ADR/0011-native-mobile-session-and-transport.md
- Allowed paths: apps/mobile/lib/main.dart; apps/mobile/lib/features/identity/mobile_auth_config.dart; apps/mobile/test/mobile_auth_composition_test.dart; apps/mobile/README.md; docs/architecture/OFFLINE_SYNC.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-013.md; CURRENT_WORK.md
- Required checks: dart format --output=none --set-exit-if-changed apps/mobile/lib/main.dart apps/mobile/lib/features/identity/mobile_auth_config.dart apps/mobile/test/mobile_auth_composition_test.dart; cd apps/mobile && flutter analyze; cd apps/mobile && flutter test test/mobile_auth_composition_test.dart; cd apps/mobile && flutter test; cd apps/mobile && flutter build apk --debug; pnpm check; pnpm build; node scripts/validate-migrations.mjs; git diff --check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Owner-authorized NI-007 implementation accepted through PR #120. Added explicit dormant composition using `MobileAuthConfig.defaults()`: both auth and review-sync defaults are false, production remains signed out and uses `DisabledReviewSyncTransport`. No network permission, endpoint activation, provider, UI-visible activation, background trigger, Preview, Production or NI-008+ work.

## LB-DS-012

- Status: accepted
- Executor: high-reasoning-worker
- Base: main at `24a7805` (NI-006 activation PR #116 merged)
- Branch: worker/lb-ds-012-native-adapters
- Risk: security-sensitive-mobile-credential-transport
- Merge commit: `92506e3` (PR #117 merged)
- Specification: docs/superpowers/specs/2026-08-22-native-identity-authenticated-transport-design.md (NI-006 only); docs/architecture/ADR/0011-native-mobile-session-and-transport.md
- Allowed paths: apps/mobile/lib/features/identity/mobile_session.dart; apps/mobile/lib/features/identity/mobile_session_store.dart; apps/mobile/lib/features/identity/secure_mobile_session_store.dart; apps/mobile/lib/features/sync/http_review_sync_transport.dart; apps/mobile/test/mobile_session_test.dart; apps/mobile/test/secure_mobile_session_store_test.dart; apps/mobile/test/http_review_sync_transport_test.dart; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-012.md; CURRENT_WORK.md
- Required checks: dart format --output=none --set-exit-if-changed apps/mobile/lib/features/identity/mobile_session.dart apps/mobile/lib/features/identity/mobile_session_store.dart apps/mobile/lib/features/identity/secure_mobile_session_store.dart apps/mobile/lib/features/sync/http_review_sync_transport.dart apps/mobile/test/mobile_session_test.dart apps/mobile/test/secure_mobile_session_store_test.dart apps/mobile/test/http_review_sync_transport_test.dart; cd apps/mobile && flutter analyze; cd apps/mobile && flutter test test/mobile_session_test.dart test/secure_mobile_session_store_test.dart test/http_review_sync_transport_test.dart; cd apps/mobile && flutter test; cd apps/mobile && flutter build apk --debug; git diff --check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Owner-authorized NI-006 implementation accepted through PR #117. Added dormant Flutter session/store and injected review transport adapters using existing secure storage. Transport enforces HTTPS or loopback HTTP, positive timeout, strict max-20 batch, typed failure and no credential logging. No new dependency, endpoint activation, native permission, composition, trigger, UI, flag enablement, provider/network activation, background sync, Preview, Production or NI-007+ work.

## LB-DS-011

- Status: accepted
- Executor: high-reasoning-worker
- Base: main at `0298810` (NI-005 activation PR #113 merged)
- Branch: worker/lb-ds-011-native-review-route
- Risk: security-sensitive-native-review-http
- Merge commit: `07a5f64` (PR #114 merged)
- Specification: docs/superpowers/specs/2026-08-22-native-identity-authenticated-transport-design.md (NI-005 only); docs/architecture/ADR/0011-native-mobile-session-and-transport.md
- Allowed paths: apps/website/lib/mobile-review-http.ts; apps/website/lib/mobile-review-runtime.ts; apps/website/app/api/reviews/mobile/route.ts; apps/website/test/mobile-review-http.test.ts; apps/website/test/mobile-review-route.test.ts; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-011.md; CURRENT_WORK.md
- Required checks: pnpm --filter @learnbox/website exec vitest run test/mobile-review-http.test.ts test/mobile-review-route.test.ts; pnpm --filter @learnbox/website typecheck; pnpm --filter @learnbox/website build; pnpm verify:security; pnpm check; pnpm build; git diff --check
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Owner-authorized NI-005 implementation only: add a default-disabled authenticated mobile review route using the server-derived learner/session contract and exact max-20 request/ack schema. `MOBILE_REVIEW_SYNC_ENABLED` remains false. Preserve generic typed errors, strict JSON/content-type/body/schema validation, HTTPS outside bounded loopback, no browser cookies, no Origin/CORS/custom-header/installation-ID trust, and no client user ID. No Flutter/mobile code, dependency, flag enablement, provider, network activation, UI, background sync, Preview, Production or NI-006+ work. Start with failing direct tests, record exact output, mark review_requested and stop at Draft PR for supervisor high-reasoning security review.

## LB-DS-010

- Status: accepted
- Executor: high-reasoning-worker
- Base: main at `0ec9bb5` (PR #110 activation merged)
- Branch: worker/lb-ds-010-native-review-core
- Risk: security-sensitive-review-database-migration
- Merge commit: `3534cde` (PR #111 merged)
- Specification: docs/superpowers/specs/2026-08-22-native-identity-authenticated-transport-design.md (NI-004 only); docs/architecture/ADR/0011-native-mobile-session-and-transport.md
- Allowed paths: database/migrations/0013_native_review_transport.sql; apps/api/src/reviews/postgres-review-event.store.ts; apps/api/src/reviews/mobile-review-batch.service.ts; apps/api/test/native-review-migration.test.ts; apps/api/test/postgres-review-event.store.test.ts; apps/api/test/mobile-review-batch.service.test.ts; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-010.md; CURRENT_WORK.md
- Required checks: pnpm --filter @learnbox/api exec vitest run test/native-review-migration.test.ts test/postgres-review-event.store.test.ts test/mobile-review-batch.service.test.ts; pnpm --filter @learnbox/api typecheck; pnpm --filter @learnbox/api build; pnpm check; pnpm build; node scripts/validate-migrations.mjs
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Owner-authorized NI-004 implementation only: add migration 0013 for lossless text client-event IDs, learner-scoped uniqueness, immutable canonical content IDs, approved-content schedule bootstrap and server applied_at; implement learner-scoped PostgreSQL review persistence and max-20 batch service with payload equality, exact idempotent acknowledgements and generic typed failures. No HTTP route, mobile code, flag enablement, provider, network activation, UI, background sync, Preview, Production or NI-005+ work. Start with failing direct tests, record exact output, mark review_requested and stop at Draft PR for supervisor high-reasoning review.

## LB-DS-009

- Status: accepted
- Executor: high-reasoning-worker
- Base: main at `9c5a6ef` (authorization PR #106 merged)
- Branch: worker/lb-ds-009-mobile-auth-http
- Risk: security-sensitive-native-auth-http
- Merge commit: `d7695ee` (PR #107 merged)
- Specification: docs/superpowers/specs/2026-08-22-native-identity-authenticated-transport-design.md (NI-003 only); docs/architecture/ADR/0011-native-mobile-session-and-transport.md
- Allowed paths: apps/website/lib/mobile-auth-http.ts; apps/website/lib/mobile-auth-runtime.ts; apps/website/app/api/auth/mobile/otp/request/route.ts; apps/website/app/api/auth/mobile/otp/verify/route.ts; apps/website/app/api/auth/mobile/session/refresh/route.ts; apps/website/app/api/auth/mobile/session/revoke/route.ts; apps/website/test/mobile-auth-http.test.ts; apps/website/test/mobile-auth-routes.test.ts; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-009.md; CURRENT_WORK.md
- Required checks: pnpm --filter @learnbox/website exec vitest run test/mobile-auth-http.test.ts test/mobile-auth-routes.test.ts; pnpm --filter @learnbox/website typecheck; pnpm --filter @learnbox/website build; pnpm check; pnpm build; node scripts/validate-migrations.mjs
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Implement only the NI-003 default-disabled native auth HTTP boundary after failing direct tests.
Keep native OTP routes distinct from browser cookie routes: no cookie, no browser-Origin requirement,
no CORS/custom-header/installation-ID trust, strict JSON/body limits, HTTPS outside bounded loopback
development, generic errors and fail-closed `MOBILE_AUTH_ENABLED=false` runtime. Derive learner/session
only from the NI-001/NI-002 server contracts; never accept client user IDs or provider secrets. Add
refresh/revoke routes only behind the same disabled runtime. No review route, mobile code, dependency,
network activation, flag enablement, UI or Production work. Do not implement NI-004 or later. Record
exact output, mark `review_requested`, and stop at a Draft PR for supervisor high-reasoning security
review.

## LB-DS-008

- Status: accepted
- Executor: high-reasoning-worker
- Base: main at `9eccc59` (PR #102 merged)
- Branch: worker/lb-ds-008-mobile-identity-store
- Risk: security-sensitive-auth-database-migration
- Specification: docs/superpowers/specs/2026-08-22-native-identity-authenticated-transport-design.md (NI-002 only); docs/architecture/ADR/0011-native-mobile-session-and-transport.md
- Allowed paths: database/migrations/0012_mobile_learner_sessions.sql; apps/api/src/auth/postgres-mobile-identity.store.ts; apps/api/src/auth/postgres-otp-challenge.store.ts; apps/api/test/mobile-session-migration.test.ts; apps/api/test/postgres-mobile-identity.store.test.ts; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-008.md; CURRENT_WORK.md
- Required checks: pnpm --filter @learnbox/api exec vitest run test/mobile-session-migration.test.ts test/postgres-mobile-identity.store.test.ts; pnpm --filter @learnbox/api typecheck; pnpm --filter @learnbox/api build; pnpm check; pnpm build; node scripts/validate-migrations.mjs
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Implement only the NI-002 atomic PostgreSQL identity/session persistence seam after failing direct
tests. Lock the OTP challenge row; normalize/hash-bind the submitted phone; verify and consume the
challenge; upsert `users.phone_e164`; and create/rotate/revoke only hash-stored mobile sessions in
one transaction. Add no HTTP route, environment read, provider call, network path, mobile code,
dependency, UI, flag or Production activation. Preserve generic failures, refresh-family reuse
revocation, session expiry/idle windows and the existing queue. Do not implement NI-003 or later.
Record exact migration/test output, mark `review_requested`, and stop at a Draft PR for supervisor
high-reasoning security review.

Accepted and merged through PR #104 at merge commit `f9f3c3b`. Supervisor review and all local/GitHub
checks passed. No HTTP route, network, provider, mobile composition, flag or NI-003+ work was enabled.
Keep NI-003 through NI-007 unauthorized.

## LB-DS-007

- Status: accepted
- Executor: high-reasoning-worker
- Base: main at `97bf8af` (PR #97 merged)
- Branch: worker/lb-ds-007-mobile-session-contract
- Risk: security-sensitive-pure-identity-contract
- Specification: docs/superpowers/specs/2026-08-22-native-identity-authenticated-transport-design.md (NI-001 only); docs/architecture/ADR/0011-native-mobile-session-and-transport.md
- Allowed paths: apps/api/src/auth/mobile-session.ts; apps/api/src/auth/mobile-identity.service.ts; apps/api/test/mobile-session.test.ts; apps/api/test/mobile-identity.service.test.ts; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-007.md; CURRENT_WORK.md
- Required checks: pnpm --filter @learnbox/api build; pnpm --filter @learnbox/api typecheck; pnpm --filter @learnbox/api exec vitest run test/mobile-session.test.ts test/mobile-identity.service.test.ts; pnpm check; pnpm build; node scripts/validate-migrations.mjs
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Implement only the pure server identity/session contract with injected fake stores. Start with failing direct
tests. Lock the exact versioned access-token claims and 15-minute lifetime, server-derived learner/session
subjects, challenge-bound normalized-phone input to one atomic store call, generic verification failure,
opaque refresh rotation/reuse behavior and deterministic time/random dependencies. No HTTP route,
PostgreSQL adapter, migration, environment read, mobile code, secure-storage adapter, provider call,
network request, cookie, flag, UI or Production activation. Do not implement NI-002 or later work. Record
actual test output and routing evidence, mark `review_requested`, and stop at a Draft PR for independent
high-reasoning security review.

Accepted and merged through PR #100 at merge commit `02d846a`. Supervisor high-reasoning review corrected
weak-key acceptance, configurable token lifetime, future/extra claims, entropy length, malformed-input
validation and duplicate refresh rotation. No route, database, migration, network, flag, provider,
mobile composition or Production behavior was enabled. Keep NI-002 and later work unauthorized.

## LB-DS-006

- Status: accepted
- Executor: substantial-worker
- Base: main at `164270a` (PR #91 merged)
- Branch: worker/lb-ds-006-mobile-web-parity
- Risk: substantial-offline-mobile-presentation
- Specification: docs/superpowers/specs/2026-08-20-mobile-web-parity-expansion-design.md
- Allowed paths: apps/mobile/lib/app.dart; apps/mobile/lib/features/review/learner_home_shell.dart; apps/mobile/lib/features/review/today_screen.dart; apps/mobile/lib/features/review/words_screen.dart; apps/mobile/lib/features/review/progress_screen.dart; apps/mobile/lib/ui/learner_bottom_navigation.dart; apps/mobile/test/app_test.dart; apps/mobile/test/widget_test.dart; apps/mobile/test/mobile_learning_loop_test.dart; apps/mobile/test/mobile_visual_parity_test.dart; apps/mobile/test/learner_bottom_navigation_test.dart; apps/mobile/test/support/mobile_test_app.dart; apps/mobile/README.md; docs/architecture/MOBILE_WEB_PARITY.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-006.md; CURRENT_WORK.md
- Required checks: dart format --output=none --set-exit-if-changed apps/mobile/lib/app.dart apps/mobile/lib/features/review/learner_home_shell.dart apps/mobile/lib/features/review/today_screen.dart apps/mobile/lib/features/review/words_screen.dart apps/mobile/lib/features/review/progress_screen.dart apps/mobile/lib/ui/learner_bottom_navigation.dart apps/mobile/test/app_test.dart apps/mobile/test/widget_test.dart apps/mobile/test/mobile_learning_loop_test.dart apps/mobile/test/mobile_visual_parity_test.dart apps/mobile/test/learner_bottom_navigation_test.dart apps/mobile/test/support/mobile_test_app.dart; cd apps/mobile && flutter analyze; cd apps/mobile && flutter test test/mobile_visual_parity_test.dart test/mobile_learning_loop_test.dart test/learner_bottom_navigation_test.dart; cd apps/mobile && flutter test; cd apps/mobile && flutter build apk --debug; Android emulator visual smoke; physical Android visual smoke
- Simulator required: yes
- Draft PR required: yes
- Merge allowed: yes

Implement only the approved offline Today/Words/Progress shell from the linked design. Preserve the
same repository, queue and pronunciation-player instances; Words shows exactly the three canonical
cards and Progress reports only `ReviewQueue.pendingCount()` as device-local. Navigation changes
presentation only. Do not touch pronunciation implementation/native hosts, identity, sync,
network, storage internals, dependencies, assets, providers, flags, release settings, Bobo or any
unlisted path. Start with failing widget tests, work serially and stop at a Draft PR. Issue #92 is a
separate baseline secure-storage investigation and must not be fixed or masked in this task.

Accepted and merged through green-check PR #94 on 2026-08-22 after sequential Terra/DeepSeek
implementation, full local and GitHub gates, emulator and Xiaomi physical visual smoke, and
independent high-reasoning review. No dependency, storage, identity, network, provider, release or
production path was added. Do not reopen or duplicate this task.

## LB-DS-005

- Status: accepted
- Executor: substantial-worker
- Base: main at `c568702` (PR #87 merged)
- Branch: worker/lb-ds-005-mobile-offline-pronunciation
- Risk: substantial-native-offline-audio
- Specification: docs/superpowers/specs/2026-08-20-mobile-offline-pronunciation-design.md; GitHub issue #59
- Allowed paths: apps/mobile/lib/app.dart; apps/mobile/lib/main.dart; apps/mobile/lib/features/review/pronunciation_player.dart; apps/mobile/lib/features/review/review_screen.dart; apps/mobile/lib/features/review/today_screen.dart; apps/mobile/android/app/src/main/kotlin/com/learnbox/learnbox/MainActivity.kt; apps/mobile/ios/Runner/AppDelegate.swift; apps/mobile/test/mobile_learning_loop_test.dart; apps/mobile/test/native_pronunciation_bridge_test.dart; apps/mobile/test/support/mobile_test_app.dart; apps/mobile/README.md; docs/architecture/MOBILE_PRONUNCIATION.md; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-005.md; CURRENT_WORK.md
- Required checks: dart format --output=none --set-exit-if-changed apps/mobile/lib/app.dart apps/mobile/lib/main.dart apps/mobile/lib/features/review/pronunciation_player.dart apps/mobile/lib/features/review/review_screen.dart apps/mobile/lib/features/review/today_screen.dart apps/mobile/test/mobile_learning_loop_test.dart apps/mobile/test/native_pronunciation_bridge_test.dart apps/mobile/test/support/mobile_test_app.dart; cd apps/mobile && flutter analyze; cd apps/mobile && flutter test test/mobile_learning_loop_test.dart test/native_pronunciation_bridge_test.dart; cd apps/mobile && flutter test; cd apps/mobile && flutter build apk --debug; cd apps/mobile && flutter build ios --debug --no-codesign; Android emulator smoke; physical Android listening QA for all six approved V2 clips
- Simulator required: yes
- Draft PR required: yes
- Merge allowed: yes

The reviewed design merged through PR #87. Implement only the offline pronunciation slice for
the three canonical Start cards. Use the six existing V2 assets through `StartPackAudioAssets`, one
injected player contract and a fixed-allowlist native bridge. Add accessible Persian word and
revealed-sentence controls, no autoplay, calm failure and lifecycle cleanup while preserving every
grading invariant. Do not restore PR #58 or V1 media; do not change assets, `pubspec.yaml`,
dependencies, network, storage, sync, identity, providers, flags, release settings, Bobo or any
unlisted path. Start with failing direct tests. This is the only authorized implementation task;
keep the separate mobile web-parity expansion design blocked to avoid overlapping mobile edits.
The recorded build and device checks govern the future implementation PR, not this design-only PR.

Accepted and merged through green-check PR #90 on 2026-08-22 after independent high-reasoning
review, Android/iOS builds, emulator smoke and owner-confirmed physical Android listening QA for all
six approved V2 clips. No dependency, network, provider, release or production path was added. Do
not reopen or duplicate this task.

## LB-DS-004

- Status: accepted
- Executor: any-capable-coding-agent
- Base: main at `198abd0` (PR #82 merged)
- Branch: worker/lb-ds-004-start-pack-audio-resolver
- Risk: routine-offline-content-contract
- Specification: GitHub issue #59; `CURRENT_WORK.md` native-audio continuation gate
- Allowed paths: apps/mobile/lib/features/review/start_pack_audio_assets.dart; apps/mobile/test/start_pack_audio_assets_test.dart; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-004.md; CURRENT_WORK.md
- Required checks: dart format --output=none --set-exit-if-changed apps/mobile/lib/features/review/start_pack_audio_assets.dart apps/mobile/test/start_pack_audio_assets_test.dart; cd apps/mobile && flutter analyze; cd apps/mobile && flutter test test/start_pack_audio_assets_test.dart; cd apps/mobile && flutter test
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Implement only a pure, offline `StartPackAudioAssets` resolver for the three canonical Start-card
IDs. It must return the exact already-approved V2 word and sentence asset paths for
`start-a1-haus`, `start-a1-tisch` and `start-a1-tuer`; it must return no mapping for an unknown
card ID. Keep the resolver independent of platform audio plugins and UI, with no `pubspec.yaml`,
dependency, asset, network, storage, sync, identity, provider, flag, release or Bobo change.
First add a failing unit test for the three exact mappings and the unknown-ID failure case, then
implement the smallest typed immutable API that makes it pass. Do not add a playback button or
player: physical `de-DE` listening QA and bundled asset provenance are already recorded, while
the native playback experience itself remains a separately reviewed follow-up. Record a standard
handoff report, mark the task `review_requested`, and stop at a Draft PR with actual check output.

Accepted and merged through green-check PR #84 on 2026-08-20 after independent high-reasoning
scope review. Standalone Codex was unavailable, so no Codex review is claimed. Do not reopen or
duplicate this task.

## LB-DS-001

- Status: accepted
- Executor: deepseek-flash
- Base: main-after-plan-merge
- Branch: worker/lb-ds-001-mobile-sync-contract-tests
- Risk: routine-after-security-plan
- Specification: docs/superpowers/specs/2026-08-13-mobile-sync-coordinator-design.md
- Allowed paths: apps/mobile/lib/features/sync/mobile_identity_state.dart; apps/mobile/lib/features/sync/review_sync_transport.dart; apps/mobile/lib/features/sync/review_sync_result.dart; apps/mobile/lib/features/sync/review_acknowledgement.dart; apps/mobile/test/review_sync_contract_test.dart; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-001.md
- Required checks: dart format --output=none --set-exit-if-changed apps/mobile/lib/features/sync apps/mobile/test/review_sync_contract_test.dart; cd apps/mobile && flutter analyze; cd apps/mobile && flutter test test/review_sync_contract_test.dart
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Completed and merged through PR #56 after required checks passed. It is retained as historical
context only; do not reopen or duplicate it.

## LB-DS-002

- Status: accepted
- Executor: deepseek-flash
- Base: main at `22ccc73` (PR #68 merged)
- Branch: worker/lb-ds-002-today-layout
- Risk: routine-layout-after-reviewed-theme
- Specification: docs/superpowers/specs/2026-08-16-mobile-visual-parity-design.md; docs/superpowers/plans/2026-08-16-mobile-visual-parity.md (Task 3 only)
- Allowed paths: apps/mobile/lib/features/review/today_screen.dart; apps/mobile/test/mobile_visual_parity_test.dart; apps/mobile/test/mobile_learning_loop_test.dart; apps/mobile/test/app_test.dart; apps/mobile/test/widget_test.dart; apps/mobile/test/launch_experience_test.dart; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-002.md
- Required checks: dart format --output=none --set-exit-if-changed apps/mobile/lib/features/review/today_screen.dart apps/mobile/test/mobile_visual_parity_test.dart apps/mobile/test/mobile_learning_loop_test.dart; cd apps/mobile && flutter analyze; cd apps/mobile && flutter test test/mobile_learning_loop_test.dart test/mobile_visual_parity_test.dart
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Implement only the reviewed Today layout: retain the existing `FutureBuilder`, repository and queue
behavior; render the approved `encourage-v2` asset as excluded decorative semantics only when the
height permits it; add `LearnerBottomNavigation` with Today selected; and show the exact truthful
SnackBar `این بخش به‌زودی در اپ موبایل آماده می‌شود.` when Words or Progress is tapped. Do not
change `app.dart`, `pubspec.yaml`, `ui/`, Bobo assets, review screen, data models, audio, storage,
sync, flags, dependencies, server code or release settings. Create one failing widget test before
the layout change; preserve every existing learning-loop assertion. Record a standard handoff
report, mark the task `review_requested`, and stop at a Draft PR with all actual checks listed.

Completed and merged through PR #70 after independent Flutter, CI and scope review. It is retained
for traceability; do not reopen or duplicate it.

## LB-DS-003

- Status: accepted
- Executor: deepseek-flash
- Base: main at `04d6205` (PR #70 merged)
- Branch: worker/lb-ds-003-completion-screen
- Risk: routine-presentation-with-preserved-grading
- Specification: docs/superpowers/specs/2026-08-16-mobile-visual-parity-design.md; docs/superpowers/plans/2026-08-16-mobile-visual-parity.md (Task 4 completion slice only)
- Allowed paths: apps/mobile/lib/features/review/completion_screen.dart; apps/mobile/lib/features/review/review_screen.dart; apps/mobile/test/mobile_learning_loop_test.dart; apps/mobile/test/mobile_visual_parity_test.dart; .ai/WORK_QUEUE.md; .ai/worker-reports/LB-DS-003.md
- Required checks: dart format --output=none --set-exit-if-changed apps/mobile/lib/features/review/completion_screen.dart apps/mobile/lib/features/review/review_screen.dart apps/mobile/test/mobile_learning_loop_test.dart apps/mobile/test/mobile_visual_parity_test.dart; cd apps/mobile && flutter analyze; cd apps/mobile && flutter test test/mobile_learning_loop_test.dart test/mobile_visual_parity_test.dart; cd apps/mobile && flutter test
- Simulator required: no
- Draft PR required: yes
- Merge allowed: yes

Accepted through green-check PR #73 on 2026-08-17. The review fixed the synthetic duplicate-event
ID test defect and added end-to-end return-to-Today coverage; do not reopen or duplicate this task.

Implement only the daily-completion presentation slice. First write a failing widget test that
verifies the canonical `celebrate-v2` image exposes the semantic label `بوبو موفقیت تو را جشن
می‌گیرد`, the existing truthful pending-answer text remains visible, and `بازگشت به امروز` returns
to Today. Create `CompletionScreen({required int? pendingCount, required String? storageError,
required VoidCallback onReturnToToday})`, then replace only the completed branch in `ReviewScreen`
with it. The return callback must use `Navigator.of(context).popUntil((route) => route.isFirst)`.
The return action must be at least 56px high. Preserve every `_grade` branch, its exact single
`reviewQueue.record` call, pending-count/error behavior, queue state and existing grade-layout
behavior. Do not restyle the active review card, alter grade labels, add audio/navigation/sync/API
logic, change assets or fonts, add dependencies, or modify any other file. Record a standard
handoff report, mark the task `review_requested`, and stop at a Draft PR with actual check output.
