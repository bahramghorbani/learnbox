-- Single-use account binding for native purchase initiation. Older permanent-pack clients remain compatible while the pack-binding flag is off.
-- grants: backup SELECT follows the 0032 default privileges; only the trusted app service writes this table.
CREATE TABLE IF NOT EXISTS public.native_purchase_bindings (
  nonce_hash TEXT PRIMARY KEY CHECK (nonce_hash ~ '^[0-9a-f]{64}$'),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  provider billing_provider NOT NULL CHECK (provider IN ('cafe_bazaar','sibapp')),
  sku TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS native_purchase_bindings_expiry ON public.native_purchase_bindings(expires_at);
ALTER TABLE public.purchase_events ADD COLUMN IF NOT EXISTS native_binding_hash TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS purchase_events_native_binding_hash_unique
  ON public.purchase_events(native_binding_hash) WHERE native_binding_hash IS NOT NULL;
REVOKE ALL ON public.native_purchase_bindings FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_app') THEN
    GRANT SELECT,INSERT,UPDATE,DELETE ON public.native_purchase_bindings TO learnbox_app;
  END IF;
END $$;
