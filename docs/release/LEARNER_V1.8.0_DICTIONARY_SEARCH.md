# Learner PWA v1.8.0 — dictionary search

## Release identity

- **Product / version:** Learner PWA `v1.8.0`
- **Release tag:** [`learner/v1.8.0`](https://github.com/bahramghorbani/learnbox/releases/tag/learner/v1.8.0)
- **GitHub Release:** https://github.com/bahramghorbani/learnbox/releases/tag/learner/v1.8.0
- **Source commit:** `f3e38ca0f79b5eea2bc3cdf40c61db3d15d5f19d` (PR #605 merge commit)
- **Release date:** 2026-11-29
- **Running image:** `sha256:5d28666aff0570852f2e0bde34bcc04a9ab46383b0fca58df0a46132076742a5`
- **Transfer archive SHA-256:** `4acccab4a014ef42d78660e7282a2110074bf4881f73183d26913a5d4291d8eb`

## Scope

Dictionary search no longer silently removes matches that are already in the learner's saved vocabulary. The result now remains visible with a clear owned-word state, while dictionary and saved-vocabulary information are presented together. The release also supplies loading, empty, and error states for this surface.

No database migration, dictionary-data mutation, or learner-account mutation was performed.

## Verification

- All required CI checks on PR #605 passed for the tested source tree: `quality`, `secrets`, `mobile`, and `production-stack`.
- The production candidate was built from the exact merge commit for `linux/amd64`. Its OCI revision label and runtime `APP_SOURCE_SHA` both equal the source commit; the build verifier completed 19 checks.
- The release archive checksum matched before and after transfer to the Iran host.
- An isolated candidate using the production DB TLS and card-media mounts returned `200` for `/` and `/api/health`; anonymous dictionary search returned `401`.
- After deployment, the running container reports the declared image digest, OCI revision and runtime `APP_SOURCE_SHA` all equal the release identity; it is healthy and Caddy remains running.
- Public checks: learner root `200`, health `200` with `Cache-Control: no-store`, and anonymous dictionary search `401` with `Cache-Control: private, no-store`.

## Rollback

- Image: `learnbox-app:rollback-20261129T084957Z` (pre-release image ID `sha256:13bdb4f968ec539835137db69a0f5b0c621dca7e50c32ece71602d18677d5144`)
- Compose backup: `/home/ubuntu/learnbox/app/compose.yaml.bak-pre-dictionary-search-20261129T085959Z`

Rollback is an in-place compose digest restoration followed by `docker compose up -d --no-build app`, then identity and public-health verification.
