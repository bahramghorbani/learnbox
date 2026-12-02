-- Dormant account-wide temporary rights. No prices, SKUs, grants of paid rights, or sale writer.
-- Default-off prelaunch only; stopping future sales must not disable already-paid access.
CREATE TABLE IF NOT EXISTS public.subscription_access_periods (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id),
  duration_days SMALLINT NOT NULL CHECK (duration_days IN (180,365)),
  starts_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  source_purchase_event_id UUID UNIQUE REFERENCES public.purchase_events(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  CHECK (isfinite(starts_at) AND isfinite(expires_at)),
  CHECK (extract(epoch FROM (expires_at - starts_at)) = duration_days::numeric * 86400)
);
CREATE INDEX IF NOT EXISTS subscription_access_user_time
  ON public.subscription_access_periods(user_id, expires_at, starts_at);

-- Lifecycle facts do not rewrite purchased start/end boundaries. No runtime writer yet.
CREATE TABLE IF NOT EXISTS public.subscription_access_revocations (
  period_id UUID PRIMARY KEY REFERENCES public.subscription_access_periods(id) ON DELETE CASCADE,
  effective_at TIMESTAMPTZ NOT NULL CHECK (isfinite(effective_at)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE OR REPLACE FUNCTION public.reject_subscription_access_rewrite()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'subscription access facts cannot be rewritten' USING ERRCODE = '55000';
END;
$$;
REVOKE ALL ON FUNCTION public.reject_subscription_access_rewrite() FROM PUBLIC;
DROP TRIGGER IF EXISTS subscription_period_no_update ON public.subscription_access_periods;
CREATE TRIGGER subscription_period_no_update BEFORE UPDATE ON public.subscription_access_periods
  FOR EACH ROW EXECUTE FUNCTION public.reject_subscription_access_rewrite();
DROP TRIGGER IF EXISTS subscription_revocation_no_update ON public.subscription_access_revocations;
CREATE TRIGGER subscription_revocation_no_update BEFORE UPDATE ON public.subscription_access_revocations
  FOR EACH ROW EXECUTE FUNCTION public.reject_subscription_access_rewrite();

-- DELETE is deliberately allowed to the trusted app service for the existing hard-delete privacy
-- flow, not a cancellation/refund API. HTTP account/session guards remain the service boundary.
REVOKE ALL ON public.subscription_access_periods, public.subscription_access_revocations FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_app') THEN
    REVOKE ALL ON public.subscription_access_periods, public.subscription_access_revocations FROM learnbox_app;
    GRANT SELECT ON public.subscription_access_periods, public.subscription_access_revocations TO learnbox_app;
    GRANT DELETE ON public.subscription_access_periods TO learnbox_app;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_admin') THEN
    REVOKE ALL ON public.subscription_access_periods, public.subscription_access_revocations FROM learnbox_admin;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_migrator') THEN
    GRANT SELECT ON public.subscription_access_periods, public.subscription_access_revocations TO learnbox_migrator;
  END IF;
END $$;

-- Serialize acquisition and technical withdrawal; deferred checking permits atomic revisions.
CREATE OR REPLACE FUNCTION public.guard_subscription_catalog_availability()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE checked_at TIMESTAMPTZ;
BEGIN
  -- A fixed transaction snapshot cannot see an acquisition committed while waiting for the lock.
  IF current_setting('transaction_isolation') NOT IN ('read committed','read uncommitted') THEN
    RAISE EXCEPTION 'subscription/catalog writes require READ COMMITTED' USING ERRCODE = '25000';
  END IF;
  PERFORM pg_advisory_xact_lock(20861201, 73);
  IF TG_TABLE_NAME = 'subscription_access_periods'
     OR (TG_TABLE_NAME = 'card_versions' AND TG_WHEN = 'BEFORE') THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;
  checked_at := clock_timestamp();
  IF EXISTS (
    SELECT 1 FROM public.subscription_access_periods sap
    WHERE sap.starts_at <= checked_at AND sap.expires_at > checked_at
      AND NOT EXISTS (SELECT 1 FROM public.subscription_access_revocations sar
                      WHERE sar.period_id=sap.id AND sar.effective_at <= checked_at)
  ) THEN
    IF TG_TABLE_NAME = 'packs' THEN
      IF OLD.status = 'published' AND (TG_OP = 'DELETE' OR NEW.status <> 'published') THEN
        RAISE EXCEPTION 'active subscriptions require published pack availability' USING ERRCODE = '55000', CONSTRAINT = 'subscription_catalog_availability';
      END IF;
    ELSIF TG_TABLE_NAME = 'pack_cards' THEN
      IF (TG_OP = 'DELETE' OR OLD.pack_id IS DISTINCT FROM NEW.pack_id OR OLD.card_id IS DISTINCT FROM NEW.card_id)
         AND EXISTS (SELECT 1 FROM public.packs WHERE id=OLD.pack_id AND status='published') THEN
        RAISE EXCEPTION 'active subscriptions require published pack membership' USING ERRCODE = '55000', CONSTRAINT = 'subscription_catalog_availability';
      END IF;
    ELSIF TG_TABLE_NAME = 'card_versions' THEN
      IF NOT EXISTS (SELECT 1 FROM public.card_versions WHERE card_id=OLD.card_id AND status='published')
         AND EXISTS (SELECT 1 FROM public.pack_cards pc JOIN public.packs p ON p.id=pc.pack_id
                     WHERE pc.card_id=OLD.card_id AND p.status='published') THEN
        RAISE EXCEPTION 'active subscriptions require a published card version' USING ERRCODE = '55000', CONSTRAINT = 'subscription_catalog_availability';
      END IF;
    END IF;
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_subscription_catalog_availability() FROM PUBLIC;
DROP TRIGGER IF EXISTS subscription_acquisition_catalog_lock ON public.subscription_access_periods;
CREATE TRIGGER subscription_acquisition_catalog_lock BEFORE INSERT ON public.subscription_access_periods
  FOR EACH ROW EXECUTE FUNCTION public.guard_subscription_catalog_availability();
DROP TRIGGER IF EXISTS subscription_pack_availability ON public.packs;
CREATE TRIGGER subscription_pack_availability BEFORE DELETE OR UPDATE OF status ON public.packs
  FOR EACH ROW EXECUTE FUNCTION public.guard_subscription_catalog_availability();
DROP TRIGGER IF EXISTS subscription_pack_membership ON public.pack_cards;
CREATE TRIGGER subscription_pack_membership BEFORE DELETE OR UPDATE OF pack_id,card_id ON public.pack_cards
  FOR EACH ROW EXECUTE FUNCTION public.guard_subscription_catalog_availability();
DROP TRIGGER IF EXISTS subscription_card_revision_lock ON public.card_versions;
CREATE TRIGGER subscription_card_revision_lock BEFORE DELETE OR UPDATE OF status,card_id ON public.card_versions
  FOR EACH ROW EXECUTE FUNCTION public.guard_subscription_catalog_availability();
DROP TRIGGER IF EXISTS subscription_card_availability ON public.card_versions;
CREATE CONSTRAINT TRIGGER subscription_card_availability AFTER UPDATE OR DELETE ON public.card_versions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (OLD.status='published')
  EXECUTE FUNCTION public.guard_subscription_catalog_availability();
