# Changelog

Entries record what a **published release** contained. Products version independently and each
has its own tag namespace (`learner/vX.Y.Z`, `admin/vX.Y.Z`, `android/vX.Y.Z`); the rules and the
required contents of a GitHub Release are in [`docs/release/VERSIONING.md`](docs/release/VERSIONING.md).

The `v1.0.0`–`v1.2.1` entries below are the historical repository-wide line. They described
learner-facing releases, they remain valid history, and their tags never move. The Learner PWA
continues that numbering under `learner/v…`. Admin Web's first release is `admin/v1.0.0`.

A deployment is not a release. A component may run in Production without appearing in this file;
its deployment evidence belongs in `docs/release/` and its live facts in `PROJECT_STATE.md`.

## learner/v1.10.0 — Review completion celebration (deployed 2026-12-17)

Release commit `2ebb94ede9bfee22af8402110dca9a824b428366`, tagged 2026-12-17;
Production image `sha256:0e2a0479b08899c395633a399175ce3fb19c386a5a5f3e9b27dccb9d06f41a6d`.

- **Completion screen**: Animated visual celebration (Bobo removed from this screen), short success sound only when app sound is on and replayable, reduced-motion CSS present.
- **Secondary card**: League standings or subscription offer (mutually exclusive, never both).
- **Migration 0085**: `learner_completion_offer_cooldowns` table with server-authoritative 7-day show / 30-day dismiss policy.
- **Account deletion**: Cooldown table integrated into cascade.
- **Subscription offer**: Fail-closed, account-scoped, channel-verified gate (currently hard-disabled).
- Free Start pack `learnbox_start_a1_essentials` preserved and untouched.
- Security review: clean. All required CI checks passed.

**Deployed to Production.** The completion screen is live; the subscription offer remains hard-disabled until a separately reviewed server-authenticated web-channel binding is released.

## admin/v1.8.1 — Store panel hides archived packs (released 2026-12-09)

Release commit `f140e25e4845d469adeb3361b1ea8ac0bac9d17f`, image
`sha256:5fafde4e634497e356f4a00b4d27f0554057a097426f582c48fe58776101b307`.

- The Admin Store list no longer shows archived (test or retired) packs. Rows stay in the database; no schema or data change.
- Subscription pricing panel remains default-off.

## learner/v1.8.0 — جست‌وجوی یکپارچهٔ دیکشنری و واژه‌ها (released 2026-11-29)

Release commit `f3e38ca0f79b5eea2bc3cdf40c61db3d15d5f19d`, image
`sha256:5d28666aff0570852f2e0bde34bcc04a9ab46383b0fca58df0a46132076742a5`.

- نتیجه‌ای که پیش‌تر در واژه‌های کاربر وجود داشت، دیگر بی‌صدا از جست‌وجوی دیکشنری حذف نمی‌شود و وضعیت آن روشن است.
- نتایج دیکشنری و واژه‌های شخصی در یک مسیر قابل‌فهم، همراه با حالت‌های بارگذاری، خالی و خطا نمایش داده می‌شوند.
- دادهٔ دیکشنری، حساب کاربر و schema پایگاه‌داده تغییری نکرده‌اند.

## learner/v1.7.1 — اصلاح فرم و تأیید تیکت (released 2026-11-27)

Release commit `e8bd620051758b2dc7d9fbc62ec3c477f27b3d48`, image
`sha256:52df34a6b35d38291f8f6bfc5d3dbbbd652d03251b3d3df820784451d2e80958`.

- فیلدهای عنوان و پیام در موبایل تمام‌عرض، راست‌چین و دارای focus واضح هستند.
- پس از ثبت موفق، پیام تأیید و دکمهٔ «بازگشت به صفحه اصلی» نمایش داده می‌شود.
- مرورگرهایی که `crypto.randomUUID()` ندارند، شناسهٔ idempotency معتبر می‌سازند.

## learner/v1.7.0 — فعال‌سازی تیکت در پروفایل (released 2026-11-27)

Release commit `7486a9641f8391a0c76e9323282e7e0129ead07e`, image
`sha256:87a8dd24521dc79d5f6fee0fb85b4edbbf798c4a5936aae760517aa4fa313c53`.

