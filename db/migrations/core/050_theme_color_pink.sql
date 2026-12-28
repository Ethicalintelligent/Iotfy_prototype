-- 050 (dev/heeba): a sixth primary theme colour, Pink (Heeba, 28 Dec 2026).
--   gps.user_settings.theme_color also accepts 'Pink' (Application Settings › Primary theme color).
--   Only the value list of the check changes; no rows are changed.
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 035 (docs/core-change-requests/035_theme_color_pink.md).

BEGIN;

ALTER TABLE gps.user_settings DROP CONSTRAINT IF EXISTS user_settings_theme_color_check;
ALTER TABLE gps.user_settings
    ADD CONSTRAINT user_settings_theme_color_check
    CHECK (theme_color IN ('Green', 'Blue', 'Purple', 'Orange', 'Teal', 'Pink'));

COMMIT;
