-- 052 (dev/heeba): comments and files with ticket actions (Heeba's brief, 16 Dec 2026).
--   gps.ticket_events.comment (new, optional): the comment written with an action (status change,
--     resolve, reopen, priority / field change); the event's body keeps the action itself.
--   gps.ticket_attachments.event_id (new, optional): the history entry a file was added with (an action
--     or a comment), so the Activity History shows each file under its entry. Older files have none.
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 037 (docs/core-change-requests/037_ticket_action_comments.md).

BEGIN;

ALTER TABLE gps.ticket_events ADD COLUMN IF NOT EXISTS comment text;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ticket_events_comment_check') THEN
        ALTER TABLE gps.ticket_events ADD CONSTRAINT ticket_events_comment_check
            CHECK (comment IS NULL OR char_length(comment) <= 4000);
    END IF;
END $$;

ALTER TABLE gps.ticket_attachments ADD COLUMN IF NOT EXISTS event_id text;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ticket_attachments_event_fk') THEN
        ALTER TABLE gps.ticket_attachments ADD CONSTRAINT ticket_attachments_event_fk
            FOREIGN KEY (event_id) REFERENCES gps.ticket_events(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED;
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS ticket_attachments_event_idx ON gps.ticket_attachments (event_id);

COMMIT;