- کاربران واردشده اکنون از پروفایل، «پشتیبانی و تیکت‌ها» را می‌بینند و به درخواست‌ها و پاسخ‌های خود دسترسی دارند.
- درخواست ناشناس همچنان `401` می‌گیرد و تاریخچهٔ تیکت هیچ کاربری عمومی نیست.

## admin/v1.5.0 — فعال‌سازی رسیدگی به تیکت (released 2026-11-27)

Release commit `7486a9641f8391a0c76e9323282e7e0129ead07e`, image
`sha256:a906ab1b293c117948cba1a193596b78aebcea34b86cd874a46b6665b85aa49b`.

- پنل رسیدگی به تیکت برای مدیران فعال است و همچنان نیازمند احراز هویت Admin است.

## learner/v1.6.0 — پشتیبانی تیکت (released 2026-11-27)

Release commit `5145710026bc10497303745468af2cc491706d0d`, image
`sha256:c4e11bd8e6554c06a5ce16a73ae4f9ff7b2362ffe626f6e21ba5ec7a783f7595`.

- زیرساخت تیکت پشتیبانی برای حساب کاربر، با ارسال مقاوم در برابر تلاش دوباره و تاریخچهٔ هر کاربر اضافه شد.
- مهاجرت `0070_support_tickets` افزایشی است و به داده‌های قبلی دست نمی‌زند.
- فعال‌سازی رابط تیکت کاربر جداگانه انجام می‌شود؛ این انتشار آن را خودکار روشن نکرده است.

## admin/v1.4.0 — رسیدگی به تیکت پشتیبانی (released 2026-11-27)

Release commit `5145710026bc10497303745468af2cc491706d0d`, image
`sha256:8b90b08bcade9322b98ef7e4f8dbb1856bb4c8a84afe6876e0673a441077a9e2`.

- پنل مدیریت، APIهای پاسخ و بستن تیکت را دارد؛ دسترسی آن به‌صورت مستقل و پیش‌فرض خاموش است.
- محدودیت‌های دسترسی دیتابیس فقط خواندن/ثبت را به اپ کاربر و فقط پاسخ‌گویی لازم را به پنل مدیریت می‌دهند.

## landing/v1.0.1 — نمایش کامل واژه‌های بلند دیکشنری (released 2026-11-22)

Release commit `8195c4027374b6fcf00d09de1806e2b8dcebce8a`, image
`sha256:e7f7bceacfa3131597cb7a63c2245284f086af774b0c543fb035cd2498b625db`.

- خانه‌های حروف واژه‌های بلند دیکشنری اکنون در چند ردیف خوانا می‌چینند؛ هیچ حرفی از قاب بیرون
  نمی‌زند یا فشرده نمی‌شود.
- چیدمان با یک واژهٔ زندهٔ ۴۰ حرفی، روی دسکتاپ و موبایل بررسی شد. داده‌ها و محتوای دیکشنری
  تغییری نکرده‌اند.

## admin/v1.2.0 — نمایش برچسب سیب‌اپ (released 2026-11-21)

Release commit `a7b13227690310a1e68fdb73389073024820f86b`, image
`sha256:f2496b16ee7280bcae7d5cc58d19f293c2ce947275579a2e823f513294870d86`.

- در فهرست فروشگاه، برچسب دقیق سیب‌اپ برای هر بسته نمایش داده می‌شود تا هنگام ساخت محصول
  در سیب‌اپ، مالک آن را بدون حدس‌زدن کپی کند.
- این تغییر فقط یک مقدار خواندنی به پنل افزود؛ قیمت، وضعیت خرید و همگام‌سازی را تغییر نمی‌دهد.

## admin/v1.1.0 — ثبت دستی محصول‌های کافه‌بازار (released 2026-11-21)

Release commit `92e02d53dde57a316905380e03eab58029a0e409`, image
`sha256:e7c7c88189f8bac2ed8b47fcc2b1fab3499a5bc0b620732c2d7bb945a57c45d6`.

- برای هر بستهٔ آمادهٔ فروش، پنل یک فایل آمادهٔ کپی/پیست برای فرم محصول جدید کافه‌بازار می‌سازد.
- تأیید ثبت، فقط همان بسته را پس از ساخت دستی در بازار به LearnBox وصل می‌کند؛ ثبت گروهی قدیمی
  CSV حذف شد تا بسته‌ای که هنوز در بازار ساخته نشده، اشتباهی قابل خرید نشان داده نشود.
