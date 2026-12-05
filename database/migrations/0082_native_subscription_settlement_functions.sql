-- Native (store) subscription settlement writers. The app role stays read/delete-only on the
-- subscription tables (0073); these definer functions are its only write path and refuse anything
-- not backed by a verified, user-owned purchase event. Rollback: drop both functions and restore
-- the exact-duration CHECK (no rows depend on either).

-- The verifier accepts the provider's own term within one hour of nominal (owner decision), and
-- access must follow the provider's real expiry, so the exact-duration CHECK would reject every
-- real store purchase. Keep a bound instead of dropping it.
ALTER TABLE public.subscription_access_periods
  DROP CONSTRAINT IF EXISTS subscription_access_periods_check1;
ALTER TABLE public.subscription_access_periods
  DROP CONSTRAINT IF EXISTS subscription_access_periods_term_check;
ALTER TABLE public.subscription_access_periods
  ADD CONSTRAINT subscription_access_periods_term_check
  CHECK (abs(extract(epoch FROM (expires_at - starts_at)) - duration_days::numeric * 86400) <= 3600);

CREATE OR REPLACE FUNCTION public.grant_native_subscription_period(
  account_id UUID, event_id UUID, term_starts TIMESTAMPTZ, term_expires TIMESTAMPTZ)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE ev public.purchase_events; days INTEGER; period_id UUID;
BEGIN
  SELECT * INTO ev FROM public.purchase_events WHERE id=event_id FOR UPDATE;
  SELECT duration_days INTO days FROM public.subscription_price_versions
    WHERE id=ev.subscription_price_version_id;
  IF ev.id IS NULL OR ev.status<>'verified' OR ev.user_id<>account_id OR days IS NULL
     OR ev.provider NOT IN ('cafe_bazaar','sibapp') OR ev.pack_id IS NOT NULL
     OR ev.expires_at IS DISTINCT FROM term_expires THEN
    RAISE EXCEPTION 'verified native subscription purchase required' USING ERRCODE='22023';
  END IF;
  period_id:=gen_random_uuid();
  INSERT INTO public.subscription_access_periods
    (id,user_id,duration_days,starts_at,expires_at,source_purchase_event_id)
    VALUES(period_id,account_id,days,term_starts,term_expires,event_id);
  RETURN period_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_native_subscription_periods(event_id UUID)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE n INTEGER;
BEGIN
  IF NOT EXISTS (SELECT FROM public.purchase_events
                 WHERE id=event_id AND status='refunded' AND subscription_price_version_id IS NOT NULL
                   AND provider IN ('cafe_bazaar','sibapp')) THEN
    RAISE EXCEPTION 'refunded native subscription purchase required' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.subscription_access_revocations(period_id,effective_at)
    SELECT id,clock_timestamp() FROM public.subscription_access_periods
    WHERE source_purchase_event_id=event_id ON CONFLICT(period_id) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

REVOKE ALL ON FUNCTION public.grant_native_subscription_period(UUID,UUID,TIMESTAMPTZ,TIMESTAMPTZ) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.revoke_native_subscription_periods(UUID) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_app') THEN
    GRANT EXECUTE ON FUNCTION public.grant_native_subscription_period(UUID,UUID,TIMESTAMPTZ,TIMESTAMPTZ) TO learnbox_app;
    GRANT EXECUTE ON FUNCTION public.revoke_native_subscription_periods(UUID) TO learnbox_app;
  END IF;
END $$;
