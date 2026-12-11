-- 034 (numbered 032 on dev/azeem): Fleet Management (N003) Manage screens, dev/azeem, 7 Dec 2026.
-- Tables for Add / Edit / Delete of the fleet's running costs, documents and incidents. Schema
-- chosen by the developer: gps (records people type in, hanging off existing vehicles).
--   gps.fleet_fuel_expenses          fill-ups (litres, rate, amount, odometer, station)
--   gps.fleet_maintenance_expenses   repairs and breakdown jobs (labour, parts, tax, total)
--   gps.fleet_preventive_maintenance planned services (interval km / days, last and next due, cost)
--   gps.fleet_tyre_expenses          tyre fitment, replacement, repair, rotation (position, cost)
--   gps.fleet_insurance_policies     policies (insurer, type, period, premium, insured value)
--   gps.fleet_document_types         the company's document types (expiry needed, reminder days)
--   gps.fleet_vehicle_documents      each vehicle's documents (number, issue / expiry, cost); files
--                                    in core.documents (owner_table 'fleet_vehicle_documents')
--   gps.fleet_incidents              accidents, theft, damage (severity, claim, cost, status)
--   gps.fleet_other_expenses         tolls, parking, fines, permits, cleaning and the rest
-- Every row belongs to a company and (except document types) a vehicle (core.tracked_asset);
-- the driver is a core.operators row. A deleted vehicle takes its records with it, a deleted
-- operator leaves the record without a driver. Text ids made by the app (e.g. C1-FUE-1001).
-- Additive only. Run as iotify_dev on the developer's own branch. Safe to run again. Reaches
-- main only through docs/core-change-requests/ (Fleet Management manage tables).

BEGIN;

