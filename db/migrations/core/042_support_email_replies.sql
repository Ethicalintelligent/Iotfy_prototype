-- 042 (dev/heeba): Support Centre Email Support › replies and delivery status (Heeba, 15 Dec 2026).
--   gps.support_emails gets:
--     direction  'out' (the user wrote to support, as every row so far) or 'in' (a reply from support)
--     cc         the CC line of the email, if any
--     demo       true for rows made only to show the screen (labelled "Demo" there)
--   and its status may also be Delivered, Failed or Received (besides Sent and Read).
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 027 (docs/core-change-requests/027_support_email_replies.md).

BEGIN;

ALTER TABLE gps.support_emails ADD COLUMN IF NOT EXISTS direction text NOT NULL DEFAULT 'out';
ALTER TABLE gps.support_emails ADD COLUMN IF NOT EXISTS cc text;
ALTER TABLE gps.support_emails ADD COLUMN IF NOT EXISTS demo boolean NOT NULL DEFAULT false;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'support_emails_direction_check') THEN
        ALTER TABLE gps.support_emails ADD CONSTRAINT support_emails_direction_check
            CHECK (direction IN ('out', 'in'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'support_emails_cc_check') THEN
        ALTER TABLE gps.support_emails ADD CONSTRAINT support_emails_cc_check
            CHECK (cc IS NULL OR char_length(cc) <= 500);
    END IF;
END $$;

-- The status list grows: replace the table's own status check (created with the table in 040).
ALTER TABLE gps.support_emails DROP CONSTRAINT IF EXISTS support_emails_status_check;
ALTER TABLE gps.support_emails ADD CONSTRAINT support_emails_status_check
    CHECK (status IN ('Sent', 'Delivered', 'Failed', 'Received', 'Read'));

COMMIT;
