-- 050 (dev/heeba): Support Tickets › Add Ticket picks a Feature before the Category (Heeba, 16 Dec 2026).
--   gps.tickets gets feature: the company's product the ticket is about (core.nodes id, e.g. N004 GPS
--   Vehicle Tracking, N005 Fuel Monitoring, N006 Temperature Monitoring). Empty = N004 (every ticket
--   raised before this change was about vehicle tracking). The category list grows with the fuel and
--   temperature categories; the nine existing categories stay as they are.
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 035 (docs/core-change-requests/035_ticket_feature.md).

BEGIN;

ALTER TABLE gps.tickets ADD COLUMN IF NOT EXISTS feature text;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tickets_feature_check') THEN
        ALTER TABLE gps.tickets ADD CONSTRAINT tickets_feature_check
            CHECK (feature IS NULL OR char_length(feature) <= 20);
    END IF;
END $$;

ALTER TABLE gps.tickets DROP CONSTRAINT IF EXISTS tickets_category_check;
ALTER TABLE gps.tickets ADD CONSTRAINT tickets_category_check CHECK (category = ANY (ARRAY[
    -- GPS Vehicle Tracking (unchanged)
    'Device Offline', 'GPS Not Updating', 'SIM / Connectivity', 'Hardware Fault', 'Installation',
    'Sensor Calibration', 'Application Issue', 'Billing', 'Other',
    -- Fuel Monitoring
    'Fuel Sensor Offline', 'Fuel Level Inaccurate', 'Fuel Theft / Drain Alert', 'Refuel Not Detected',
    'Fuel Reports',
    -- Temperature Monitoring
    'Temperature Sensor Offline', 'Temperature Reading Inaccurate', 'Temperature Alert',
    'Temperature Reports'
]::text[]));

COMMIT;
