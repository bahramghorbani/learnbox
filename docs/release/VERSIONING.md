# Versioning and GitHub Releases

Authoritative rules for how LearnBox products are versioned, tagged and released. This document
is the single source of truth for version numbers and release tags; `CHANGELOG.md` records what
each released version contained, and `docs/release/` holds the per-release evidence records.

Creating a Git tag, publishing a GitHub Release and deploying to Production are three distinct
actions; merging a PR implies none of them.

**Delegation (owner decision, 2026-11-15).** The owner has delegated version management of every
LearnBox product to the repository's AI maintainer: choosing version numbers, bumping version
sources, writing `CHANGELOG.md`, creating tags and publishing GitHub Releases. These no longer wait
for a per-release owner approval. Still separately gated: store submission and store-side actions
(signing material is owner-held), Production deployment under its own runbooks, and legal or
public-launch decisions. A deployment that ships user-visible change must be followed by its
release in the same work session, so Production never runs unversioned change for long.

## Products and their version lines

LearnBox ships five products that version **independently**. A change to one never renumbers
another.

| Product                           | Authoritative version source                                                                    | Tag namespace    | Published releases so far                                       |
| --------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------- | --------------------------------------------------------------- |
| Learner PWA (`apps/website`)      | `apps/website/package.json` → `version`                                                         | `learner/vX.Y.Z` | `learner/v1.2.2` … `learner/v1.10.0` (legacy `v1.0.0`–`v1.2.1`) |
| Admin Web (`apps/admin`)          | `apps/admin/package.json` → `version`                                                           | `admin/vX.Y.Z`   | `admin/v1.0.0` … `admin/v1.8.1`                                 |
| Android (`apps/android`)          | `apps/android/app/build.gradle.kts` → `versionName` / `versionCode`                             | `android/vX.Y.Z` | `android/v0.1.1` … `android/v0.1.3`                             |
| iOS (`apps/ios`)                  | `apps/ios/LearnBox.xcodeproj/project.pbxproj` → `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` | `ios/vX.Y.Z`     | `ios/v0.1.1`                                                    |
| Landing (`apps/learnbox-website`) | `apps/learnbox-website/package.json` → `version`                                                | `landing/vX.Y.Z` | `landing/v1.0.1`                                                |

`scripts/validate-version-sources.mjs` (`pnpm verify:version-sources`) enforces that each product
reads only its own source, that no product can display another's version, and that no accessor
carries a hardcoded fallback version.

### Preserved history

Tags `v1.0.0`, `v1.1.0`, `v1.2.0` and `v1.2.1` are the historical repository-wide line. They
described learner-facing releases and remain valid, immutable history; they are never renamed,
moved or deleted. The Learner PWA continues that numbering under its new namespace (its first
namespaced release was `learner/v1.2.2`); the number does not restart.

Admin Web ran in Production at `0.1.0` with no release until its first release, `admin/v1.0.0`
(2026-11-15). `admin/v1.1.0` added the manual Café Bazaar product-entry workflow on 2026-11-21;
`admin/v1.2.0` was released later that day to show each package's exact SibApp label in the Store
workspace.

Landing `v1.0.1` is its first release (2026-11-22). It fixes long dictionary words so their
letter tiles wrap into readable rows instead of clipping or shrinking. Its Production image records
source commit `8195c4027374b6fcf00d09de1806e2b8dcebce8a` in both its OCI revision label and runtime
`APP_SOURCE_SHA`.

Android `0.1.2+3` is published on Myket (2026-11-08) with GitHub Release `android/v0.1.2`; Café
Bazaar published it and then disabled it on 2026-11-14 pending a Google Play Protect warning, so
Bazaar users receive `0.1.1+2` again. iOS `0.1.1` (build `2`) is published on Sibapp with
`ios/v0.1.1`. Store publication is recorded in [`STORE_SUBMISSIONS.md`](STORE_SUBMISSIONS.md), never inferred from source. Every future store build must take its build number from that ledger, not from the checked-in value alone.

## Semantic Versioning

`MAJOR.MINOR.PATCH` per product:

- **MAJOR** — a breaking change for that product's users or clients (removed learner capability,
  incompatible API contract, forced re-authentication, data shape a prior client cannot read).
- **MINOR** — backward-compatible capability (a new screen, a new admin workflow, a new flag).
- **PATCH** — backward-compatible fix, security hardening or copy correction.

### Prereleases

Prerelease identifiers are appended with a dot-separated counter and sort before the final
release:

```
learner/v1.3.0-beta.1    admin/v1.0.0-rc.2    android/v1.0.0-beta.1
```

Use `beta` for a build under active validation and `rc` for a candidate believed releasable. A
prerelease GitHub Release is published with the **pre-release** flag set, never as `Latest`.

## GitHub Release contents

Every GitHub Release, for every product, states:

1. **Product and version** — the tag itself, e.g. `admin/v1.0.0`.
2. **Source commit** — the full 40-character SHA the release was built from, reachable from
   `main`. The tag points at that commit and never moves.
