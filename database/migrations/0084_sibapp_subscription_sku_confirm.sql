-- Admin confirmation of ONE SibApp subscription package per current price version. Function only:
-- no tables, no seeded rows, no sale enablement. Rollback: disable LEARNBOX_SUBSCRIPTION_ADMIN_ENABLED.
-- Unlike Cafe Bazaar the SKU is SibApp's opaque package id, so the operator supplies it; it is
-- format-checked here and a price version can never be remapped to another package.
CREATE OR REPLACE FUNCTION public.admin_list_sibapp_subscription_catalog(actor UUID)
RETURNS TABLE (duration_days INTEGER, revision INTEGER, price_tomans INTEGER,
  confirmed_sku TEXT, confirmed_at TIMESTAMPTZ, offerable BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.admin_role_assignments WHERE user_id = actor AND role = 'super_admin') THEN
    RAISE EXCEPTION 'super_admin required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT v.duration_days, v.revision, v.price_tomans, c.sku_id, c.created_at,
           COALESCE(c.confirmed AND c.synced_price_tomans = v.price_tomans, false)
      FROM (SELECT DISTINCT ON (pv.duration_days) pv.* FROM public.subscription_price_versions pv
             ORDER BY pv.duration_days, pv.revision DESC) v
      LEFT JOIN public.native_subscription_catalog c
        ON c.provider = 'sibapp' AND c.subscription_price_version_id = v.id
     ORDER BY v.duration_days;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_sibapp_subscription_catalog(UUID) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.admin_confirm_sibapp_subscription_sku(
  term_days INTEGER, expected_revision INTEGER, package_id TEXT, request_id UUID, actor UUID, change_reason TEXT
) RETURNS SETOF public.native_subscription_catalog
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  version public.subscription_price_versions%ROWTYPE;
  mapped public.native_subscription_catalog%ROWTYPE;
  audit public.audit_logs%ROWTYPE;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.admin_role_assignments WHERE user_id = actor AND role = 'super_admin') THEN
    RAISE EXCEPTION 'super_admin required' USING ERRCODE = '42501';
  END IF;
  IF term_days IS NULL OR term_days NOT IN (180,365) OR expected_revision IS NULL OR expected_revision < 1
     OR package_id IS NULL OR package_id !~ '^[A-Za-z0-9_-]{3,64}$'
     OR request_id IS NULL OR change_reason IS NULL OR char_length(btrim(change_reason)) NOT BETWEEN 3 AND 300 THEN
    RAISE EXCEPTION 'invalid subscription sku confirmation' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(7200, term_days);
  SELECT * INTO audit FROM public.audit_logs
   WHERE entity_id = request_id AND action = 'native_subscription.sibapp_sku_confirmed';
  IF FOUND THEN
    IF audit.actor_user_id <> actor OR (audit.metadata->>'duration_days')::INTEGER <> term_days
       OR (audit.metadata->>'revision')::INTEGER <> expected_revision
       OR audit.metadata->>'sku' <> package_id OR audit.metadata->>'reason' <> btrim(change_reason) THEN
      RAISE EXCEPTION 'idempotency payload mismatch' USING ERRCODE = '23505';
    END IF;
    RETURN QUERY SELECT * FROM public.native_subscription_catalog
      WHERE provider = 'sibapp' AND sku_id = package_id;
    RETURN;
  END IF;
  SELECT * INTO version FROM public.subscription_price_versions
   WHERE duration_days = term_days ORDER BY revision DESC LIMIT 1;
  IF NOT FOUND OR version.revision <> expected_revision THEN
    RAISE EXCEPTION 'price changed; reload before confirming' USING ERRCODE = '40001';
  END IF;
  SELECT * INTO mapped FROM public.native_subscription_catalog
   WHERE provider = 'sibapp' AND subscription_price_version_id = version.id;
  IF FOUND THEN
    IF mapped.sku_id <> package_id THEN
      RAISE EXCEPTION 'price version already mapped to another sku' USING ERRCODE = '23505';
    END IF;
  ELSE
    -- PK(provider,sku_id): a package id already used by another term/version raises 23505.
    INSERT INTO public.native_subscription_catalog(provider, sku_id, subscription_price_version_id, synced_price_tomans, confirmed)
      VALUES ('sibapp', package_id, version.id, version.price_tomans, true) RETURNING * INTO mapped;
  END IF;
  INSERT INTO public.audit_logs(actor_user_id, action, entity_type, entity_id, metadata)
    VALUES (actor, 'native_subscription.sibapp_sku_confirmed', 'native_subscription_sku', request_id,
      jsonb_build_object('duration_days', term_days, 'revision', version.revision, 'sku', package_id,
        'price_tomans', version.price_tomans, 'reason', btrim(change_reason)));
  RETURN NEXT mapped;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_confirm_sibapp_subscription_sku(INTEGER,INTEGER,TEXT,UUID,UUID,TEXT) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_admin') THEN
    GRANT EXECUTE ON FUNCTION public.admin_list_sibapp_subscription_catalog(UUID) TO learnbox_admin;
    GRANT EXECUTE ON FUNCTION public.admin_confirm_sibapp_subscription_sku(INTEGER,INTEGER,TEXT,UUID,UUID,TEXT) TO learnbox_admin;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_app') THEN
    REVOKE ALL ON FUNCTION public.admin_list_sibapp_subscription_catalog(UUID) FROM learnbox_app;
    REVOKE ALL ON FUNCTION public.admin_confirm_sibapp_subscription_sku(INTEGER,INTEGER,TEXT,UUID,UUID,TEXT) FROM learnbox_app;
  END IF;
END $$;
