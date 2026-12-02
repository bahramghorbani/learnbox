-- Add subscription subjects to the existing order/attempt ledger; no live prices or paid facts.
-- Rollback: stop new subscription sales, retain this additive schema and already-paid access.
ALTER TABLE public.purchase_orders
  ADD COLUMN IF NOT EXISTS subscription_price_version_id UUID REFERENCES public.subscription_price_versions(id);
ALTER TABLE public.purchase_orders ALTER COLUMN pack_id DROP NOT NULL;
ALTER TABLE public.purchase_orders DROP CONSTRAINT IF EXISTS purchase_orders_subject_shape;
ALTER TABLE public.purchase_orders ADD CONSTRAINT purchase_orders_subject_shape CHECK (
  (pack_id IS NOT NULL AND subscription_price_version_id IS NULL)
  OR (pack_id IS NULL AND subscription_price_version_id IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS purchase_orders_one_open_subscription
  ON public.purchase_orders(user_id) WHERE status='open' AND subscription_price_version_id IS NOT NULL;
ALTER TABLE public.purchase_events
  ADD COLUMN IF NOT EXISTS subscription_price_version_id UUID REFERENCES public.subscription_price_versions(id);
ALTER TABLE public.purchase_events DROP CONSTRAINT IF EXISTS purchase_events_subject_shape;
ALTER TABLE public.purchase_events ADD CONSTRAINT purchase_events_subject_shape CHECK (
  (subscription_price_version_id IS NULL AND (
    (pack_id IS NOT NULL AND amount_tomans IS NOT NULL AND amount_tomans>0 AND product_id IS NULL)
    OR (product_id IS NOT NULL AND pack_id IS NULL AND amount_tomans IS NULL)
  ))
  OR (subscription_price_version_id IS NOT NULL AND pack_id IS NULL AND product_id IS NULL
      AND amount_tomans IS NOT NULL AND amount_tomans>0 AND order_id IS NOT NULL)
);

-- Deletion keeps the same minimal five-year evidence as paid pack purchases, without live user IDs.
ALTER TABLE public.purchase_ownership_claims
  ADD COLUMN IF NOT EXISTS subscription_price_version_id UUID REFERENCES public.subscription_price_versions(id),
  ADD COLUMN IF NOT EXISTS environment billing_environment,
  ADD COLUMN IF NOT EXISTS provider_amount BIGINT,
  ADD COLUMN IF NOT EXISTS provider_currency TEXT;
-- Unresolved attempts are reconciliation evidence, never an entitlement or a proven purchase.
ALTER TABLE public.purchase_ownership_claims
  ADD CONSTRAINT subscription_claim_unverified_has_no_rights CHECK (
    product_id IS NOT NULL
    OR status IN ('verified','refunded','revoked')
    OR (cardinality(entitlement_keys)=0 AND purchased_at IS NULL)
  );
ALTER TABLE public.purchase_ownership_claims DROP CONSTRAINT IF EXISTS purchase_ownership_claims_subject_shape;
ALTER TABLE public.purchase_ownership_claims ADD CONSTRAINT purchase_ownership_claims_subject_shape CHECK (
  (subscription_price_version_id IS NULL AND (
    (product_id IS NOT NULL AND pack_id IS NULL)
    OR (product_id IS NULL AND pack_id IS NOT NULL AND amount_tomans > 0 AND retain_until IS NOT NULL)
  ))
  OR (subscription_price_version_id IS NOT NULL AND product_id IS NULL AND pack_id IS NULL
      AND amount_tomans IS NOT NULL AND amount_tomans > 0 AND retain_until IS NOT NULL)
);

ALTER TABLE public.purchase_events DROP CONSTRAINT IF EXISTS purchase_events_review_reason_check;
ALTER TABLE public.purchase_events ADD CONSTRAINT purchase_events_review_reason_check CHECK (
  review_reason IS NULL OR review_reason IN ('already_entitled','provider_mismatch','provider_rejected',
    'duplicate_verified_payment','subscription_channel_overlap')
);

ALTER TABLE public.purchase_order_events DROP CONSTRAINT IF EXISTS purchase_order_events_kind_check;
ALTER TABLE public.purchase_order_events ADD CONSTRAINT purchase_order_events_kind_check CHECK (
  kind IN ('order_opened','order_expired','attempt_created','attempt_reused','verified','already_entitled',
    'provider_mismatch','provider_rejected','cancelled','failed','check_unresolved','recheck_requested',
    'duplicate_verified_payment','subscription_channel_overlap')
);

CREATE OR REPLACE FUNCTION public.reject_subscription_payment_snapshot_rewrite()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  IF (OLD.subscription_price_version_id IS NOT NULL OR NEW.subscription_price_version_id IS NOT NULL)
     AND ROW(OLD.user_id,OLD.order_id,OLD.provider,OLD.environment,OLD.provider_purchase_id,
             OLD.product_id,OLD.pack_id,OLD.amount_tomans,OLD.provider_amount,OLD.provider_currency,
             OLD.subscription_price_version_id)
         IS DISTINCT FROM
         ROW(NEW.user_id,NEW.order_id,NEW.provider,NEW.environment,NEW.provider_purchase_id,
             NEW.product_id,NEW.pack_id,NEW.amount_tomans,NEW.provider_amount,NEW.provider_currency,
             NEW.subscription_price_version_id) THEN
    RAISE EXCEPTION 'subscription payment snapshot is immutable' USING ERRCODE='55000';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.reject_subscription_payment_snapshot_rewrite() FROM PUBLIC;
DROP TRIGGER IF EXISTS subscription_payment_snapshot_immutable ON public.purchase_events;
CREATE TRIGGER subscription_payment_snapshot_immutable BEFORE UPDATE ON public.purchase_events
  FOR EACH ROW EXECUTE FUNCTION public.reject_subscription_payment_snapshot_rewrite();

CREATE OR REPLACE FUNCTION public.reject_purchase_order_snapshot_rewrite()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  IF ROW(OLD.user_id,OLD.pack_id,OLD.channel,OLD.environment,OLD.amount_tomans,
         OLD.pack_display_name,OLD.snapshot,OLD.subscription_price_version_id)
     IS DISTINCT FROM
     ROW(NEW.user_id,NEW.pack_id,NEW.channel,NEW.environment,NEW.amount_tomans,
         NEW.pack_display_name,NEW.snapshot,NEW.subscription_price_version_id) THEN
    RAISE EXCEPTION 'purchase order snapshot is immutable' USING ERRCODE='55000';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.reject_purchase_order_snapshot_rewrite() FROM PUBLIC;
DROP TRIGGER IF EXISTS purchase_order_snapshot_immutable ON public.purchase_orders;
CREATE TRIGGER purchase_order_snapshot_immutable BEFORE UPDATE ON public.purchase_orders
  FOR EACH ROW EXECUTE FUNCTION public.reject_purchase_order_snapshot_rewrite();

-- Trusted server-only credential boundary, as for the existing verified payment writer.
-- This function validates persisted facts, NOT gateway authenticity; callers must first verify
-- through the canonical provider adapter and execute this in the settlement transaction.
CREATE OR REPLACE FUNCTION public.fulfill_subscription_payment(payment_id UUID)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE
  payment public.purchase_events%ROWTYPE;
  purchase public.purchase_orders%ROWTYPE;
  price public.subscription_price_versions%ROWTYPE;
  account_id UUID;
  period_id UUID;
  start_time TIMESTAMPTZ;
BEGIN
  SELECT user_id INTO account_id FROM public.purchase_events WHERE id=payment_id;
  IF account_id IS NULL THEN
    RAISE EXCEPTION 'unknown subscription payment' USING ERRCODE='22023';
  END IF;
  -- Same account row as account deletion; serializes manual renewals for different attempts.
  PERFORM 1 FROM public.users WHERE id=account_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'unknown subscription account' USING ERRCODE='22023'; END IF;
  SELECT * INTO payment FROM public.purchase_events WHERE id=payment_id FOR UPDATE;
  IF NOT FOUND OR payment.status<>'verified' OR payment.provider<>'zarinpal'
     OR payment.subscription_price_version_id IS NULL OR payment.order_id IS NULL THEN
    RAISE EXCEPTION 'verified web subscription payment required' USING ERRCODE='22023';
  END IF;
  SELECT * INTO purchase FROM public.purchase_orders WHERE id=payment.order_id FOR UPDATE;
  SELECT * INTO price FROM public.subscription_price_versions WHERE id=payment.subscription_price_version_id;
  IF purchase.id IS NULL OR price.id IS NULL OR purchase.channel<>'web_zarinpal'
     OR purchase.user_id<>payment.user_id OR purchase.environment<>payment.environment
     OR purchase.pack_id IS NOT NULL OR payment.pack_id IS NOT NULL OR payment.product_id IS NOT NULL
     OR purchase.subscription_price_version_id IS DISTINCT FROM price.id
     OR purchase.amount_tomans<>payment.amount_tomans OR payment.amount_tomans<>price.price_tomans
     OR payment.provider_currency IS DISTINCT FROM 'IRR'
     OR payment.provider_amount IS DISTINCT FROM payment.amount_tomans::bigint*10 THEN
    RAISE EXCEPTION 'subscription payment snapshot mismatch' USING ERRCODE='22023';
  END IF;
  SELECT id INTO period_id FROM public.subscription_access_periods WHERE source_purchase_event_id=payment_id;
  IF FOUND THEN RETURN period_id; END IF;
  -- A second paid attempt for one intent is money to reconcile, not another purchased term.
  IF EXISTS (
    SELECT FROM public.subscription_access_periods sap
    JOIN public.purchase_events pe ON pe.id=sap.source_purchase_event_id
    WHERE pe.order_id=purchase.id
  ) THEN
    UPDATE public.purchase_events SET review_reason='duplicate_verified_payment' WHERE id=payment_id;
    RETURN NULL;
  END IF;
  start_time:=clock_timestamp();
  -- Never silently stack a manual web term onto a provider-managed or unbound active term.
  IF EXISTS (
    SELECT FROM public.subscription_access_periods sap
    LEFT JOIN public.subscription_access_revocations sar ON sar.period_id=sap.id
    LEFT JOIN public.purchase_events pe ON pe.id=sap.source_purchase_event_id
    WHERE sap.user_id=account_id AND sap.expires_at>start_time
      AND (sar.effective_at IS NULL OR sar.effective_at>start_time)
      AND (pe.provider IS DISTINCT FROM 'zarinpal' OR pe.environment IS DISTINCT FROM payment.environment)
  ) THEN
    UPDATE public.purchase_events SET review_reason='subscription_channel_overlap' WHERE id=payment_id;
    UPDATE public.purchase_orders SET status='needs_review',updated_at=clock_timestamp() WHERE id=purchase.id;
    RETURN NULL;
  END IF;
  SELECT GREATEST(start_time,COALESCE(MAX(LEAST(sap.expires_at,COALESCE(sar.effective_at,sap.expires_at))),start_time))
    INTO start_time FROM public.subscription_access_periods sap
    LEFT JOIN public.subscription_access_revocations sar ON sar.period_id=sap.id
    WHERE sap.user_id=account_id AND sap.expires_at>start_time
      AND (sar.effective_at IS NULL OR sar.effective_at>start_time);
  period_id:=gen_random_uuid();
  INSERT INTO public.subscription_access_periods
    (id,user_id,duration_days,starts_at,expires_at,source_purchase_event_id)
    VALUES(period_id,account_id,price.duration_days,start_time,
           start_time+price.duration_days*86400*interval '1 second',payment_id);
  UPDATE public.purchase_orders SET status='fulfilled',updated_at=clock_timestamp() WHERE id=purchase.id;
  RETURN period_id;
END;
$$;
REVOKE ALL ON FUNCTION public.fulfill_subscription_payment(UUID) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS(SELECT FROM pg_roles WHERE rolname='learnbox_admin') THEN
    GRANT SELECT(id,duration_days) ON public.subscription_price_versions TO learnbox_admin;
    GRANT SELECT(id,source_purchase_event_id,starts_at,expires_at) ON public.subscription_access_periods TO learnbox_admin;
    GRANT SELECT(period_id,effective_at) ON public.subscription_access_revocations TO learnbox_admin;
  END IF;
  IF EXISTS(SELECT FROM pg_roles WHERE rolname='learnbox_app') THEN
    GRANT SELECT(id,duration_days,revision,price_tomans) ON public.subscription_price_versions TO learnbox_app;
    GRANT EXECUTE ON FUNCTION public.fulfill_subscription_payment(UUID) TO learnbox_app;
  END IF;
END $$;
