# All-pack subscription pricing — implementation evidence

Date: 2026-12-01. Unmerged pricing slice, not a release or activation report.

## Boundary

- Approved plan: `docs/planning/ALL_PACK_SUBSCRIPTIONS_PLAN.md`.
- Append-only Admin price versions for exact 180/365-day periods. No seeded prices,
  entitlements, checkout, external SKU creation or provider requests.
- Admin candidate 1.8.0: new separately gated capability; no tag/release/deployment.
- Runtime gate `LEARNBOX_SUBSCRIPTION_ADMIN_ENABLED` defaults false, requires existing
  Store/auth gates. Public compilation flag is separate and cannot activate server writes.

## Executed evidence

- PostgreSQL pricing suite: 8/8 passed. Includes both approved amounts, increasing/decreasing
  prices without rewriting old rows, replay, competing CAS writes, authorization and restricted
  Admin-role writes via the definer function.
- Targeted Admin security/UI/inventory/reauth batch: 42/42 passed before final focus/deployment
  additions; subsequent pricing/routes/UI/deployment batch: 21/21 passed.
- Admin full DB-backed suite: 136 files passed, 1,294 tests passed, one provider test skipped.
- API full DB-backed suite: 33 files and 188 tests passed, including migration apply/retry.
- Website full DB-backed suite on fresh disposable PostgreSQL: 152 files passed, two skipped;
  1,459 tests passed, eight skipped. Initial run timed out during an unrelated scheduler DB
  teardown; fresh isolated rerun with the repository-standard 60-second hook budget passed.
- Admin typecheck and migration validator passed (72 migrations).
- Root check reruns exposed an existing file-level DB hook trying localhost:5432 when the
  database variable was absent, and a timing-bounded engine test under concurrent load. No guard
  or assertion was weakened; root check is being rerun with explicit disposable PostgreSQL.
- Root `pnpm check`, whole-workspace `pnpm build`, migration validator and `git diff --check`
  subsequently passed against explicit disposable PostgreSQL (process `proc_70e9a5fc3a44`).
- Design-review follow-up added red→green DB assertions for cross-actor replay rejection and
  denied direct Admin SELECT/DELETE while definer list/set still work. Targeted 21/21 passed after
  those final SQL changes. Same-price commands intentionally append/audit a new version when the
  request identity is new; exact retries return their original version.
- Secure-mode Admin rebuild passed and its prerendered output contains the compiled pricing
  capability marker. Migration apply/retry rerun passed 7/7 after replay/privilege hardening.
- Independent review requested composed gates and historical-purchase preservation: both were
  added and executed. The 16 gate combinations plus strict flag values, historical order/payment/
  permanent-right snapshot preservation, pricing/routes/UI tests passed in a 21-test batch.
- Reviewer actor-attribution candidate is explicitly scoped: `learnbox_admin` is a trusted service
  principal, not a per-person SQL identity. Possession of that credential allows supplying any
  valid super_admin actor, as with existing Admin definer functions. A restricted-role test now
  demonstrates this limitation; HTTP tests require the actor from the verified session and reject
  actor override fields. No claim of audit integrity against service-credential compromise is made;
  a caller-set GUC would not fix that trust boundary. Independent follow-up review found no
  remaining HTTP/auth or privilege-escalation blocker and verified both missing-test dispositions
  (`deleg_1e60f86e`); review itself did not execute tests or inspect live credentials.
- Final full `pnpm check`, migration validation and staged diff check passed after all review
  changes with `npm_config_workspace_concurrency=1` and explicit disposable PostgreSQL
  (`proc_c7cddbe7404c`). This changes scheduling only, not assertions or timeouts. The preceding
  parallel run passed all 188 API tests but failed its 60-second teardown hook; retain that failure
  as failed evidence, not a successful run.
- PR #608's first CI run (`46630173746`, head `cbcf7183a48aa7e39dc3ec09cdf0b78384c8b58a`)
  failed `quality`: the new restricted-role fixture created cluster-global roles with the default
  NOLOGIN attribute, breaking later real-credential grant-matrix connections (SQLSTATE 28000).
  Its reused local cluster had hidden this defect. The fixture now creates absent roles with the
  canonical LOGIN/non-superuser/non-creator attributes, asserts those attributes and never alters
  existing credentials. No production role/migration/security guard was changed. On fresh local
  PostgreSQL, pricing first (8/8) then the credential grant matrix (17/17, including real pg_dump)
  both passed. The first attempted fresh-container run failed before PostgreSQL was ready; the
  successful runs followed an explicit `pg_isready` check. The full root `pnpm check`, migration
  validation and diff check then passed against that fresh cluster on the corrected fixture.
  Required exact-head CI must still verify this test-only correction.
- PR #608's second CI run (`46634629294`, head `458c109a843f2e2b8e7cb9ed1926cc336fa3716b`)
  passed root check, security validation, build and migration validation, then failed the required
  production audit on new critical advisory `GHSA-ghv9-86vm-4v8m` (Windows command injection
  in cross-spawn). Verified advisory via GitHub API and registry metadata; regenerated only the
  compatible transitive cross-spawn lock entry `7.0.6` → `7.1.2` (five replacement lines after
  formatting), without adding overrides or changing direct packages. Frozen install and the
  unchanged `pnpm audit --prod --audit-level=high` now pass. Three preexisting moderate Next.js
  advisories remain (`GHSA-7qx7-33qx-rqx2`, `GHSA-f3mh-rxg3-f5g2`, `GHSA-pc58-hwjq-p385`);
  this scoped patch does not remediate them or assert Windows runtime acceptance. A separate
  framework patch/release remains required; no audit suppression or threshold change was added.
  After the lock update, semantic comparison proved all other lockfile data unchanged; installed
  spawn preserved literal arguments. Full root check, workspace build, migration validator,
  production audit and diff check passed again on the corrected dependency graph.
- Staged gitleaks scan passed with redacted logging. Exact-head CI and production image/release
  proofs remain pending.

## Browser QA — limited local harness, mocked transport

Rendered the actual `StoreListingsWorkspace` with its real pricing component and global CSS,
using a scratch Vite harness and synthetic in-memory fetch responses. This is not authenticated
end-to-end PostgreSQL or Production proof.

- 390px and 360px RTL viewports: no horizontal overflow; both labeled forms fit their cards.
- Confirmed Persian numeric input normalizes to integer tomans; preview appears before POST.
- Enter-key confirmation saved the synthetic 365-day 995,000-toman price, refreshed the displayed
  revision/history, and moved focus to its period heading instead of losing keyboard position.
- Scoped primary-button contrast and post-save focus were corrected during this check.
- 1280px disabled-response check: pricing inputs/panel absent, existing Store remains visible,
  no overflow or React render error.
- Unit tests cover retained retry payload/idempotency key, stale conflict, auth expiry,
  disabled state and recovery. No complete accessibility audit or device acceptance is claimed.

## Still pending

PR #608 is open; successful required exact-head CI and merge remain pending.
Then the approved access/expiry/order, checkout/banner/monitoring and native lifecycle slices.
Live migration, external catalogs, paid transactions, store submission and Production activation
remain separate owner gates. No approved price has been entered in the live Admin yet.
