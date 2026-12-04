# Admin: Cafe Bazaar subscription catalog (design, pre-implementation)

Status: IMPLEMENTED (dormant, flag off); not validated against Bazaar.

## Findings that shape the design

1. Live state: `subscription_price_versions` and `native_subscription_catalog` are empty in
   production; nothing writes `native_subscription_catalog` (only reads in `apps/website`).
2. Existing Admin pattern to reuse: price panel (`SubscriptionPricingPanel`, super_admin,
   step-up, CSRF, idempotency key, `SECURITY DEFINER` functions, no direct table grant) and the
   permanent-pack Bazaar flow (copy sheet GET + per-item confirm POST + audit row). Both are
   behind `LEARNBOX_SUBSCRIPTION_ADMIN_ENABLED` / `NEXT_PUBLIC_..._UI_ENABLED`.
3. Bazaar's official subscription guide (developers.cafebazaar.ir, updated 1405-08-04):
   - product type is «اشتراک» with an interval chosen in the panel (180 and 365 days both exist);
   - subscriptions AUTO-RENEW from the user's Bazaar wallet; the user cancels in Bazaar;
   - changing a product's price makes existing subscribers get an SMS and renew at the new price
     only if they agree; Bazaar recommends publishing a NEW product id for a new price;
   - one active subscription per user per app; buying another extends the term;
   - refund window is 7 days; refunded subscriptions vanish from the user's list;
   - external purchase of the same plan must not be cheaper than in-app (equal or higher in-app is
     not allowed to exceed external: "equal or less inside the app").
     Consequence: the SKU is bound to the price AT CREATION. LearnBox's table already models this
     (`UNIQUE(provider, subscription_price_version_id)`, immutable price versions,
     `synced_price_tomans` must equal the current version to be offered).
4. The Bazaar product form fields are: product id, Persian+English title, Persian+English
   description, price including tax (RIAL), status, type. The permanent-pack sheet says
   «یک‌بار خرید»; a subscription sheet must say «اشتراک (۱۸۰ روزه/۳۶۵ روزه)» — reusing the
   permanent-pack text would produce a wrong product.
5. Tomans→rials: price_tomans × 10. Verified in `cafeBazaarManualEntry` for permanent packs.

## Scope

In: Admin read model + copy sheet + per-term confirm that writes ONE
`native_subscription_catalog` row for provider `cafe_bazaar`, behind the same flags.
Out: Myket, Sibapp/iOS (blocked until bound restore exists), contacting Bazaar, turning on any
sale/flag, changing prices, Android/website code.

## Server design

- Migration `0081`: `admin_confirm_native_subscription_sku(term_days, expected_revision, request_id,
actor, change_reason)` `SECURITY DEFINER`, `search_path` pinned, REVOKE PUBLIC, GRANT only to
  `learnbox_admin`; no table DML grant to admin. Checks inside the function (not in the HTTP layer):
  - actor has `super_admin` (price writers and SKU confirmers are the same role; permanent-pack
    publishers are not enough because this makes money flow);
  - provider = `cafe_bazaar` only (CHECK already allows `sibapp`; function refuses it);
  - price version exists AND is the CURRENT revision for its term at confirm time
    (stale sheet cannot map an old price);
  - `confirmed=true`, `synced_price_tomans = price_tomans` of that version;
  - idempotency by request_id via audit row, identical-payload replay returns the same row,
    mismatched payload → 23505;
  - one row per (provider, version) so re-confirm of a SKU for the same version is a no-op,
    and a different SKU for an already-mapped version is rejected (never silently remapped);
  - audit row `native_subscription.sku_confirmed` with term, revision, sku, price.
  - `admin_list_native_subscription_catalog(actor)` returns current price versions joined with
    their mappings and an offerable flag.
- SKU id derivation: deterministic, lowercase `[a-z0-9_.]` (matches the table CHECK), e.g.
  `learnbox.sub.d180.r1` — the revision in the id because Bazaar needs a new id for a new
  price. Generated server-side; the confirm endpoint takes the term, NOT a free-text SKU, so an
  operator cannot map a typo'd or foreign id.
- Routes: `GET /api/store/subscription-catalog` (list), `GET ...?term=180|365` (sheet text),
  `POST /api/store/subscription-catalog` (confirm with term and expected revision). Same guards as `subscription-prices`:
  flag, session, CSRF, trusted-origin, `recent` step-up (428), bounded body, strict key allowlist,
  idempotency-key UUID, `Cache-Control: no-store`, 404 when the flag is off.
- No `confirmed=false` rows and no un-confirm action in this PR. Retiring a SKU is a separate
  decision (historical SKUs must stay mapped for restore/reconcile — migration 0079 comment).

## UI design (extends the existing «قیمت‌گذاری اشتراک» panel; no new top-level screen)

Per term (۱۸۰ روزه, ۳۶۵ روزه), one card in a three-step order that mirrors the real work:

1. قیمت جاری — price + revision (already exists). Disabled hint if no price yet:
   «ابتدا قیمت را ثبت کنید».
2. ساخت در پیشخان بازار — the exact fields in Bazaar's form order, each with its own copy
   button (product id, Persian/English title, Persian/English description, price in RIALS,
   type «اشتراک ۱۸۰ روزه», status فعال) plus the whole-sheet download. Warning line: Bazaar
   auto-renews and a price change requires a new product id, so changing the price here
   later will require a new product.
3. تأیید ثبت — a checkbox-free single confirmation dialog that restates term, SKU and price in
   toman and rial, with the explicit sentence «این محصول را در بازار با همین شناسه و قیمت ساخته‌ام».
   Result states: confirmed (SKU, time, actor), stale-price (price changed after the sheet —
   re-download), already confirmed, needs step-up, flag off, unavailable.
   Always-visible status chip per term: بدون قیمت / قیمت ثبت شده، SKU ثبت نشده / SKU تأیید شده /
   قیمت تغییر کرده — SKU قدیمی (new SKU needed). A fixed notice: «تأیید ثبت فروش را فعال نمی‌کند.»

Accessibility/RTL/state coverage: semantic headings per card, `aria-live` status, 44px targets,
focus return after dialog, `dir=ltr` on SKU/rial values with a copy button, loading/empty/error/
reload-retain states, no horizontal overflow at 360px; reuse existing module CSS tokens.

## Tests required

Postgres-backed (real function): role denial (non-super_admin, content_publisher), provider
sibapp refused, stale price version refused, idempotent replay, mismatched replay, second SKU
for a mapped version refused, no direct table DML for learnbox_admin, audit row written, app
role cannot execute. Route tests: flag off 404, 401/400/428, key allowlist, body bound, CSRF.
Panel tests: each state above, copy buttons, rial = toman×10, dialog focus, no write method on GET.
Also: deployed-schema-compat count (+1 function, no new tables), route inventory, `pnpm check`.

## Rollout

Dormant by default (flag false). Deploy requires migration 0081 (additive: functions only).
Rollback: disable flag; function and rows are additive and harmless (offers still require the
website `LEARNBOX_NATIVE_SUBSCRIPTION_ENABLED`-style gate, untouched).

## Owner decisions (2026-12-04)

1. Bazaar products are created WITH Bazaar auto-renewal. Before any real sale they must be proven
   with Bazaar's 5-minute test subscription (renewal-token behaviour is unproven, see ADR 0019).
2. One price per term: the Admin price box is also what Bazaar charges (never cheaper on web).
3. Only `super_admin` may confirm a SKU.