- این تغییر هیچ محصولی را خودکار در بازار نمی‌سازد یا فعال نمی‌کند.

## learner/v1.5.0 — learner improvements (released 2026-11-15)

Release commit and image digest are in the GitHub Release `learner/v1.5.0`. Every change below
already ran in Production since 2026-11-14 (image built from `97e0bf7`); this release adds only the
version number.

- New Vocabulary section: search the dictionary and save words; League badges for saved words.
- Redesigned first-login tour.
- Store: CEFR level chips are colour-coded, with a level badge on pack covers.
- Profile support rows replaced by Instagram and Telegram icons.
- Sign-in: phone box is left-to-right and the code boxes line up on a grid.
- Card images and audio are cached on the device; new card images are stored as WebP.
- Card media are stored as verified files instead of database bytes.
- Visit statistics now use Iran-hosted StatsFA; Google Analytics was removed.
- Fix: the League page no longer stalls under load.

## admin/v1.0.0 — first Admin release (released 2026-11-15)

Release commit and image digest are in the GitHub Release `admin/v1.0.0`. Admin had been running
in Production under `0.1.0` without a release; this is its first versioned release, describing the
console as it runs today (Production image built from `587f1fb`, version label aside).

- Sign-in with Passkey or with a phone number and SMS code; visible logout; a 12-hour confirmation
  window for content-review edits.
- Content: packs and cards, CSV/XLSX import, AI-assisted pack generation, review and publish
  lifecycle, durable pack media generation and media review.
- Dictionary: editorial queue, AI-first editor, one-click publish and rollback, missed-search and
  error-report review.
- Store and payments: Zarinpal, Cafe Bazaar, Myket and Sibapp catalog tools, sales and payment
  reports, purchase review.
- Users and support: suspension, manual pack grants, audit log, sessions and access.
- Dashboard with real online-learner count and a visits report.

## android/v0.1.2 — Bazaar purchase fix (released 2026-11-15)

Built from `237119c02d6d42bfef7a7e959e83fbd27105a231`, version `0.1.2`, build `3`. Artifacts and
store state are in [`docs/release/STORE_SUBMISSIONS.md`](docs/release/STORE_SUBMISSIONS.md).

- Fix: Cafe Bazaar purchases no longer hang on Xiaomi (MIUI) phones.
- Distribution: published on Myket 2026-11-08. Café Bazaar published it and disabled it on
  2026-11-14 because of a Google Play Protect install warning; Bazaar serves 0.1.1 meanwhile.

## learner/v1.4.0 — LearnBox League (released 2026-11-02)

