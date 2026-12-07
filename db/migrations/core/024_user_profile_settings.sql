-- 024 (numbered 013 on dev/heeba): My Profile and Application Settings from the account menu (IT-0077, Heeba, 4 Dec 2026).
--   gps.user_profiles gets the profile photo (the address fields address_line1, address_line2, city,
--     state, country and postal_code = "Pincode" are already there).
--   gps.user_settings (new, schema gps as decided by the developer): one row per user with the
--     Application Settings (theme, landing page, map type, currency, time zone, units).
-- Name, e-mail and mobile stay in core.app_user (no change there).
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 008 (docs/core-change-requests/008_user_profile_settings.md).

BEGIN;

-- 1. Profile photo: a small image as a data URL (the app shrinks it to 256 px). At most 1 MB of text,
--    like ticket attachments; Neon refuses anything larger.
ALTER TABLE gps.user_profiles ADD COLUMN IF NOT EXISTS photo text;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conrelid = 'gps.user_profiles'::regclass AND conname = 'user_profiles_photo_size') THEN
        ALTER TABLE gps.user_profiles
            ADD CONSTRAINT user_profiles_photo_size CHECK (photo IS NULL OR length(photo) <= 1048576);
    END IF;
END $$;

-- 2. Application Settings: one row per user. The value lists are the design's options.
CREATE TABLE IF NOT EXISTS gps.user_settings (
    user_id          bigint PRIMARY KEY
                     REFERENCES core.app_user(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
    theme_mode       text NOT NULL DEFAULT 'Light' CHECK (theme_mode IN ('Light', 'Dark')),
    theme_color      text NOT NULL DEFAULT 'Green'
                     CHECK (theme_color IN ('Green', 'Blue', 'Purple', 'Orange', 'Teal')),
    landing_page     text NOT NULL DEFAULT 'Dashboard',
    map_type         text NOT NULL DEFAULT 'Standard'
                     CHECK (map_type IN ('Standard', 'Satellite', 'Hybrid', 'Terrain')),
    currency         text NOT NULL DEFAULT 'SAR — Saudi Riyal',
    time_zone        text NOT NULL DEFAULT '(UTC +05:30) Chennai, Kolkata, Mumbai, New Delhi',
    distance_unit    text NOT NULL DEFAULT 'km' CHECK (distance_unit IN ('km', 'mi')),
    speed_unit       text NOT NULL DEFAULT 'kmh' CHECK (speed_unit IN ('kmh', 'mph')),
    temperature_unit text NOT NULL DEFAULT 'c' CHECK (temperature_unit IN ('c', 'f')),
    created_at       timestamptz NOT NULL DEFAULT now(),
    updated_at       timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE gps.user_settings IS
    'Application Settings of one user (account menu): theme, landing page, map type, region, units.';

-- 3. The same rights as gps.user_profiles for every role that has them (the apps' iotify_prototyper).
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'gps.user_profiles', priv) THEN
                EXECUTE format('GRANT %s ON gps.user_settings TO %I', priv, r.rolname);
            END IF;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
