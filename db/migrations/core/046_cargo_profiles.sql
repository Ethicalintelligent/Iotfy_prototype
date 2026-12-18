-- 046 (dev/azeem, 15 Dec 2026): Temperature Monitoring cargo profiles.
-- applied-when: EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'gps' AND table_name = 'cargo_profiles')
--   gps.cargo_profiles (new, schema gps as decided by the developer): each company's list of cargo
--     profiles (Frozen, Chilled, Pharma …): allowed temperature range, setpoint, alarm delay and
--     humidity range. Vehicles will point to a profile in a later change; the Temperature screens
--     take the allowed range from it.
--   Each existing company gets the five standard profiles (the demo's ranges); safe to run again.
-- Run as the database owner (gps table) on the developer's own branch. Safe to run again.
-- Reaches main through core change request 031 (docs/core-change-requests/031_cargo_profiles.md).

BEGIN;

CREATE TABLE IF NOT EXISTS gps.cargo_profiles (
    id               text PRIMARY KEY,
    company_id       bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    code             text NOT NULL,
    name             text NOT NULL,
    cargo            text,
    min_temp_c       numeric(5, 1) NOT NULL,
    max_temp_c       numeric(5, 1) NOT NULL,
    setpoint_c       numeric(5, 1),
    alarm_delay_min  integer NOT NULL DEFAULT 10,
    humidity_min_pct numeric(4, 1),
    humidity_max_pct numeric(4, 1),
    color            text,
    active           boolean NOT NULL DEFAULT true,
    notes            text,
    created_at       timestamptz NOT NULL DEFAULT now(),
    updated_at       timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT cargo_profiles_code_unique UNIQUE (company_id, code),
    CONSTRAINT cargo_profiles_temp_range CHECK (min_temp_c < max_temp_c AND min_temp_c >= -50 AND max_temp_c <= 60),
    CONSTRAINT cargo_profiles_setpoint CHECK (setpoint_c IS NULL OR setpoint_c BETWEEN min_temp_c AND max_temp_c),
    CONSTRAINT cargo_profiles_delay CHECK (alarm_delay_min BETWEEN 0 AND 240),
    CONSTRAINT cargo_profiles_humidity CHECK (
        (humidity_min_pct IS NULL OR humidity_min_pct BETWEEN 0 AND 100)
        AND (humidity_max_pct IS NULL OR humidity_max_pct BETWEEN 0 AND 100)
        AND (humidity_min_pct IS NULL OR humidity_max_pct IS NULL OR humidity_min_pct < humidity_max_pct))
);
CREATE UNIQUE INDEX IF NOT EXISTS cargo_profiles_name_unique ON gps.cargo_profiles (company_id, lower(name));
COMMENT ON TABLE gps.cargo_profiles IS
    'Temperature Monitoring: each company''s cargo profiles (allowed temperature and humidity range).';

-- The standard profiles for every company (the Temperature demo's ranges; demo data).
INSERT INTO gps.cargo_profiles (id, company_id, code, name, cargo, min_temp_c, max_temp_c, setpoint_c,
                                alarm_delay_min, humidity_min_pct, humidity_max_pct, color)
SELECT c.id || '-' || p.code, c.id, p.code, p.name, p.cargo, p.lo, p.hi, p.sp, p.delay, p.hlo, p.hhi, p.color
FROM core.company c
CROSS JOIN (VALUES
    ('TP-01', 'Frozen',  'Frozen food, ice cream',     -25, -15, -18, 10, 60, 90, '#025EFE'),
    ('TP-02', 'Chilled', 'Fresh produce, ready meals',   2,   8,   4, 15, 80, 95, '#07B1B4'),
    ('TP-03', 'Pharma',  'Vaccines, insulin',            2,   8,   5,  5, 35, 65, '#7C4DFF'),
    ('TP-04', 'Dairy',   'Milk, curd, cheese',           0,   4,   2, 10, 70, 90, '#009863'),
    ('TP-05', 'Ambient', 'Chocolate, beverages',        15,  25,  20, 30, 40, 65, '#E3940E')
) AS p(code, name, cargo, lo, hi, sp, delay, hlo, hhi, color)
ON CONFLICT (id) DO NOTHING;

-- The same rights as gps.vehicle_details (the vehicle detail table) for every role that has them.
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'gps.vehicle_details', priv) THEN
                EXECUTE format('GRANT %s ON gps.cargo_profiles TO %I', priv, r.rolname);
            END IF;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
