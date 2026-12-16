-- 042 (dev/heeba): Support Centre › Call Support number and hours (Heeba, 15 Dec 2026).
--   gps.ticket_settings gets support_phone and support_hours: set by the Company Admin in Support
--   Tickets › Settings, shown in the Call Support drawer (Call now dials the number).
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 027 (docs/core-change-requests/027_support_call_settings.md).

BEGIN;

ALTER TABLE gps.ticket_settings ADD COLUMN IF NOT EXISTS support_phone text;
ALTER TABLE gps.ticket_settings ADD COLUMN IF NOT EXISTS support_hours text;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ticket_settings_support_phone_check') THEN
        ALTER TABLE gps.ticket_settings ADD CONSTRAINT ticket_settings_support_phone_check
            CHECK (support_phone IS NULL OR support_phone ~ '^\+?[0-9 ()-]{4,30}$');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ticket_settings_support_hours_check') THEN
        ALTER TABLE gps.ticket_settings ADD CONSTRAINT ticket_settings_support_hours_check
            CHECK (support_hours IS NULL OR char_length(support_hours) <= 100);
    END IF;
END $$;

COMMIT;