3. **Release date** — UTC date of publication.
4. **Release notes** — what changed, in the same voice as `CHANGELOG.md`; breaking changes first.
5. **Build artifact and checksum** — when an artifact exists:
   - Learner PWA and Admin Web ship as container images. Record the image digest
     (`sha256:…`); the digest _is_ the checksum, and the image carries the commit as the OCI
     `org.opencontainers.image.revision` label and the runtime `APP_SOURCE_SHA` env var.
   - Android ships as a signed AAB/APK. Record the file name and its SHA-256.
   - A release with no artifact (documentation, tooling) says so explicitly.
6. **Deployment or distribution status** — one of: _not deployed_, _deployed to Production on
   `<date>`_, _rolled back_, or for Android _submitted to Café Bazaar / Google Play_ versus
   _published_. A GitHub Release never implies deployment.

Nothing in a release body may contain a secret, credential, phone number or personal data.

## Android releases

`apps/android` is a Kotlin native shell around the existing Learner PWA. Its checked-in version is `0.1.2+3`; store state is in the ledger. The permanent signing identity is external to the repository. Bazaar implementation and publication remain separately gated by [`CAFE_BAZAAR_MULTICHANNEL_COMMERCE_ROADMAP.md`](../planning/CAFE_BAZAAR_MULTICHANNEL_COMMERCE_ROADMAP.md).

- **versionName** is the Android component SemVer string and matches the `android/vX.Y.Z` tag when a GitHub Release is authorized.
- **versionCode** is a separate integer. It is never reused within a store — not across a rollback, re-signed artifact or store rejection — and the next build for **any** store takes the highest code submitted to **any** store plus one, so the stores stay aligned. (Historical exception: the first Myket and Bazaar builds are separate flavor artifacts that both use code 2.) It lives beside `versionName` in `apps/android/app/build.gradle.kts`.
- **Channel is artifact metadata, not a new app version line.** A Bazaar artifact may be named `learnbox-android-bazaar-v0.2.0+3.apk`, but it remains one Android component with the same signed application identity and global versionCode sequence.
- **Signed artifact handling** — the upload/signing key and keystore are owner-held secrets. They are never committed, never placed in CI without an owner decision, and never stored in this repository. The GitHub Release records the artifact's SHA-256 so a store binary can be matched back to a commit; the signing material itself never appears in the release.
- **Backend compatibility** — Android is a client of the same Learner backend as the PWA. It shares accounts, progress, entitlements and the review-sync contract; it does not get its own database, its own account namespace or a divergent sync protocol. An Android release that needs a server change depends on that server release and must state the minimum backend version it requires.
- **Store publication is separate** — publishing `android/v1.0.0` on GitHub does not submit, release or roll out anything on Café Bazaar or Google Play. Store submission, staged rollout and store takedown are independent owner-authorized actions, tracked in the release's distribution status.

## iOS releases

`apps/ios` is a SwiftUI `WKWebView` shell around the Learner PWA, distributed through Sibapp
(bundle `ir.learnbox.app`). The same rules as Android apply:

- **MARKETING_VERSION** is the iOS SemVer string and matches the `ios/vX.Y.Z` tag.
- **CURRENT_PROJECT_VERSION** (build number) is an integer that increases on every build
  submitted to a store and is never reused. Debug and Release configurations carry the same values.
- The IPA's SHA-256 is recorded in the ledger; the signature is added by Sibapp and is not ours.

## Store submissions ledger

[`STORE_SUBMISSIONS.md`](STORE_SUBMISSIONS.md) is the append-only record of every binary sent to a
store: platform, store, version, build number, source commit, artifact SHA-256, date and status.
Rows are only appended or have their status updated; a row is never deleted or renumbered.
`pnpm verify:version-sources` fails when:

- a build number is recorded for two different artifacts in the same store (reuse), or
- the checked-in `versionCode` / `CURRENT_PROJECT_VERSION` is lower than the highest submitted one.

Before a new store build: bump the build number above the ledger maximum (and the version per
SemVer) in a PR, build from the merged commit, then append the ledger row in the same or a
follow-up PR.

## Native shell and server compatibility

The Android and iOS shells load the Learner PWA from the server, so a server deployment reaches
every installed shell at once, while a shell update reaches users only when they update from the
store — often weeks later, sometimes never. Therefore:

- The bridge contract (`window.LearnBoxNative`, `LearnBoxNativeCallbacks.onPurchaseResult`, the
  `learnbox://` return URL, store channel names and purchase payloads) is **additive only**. A
  server change may add fields or methods; it may not remove, rename or change the meaning of one
  that any published shell in the ledger still uses.
- A change that genuinely needs a newer shell must keep the old path working and feature-detect the
  new one, until the old shell's ledger rows are marked `superseded` and the owner accepts dropping it.

## Release procedure

1. Merge the change through a reviewed PR with all four required checks green.
2. Decide the new version per the rules above and update that product's version source in its
   own PR (or in the feature PR when the release is immediate).
3. Confirm store state from the stores' public pages (not from memory) before releasing a native
   build; a native build is released only once a store publishes it.
4. Create the annotated tag on the exact released commit and publish the GitHub Release with the
   six fields above.
5. Deploy, if deploying, as a separately authorized action; then update the release's deployment
   status and the relevant record in `docs/release/`.

Rollback never rewrites a tag or deletes a release. It ships a new patch version, or redeploys a
previously released artifact, and the superseded release is annotated with its new status.
