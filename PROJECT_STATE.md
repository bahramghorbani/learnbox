# LearnBox stable project state

**Last reviewed:** 2026-12-17 (learner v1.10.0 production cutover; historical snapshots below retain their original scope)

## Current learner production — 2026-12-17

- `learner/v1.10.0` runs on `app.learnboxapp.com` from commit `2ebb94ede9bfee22af8402110dca9a824b428366`; running image `sha256:0e2a0479b08899c395633a399175ce3fb19c386a5a5f3e9b27dccb9d06f41a6d` (healthy, restart count 0 at cutover; OCI revision and runtime SHA matched).
- Migration `0085_completion_offer_cooldown` was rehearsed against a fresh restored copy, then applied on Production (ledger 85; new cooldown table 0 rows at cutover). Live users/cards/review-events counts were unchanged across the migration check. Backup `learnbox-20261217T200528Z.sql.gz` passed the restore drill with matching SHA-256 and same-window offsite sync reported success.
- Public root and health returned 200; anonymous completion-offer POST returned 401 with `private, no-store`. The subscription offer remains hard-disabled by `completionOfferChannelVerified() === false`; no sales gate was enabled. The free Start pack was unchanged by the release. An authenticated learner completion journey still needs owner-device verification.
- Rollback image `learnbox-app:rollback-pre-completion-2ebb94e` and compose backup `app/compose.yaml.bak-pre-completion-20261217T201734Z` are retained on the Iran host. Migration is forward-only; no automatic live-schema rollback.

## Historical state snapshots (dated; not current release status)

## All-pack subscription commerce — merged, dormant

PR #611 merged at `6777db149d2ddcfebb0cb329fc6d71b311a55071`; its tree equals the reviewed head
`960ebe87bfc14d397a8d8cbb40da14a9d5a69f68`. Required `quality`, `secrets`, `mobile` and
`production-stack` checks passed in run `46940519221`; GitHub reported zero deployments for the
merge SHA. The repository implements immutable 180/365-day price snapshots, atomic replay-safe
fulfillment, expiry/revocation, Store banner/receipt, Admin monitoring and evidence-only
reconciliation for claims preserved at account deletion. Reconciliation never recreates an account,
order, entitlement or access period.

All HTTP subscription offers and purchases remain hard-interlocked off under ADR 0019. No live
migration, provider/SKU mutation, paid test, deployment, tag or release occurred. Trusted-channel
proof for shipped native clients and provider lifecycle evidence for Bazaar/Sibapp remain pre-sale
blockers; this merge does not authorize sales.

## Subscription access-core — merged, not deployed

PR #609 merged at `78406a22a0b457a8669a57b24a856f39b5bfdecd`; its tree
`8050977000ec0855dddd92f32a024352f87b5584` equals the tested head
`9aaf1576399810711da1062f2ecf6a78d69d380a`. All four required checks passed in run
`46825322218`; full local check/build and 74-migration validation also passed.
The repository now has independent temporary rights, exact expiry/revocation, privacy deletion,
catalog-availability guards, access-aware schedules/frozen plans/Today/media and mounted-session
expiry without deleting progress, permanent ownership or queued answers. Migrations 0073/0074 and
`LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED` remain unapplied/default-off in this work; no live action occurred.
Learner 1.9.0 and Admin 1.8.0 are candidates, not published releases. Atomic paid fulfillment,
checkout/banner, subscriber monitoring and native renewal/restore remain pending.
Authenticated GET-only hosting verification found both connected Vercel projects paused with Git
deployments disabled. After merge, both recorded `BLOCKED` production/main events and GitHub
reported zero deployments for the merge SHA; no hosting setting changed. Evidence and limits:
[subscription access implementation](docs/evidence/SUBSCRIPTION_ACCESS_IMPLEMENTATION.md).

## Subscription pricing foundation — merged, not deployed

PR #608 merged at `1fd1fc90a6099d0287909004c7b6d6292c98f685`. Its tree equals the
reviewed head `e4efaacded50d02b19782d08684af7443c78efca`; all four required checks
(`quality`, `secrets`, `mobile`, `production-stack`) passed on that exact head. Migration
0072, append-only prices, protected Admin GET/POST and RTL pricing/history panel are repository
capabilities only, with default-off gates. No live prices, migration, purchase, deploy, tag or
release were performed. Admin 1.8.0 is a candidate, not a released version. Subscription access,
expiry, checkout and native lifecycles are subsequent implementation, not complete capability.
The lockfile updates cross-spawn to 7.1.2 for the newly published critical advisory; the required
production audit passes, with three moderate Next.js advisories still unremediated.

