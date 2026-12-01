-- Immutable commercial price versions only; no seeded prices, paid rights or external SKUs.
-- Rollback: disable LEARNBOX_SUBSCRIPTION_ADMIN_ENABLED. Older binaries ignore this new table.
CREATE TABLE IF NOT EXISTS public.subscription_price_versions (
  id UUID PRIMARY KEY,
  duration_days INTEGER NOT NULL CHECK (duration_days IN (180, 365)),
  revision INTEGER NOT NULL CHECK (revision > 0),
  price_tomans INTEGER NOT NULL CHECK (price_tomans BETWEEN 1 AND 100000000),
  reason TEXT NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (duration_days, revision)
);

CREATE OR REPLACE FUNCTION public.reject_subscription_price_rewrite()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'subscription price versions are immutable' USING ERRCODE = '55000';
END;
$$;
DROP TRIGGER IF EXISTS subscription_price_immutable ON public.subscription_price_versions;
CREATE TRIGGER subscription_price_immutable BEFORE UPDATE OR DELETE
  ON public.subscription_price_versions FOR EACH ROW
  EXECUTE FUNCTION public.reject_subscription_price_rewrite();
REVOKE ALL ON FUNCTION public.reject_subscription_price_rewrite() FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.admin_list_subscription_prices(actor UUID)
RETURNS SETOF public.subscription_price_versions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.admin_role_assignments WHERE user_id = actor AND role = 'super_admin') THEN
    RAISE EXCEPTION 'super_admin required' USING ERRCODE = '42501';
  END IF;
  -- Two current rows plus bounded history, not an unbounded commercial export.
  RETURN QUERY
    (SELECT DISTINCT ON (duration_days) * FROM public.subscription_price_versions ORDER BY duration_days, revision DESC)
    UNION
    (SELECT * FROM public.subscription_price_versions ORDER BY created_at DESC, id LIMIT 100);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_subscription_prices(UUID) FROM PUBLIC;

-- Trust boundary: learnbox_admin is a server-only service credential, not an end-user SQL role.
-- The HTTP handler must derive actor from its verified session; callers holding this credential
-- can act as any super_admin, as with existing Admin definer functions. A caller-set GUC would
-- not authenticate a person against that same role. Credential compromise is outside this
-- function's attribution guarantee; do not describe the audit row as cryptographically signed.
CREATE OR REPLACE FUNCTION public.admin_set_subscription_price(
  days INTEGER, amount INTEGER, expected_revision INTEGER, request_id UUID, actor UUID, change_reason TEXT
) RETURNS SETOF public.subscription_price_versions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  current_revision INTEGER;
  old_amount INTEGER;
  existing public.subscription_price_versions%ROWTYPE;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.admin_role_assignments WHERE user_id = actor AND role = 'super_admin') THEN
    RAISE EXCEPTION 'super_admin required' USING ERRCODE = '42501';
  END IF;
  IF days IS NULL OR days NOT IN (180,365) OR amount IS NULL OR amount NOT BETWEEN 1 AND 100000000
     OR expected_revision IS NULL OR expected_revision < 0 OR request_id IS NULL
     OR change_reason IS NULL OR char_length(btrim(change_reason)) NOT BETWEEN 3 AND 300 THEN
    RAISE EXCEPTION 'invalid subscription price' USING ERRCODE = '22023';
  END IF;
  -- Serializes the first price too (there is no existing row to SELECT FOR UPDATE).
  PERFORM pg_advisory_xact_lock(7200, days);
  SELECT * INTO existing FROM public.subscription_price_versions WHERE id = request_id;
  IF FOUND THEN
    IF existing.duration_days <> days OR existing.price_tomans <> amount
       OR existing.revision <> expected_revision + 1 OR existing.reason <> btrim(change_reason)
       OR NOT EXISTS (SELECT 1 FROM public.audit_logs a WHERE a.entity_id = request_id
          AND a.action = 'subscription.price_set' AND a.actor_user_id = actor) THEN
      RAISE EXCEPTION 'idempotency payload mismatch' USING ERRCODE = '23505';
    END IF;
    RETURN NEXT existing;
    RETURN;
  END IF;
  SELECT revision, price_tomans INTO current_revision, old_amount
    FROM public.subscription_price_versions WHERE duration_days = days ORDER BY revision DESC LIMIT 1;
  IF COALESCE(current_revision, 0) <> expected_revision THEN
    RAISE EXCEPTION 'price changed; reload before saving' USING ERRCODE = '40001';
  END IF;
  INSERT INTO public.subscription_price_versions(id,duration_days,revision,price_tomans,reason)
    VALUES(request_id,days,expected_revision+1,amount,btrim(change_reason)) RETURNING * INTO existing;
  INSERT INTO public.audit_logs(actor_user_id,action,entity_type,entity_id,metadata)
    VALUES(actor,'subscription.price_set','subscription_price',request_id,
      jsonb_build_object('duration_days',days,'revision',expected_revision+1,
        'old_price_tomans',old_amount,'new_price_tomans',amount));
  RETURN NEXT existing;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_subscription_price(INTEGER,INTEGER,INTEGER,UUID,UUID,TEXT) FROM PUBLIC;
REVOKE ALL ON public.subscription_price_versions FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_admin') THEN
    REVOKE ALL ON public.subscription_price_versions FROM learnbox_admin;
    GRANT EXECUTE ON FUNCTION public.admin_list_subscription_prices(UUID) TO learnbox_admin;
    GRANT EXECUTE ON FUNCTION public.admin_set_subscription_price(INTEGER,INTEGER,INTEGER,UUID,UUID,TEXT) TO learnbox_admin;
    IF has_table_privilege('learnbox_admin','public.subscription_price_versions','SELECT')
       OR has_table_privilege('learnbox_admin','public.subscription_price_versions','INSERT')
       OR has_table_privilege('learnbox_admin','public.subscription_price_versions','UPDATE')
       OR has_table_privilege('learnbox_admin','public.subscription_price_versions','DELETE') THEN
      RAISE EXCEPTION '0072: admin has direct subscription price write privilege';
    END IF;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_app') THEN
    REVOKE ALL ON public.subscription_price_versions FROM learnbox_app;
    REVOKE ALL ON FUNCTION public.admin_list_subscription_prices(UUID) FROM learnbox_app;
    REVOKE ALL ON FUNCTION public.admin_set_subscription_price(INTEGER,INTEGER,INTEGER,UUID,UUID,TEXT) FROM learnbox_app;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='learnbox_migrator') THEN
    GRANT SELECT ON public.subscription_price_versions TO learnbox_migrator;
    IF NOT has_table_privilege('learnbox_migrator','public.subscription_price_versions','SELECT') THEN
      RAISE EXCEPTION '0072: backup cannot read subscription prices';
    END IF;
  END IF;
END $$;
