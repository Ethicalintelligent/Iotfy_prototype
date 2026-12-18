-- 047 (dev/azeem, 15 Dec 2026): Temperature Monitoring setup per vehicle and per company.
-- applied-when: EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'gps' AND table_name = 'temp_rules')
--   gps.vehicle_temp_settings (new, schema gps as decided by the developer): one row per vehicle that
--     carries temperature-controlled cargo: its cargo profile (gps.cargo_profiles, 046), probes, its own
--     range / humidity override, sensor, calibration, reefer unit and how its on / off is read, reefer
--     fuel use (L/h, for the running cost), cargo door input and reading interval.
--   gps.temp_rules (new, schema gps): one row per company: the caution margin, dew-risk rule, time in
--     range target and sensor-offline time. A company without a row uses the defaults below.
-- Run as the database owner (gps tables) on the developer's own branch, after 046. Safe to run again.
-- Reaches main through core change request 032 (docs/core-change-requests/032_vehicle_temp_settings.md).

BEGIN;

CREATE TABLE IF NOT EXISTS gps.vehicle_temp_settings (
    asset_id             bigint PRIMARY KEY REFERENCES core.tracked_asset (id) ON DELETE CASCADE,
    company_id           bigint NOT NULL REFERENCES core.company (id) ON DELETE CASCADE,
    cargo_profile_id     text REFERENCES gps.cargo_profiles (id),
    probes               smallint NOT NULL DEFAULT 1,
    probe_names          text[],
    main_probe           smallint NOT NULL DEFAULT 1,
    temp_min_c           numeric(5, 1),
    temp_max_c           numeric(5, 1),
    humidity_min_pct     numeric(4, 1),
    humidity_max_pct     numeric(4, 1),
    sensor_model         text,
    sensor_id            text,
    calibrated_on        date,
    calibration_due      date,
    reefer_model         text,
    reefer_source        text NOT NULL DEFAULT 'Digital input',
    reefer_input         text,
    reefer_fuel_lph      numeric(4, 2) NOT NULL DEFAULT 2.0,
    door_input           text,
    reading_interval_min smallint NOT NULL DEFAULT 5,
    created_at           timestamptz NOT NULL DEFAULT now(),
    updated_at           timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT vehicle_temp_settings_probes CHECK (probes BETWEEN 1 AND 4 AND main_probe BETWEEN 1 AND probes),
    CONSTRAINT vehicle_temp_settings_range CHECK (
        (temp_min_c IS NULL AND temp_max_c IS NULL)
        OR (temp_min_c IS NOT NULL AND temp_max_c IS NOT NULL AND temp_min_c < temp_max_c
            AND temp_min_c >= -50 AND temp_max_c <= 60)),
    CONSTRAINT vehicle_temp_settings_humidity CHECK (
        (humidity_min_pct IS NULL OR humidity_min_pct BETWEEN 0 AND 100)
        AND (humidity_max_pct IS NULL OR humidity_max_pct BETWEEN 0 AND 100)
        AND (humidity_min_pct IS NULL OR humidity_max_pct IS NULL OR humidity_min_pct < humidity_max_pct)),
    CONSTRAINT vehicle_temp_settings_reefer_source CHECK (reefer_source IN ('Digital input', 'CAN bus', 'Assume on')),
    CONSTRAINT vehicle_temp_settings_fuel CHECK (reefer_fuel_lph BETWEEN 0 AND 20),
    CONSTRAINT vehicle_temp_settings_interval CHECK (reading_interval_min IN (1, 2, 5, 10, 15, 30)),
    CONSTRAINT vehicle_temp_settings_calibration CHECK (calibrated_on IS NULL OR calibration_due IS NULL OR calibrated_on <= calibration_due)
);
CREATE INDEX IF NOT EXISTS vehicle_temp_settings_company ON gps.vehicle_temp_settings (company_id);
CREATE INDEX IF NOT EXISTS vehicle_temp_settings_profile ON gps.vehicle_temp_settings (cargo_profile_id);
COMMENT ON TABLE gps.vehicle_temp_settings IS
    'Temperature Monitoring: each vehicle''s cargo profile, probes, sensor, reefer and overrides.';

CREATE TABLE IF NOT EXISTS gps.temp_rules (
    company_id          bigint PRIMARY KEY REFERENCES core.company (id) ON DELETE CASCADE,
    caution_margin_c    numeric(4, 1) NOT NULL DEFAULT 5,
    dew_gap_c           numeric(3, 1) NOT NULL DEFAULT 2,
    dew_min_minutes     integer NOT NULL DEFAULT 30,
    in_range_target_pct integer NOT NULL DEFAULT 80,
    offline_after_min   integer NOT NULL DEFAULT 30,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT temp_rules_values CHECK (
        caution_margin_c BETWEEN 0.5 AND 30 AND dew_gap_c BETWEEN 0.5 AND 10
        AND dew_min_minutes BETWEEN 5 AND 240 AND in_range_target_pct BETWEEN 50 AND 100
        AND offline_after_min BETWEEN 5 AND 1440)
);
COMMENT ON TABLE gps.temp_rules IS
    'Temperature Monitoring: each company''s caution margin, dew-risk rule, time in range target and offline time.';

-- The same rights as gps.vehicle_details for every role that has them.
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'gps.vehicle_details', priv) THEN
                EXECUTE format('GRANT %s ON gps.vehicle_temp_settings TO %I', priv, r.rolname);
                EXECUTE format('GRANT %s ON gps.temp_rules TO %I', priv, r.rolname);
            END IF;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
