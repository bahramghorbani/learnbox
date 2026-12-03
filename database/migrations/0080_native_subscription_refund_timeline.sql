-- Refund evidence in the append-only order timeline; validate before removing the old guard.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'purchase_order_events_kind_expanded_check'
      AND conrelid = 'public.purchase_order_events'::regclass
  ) THEN
    ALTER TABLE public.purchase_order_events
      ADD CONSTRAINT purchase_order_events_kind_expanded_check CHECK (
        kind IN ('order_opened','order_expired','attempt_created','attempt_reused','verified','already_entitled',
          'provider_mismatch','provider_rejected','cancelled','failed','check_unresolved','recheck_requested',
          'duplicate_verified_payment','subscription_channel_overlap','refunded')
      ) NOT VALID;
  END IF;
END $$;
ALTER TABLE public.purchase_order_events VALIDATE CONSTRAINT purchase_order_events_kind_expanded_check;
ALTER TABLE public.purchase_order_events DROP CONSTRAINT IF EXISTS purchase_order_events_kind_check;
