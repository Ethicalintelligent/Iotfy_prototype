-- 017: Partner Management (the Dealers page becomes Partners), dev/ganesh, 3 Dec 2026.
-- Partner is the word users see; tables and ids keep the dealer name (core.dealers, dealer_id),
-- so the Partner Portal, sign-in and every existing relationship work unchanged.
--   1. core.dealers: the partner fields that were missing. `contact` stays and is shown as
--      Primary Contact Person; `reseller_type` is the Partner Type. Login ID and password stay on
--      the partner's sign-in accounts (core.app_user, dealer_id). New: auto Partner Code, email,
--      phone, alternative contact, address, city, state, pincode, business name, tax id
--      (GSTIN), account manager (a Platform Admin user).
--   2. Partner status gains Inactive (Active | Inactive | Suspended). Inactive and Suspended
--      partners can't sign in (developer's decision, 3 Dec 2026).
--   3. New core.partner_activity (schema chosen by the developer: core): what happened to a
--      partner (sign-in, information or status changed, product assigned / removed, sign-in
--      account added). Written in the same transaction as the change. No foreign keys, so the
--      log outlives deleted partners and users (names are copied in).
-- All additive; no rows removed. Run as the database owner or iotify_dev on a developer's own
-- branch. Safe to run again. Reaches main only through
-- docs/core-change-requests/006_partner_management.md.

BEGIN;

-- 1. Partner fields ---------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS core.dealers_code_seq;
ALTER TABLE core.dealers
    ADD COLUMN IF NOT EXISTS code               text,
    ADD COLUMN IF NOT EXISTS business_name      text,
    ADD COLUMN IF NOT EXISTS tax_id             text,
    ADD COLUMN IF NOT EXISTS email              text,
    ADD COLUMN IF NOT EXISTS phone              text,
    ADD COLUMN IF NOT EXISTS alt_contact_name   text,
    ADD COLUMN IF NOT EXISTS alt_phone          text,
    ADD COLUMN IF NOT EXISTS address            text,
    ADD COLUMN IF NOT EXISTS city               text,
    ADD COLUMN IF NOT EXISTS state              text,
    ADD COLUMN IF NOT EXISTS pincode            text,
    ADD COLUMN IF NOT EXISTS account_manager_id bigint;

-- Existing partners get their code in the order they were created (PTR-0001, PTR-0002 …).
UPDATE core.dealers d
   SET code = 'PTR-' || lpad(nextval('core.dealers_code_seq')::text, 4, '0')
  FROM (SELECT id FROM core.dealers WHERE code IS NULL ORDER BY created_at, id) o
 WHERE d.id = o.id AND d.code IS NULL;
-- New partners get the next code from the database (the screen never sends one).
ALTER TABLE core.dealers
    ALTER COLUMN code SET DEFAULT ('PTR-' || lpad(nextval('core.dealers_code_seq')::text, 4, '0'));
CREATE UNIQUE INDEX IF NOT EXISTS dealers_code_unique ON core.dealers (code);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dealers_account_manager_fk') THEN
        ALTER TABLE core.dealers ADD CONSTRAINT dealers_account_manager_fk
            FOREIGN KEY (account_manager_id) REFERENCES core.app_user (id) ON DELETE SET NULL;
    END IF;
END $$;

-- 2. Status: Active | Inactive | Suspended ------------------------------------------------------
ALTER TABLE core.dealers DROP CONSTRAINT IF EXISTS dealers_status_check;
ALTER TABLE core.dealers ADD CONSTRAINT dealers_status_check
    CHECK (status = ANY (ARRAY['Active'::text, 'Inactive'::text, 'Suspended'::text]));

-- 3. Partner activity log ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS core.partner_activity (
    id          text PRIMARY KEY,
    dealer_id   text NOT NULL,
    action      text NOT NULL,
    description text,
    ref_table   text,
    ref_id      text,
    user_id     bigint,
    user_name   text,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS partner_activity_dealer_idx
    ON core.partner_activity (dealer_id, created_at DESC);

-- Same privileges as core.dealers has today, for every role (sequence: whoever may insert dealers).
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'core.dealers', priv) THEN
                EXECUTE format('GRANT %s ON core.partner_activity TO %I', priv, r.rolname);
            END IF;
        END LOOP;
        IF has_table_privilege(r.rolname, 'core.dealers', 'INSERT') THEN
            EXECUTE format('GRANT USAGE ON SEQUENCE core.dealers_code_seq TO %I', r.rolname);
        END IF;
    END LOOP;
END $$;

COMMIT;
