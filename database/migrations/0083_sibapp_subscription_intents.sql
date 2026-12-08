-- Durable server-side correlation for SibApp subscription restore after iOS process loss/reinstall.
-- Stores only the SHA-256 of the opaque provider payload; the raw payload never reaches database logs.
CREATE TABLE IF NOT EXISTS public.sibapp_subscription_intents (
  payload_hash TEXT PRIMARY KEY CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  sku_id TEXT NOT NULL CHECK (sku_id ~ '^[A-Za-z0-9_-]{3,64}$'),
  subscription_price_version_id UUID NOT NULL REFERENCES public.subscription_price_versions(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS sibapp_subscription_intents_user_sku
  ON public.sibapp_subscription_intents(user_id, sku_id);
REVOKE ALL ON public.sibapp_subscription_intents FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_app') THEN
    GRANT SELECT, INSERT ON public.sibapp_subscription_intents TO learnbox_app;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_migrator') THEN
    GRANT SELECT ON public.sibapp_subscription_intents TO learnbox_migrator;
  END IF;
END $$;
