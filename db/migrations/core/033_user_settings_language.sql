-- 033: Application Settings › Language (English / Arabic), dev/heeba, 10 Dec 2026.
--   Core change request 018 (docs/core-change-requests/018_user_settings_language.md).
-- Needs 024 (gps.user_settings). Run as the table owner (the database owner on a developer branch).
-- Safe to run again.
-- applied-when: EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'gps' AND table_name = 'user_settings' AND column_name = 'language')

BEGIN;

ALTER TABLE gps.user_settings ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'en';
ALTER TABLE gps.user_settings DROP CONSTRAINT IF EXISTS user_settings_language_check;
ALTER TABLE gps.user_settings
    ADD CONSTRAINT user_settings_language_check CHECK (language IN ('en', 'ar'));

COMMIT;
