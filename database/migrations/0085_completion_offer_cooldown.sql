-- Account-scoped completion offer cooldown; no changes to catalogue, free packs or review data.
CREATE TABLE IF NOT EXISTS learner_completion_offer_cooldowns (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  last_shown_at timestamptz,
  dismissed_at timestamptz
);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'learnbox_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON learner_completion_offer_cooldowns TO learnbox_app;
    IF NOT has_table_privilege('learnbox_app', 'learner_completion_offer_cooldowns', 'UPDATE')
       OR NOT has_table_privilege('learnbox_app', 'learner_completion_offer_cooldowns', 'DELETE') THEN
      RAISE EXCEPTION 'completion offer app grants missing';
    END IF;
  END IF;
END $$;
