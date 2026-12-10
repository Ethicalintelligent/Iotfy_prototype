-- 032: Application Settings › Theme mode gets "System" (follows the computer's light / dark setting),
--   dev/britney, 10 Dec 2026. Core change request 017 (docs/core-change-requests/017_user_settings_system_theme.md).
-- Needs 024 (gps.user_settings). Run as the table owner (whoever ran 024: the database owner on a
-- developer branch, since schema gps belongs to neondb_owner). Safe to run again.
-- applied-when: EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_settings_theme_mode_check' AND pg_get_constraintdef(oid) LIKE '%System%')

BEGIN;

ALTER TABLE gps.user_settings DROP CONSTRAINT IF EXISTS user_settings_theme_mode_check;
ALTER TABLE gps.user_settings
    ADD CONSTRAINT user_settings_theme_mode_check CHECK (theme_mode IN ('Light', 'Dark', 'System'));

COMMIT;
