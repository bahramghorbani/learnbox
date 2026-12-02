-- Keep 0070's runtime no-DELETE boundary; expose only account-scoped privacy cleanup.
CREATE OR REPLACE FUNCTION public.delete_account_support_tickets(target_user_id UUID)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE deleted_count INTEGER;
BEGIN
  -- Trusted app service derives this account from the authenticated deletion request.
  DELETE FROM public.support_tickets WHERE user_id = target_user_id;
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_account_support_tickets(UUID) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_app') THEN
    GRANT EXECUTE ON FUNCTION public.delete_account_support_tickets(UUID) TO learnbox_app;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_admin') THEN
    REVOKE ALL ON FUNCTION public.delete_account_support_tickets(UUID) FROM learnbox_admin;
  END IF;
END $$;
