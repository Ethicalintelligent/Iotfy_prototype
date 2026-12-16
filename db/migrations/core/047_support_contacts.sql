-- 047 (dev/heeba): Support Centre regional contacts (Heeba, 16 Dec 2026; schema gps as decided by the developer).
--   gps.support_contacts (new): one row per company and region (IN India, SA Saudi Arabia): the support
--     phone number, support email, time zone, weekly schedule and exceptions. Set by the Company Admin in
--     Support Tickets › Settings; shown in Call Support (tel: links) and Email Support (Gmail compose).
--     week: {"mon": {"open": "09:00", "close": "18:00"} | {"closed": true}, … "sun": …}
--     exceptions: [{"date": "2026-12-25", "closed": true, "note": "…"} | {"date", "open", "close", "note"}]
--     demo = invented values (labelled Demo on screen) until the real numbers are entered.
--   Inserts demo rows for company 1 (only when it has none yet).
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 032 (docs/core-change-requests/032_support_contacts.md).

BEGIN;

CREATE TABLE IF NOT EXISTS gps.support_contacts (
    company_id  bigint NOT NULL
                REFERENCES core.company(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
    region      text NOT NULL CHECK (region IN ('IN', 'SA')),
    label       text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 60),
    phone       text CHECK (phone IS NULL OR char_length(phone) <= 40),
    email       text CHECK (email IS NULL OR (char_length(email) <= 120 AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
    time_zone   text NOT NULL DEFAULT 'Asia/Riyadh' CHECK (char_length(time_zone) BETWEEN 1 AND 60),
    week        jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(week) = 'object'),
    exceptions  jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(exceptions) = 'array'),
    demo        boolean NOT NULL DEFAULT false,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (company_id, region)
);
COMMENT ON TABLE gps.support_contacts IS
    'Support Centre: regional support phone, email, time zone and operating schedule per company.';

-- The same rights as gps.ticket_reads for every role that has them (the apps' iotify_prototyper).
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'gps.ticket_reads', priv) THEN
                EXECUTE format('GRANT %s ON gps.support_contacts TO %I', priv, r.rolname);
            END IF;
        END LOOP;
    END LOOP;
END $$;

-- Demo values (invented, labelled Demo) for the demo company, until the real ones are entered.
INSERT INTO gps.support_contacts (company_id, region, label, phone, email, time_zone, week, exceptions, demo)
SELECT 1, 'IN', 'India', '+91 80 0000 0101', 'support.india@eit-smarttrack.demo', 'Asia/Kolkata',
       '{"mon":{"open":"09:00","close":"18:00"},"tue":{"open":"09:00","close":"18:00"},"wed":{"open":"09:00","close":"18:00"},"thu":{"open":"09:00","close":"18:00"},"fri":{"open":"09:00","close":"18:00"},"sat":{"open":"10:00","close":"14:00"},"sun":{"closed":true}}'::jsonb,
       '[{"date":"2027-01-26","closed":true,"note":"Republic Day"}]'::jsonb, true
WHERE EXISTS (SELECT 1 FROM core.company WHERE id = 1)
ON CONFLICT (company_id, region) DO NOTHING;
INSERT INTO gps.support_contacts (company_id, region, label, phone, email, time_zone, week, exceptions, demo)
SELECT 1, 'SA', 'Saudi Arabia', '+966 11 000 0202', 'support.ksa@eit-smarttrack.demo', 'Asia/Riyadh',
       '{"sun":{"open":"08:00","close":"17:00"},"mon":{"open":"08:00","close":"17:00"},"tue":{"open":"08:00","close":"17:00"},"wed":{"open":"08:00","close":"17:00"},"thu":{"open":"08:00","close":"17:00"},"fri":{"closed":true},"sat":{"closed":true}}'::jsonb,
       '[{"date":"2027-02-22","closed":true,"note":"Founding Day"}]'::jsonb, true
WHERE EXISTS (SELECT 1 FROM core.company WHERE id = 1)
ON CONFLICT (company_id, region) DO NOTHING;

COMMIT;