CREATE TABLE IF NOT EXISTS gps.fleet_fuel_expenses (
    id            text PRIMARY KEY,
    company_id    bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    asset_id      bigint NOT NULL REFERENCES core.tracked_asset (id) ON DELETE CASCADE,
    operator_id   text REFERENCES core.operators (id) ON DELETE SET NULL,
    filled_on     date NOT NULL,
    fuel_type     text,
    quantity_l    numeric(10, 2),
    rate_per_l    numeric(10, 2),
    amount        numeric(12, 2) NOT NULL,
    odometer_km   numeric(12, 1),
    full_tank     text,
    station       text,
    payment_mode  text,
    receipt_no    text,
    notes         text,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gps.fleet_maintenance_expenses (
    id                text PRIMARY KEY,
    company_id        bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    asset_id          bigint NOT NULL REFERENCES core.tracked_asset (id) ON DELETE CASCADE,
    operator_id       text REFERENCES core.operators (id) ON DELETE SET NULL,
    service_date      date NOT NULL,
    maintenance_type  text NOT NULL,
    workshop          text,
    odometer_km       numeric(12, 1),
    labour_cost       numeric(12, 2),
    parts_cost        numeric(12, 2),
    tax_amount        numeric(12, 2),
    total_amount      numeric(12, 2) NOT NULL,
    invoice_no        text,
    payment_mode      text,
    status            text NOT NULL DEFAULT 'Completed',
    downtime_days     numeric(6, 1),
    description       text,
    notes             text,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gps.fleet_preventive_maintenance (
    id                 text PRIMARY KEY,
    company_id         bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    asset_id           bigint NOT NULL REFERENCES core.tracked_asset (id) ON DELETE CASCADE,
    service_task       text NOT NULL,
    interval_km        numeric(12, 1),
    interval_days      integer,
    last_service_date  date,
    last_service_km    numeric(12, 1),
    next_due_date      date,
    next_due_km        numeric(12, 1),
    estimated_cost     numeric(12, 2),
    actual_cost        numeric(12, 2),
    workshop           text,
    status             text NOT NULL DEFAULT 'Upcoming',
    reminder_days      integer,
    notes              text,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gps.fleet_tyre_expenses (
    id                text PRIMARY KEY,
    company_id        bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    asset_id          bigint NOT NULL REFERENCES core.tracked_asset (id) ON DELETE CASCADE,
    tyre_date         date NOT NULL,
    activity          text NOT NULL,
    tyre_position     text,
    brand             text,
    tyre_size         text,
    serial_no         text,
    quantity          integer,
    unit_cost         numeric(12, 2),
    total_amount      numeric(12, 2) NOT NULL,
    odometer_km       numeric(12, 1),
    expected_life_km  numeric(12, 1),
    vendor            text,
    warranty_until    date,
    notes             text,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gps.fleet_insurance_policies (
    id              text PRIMARY KEY,
    company_id      bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    asset_id        bigint NOT NULL REFERENCES core.tracked_asset (id) ON DELETE CASCADE,
    policy_no       text NOT NULL,
    insurer         text NOT NULL,
    policy_type     text,
    start_date      date NOT NULL,
    end_date        date NOT NULL,
    premium_amount  numeric(12, 2) NOT NULL,
    insured_value   numeric(14, 2),
    payment_mode    text,
    agent_name      text,
    agent_contact   text,
    reminder_days   integer,
    status          text NOT NULL DEFAULT 'Active',
    notes           text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gps.fleet_document_types (
    id               text PRIMARY KEY,
    company_id       bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    name             text NOT NULL,
    category         text,
    requires_expiry  text NOT NULL DEFAULT 'Yes',
    reminder_days    integer,
    mandatory        text NOT NULL DEFAULT 'No',
    description      text,
    status           text NOT NULL DEFAULT 'Active',
    created_at       timestamptz NOT NULL DEFAULT now(),
    updated_at       timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, name)
);

CREATE TABLE IF NOT EXISTS gps.fleet_vehicle_documents (
    id                text PRIMARY KEY,
    company_id        bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    asset_id          bigint NOT NULL REFERENCES core.tracked_asset (id) ON DELETE CASCADE,
    document_type_id  text NOT NULL REFERENCES gps.fleet_document_types (id),
    document_no       text,
    issued_by         text,
    issue_date        date,
    expiry_date       date,
    renewal_cost      numeric(12, 2),
    notes             text,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gps.fleet_incidents (
    id                    text PRIMARY KEY,
    company_id            bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    asset_id              bigint NOT NULL REFERENCES core.tracked_asset (id) ON DELETE CASCADE,
    operator_id           text REFERENCES core.operators (id) ON DELETE SET NULL,
    incident_date         date NOT NULL,
    incident_time         text,
    incident_type         text NOT NULL,
    severity              text NOT NULL DEFAULT 'Medium',
    location              text,
    description           text,
    third_party_involved  text,
    injuries              text,
    police_report_no      text,
    insurance_claim       text,
    claim_no              text,
    claim_amount          numeric(12, 2),
    repair_cost           numeric(12, 2),
    status                text NOT NULL DEFAULT 'Reported',
    notes                 text,
    created_at            timestamptz NOT NULL DEFAULT now(),
    updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gps.fleet_other_expenses (
    id            text PRIMARY KEY,
    company_id    bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    asset_id      bigint NOT NULL REFERENCES core.tracked_asset (id) ON DELETE CASCADE,
    operator_id   text REFERENCES core.operators (id) ON DELETE SET NULL,
    expense_date  date NOT NULL,
    category      text NOT NULL,
    amount        numeric(12, 2) NOT NULL,
    payment_mode  text,
    vendor        text,
    reference_no  text,
    description   text,
    notes         text,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS fleet_fuel_expenses_company_idx ON gps.fleet_fuel_expenses (company_id, filled_on DESC);
CREATE INDEX IF NOT EXISTS fleet_maintenance_expenses_company_idx ON gps.fleet_maintenance_expenses (company_id, service_date DESC);
CREATE INDEX IF NOT EXISTS fleet_preventive_maintenance_company_idx ON gps.fleet_preventive_maintenance (company_id, next_due_date);
CREATE INDEX IF NOT EXISTS fleet_tyre_expenses_company_idx ON gps.fleet_tyre_expenses (company_id, tyre_date DESC);
CREATE INDEX IF NOT EXISTS fleet_insurance_policies_company_idx ON gps.fleet_insurance_policies (company_id, end_date);
CREATE INDEX IF NOT EXISTS fleet_vehicle_documents_company_idx ON gps.fleet_vehicle_documents (company_id, expiry_date);
CREATE INDEX IF NOT EXISTS fleet_incidents_company_idx ON gps.fleet_incidents (company_id, incident_date DESC);
CREATE INDEX IF NOT EXISTS fleet_other_expenses_company_idx ON gps.fleet_other_expenses (company_id, expense_date DESC);

-- Same privileges as gps.tickets has today, for every role.
DO $$
DECLARE
    r    record;
    t    text;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH t IN ARRAY ARRAY[
            'gps.fleet_fuel_expenses', 'gps.fleet_maintenance_expenses',
            'gps.fleet_preventive_maintenance', 'gps.fleet_tyre_expenses',
            'gps.fleet_insurance_policies', 'gps.fleet_document_types',
            'gps.fleet_vehicle_documents', 'gps.fleet_incidents', 'gps.fleet_other_expenses'
        ] LOOP
            FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
                IF has_table_privilege(r.rolname, 'gps.tickets', priv) THEN
                    EXECUTE format('GRANT %s ON %s TO %I', priv, t, r.rolname);
                END IF;
            END LOOP;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
