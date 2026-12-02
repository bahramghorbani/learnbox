# Privacy data map

Sensitive data: phone E.164, authentication/session metadata, learning history, personal-card free text, and purchases. Minimize collection, encrypt in transit/at rest, restrict admin access, and define retention before production.

## Purchase evidence after account deletion

Owner product decision (2026-10-17). It is not legal advice, and possible legal requirements must
be checked separately before launch.

- Kept for **5 years from account deletion** in `purchase_ownership_claims`. `retain_until` is
  written in the deletion transaction (`now() + 5 years`).
- Fields: `provider`, Authority (`provider_purchase_id`), RefID (`provider_reference`), `pack_id`,
  `amount_tomans`, `status`, `purchased_at`, `recorded_at`, `entitlement_keys`, `subject_hash`,
  `retain_until`, `preserved_by_deletion_id`, `id`. Profile, sessions, phone, name, learning data,
  card data and gateway bodies are not kept.
- Additive migration 0075 also preserves `subscription_price_version_id`, `environment`,
  `provider_amount` and `provider_currency` for subscription attempts and unresolved web-pack
  attempts. These identify the immutable commercial term and exact provider settlement unit.
  Pending/cancelled/failed attempts may have received money during an external verification race;
  they retain a recovery handle but **no entitlement keys and no purchased_at timestamp**.
  Their status is not changed to verified by deletion. Existing settled evidence remains settled.
- Retention starts at deletion for unresolved attempts too; no automatic purge is introduced.
- Migration 0076 adds bounded operational metadata (`last_checked_at`, `check_count`,
  `last_provider_code`, `review_reason`, `recheck_requested_at`) under the same retention/access
  boundary. Independently default-off machine reconciliation may verify stored Zarinpal
  Authority/IRR amount/environment and update **evidence only**. It does not create accounts,
  live purchases, entitlements, subscription periods, purchase timestamps or refunds. The machine
  response contains aggregate counts only; Admin and learner surfaces still show no claims.
  Technical implementation does not activate the worker, migrate a live database or authorize
  a payment/refund. Explicit support requests remain restricted database operations, not a new
  Admin read surface; see the commerce contract extension.
- Classification: **pseudonymous personal data**, not anonymous. Authority and RefID link to the
  gateway's payer records. `subject_hash` is a keyed phone hash and can be re-identified by whoever
  holds the key; when no phone was on file it embeds the former user id.
- After expiry nothing is deleted automatically. The manual purge procedure and the backup caveat are
  in `docs/architecture/COMMERCE_CORE_CONTRACT.md` §10.3.
