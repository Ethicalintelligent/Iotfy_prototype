-- 035 (numbered 033 on dev/azeem): Fleet Management (N003) Planning, Vendors and Administration, dev/azeem, 7 Dec 2026.
-- Schema chosen by the developer: gps.
--   gps.fleet_vendors         workshops, fuel stations, tyre dealers, insurers, parts suppliers
--                             (the expense forms pick their workshop / station / vendor / insurer here)
--   gps.fleet_alert_settings  Administration › Alert Configuration: one row per alert type
--                             (on / off, severity, days before, limit, vehicles, channels, recipients)
--   gps.fleet_setup_lists     Administration lists the forms use (expense categories, maintenance
--                             types, service tasks, incident types, payment modes, fuel types…)
--   gps.fleet_preventive_maintenance.plan_type   Preventive | Repair | Inspection (Planning & Scheduling)
--   gps.fleet_maintenance_expenses.plan_id       the planned job a maintenance expense completed
-- Additive only. Run as the database owner (or iotify_dev with CREATE on gps) on the developer's
-- own branch. Safe to run again. Reaches main only through docs/core-change-requests/020.

BEGIN;

CREATE TABLE IF NOT EXISTS gps.fleet_vendors (
    id              text PRIMARY KEY,
    company_id      bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    name            text NOT NULL,
    vendor_type     text NOT NULL,
    contact_person  text,
    phone           text,
    email           text,
    address         text,
    city            text,
    services        text,
    tax_no          text,
    payment_terms   text,
    rating          integer,
    status          text NOT NULL DEFAULT 'Active',
    notes           text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, name)
);

CREATE TABLE IF NOT EXISTS gps.fleet_alert_settings (
    id           text PRIMARY KEY,
    company_id   bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    alert_type   text NOT NULL,
    category     text,
    enabled      text NOT NULL DEFAULT 'Yes',
    severity     text NOT NULL DEFAULT 'Medium',
    days_before  integer,
    threshold    numeric(12, 2),
    applies_to   text NOT NULL DEFAULT 'All Vehicles',
    vehicle_ids  text[],
    channels     text[],
    recipients   text,
    notes        text,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, alert_type)
);

CREATE TABLE IF NOT EXISTS gps.fleet_setup_lists (
    id           text PRIMARY KEY,
    company_id   bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    list         text NOT NULL,
    value        text NOT NULL,
    sort         integer,
    status       text NOT NULL DEFAULT 'Active',
    description  text,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, list, value)
);

ALTER TABLE gps.fleet_preventive_maintenance
    ADD COLUMN IF NOT EXISTS plan_type text NOT NULL DEFAULT 'Preventive';
ALTER TABLE gps.fleet_maintenance_expenses
    ADD COLUMN IF NOT EXISTS plan_id text REFERENCES gps.fleet_preventive_maintenance (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS fleet_vendors_company_idx ON gps.fleet_vendors (company_id, vendor_type);
CREATE INDEX IF NOT EXISTS fleet_setup_lists_company_idx ON gps.fleet_setup_lists (company_id, list);

-- Same privileges as gps.tickets has today, for every role.
DO $$
DECLARE
    r    record;
    t    text;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH t IN ARRAY ARRAY['gps.fleet_vendors', 'gps.fleet_alert_settings', 'gps.fleet_setup_lists'] LOOP
            FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
                IF has_table_privilege(r.rolname, 'gps.tickets', priv) THEN
                    EXECUTE format('GRANT %s ON %s TO %I', priv, t, r.rolname);
                END IF;
            END LOOP;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
