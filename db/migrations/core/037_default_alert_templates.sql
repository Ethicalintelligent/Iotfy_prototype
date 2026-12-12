-- 037: Global default alerts for every new vehicle, dev/aravind, 12 Dec 2026.
-- applied-when: EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'gps' AND indexname = 'alert_rule_templates_one_per_type')
-- The developer asked that the platform chooses, once for all partners and companies, which alerts
-- are created automatically when a vehicle is created (Partner Portal › Setup › Default alerts,
-- editable by the platform staff only). No new table: the existing, unused
-- gps.alert_rule_templates holds them, one row per product and alert type:
--   event_type       alert type code of Manage › Alert Configuration (e.g. OVERSPEED)
--   enabled_default  true = created automatically for a new vehicle
--   params           { "fields": { <field>: <value> }, "severity": "LOW|MEDIUM|HIGH|CRITICAL" }
-- Changes are recorded in telemetry.product_activity (ref_table 'gps.alert_rule_templates').
-- Existing vehicles and their alerts are never changed by this list.
-- Core change request: docs/core-change-requests/022_default_alert_templates.md
--
-- Run as the database owner (gps table) on the developer's own branch, after 036. Safe to run again.

BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS alert_rule_templates_one_per_type
    ON gps.alert_rule_templates (product_id, event_type);

-- Same privileges as gps.alert_configs (the screens' alert table) has today, for every role.
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'gps.alert_configs', priv) THEN
                EXECUTE format('GRANT %s ON gps.alert_rule_templates TO %I', priv, r.rolname);
            END IF;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
