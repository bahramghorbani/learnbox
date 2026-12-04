-- Admin confirmation of ONE Cafe Bazaar subscription SKU per current price version. Functions only:
-- no tables, no seeded rows, no sale enablement. Rollback: disable LEARNBOX_SUBSCRIPTION_ADMIN_ENABLED.
-- The SKU is derived here (never caller-supplied) so a typo'd or foreign id cannot be mapped.

-- A pre-release 4-argument form had no expected-revision check; CREATE OR REPLACE cannot remove an overload.
DROP FUNCTION IF EXISTS public.admin_confirm_native_subscription_sku(INTEGER,UUID,UUID,TEXT);

CREATE OR REPLACE FUNCTION public.admin_list_native_subscription_catalog(actor UUID)
RETURNS TABLE (
  duration_days INTEGER, revision INTEGER, price_tomans INTEGER, expected_sku TEXT,
  confirmed_sku TEXT, confirmed_at TIMESTAMPTZ, offerable BOOLEAN, stale_sku TEXT
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.admin_role_assignments WHERE user_id = actor AND role = 'super_admin') THEN
    RAISE EXCEPTION 'super_admin required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT v.duration_days, v.revision, v.price_tomans,
           'learnbox.sub.d' || v.duration_days || '.r' || v.revision,
           c.sku_id, c.created_at,
           COALESCE(c.confirmed AND c.synced_price_tomans = v.price_tomans, false),
           (SELECT o.sku_id FROM public.native_subscription_catalog o
              JOIN public.subscription_price_versions ov ON ov.id = o.subscription_price_version_id
             WHERE o.provider = 'cafe_bazaar' AND o.confirmed AND ov.duration_days = v.duration_days
               AND ov.revision < v.revision ORDER BY ov.revision DESC LIMIT 1)
      FROM (SELECT DISTINCT ON (pv.duration_days) pv.* FROM public.subscription_price_versions pv
             ORDER BY pv.duration_days, pv.revision DESC) v
      LEFT JOIN public.native_subscription_catalog c
        ON c.provider = 'cafe_bazaar' AND c.subscription_price_version_id = v.id
     ORDER BY v.duration_days;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_native_subscription_catalog(UUID) FROM PUBLIC;

-- Same trust boundary as admin_set_subscription_price (0072): the HTTP layer binds actor to a session.
CREATE OR REPLACE FUNCTION public.admin_confirm_native_subscription_sku(
  term_days INTEGER, expected_revision INTEGER, request_id UUID, actor UUID, change_reason TEXT
) RETURNS SETOF public.native_subscription_catalog
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  version public.subscription_price_versions%ROWTYPE;
  mapped public.native_subscription_catalog%ROWTYPE;
  audit public.audit_logs%ROWTYPE;
  derived TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.admin_role_assignments WHERE user_id = actor AND role = 'super_admin') THEN
    RAISE EXCEPTION 'super_admin required' USING ERRCODE = '42501';
  END IF;
  IF term_days IS NULL OR term_days NOT IN (180,365) OR expected_revision IS NULL OR expected_revision < 1
     OR request_id IS NULL OR change_reason IS NULL OR char_length(btrim(change_reason)) NOT BETWEEN 3 AND 300 THEN
    RAISE EXCEPTION 'invalid subscription sku confirmation' USING ERRCODE = '22023';
  END IF;
  -- Share 0072's per-term lock: confirmation cannot race a new immutable price revision.
  PERFORM pg_advisory_xact_lock(7200, term_days);
  SELECT * INTO audit FROM public.audit_logs
   WHERE entity_id = request_id AND action = 'native_subscription.sku_confirmed';
  IF FOUND THEN
    IF audit.actor_user_id <> actor OR (audit.metadata->>'duration_days')::INTEGER <> term_days
       OR (audit.metadata->>'revision')::INTEGER <> expected_revision
       OR audit.metadata->>'reason' <> btrim(change_reason) THEN
      RAISE EXCEPTION 'idempotency payload mismatch' USING ERRCODE = '23505';
    END IF;
    RETURN QUERY SELECT * FROM public.native_subscription_catalog
      WHERE provider = 'cafe_bazaar' AND sku_id = audit.metadata->>'sku';
    RETURN;
  END IF;
  SELECT * INTO version FROM public.subscription_price_versions
   WHERE duration_days = term_days ORDER BY revision DESC LIMIT 1;
  IF NOT FOUND OR version.revision <> expected_revision THEN
    RAISE EXCEPTION 'price changed; reload before confirming' USING ERRCODE = '40001';
  END IF;
  derived := 'learnbox.sub.d' || term_days || '.r' || version.revision;
  SELECT * INTO mapped FROM public.native_subscription_catalog
   WHERE provider = 'cafe_bazaar' AND subscription_price_version_id = version.id;
  IF FOUND THEN
    -- Never remap: a different SKU for an already-mapped version is refused.
    IF mapped.sku_id <> derived THEN
      RAISE EXCEPTION 'price version already mapped to another sku' USING ERRCODE = '23505';
    END IF;
    INSERT INTO public.audit_logs(actor_user_id, action, entity_type, entity_id, metadata)
      VALUES (actor, 'native_subscription.sku_confirmed', 'native_subscription_sku', request_id,
        jsonb_build_object('duration_days', term_days, 'revision', version.revision, 'sku', derived,
          'price_tomans', version.price_tomans, 'reason', btrim(change_reason)));
    RETURN NEXT mapped;
    RETURN;
  END IF;
  INSERT INTO public.native_subscription_catalog(provider, sku_id, subscription_price_version_id, synced_price_tomans, confirmed)
    VALUES ('cafe_bazaar', derived, version.id, version.price_tomans, true) RETURNING * INTO mapped;
  INSERT INTO public.audit_logs(actor_user_id, action, entity_type, entity_id, metadata)
    VALUES (actor, 'native_subscription.sku_confirmed', 'native_subscription_sku', request_id,
      jsonb_build_object('duration_days', term_days, 'revision', version.revision, 'sku', derived,
        'price_tomans', version.price_tomans, 'reason', btrim(change_reason)));
  RETURN NEXT mapped;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_confirm_native_subscription_sku(INTEGER,INTEGER,UUID,UUID,TEXT) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_admin') THEN
    -- 0079 gave admin read-only access for the existing reader; DML is never granted.
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.native_subscription_catalog FROM learnbox_admin;
    GRANT EXECUTE ON FUNCTION public.admin_list_native_subscription_catalog(UUID) TO learnbox_admin;
    GRANT EXECUTE ON FUNCTION public.admin_confirm_native_subscription_sku(INTEGER,INTEGER,UUID,UUID,TEXT) TO learnbox_admin;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_app') THEN
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.native_subscription_catalog FROM learnbox_app;
    REVOKE ALL ON FUNCTION public.admin_list_native_subscription_catalog(UUID) FROM learnbox_app;
    REVOKE ALL ON FUNCTION public.admin_confirm_native_subscription_sku(INTEGER,INTEGER,UUID,UUID,TEXT) FROM learnbox_app;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_migrator') THEN
    GRANT SELECT ON public.native_subscription_catalog TO learnbox_migrator;
  END IF;
END $$;
