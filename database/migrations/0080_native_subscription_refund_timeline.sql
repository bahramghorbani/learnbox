-- Refund evidence in the append-only order timeline; no historical row rewritten.
ALTER TABLE public.purchase_order_events DROP CONSTRAINT IF EXISTS purchase_order_events_kind_check;
ALTER TABLE public.purchase_order_events ADD CONSTRAINT purchase_order_events_kind_check CHECK (
  kind IN ('order_opened','order_expired','attempt_created','attempt_reused','verified','already_entitled',
    'provider_mismatch','provider_rejected','cancelled','failed','check_unresolved','recheck_requested',
    'duplicate_verified_payment','subscription_channel_overlap','refunded')
);
