-- Retained deletion evidence only: no restored account, settlement or access grant.
-- Rollback: disable deleted-claim reconciliation; retain evidence and its check metadata.
ALTER TABLE public.purchase_ownership_claims
  ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS check_count INTEGER NOT NULL DEFAULT 0 CHECK (check_count >= 0),
  ADD COLUMN IF NOT EXISTS last_provider_code INTEGER,
  ADD COLUMN IF NOT EXISTS review_reason TEXT CHECK (review_reason IN ('provider_rejected','provider_mismatch')),
  ADD COLUMN IF NOT EXISTS recheck_requested_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS purchase_claim_reconciliation_candidates
  ON public.purchase_ownership_claims (environment, recorded_at)
  WHERE provider='zarinpal' AND status IN ('pending','cancelled','failed');
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_app') THEN
    GRANT UPDATE (status,provider_reference,last_checked_at,check_count,last_provider_code,review_reason)
      ON public.purchase_ownership_claims TO learnbox_app;
  END IF;
END $$;