## Release position

**Web/PWA v1 is LIVE and CLOSED.** Public activation completed 2026-09-28.

### Learner v1.8.0 — deployed 2026-11-29

| Fact          | Value                                                                                                                                                                                    |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Release       | [`learner/v1.8.0`](https://github.com/bahramghorbani/learnbox/releases/tag/learner/v1.8.0)                                                                                               |
| Source commit | `f3e38ca0f79b5eea2bc3cdf40c61db3d15d5f19d` (PR #605)                                                                                                                                     |
| Running image | Learner `sha256:5d28666aff0570852f2e0bde34bcc04a9ab46383b0fca58df0a46132076742a5`                                                                                                        |
| Verification  | Container healthy; OCI revision and runtime source equal the release commit; learner root and health returned `200`; anonymous dictionary search returned `401` with `private, no-store` |
| Scope         | Dictionary matches already saved by the learner remain visible with an explicit owned-word state; data, schema and learner accounts were not changed                                     |
| Rollback      | Learner `learnbox-app:rollback-20261129T084957Z`; compose backup `compose.yaml.bak-pre-dictionary-search-20261129T085959Z` retained on the Iran host                                     |

### Learner v1.7.1 — deployed 2026-11-27

| Fact          | Value                                                                                                                                                                                                           |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Release       | [`learner/v1.7.1`](https://github.com/bahramghorbani/learnbox/releases/tag/learner/v1.7.1)                                                                                                                      |
| Source commit | `e8bd620051758b2dc7d9fbc62ec3c477f27b3d48` (PR #600)                                                                                                                                                            |
| Running image | Learner `sha256:52df34a6b35d38291f8f6bfc5d3dbbbd652d03251b3d3df820784451d2e80958`                                                                                                                               |
| Verification  | Container healthy with OCI source label equal to the release commit; learner root and health returned `200`; ticket endpoint denied anonymous access with `401`; deployed bundle contains the confirmation copy |
| Activation    | Learner Profile support entry stays enabled; ticket form is mobile-safe and submission displays its explicit confirmation screen; no test ticket or user data was created                                       |
| Rollback      | Learner `learnbox-app:rollback-support-ticket-form-20261127T204215Z`; matching compose backup retained on the Iran host                                                                                         |

### Learner v1.7.0 and Admin v1.5.0 — deployed 2026-11-27

| Fact           | Value                                                                                                                                                                                                                                                           |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Releases       | [`learner/v1.7.0`](https://github.com/bahramghorbani/learnbox/releases/tag/learner/v1.7.0) and [`admin/v1.5.0`](https://github.com/bahramghorbani/learnbox/releases/tag/admin/v1.5.0)                                                                           |
| Source commit  | `7486a9641f8391a0c76e9323282e7e0129ead07e` (PR #598)                                                                                                                                                                                                            |
| Running images | Learner `sha256:87a8dd24521dc79d5f6fee0fb85b4edbbf798c4a5936aae760517aa4fa313c53`; Admin `sha256:a906ab1b293c117948cba1a193596b78aebcea34b86cd874a46b6665b85aa49b`                                                                                              |
| Verification   | Both containers healthy with OCI source label equal to the release commit; learner root and health returned `200`; learner and Admin ticket endpoints denied anonymous access with `401`                                                                        |
| Database       | Fresh logical archive `neondb-pre-support-tickets-20261127T194608Z.dump` (SHA-256 `71751b7e7dbbf56f0b60a7e9f45e89915db8ba409c96947a1146a48bff7b4d26`) restored successfully into a disposable PostgreSQL instance (62 tables); no migration or user data change |
| Activation     | Learner Profile support entry and Admin ticket operations are enabled; no test ticket or user data was created                                                                                                                                                  |
| Rollback       | Learner `learnbox-app:rollback-20261127T194958Z`; Admin `learnbox-admin:rollback-20261127T194958Z`; matching compose and environment backups retained on the Iran host                                                                                          |

### Landing v1.0.1 — deployed 2026-11-22

| Fact            | Value                                                                                                                                        |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing release | `landing/v1.0.1` — [GitHub Release](https://github.com/bahramghorbani/learnbox/releases/tag/landing/v1.0.1)                                  |
| Source commit   | `8195c4027374b6fcf00d09de1806e2b8dcebce8a` (PR #591)                                                                                         |
| Running image   | `sha256:e7f7bceacfa3131597cb7a63c2245284f086af774b0c543fb035cd2498b625db`                                                                    |
| Verification    | OCI label and runtime `APP_SOURCE_SHA` both equal the source commit; container healthy; live 40-character word checked on desktop and mobile |
| Scope           | Long dictionary word tiles wrap in readable rows instead of clipping or becoming too narrow                                                  |
| Data            | No dictionary data, database schema or published entry changed                                                                               |
| Rollback        | Previous image `learnbox-landing:a9c7913259d6-dictionary590`; release directories are retained on the Iran host                              |

### Admin v1.2.0 — deployed 2026-11-21

| Fact          | Value                                                                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Admin release | `admin/v1.2.0` — [GitHub Release](https://github.com/bahramghorbani/learnbox/releases/tag/admin/v1.2.0)                                |
| Source commit | `a7b13227690310a1e68fdb73389073024820f86b` (PR #587)                                                                                   |
| Running image | `sha256:f2496b16ee7280bcae7d5cc58d19f293c2ce947275579a2e823f513294870d86`                                                              |
| Verification  | OCI label and runtime `APP_SOURCE_SHA` both equal the source commit; container healthy; public Admin returned HTTP 200                 |
| Scope         | Each Store row visibly shows the exact canonical SibApp label for manual package entry                                                 |
| Database      | No migration and no data change                                                                                                        |
| Rollback      | `learnbox-admin:rollback-sibapp-label587-20261121T183119Z`; compose backup `compose.yaml.pre-sibapp-label587-20261121T183119Z` on Iran |

### Admin v1.1.0 — deployed 2026-11-21

| Fact          | Value                                                                                                                               |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Admin release | `admin/v1.1.0` — [GitHub Release](https://github.com/bahramghorbani/learnbox/releases/tag/admin/v1.1.0)                             |
| Source commit | `92e02d53dde57a316905380e03eab58029a0e409` (PR #585)                                                                                |
| Running image | `sha256:e7c7c88189f8bac2ed8b47fcc2b1fab3499a5bc0b620732c2d7bb945a57c45d6`                                                           |
| Verification  | OCI label and runtime `APP_SOURCE_SHA` both equal the source commit; container healthy; public Admin returned HTTP 200 three times  |
| Scope         | Per-package copy/paste guide for manual Café Bazaar product entry; per-package confirmation only after manual creation in Bazaar    |
| Database      | No migration and no data change                                                                                                     |
| Rollback      | `learnbox-admin:rollback-bazaar585-20261121T151436Z`; compose backup `compose.yaml.pre-bazaar585-20261121T151436Z` on the Iran host |

### At v1.0.0 public activation (2026-09-28, historical record)

| Fact                           | Value                                                                     |
| ------------------------------ | ------------------------------------------------------------------------- |
| Production application source  | `2acdcef4bc4e06c020f08de1fd16e4fbad2e1ea3`                                |
| Production image digest        | `sha256:4e008803b22c63cc08ccbce4514834ceddeed0209f44c8e296c7efb665ae3bef` |
| Live learner surface           | `app.learnboxapp.com`                                                     |
| Starter pack                   | 35/35 canonical cards                                                     |
| Canonical media                | 105/105 verified assets                                                   |
| Release blockers at activation | none                                                                      |
| Production drift at activation | zero                                                                      |
| Release record                 | annotated tag `v1.0.0` + GitHub Release, targeting `2acdcef4`             |
| Repository visibility          | private (security decision, 2026-09-28)                                   |

### Production update — 2026-11-02 (LearnBox League)

Supersedes the 2026-10-16 table below for the Learner App and schema rows; other rows remain as
recorded there.

| Fact                 | Value                                                                                                           |
| -------------------- | --------------------------------------------------------------------------------------------------------------- |
| Learner release      | `learner/v1.4.0`; running image `sha256:55c90fb0…` from `422723f` (same app source; reminder push key restored) |
| Schema head          | `0060_learner_league` (60 ledger rows); pre-0060 dump kept on the host under `backups/`                         |
| League flag          | `LEARNBOX_LEAGUE_ENABLED=all` (staged: owner only first, then all, 2026-11-02)                                  |
| Payments             | Zarinpal (web), Cafe Bazaar, Myket and Sibapp in-app billing on                                                 |
| Learner App rollback | previous image `learnbox-app:495185b-v130` (`learner/v1.3.0`); flag off restores the old UI                     |

### Production as deployed on 2026-10-16 (historical; partially superseded above)

These are the current live facts, read on 2026-10-16 from the Iran Production host and the release
evidence of the 2026-10-16 window. Every older table in this document is history.

| Fact                       | Value                                                                                                                                                          |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Host                       | Iran Production host (`linux/amd64`) behind ArvanCloud CDN, since 2026-10-13. The Neon database is not Production or DR.                                       |
| Product source deployed    | `15e6783b8f3efed2dbf1de382161099fd8b0b7fe` (PR #426), deployed 2026-10-16, window 17:50–18:09 UTC                                                              |
| Learner App image          | `sha256:87490d60978e83cff664df31e5820ff47fb085d41754c8f666b0a6d7e82355d5`, healthy                                                                             |
| Admin image                | `sha256:ba7cfcf5e7c2bb843807e91b50e933e14db9d610c13d511ec82f5f4f2562386c`, healthy                                                                             |
| Software rollback          | App `sha256:175daeb8a23542d6a1201483a2de928ed54b98c4b6d8840f8c9e1b0688783cc2`, Admin `sha256:6e77c2f7b7f3ea48b35adf7edf43fc92bea69744632037fcc645eb58da34e69f` |
| Schema head                | `0038_card_media_completion` (38 ledger rows); no down migration; restore/DDL needs separate owner approval                                                    |
| Pre-migration safety       | Fresh backup (sha256 `3bcbb980…3c964`), offsite copy, successful disposable restore drill (45 tables, 37 migrations)                                           |
| Learner server flags ON    | `TZ_PERSIST`, `SERVER_SESSION_PLAN`, `TODAY_WORKLOAD`, `QUEUE_QUARANTINE`, `BINARY_REVIEW`, `DYNAMIC_SPLASH_ENABLED`                                           |
| Learner build flags        | per `infrastructure/production/app/release-build.env`; Profile Identity compiled `true`                                                                        |
| Private Starter attachment | `LEARNBOX_PRIVATE_MEDIA_ATTACHMENT_ENABLED=false`; unrelated to new pack media                                                                                 |
| Admin AI                   | Text AI on (AvalAI); Media AI on (owner decision 2026-10-16). Detail: `docs/operations/ADMIN_PRODUCTION_STATUS.md`                                             |
| Payments                   | off: `LEARNBOX_ZARINPAL_ENABLED` absent                                                                                                                        |
| `main` vs deployed source  | `main` = `93794c3` (PR #429) = product source + release-tooling/doc changes only. Images were not rebuilt from `main`.                                         |

The full operational state, the Admin workflow from title to publication, and the unverified Arvan
timeout risk are in [`docs/operations/ADMIN_PRODUCTION_STATUS.md`](./docs/operations/ADMIN_PRODUCTION_STATUS.md).
Release evidence (not in Git): `/home/ubuntu/learnbox/ops/release-evidence/20261016T175036Z-15e6783/`
on the Production host.

Open issues that touch this release:

- #427 — open. Two Starter adjective cards carry an invalid value; owner editorial decision, then a
  new reviewed Starter version. Starter data was not changed.
- #428 — open. Admin pack-id validation rejects the Starter id `learnbox_start_a1_essentials`, so
  its lifecycle, listing and price screens fail. Learner access is unaffected; new pack ids are
  unaffected.
- #430 — open. The live symptom is fixed: App `87490d60` restores Profile Identity, and the PR #429
  preflight blocks a future silent flag change. Whether `175daeb8` was built by omitting the flag or
  with an explicit `false` is not proven; close it only with an owner decision.
- ArvanCloud upstream timeout for long Admin AI requests — unverified risk, see the Admin status
  document. Not reproduced in Production.

### Production as deployed on 2026-10-09 (historical)

Superseded by the 2026-10-16 table above; kept as history.

| Fact                                    | Value                                                                                                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Production application source           | `fa44d21a0e0604960becd66a8ab6e2d935911700` (learner; deployed 2026-10-09T14:33Z)                                                                        |
| Production image digest                 | `sha256:65cd79695c1c0352c49e5c2b69d7c31be058ac034f26a4355390c45bf0e7c495`                                                                               |
| Rollback artifact retained              | `sha256:953b7b6240c266ec22d1ed6bc4dad5998ae679cd907276d39c232676f7709d24` (`6d6aa724`) plus `compose.yaml.pre-fa44d21`                                  |
| Migration ledger applied                | `0001`–`0032` (head `0032_role_grant_repair`, 45 tables, applied 2026-10-09)                                                                            |
| Server flags ON                         | `TZ_PERSIST`, `SERVER_SESSION_PLAN`, `TODAY_WORKLOAD`, `QUEUE_QUARANTINE`, `BINARY_REVIEW`, `DYNAMIC_SPLASH_ENABLED`                                    |
| `LEARNBOX_SCHEDULER_V2`                 | **ABSENT / not authorized**                                                                                                                             |
| `LEARNBOX_ZARINPAL_ENABLED`             | **ABSENT** — payment inactive; `store_listings = 0`, `purchase_events = 0`                                                                              |
| `BLOB_READ_WRITE_TOKEN`                 | **ABSENT** — splash bytes are served from `splash_versions.image_data`                                                                                  |
| `NEXT_PUBLIC_LEARNBOX_BINARY_REVIEW_UI` | `true` (baked into the artifact since CP14; learner UI is binary)                                                                                       |
| Admin application                       | `079a94a76dc63aac052f5a3e1dc7d8de660bc42a`, deployed 2026-10-12, image `sha256:756abad30bc7…`, healthy; operator Passkey sign-in and Dashboard verified |
| Deliverable learner banner slides       | `1` (`banner_sample3`); `banner_sample1`/`2` deactivated 2026-10-09 with owner authorization                                                            |
| Latest release tag                      | `v1.2.1` targets `4ade0a88` and is **not** moved; `v1.0.0` still targets `2acdcef4`                                                                     |

Deployment evidence: `docs/release/LEARNER_DEPLOY_FA44D21.md`. Open items from that deployment:
device-level learner QA (OTP login, review round trip, progress) was not exercised, and the first
unattended backup run after the backup fix (`2026-10-10T02:32Z`) has not been observed.

Repository `main` may advance beyond the Production application SHA through documentation-only
commits. That is intentional and is **not** application drift: compare the Production application
SHA above, not the repository HEAD. Do not deploy merely to equalize the two.

**Source-continuity note (CP11, 2026-10-02).** The CP9 runtime source deployed as `8b7b3290` was
restored to `main` by the runtime-continuity PR #345 after it was found to exist only on an unpushed
local branch. Production was **not** rebuilt, redeployed or reconfigured to achieve this; only the
repository was brought forward. `main` and the Production SHA are therefore still expected to differ,
and that difference must not be "fixed" by a deployment.

Android/Cafe Bazaar, every payment path, premium packs and native iOS remain v1.1 or later.
Future work begins at v1.1; the normalized backlog lives in `BACKLOG.md`.

## Versioning position

Products version independently; `docs/release/VERSIONING.md` is the authoritative rule.

| Product     | Version on `main` | Tag namespace    | Latest release / store state                                                    |
| ----------- | ----------------- | ---------------- | ------------------------------------------------------------------------------- |
| Learner PWA | `1.8.0`           | `learner/vX.Y.Z` | `learner/v1.8.0`; Production image `sha256:5d28666a…`, healthy                  |
| Admin Web   | `1.8.1`           | `admin/vX.Y.Z`   | `admin/v1.8.1`; Production image `sha256:5fafde4e…`, healthy                    |
| Landing     | `1.0.1`           | `landing/vX.Y.Z` | `landing/v1.0.1`; Production image `sha256:e7f7bcea…`, healthy                  |
| Android     | `0.1.2+3`         | `android/vX.Y.Z` | `android/v0.1.2`; live on Myket, disabled on Café Bazaar (Play Protect) → 0.1.1 |
| iOS         | `0.1.1+2`         | `ios/vX.Y.Z`     | `ios/v0.1.1`; live on Sibapp                                                    |

Version management is delegated to the AI maintainer (`docs/release/VERSIONING.md`); store
submission and Production deployment stay separately gated.

## Product

LearnBox is an online-first German vocabulary Leitner product for Persian-speaking learners. Web/PWA v1 shipped with 35 free A1 words and no payment requirement. Premium packs and their payment/entitlement paths begin in v1.1. Temporary connectivity loss is tolerated with a durable local queue and idempotent reconnect sync.

## Boundaries

- `learnboxapp.com` is an independent informational landing site only.
- `app.learnboxapp.com` is the LIVE learner Web/PWA surface and interim iOS route.
- Native Android/Cafe Bazaar is a v1.1 learner surface; native iOS is a later App Store milestone.
- Admin manages content, AI drafts, media QA, packs, catalog, commerce and operations.
- API/backend owns identity, learning state, sync, content, purchases and entitlements.

## Current implementation truth

- Web and Flutter learner foundations include Today, Words, Progress, review scheduling, active recall, media/pronunciation foundations, recovery and local pending review events. Web Progress now labels daily/streak figures as browser/device-local, exposes unacknowledged local review answers only when present and explicitly withholds server weekly history (PR #229 at `506b334`).
- Profile is the fourth persistent learner destination on Web and Android, with truthful child Settings surfaces and no premature sign-out/deletion controls. Device-local pronunciation preferences and real playback gating are merged on Web (PR #244 at `b5b07fc`) and Android (PR #245 at `610441a`). A dormant, default-off Web-only masked identity read is merged in PR #248 at `b580d59`; runtime activation and Android identity remain separately gated.
- Admin foundations include protected authentication boundaries, content review workspace, pack readiness/release panel and owner-only splash replacement control. Isolated Admin staging now runs immutable image `learnbox-admin:351f8e3bfbb512bd36c3b43346f496ce0003200e` from merged PR #268: the authenticated shell uses stable inline line SVGs instead of font-dependent sidebar glyphs, while the reviewed LB-DS-054 persistence/runtime state remains unchanged. Migration `0017` retains the reviewed checksum and `35 / 210 / 210 / 0 / 0` truth; only the protected Admin review runtime is enabled. Anonymous session and review reads remain `401` with `no-store`, bootstrap options remain `404`, and the prior `e4e80dcc` image is retained for rollback. The owner authenticated with Passkey and accepted all five deployed line icons and the collapse chevron. Axe and the full assistive-technology matrix remain open. Production, learner delivery, seed, review decisions and publication remain unchanged.
- Persisted Admin content review is merged (PR #252 at `a2a75e9`, LB-DS-049): migration `0017` ingests the 35 committed Start Pack drafts as canonical `cards`/version-1 `card_versions` rows in `needs_review` with six pending checks each (deterministic identities, faithful content, fail-closed rerun guards, no release values), and the Admin queue/check/decision runtime is session-only, DB-role authorized, `no-store`, origin/CSRF/recent-auth protected, idempotent and atomic-audited — approval never publishes. It is active only in isolated Admin staging; no owner decision has been persisted as an Admin review check/decision, and no attachment, seed or publication has occurred.
- Private-media source truth and guarded upload tooling are merged through PR #286 at `da51c9ec`. The bounded owner-authorized operation uploaded exactly 105 private assets to the verified isolated target; all passed cache-disabled private-download byte-count and SHA-256 checks. PR #292 at `ad0b158` added protected staging delivery and the final attestation, whose canonical state remains `private_storage_verified_not_attached` with publication blocked. The URL-free receipt remains outside Git; attachment, seed, activation and publication remain separately gated. LB-DS-080 (branch `feat/s1-start35-private-media-attachment`) adds the canonical digest-anchored attachment record `content/packs/learnbox-start/validation/start-a1-35-final-private-media-attachment.json` and is merged in PR #296 at merge commit `3edc699f4133b7def2a28639fb03ebe312db6953`. It records `private_media_attached` as repository evidence only — `publicationBlocked: true` with `learnerDeliveryActivated`, `databaseMediaRowsWritten` and `providerCallPerformed` false — and states the verified exposure truth that 60 of the 105 attested assets across 20 of the 35 content IDs are byte-identical to copies already tracked in this public repository, while 45 assets across 15 content IDs have no public byte-identical copy. It changed no route, flag, environment, migration, database row, provider call, deployment, seed or publication.
- Starter media canonicalization supersedes the historical 15-card private-Blob attachment assumption. Later evidence showed that historical private upload was not proven for the 15 previously incomplete cards: `start-a1-15-candidate-media-attachment-draft.json` records `uploadPerformed: false` with no checksums, the attested store's object count could not be reconciled against the 105-asset claim, and no byte-identical copy of those 45 assets existed on any reachable disk or in Git history (an exhaustive SHA-256 disk sweep matched 0 of 45). The owner therefore authorized a newly generated, QC-validated replacement set. `content/packs/learnbox-start/validation/start-a1-35-canonical-starter-media-manifest.json` is the canonical single source of truth from this release forward: 35/35 cards and 105/105 media slots (35 images, 35 word audios, 35 sentence audios) with per-asset `bytes`, `sha256`, MIME and runtime identifier, marked 45 `NEW_OWNER_AUTHORIZED_REPLACEMENT` plus 60 `EXISTING_PRESERVED`. All historical records are preserved unchanged for audit (`historicalRecordsDeleted: false`). Delivery stays on the existing authenticated `/api/content-media/[contentId]/[kind]` server-media path — authenticated `200` with `private, no-store`, anonymous `401` with `no-store`, no public/static learning media and no service-worker API caching. `pnpm verify:start-35-canonical-starter-media` and `pnpm test:start-35-canonical-starter-media` fail the release on any missing, mismapped, duplicated, zero-byte, wrong-MIME or digest-drifted slot. Public Activation is not performed and remains owner-gated.
- The batched human-review packet for all 35 items merged in PR #288 at `f0f413b`; PR #289 at `00d8b98` merged LB-DS-077's record of 210/210 explicit owner-submitted `passed` checks (`adminOutcomeRecorded: false`) and 35 `approve` decisions with no reject/return. It remains repository evidence of owner intent only: no Admin/database review outcome, media attachment, seed, runtime activation, provider call or publication occurred, and 0/35 card versions are release-approved.
- Web learner foundations include fail-closed authenticated learner-state reads with runtime flags default-off. PR #293 at `6f1eb9e` replaced eager all-catalog schedule creation with targeted idempotent creation for the one submitted approved card. PR #294 at `21c624a` added a bounded learner-scoped pool of approved/published, unscheduled `start-a1-%` candidates, carries canonical `contentId` beside card UUID, admits at most three after due reviews and none in recovery mode, and performs no read-side schedule write. The truthful Web no-due/recovery/accessibility work and M1-D reconciliation foundations remain merged; Production composition and every sync flag remain disabled. LB-DS-081 (branch `feat/v1-web-vertical-loop`) is merged in PR #297 at merge commit `f727ce5204b04852844fbd4f0cfc79826d5d757e`: signed-cookie server state maps only to canonical Start faces; cookie-authenticated same-origin JSON review POST with request-boundary validation; durable offline queue with lossless reconnect retry; authoritative learner-state refresh; no mobile bearer transport. All gates remain default-off; no runtime flag, database mutation, provider call, seed, activation, deployment or publication occurred.
- Content Factory includes schemas, normalization, batch validation, duplicate foundations, review gates and media-plan boundaries; AI generation and complete Admin job UX remain incomplete.
- Native mobile auth client, UI, fail-closed runtime and local lifecycle harness exist; real native online auth is blocked until a non-SSO gateway is available.
- Commerce currently has provider-neutral foundations only. Real Web bank, Cafe Bazaar and Apple StoreKit adapters, server verification and entitlements are planned.

## Release position

Superseded by the "Release position" section at the top of this document: Web/PWA v1 is LIVE and
CLOSED at Production application SHA `2acdcef4`. The historical pre-activation statement that this
repository was "a tested product foundation, not a released application" applied until
2026-09-28 and is retained here only as history.

## Canonical references

- Product requirements: `docs/product/MASTER_SPEC.md`.
- Product decisions remain traceable in `docs/product-decisions/`, including `PDR-003` for the Bobo/content visual decision.
- Current capability truth: `docs/PRODUCT_STATUS.md`.
- Delivery roadmap: `ROADMAP.md`.

## Safety state

- Web/PWA v1 Production is LIVE. Further Production deployment, DB mutation, credential change,
  SMS configuration change and public-surface change remain owner-gated.
- Live payment, native gateway and store release remain gated and are v1.1 or later.
- Preview SSO must not be bypassed with client secrets.
- No real phone, OTP, receipt, token or provider secret belongs in repository evidence.
- Main remains buildable through reviewed PRs.
- Rollback images, environment backups and the database backup are preserved; do not delete
  recovery evidence without explicit owner authorization naming the artifacts.
- The repository is private because protected learning media is tracked in Git. Do not make it
  public again: anonymous retrieval of protected media through GitHub was a confirmed P0 (LB-B10)
  and repository privacy is what contains it. The media blobs remain in Git history.

## v1.1.0 Option B — released

Tag `v1.1.0` marks the released application commit `46cc45e24bfd54fc1f3f23dd0429c2d4ebb3744f`,
deployed to Production on 2026-09-28 as image
`sha256:a985b81d463b15694282355e7b87a0a91a885fdd470bdf12b45e31caee76ef7c` and merged to `main`
in PR #303. The tag, the image's OCI revision label and the container's runtime `APP_SOURCE_SHA`
all name that one commit. Migration `0019` is applied; it added two tables (34 → 36) and changed
no row of existing data. Scope delivered: LB-B01, LB-B02, LB-B03, LB-B04, LB-B08, LB-B09, LB-B21.

- **Operations (LB-B02).** Daily database backup, uptime monitoring, error capture with proven
  secret redaction, and a weekly restore drill run as systemd timers, alerting through
  `@learnboxmonitoringbot`. The monitoring bot and the learner-facing `@learnboxsupportbot` are
  fully separate — separate tokens and chats — and operational alerts never reach learners.
  The scheduled backup is proven by a real execution: the first timer-driven run
  (`2026-09-29 02:31:01 UTC`) produced a 36-table dump with a clean `gzip -t` and an intact
  dump-complete marker, under a 30-day retention window. The scheduled restore drill has still
  never executed and stays pending until it does — an active timer and a green `Result` are both
  defaults for a unit that never started, so only a non-empty `ExecMainStartTimestamp` counts.
- **Account deletion (LB-B04).** Deletion removes learner data while preserving a
  privacy-minimized deletion audit record and a purchase-ownership claim, and is idempotent
  through a `request_id` unique index. It is covered by unit tests and an 18-check integration
  proof against a copy of the Production database, and it is **Production-proven**: a full
  end-to-end run was executed in Production with a dedicated disposable account, re-proving session
  invalidation, re-registration of the same phone, learner-data removal, audit-record retention and
  the purchase-ownership claim. No real account was used.
- **Lifecycle integrity (LB-B09).** The canonical Starter media manifest now models media exposure
  and release stage independently. `mediaPublicExposureBlocked` and `mediaExposure`
  `authenticated_only` are permanent invariants enforced at every stage; the release stage is
  forward-only and a released claim must carry its Production verification evidence. The previous
  two-boolean schema could only describe the pre-release world. Public announcement remains
  recorded as not performed.
- **Privacy notice.** Rewritten to describe the real system: phone-based OTP authentication with
  hashed short-lived codes, per-phone and per-IP rate limiting, 30-day backup retention, and the
  honest consequence that deletion does not immediately purge backups.
- **Restore-purchase boundary.** Deletion records a purchase-ownership claim so a later
  re-registration of the same phone can be reconciled. No payment, entitlement engine or purchase
  restoration is implemented; that remains out of scope.

Deferred by directive and untouched: LB-B05, LB-B06, LB-B10 residual, LB-B11–LB-B20, Android,
payments, premium packs, iOS, notifications, Content Factory expansion, media migration, audio
regeneration, and Git history cleanup (media blobs remain in history; repository privacy contains
LB-B10).
