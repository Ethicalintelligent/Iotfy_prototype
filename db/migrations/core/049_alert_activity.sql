-- 049 (dev/heeba): Alerts page acknowledgement, investigation comments and resolution (Heeba, 17 Dec 2026;
--   schema gps as decided by the developer).
--   gps.alert_activity (new): one row per action a user takes on an alert of the Alerts page:
--     kind 'acknowledged' (optional comment), 'comment' (investigation update, text required) or
--     'resolved' (resolution remarks required). An alert is acknowledged / resolved at most once.
--     alert_key = the Alerts page's key of the alert ("<alert id>@<time>"); the page's alerts are demo
--     alerts made on screen until devices report, so there is no alert row to point to yet.
--   No demo rows.
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 034 (docs/core-change-requests/034_alert_activity.md).

BEGIN;

CREATE TABLE IF NOT EXISTS gps.alert_activity (
    id          text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 80),
    company_id  bigint NOT NULL
                REFERENCES core.company(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
    alert_key   text NOT NULL CHECK (char_length(alert_key) BETWEEN 1 AND 200),
    asset_id    bigint REFERENCES core.tracked_asset(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
    alert_type  text CHECK (alert_type IS NULL OR char_length(alert_type) <= 60),
    kind        text NOT NULL CHECK (kind IN ('acknowledged', 'comment', 'resolved')),
    body        text CHECK (body IS NULL OR char_length(body) <= 2000),
    author_id   bigint REFERENCES core.app_user(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED,
    author_name text NOT NULL CHECK (char_length(btrim(author_name)) BETWEEN 1 AND 120),
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT alert_activity_text_needed
        CHECK (kind = 'acknowledged' OR char_length(btrim(coalesce(body, ''))) > 0)
);
COMMENT ON TABLE gps.alert_activity IS
    'Alerts page: acknowledgements, investigation comments and resolutions of an alert (who, when, text).';

-- acknowledged and resolved once per alert
CREATE UNIQUE INDEX IF NOT EXISTS alert_activity_once
    ON gps.alert_activity (company_id, alert_key, kind) WHERE kind IN ('acknowledged', 'resolved');
CREATE INDEX IF NOT EXISTS alert_activity_by_alert
    ON gps.alert_activity (company_id, alert_key, created_at);

-- The same rights as gps.ticket_reads for every role that has them (the apps' iotify_prototyper).
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'gps.ticket_reads', priv) THEN
                EXECUTE format('GRANT %s ON gps.alert_activity TO %I', priv, r.rolname);
            END IF;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