Feature merged in `d8e7eab4a358af3c5b2fc3f232e7f4374d06181b` (PR #517); the release commit and image
digest are recorded in the GitHub Release `learner/v1.4.0`. Migration `0060_learner_league` applied
to Production 2026-11-02.

- LearnBox League (لیگ لرن‌باکس): XP, levels and twelve badges drawn with Bobo.
- Weekly city league (Bonn → Dresden → Köln → Hamburg → München → Berlin) in groups of up to 30;
  the top and bottom of each group move up or down every Saturday 00:00 Tehran time.
- The Leaderboard tab replaces Profile in the bottom bar; the Today avatar opens Profile.
- Profile shows level, XP, badges and a switch to hide yourself from league tables.
- Only first names appear in tables; the whole-app view shows a percentile bucket, not a global rank.
- XP is derived from reviews, daily plans and verified purchases, so a refund removes its XP.
- Daily-reminder toggle restored: the release build now always includes the public push key (it was missing from v1.3.0 and the first v1.4.0 image).

## learner/v1.3.0 — store in-app purchases (released 2026-11-02)

Commit `495185b73d763f2541470d5ada0f39ee0a74cc2a`, image
`sha256:f7f67276f0b0e83c2d633e554b277e6f86ee2867c0094d45d4a03c866084a51c`. Deployed to Production
2026-11-01T21:55:54Z.

- Paid packs via Cafe Bazaar, Myket and Sibapp in-app billing (server-side verification) and Zarinpal on the web.
- A bought pack's cards appear without restarting the app.
- Clear message when the store's billing service cannot be reached, instead of an endless wait.

## android/v0.1.1 — first store release (released 2026-11-01)

Commit `40cd19c3c4b5d726c01b95a4fc2d15e8b0b5c453`, versionCode 2, APK SHA-256
`e1b8c09299c081ede643c1e0239c8035776f16a03100164aec4675f6d865170d`. Published on Café Bazaar.

- Kotlin WebView shell for the Learner PWA with Café Bazaar in-app billing and server-side receipt verification.

## ios/v0.1.1 — first store release (released 2026-11-01)

Commit `ef9328035b49e203f96cdb9cd6631b01ac62cfa4`, build 2, IPA SHA-256
`07c1dbc52e64edb1afcb101e72a2ba707f9df23f1817b860b2d3babb697f845e`. Published on Sibapp.

- SwiftUI WebView shell for the Learner PWA with Sibapp in-app purchase and server-side validation.

## v1.2.1 — LB-B29 shared mutation guard (released 2026-09-30)

Released as commit `4ade0a885fa93a418db8cde94b81a206bcd80860`, tag `v1.2.1`, image
`sha256:5370578d187cd51cdecf230bc5c0f1e06a6df4c6a6358ce93da62ce7d6b86957`. No database migrations.

- One `guardMutation` for every cookie-authenticated browser mutation: Origin/CSRF and content-type,
  one rejection contract (`403 request_rejected`, `no-store`), evaluated before authentication.
- `POST /api/auth/logout` and `PATCH /api/learner/profile/update` previously enforced no Origin check.
- Account deletion's origin rejection is now `403` (was `400`); the UI distinguishes it from a
  wrong-phone confirmation.
- Route-inventory regression test for all mutating routes.
- `undici` override to >= 6.28.1 (GHSA-rfgv-xxqx-mfg5).

## v1.2.0 — Option B (released 2026-09-29)

Released as commit `468f05463df94cf47e088960640c2b6b95f0e370`, tag `v1.2.0`, image
`sha256:358cd50c05b3df7f90691af6e5c84d2b14f046e40cf29d87d57f36c68225d174`. Database migrations
`0020`–`0022` are applied after a back-fill of the `0019` ledger row; no existing row changed.

### Learner-facing

- Persistent sign-in: 30-day absolute and 14-day inactivity limits with sliding renewal; sessions
  are revoked server-side on sign out. Sessions issued before the release are invalid, so learners
  sign in once.
- Sign out from Settings.
- Progress, daily count and streak are read from the server, so they survive signing in again or on
  another device.
- The audio buttons no longer flip the card (a stuck `:hover` on iOS Safari was the cause).
- Redesigned login and one-time-code screens; a tighter Today layout with Bobo inside the goal card.
- Optional profile fields and prebuilt avatars: the greeting uses the first name, the header shows
  the chosen avatar, and the masked phone number reads left to right.

### Not included

Personal photo upload (`LB-B28b`), reminders (`LB-B19`) and the Store (`LB-B17`) are deferred.

### Known issue carried out

`LB-B29`: Origin/CSRF enforcement is not applied uniformly across state-changing routes. Unchanged
from v1.1.0; mitigated by `SameSite=Lax` cookies. Scheduled for the next patch.

## v1.1.0 — Option B (released 2026-09-28)

Released as commit `46cc45e24bfd54fc1f3f23dd0429c2d4ebb3744f`, tag `v1.1.0`, image
`sha256:a985b81d463b15694282355e7b87a0a91a885fdd470bdf12b45e31caee76ef7c`. Database migration
`0019` is applied: two tables added, no existing row changed.

### Learner-facing

- Account deletion from Settings: phone-confirmed, CSRF-protected, POST-only. Deletion removes
  learner data while preserving a privacy-minimized deletion audit record and a purchase-ownership
  claim, is idempotent through a `request_id` unique index, and expires the session cookie so a
  stateless session cannot outlive the account. **Not Production-proven** — requires post-deploy
  end-to-end verification with a dedicated test account.
- Telegram support route (`@learnboxsupportbot`) in the profile, also serving as the OTP delivery
  escape path.
- Privacy notice rewritten against the real system: hashed short-lived OTPs, per-phone and per-IP
  rate limiting, 30-day backup retention, and the honest statement that deletion does not
  immediately purge backups.
- Learner profile identity: one canonical masked-phone helper shared by every endpoint, rendered in
  Persian digits. Two endpoints had previously disagreed about the same field, and one emitted
  mixed Persian/Latin digits.
- Review-sync status now describes actual behaviour instead of claiming automatic sync is disabled
  while it was in fact running.

### Operations

- Daily database backup, uptime monitoring, error capture and a weekly restore drill as systemd
  timers, alerting through `@learnboxmonitoringbot`. Operational alerting and learner support are
  strictly separate bots with separate tokens and chats.
- Secret redaction in error capture proven with planted fake secrets.
- Uptime monitoring is availability-only until `/api/health` deploys; afterwards set
  `LEARNBOX_MONITOR_HEALTH_PATH=/api/health` and re-verify.
- Backup and restore drill are proven by manual runs. An enabled timer is not a successful
  scheduled execution; the first real scheduled run of each is recorded separately.

### Integrity

- The canonical Starter media manifest now models media exposure and release stage independently.
  Authenticated-only media exposure is a permanent invariant enforced at every stage; the release
  stage is forward-only and a released claim must carry its Production verification evidence. The
  previous two-boolean schema could only ever describe the pre-release world.
- Canonical current documentation realigned to live reality, with historical incident, recovery and
  release records preserved as history.

## 0.1.0 — Foundation

- Initial monorepo, governance, shell applications, learning engine, database draft, and CI.

## Stage 23 — Closed alpha hardening

Compatibility and hardening work landed on `main` after the foundation. All provider, release and
production seams remain disabled by default and owner-gated.

### Learning experience

- Adaptive daily session composition with bounded recovery sessions.
- Multi-card review session state, review resume after interruption and calm learning streak.
- Daily review progress persisted on device, safe offline fallback and offline-sync queue with
  idempotent client events.
- Personal vocabulary form with duplicate prevention and device-local persistence.
- RTL onboarding goal flow, learner progress flow, searchable vocabulary and pronunciation control.
- Canonical Bobo identity, expression assets and offline fallback with Bobo.
- In-app installation guide, installable PWA foundation and offline return shell.
- Disabled supportive Plus offer behind a feature flag.

### Content and AI review

- Versioned learning content validation and atomic content review boundary.
- Content pack release-readiness gate and quality guards.
- Review-gated Start slice candidates, drafts and scheduled media.
- Start/Plus client experience adapter and consent-gated analytics core.

### Identity, auth and media

- Local phone authentication prototype, provider-neutral billing foundation.
- Fail-closed OTP provider boundary with rate limits, verification coordinators and a prepared
  SMS.ir delivery client (disabled by default).
- Guarded private media delivery and uploader with receipt validation.
- Owner passkey boundary for the admin app: bootstrap/reauth routes, keyed-hash store, UI gate and
  source validator (disabled by default).
- Single-owner splash replacement boundary: private image normalization, atomic version promotion,
  authenticated preview/upload routes, learner same-origin delivery with bundled fallback and an
  explicit-confirmation UI (disabled by default).
- Closed-alpha invite + consent boundary: allowlist invite-code gate, HMAC-keyed persistence and
  consent versioning (disabled by default; no invitation sent).
- Authenticated Start media client seam with neutral failure fallback.

### Infrastructure and security

- Same-server learner app isolated as one service on the shared edge network.
- Baseline web and API security headers, dependency audit and Flutter checks in CI.
- Eleven checksum-attested PostgreSQL migrations covering content review, entitlement tiers, OTP
  challenges, owner passkey auth, invite access and immutable splash replacement state.
- The approved closed-alpha Preview journey completed invite consent, real SMS.ir OTP,
  secure-session creation, three daily cards and authenticated private-image delivery. The Neon
  project connection now supplies a managed `DATABASE_URL`, diagnostic logs remain secret-free and
  every temporary Preview flag was returned to `false` after verification.

## Stage 24 — Beta and load testing

Stage 24 begins with synthetic, non-personal load scenarios and explicit stop/rollback thresholds.
No real beta cohort, production service or public release is activated by this transition.

- Local-only concurrent learner load profiles now reject non-loopback targets, use public read-only
  routes, emit aggregate-only results and have a stopped-server recovery check. The local smoke and
  baseline runs passed with zero failures; no Preview, Production, provider or real-user traffic was
  used.
- A CPU-only learning-engine profile now verifies 100,000 deterministic review transitions and
  10,000 retry-queue events, failing on scheduling or ordering invariants. It has no network target
  and is not evidence of Android, Preview or Production capacity.
