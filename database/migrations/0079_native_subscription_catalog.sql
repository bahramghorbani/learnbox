-- Provider-scoped immutable term mapping; only an operator-approved SKU/version may be launched.
-- No catalog rows or prices seeded. Historical SKUs stay mapped for restore and reconciliation.
-- grants: backup SELECT uses 0032 default privileges; trusted service has read-only access.
CREATE TABLE IF NOT EXISTS public.native_subscription_catalog (
  provider billing_provider NOT NULL CHECK (provider IN ('cafe_bazaar','sibapp')),
  sku_id TEXT NOT NULL,
  subscription_price_version_id UUID NOT NULL REFERENCES public.subscription_price_versions(id),
  synced_price_tomans INTEGER NOT NULL CHECK (synced_price_tomans>0),
  confirmed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(provider,sku_id),
  UNIQUE(provider,subscription_price_version_id),
  CHECK ((provider='cafe_bazaar' AND sku_id ~ '^[a-z0-9_.]{3,100}$')
      OR (provider='sibapp' AND sku_id ~ '^[A-Za-z0-9_-]{3,64}$'))
);
REVOKE ALL ON public.native_subscription_catalog FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS(SELECT FROM pg_roles WHERE rolname='learnbox_app') THEN
   GRANT SELECT ON public.native_subscription_catalog TO learnbox_app;
 END IF;
 IF EXISTS(SELECT FROM pg_roles WHERE rolname='learnbox_admin') THEN
   GRANT SELECT ON public.native_subscription_catalog TO learnbox_admin;
 END IF;
END $$;
