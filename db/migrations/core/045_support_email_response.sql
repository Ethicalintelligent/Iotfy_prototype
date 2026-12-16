-- 045 (dev/heeba): Support Centre › Email Support response time (Heeba, 16 Dec 2026).
--   gps.ticket_settings gets support_email_response: set by the Company Admin in Support Tickets ›
--   Settings, shown in the Email Support pop-up beside the EIT Support Team's address (like Call
--   Support's operating hours, migration 041).
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 030 (docs/core-change-requests/030_support_email_response.md).

BEGIN;

ALTER TABLE gps.ticket_settings ADD COLUMN IF NOT EXISTS support_email_response text;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ticket_settings_support_email_response_check') THEN
        ALTER TABLE gps.ticket_settings ADD CONSTRAINT ticket_settings_support_email_response_check
            CHECK (support_email_response IS NULL OR char_length(support_email_response) <= 100);
    END IF;
END $$;

COMMIT;
