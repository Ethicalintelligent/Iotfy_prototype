-- 038 (dev/heeba): Support Tickets statuses "Awaiting Response" and "Visit Scheduled"
-- (Heeba, 14 Dec 2026).
--   gps.tickets.status also accepts 'Awaiting Response' (the support team waits for the customer)
--     and 'Visit Scheduled' (a field visit is booked).
--   gps.tickets new columns: sla_paused_at (when the SLA clock was paused: both new statuses pause
--     it; it continues where it stopped), visit_at (visit date and time), visit_technician,
--     visit_note.
--   gps.ticket_events.kind also accepts 'Visit' (visit booked or rescheduled).
-- No existing row changes. Run as the database owner. Safe to run again.
-- Reaches main through core change request 023 (docs/core-change-requests/023_ticket_awaiting_visit.md).

BEGIN;

ALTER TABLE gps.tickets DROP CONSTRAINT IF EXISTS tickets_status_check;
ALTER TABLE gps.tickets ADD CONSTRAINT tickets_status_check CHECK (status IN (
    'Open', 'In Progress', 'Awaiting Response', 'On Hold', 'Visit Scheduled', 'Resolved', 'Closed'));

ALTER TABLE gps.tickets ADD COLUMN IF NOT EXISTS sla_paused_at    timestamptz;
ALTER TABLE gps.tickets ADD COLUMN IF NOT EXISTS visit_at         timestamptz;
ALTER TABLE gps.tickets ADD COLUMN IF NOT EXISTS visit_technician text;
ALTER TABLE gps.tickets ADD COLUMN IF NOT EXISTS visit_note       text;
COMMENT ON COLUMN gps.tickets.sla_paused_at IS
    'When the SLA clock was paused (Awaiting Response, Visit Scheduled); null while it runs.';
COMMENT ON COLUMN gps.tickets.visit_at IS 'Booked field visit date and time (Visit Scheduled).';

ALTER TABLE gps.ticket_events DROP CONSTRAINT IF EXISTS ticket_events_kind_check;
ALTER TABLE gps.ticket_events ADD CONSTRAINT ticket_events_kind_check CHECK (kind IN (
    'Created', 'Comment', 'Status', 'Assigned', 'Edited', 'Resolved', 'Reopened', 'Escalated',
    'Closed', 'Attachment', 'Visit'));

COMMIT;
