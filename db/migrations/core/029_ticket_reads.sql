-- 029 (dev/heeba; renumber when merged into main if 029 is taken): Ticket Management "read on open"
-- (IT-0082 refinement, Heeba, 8 Dec 2026).
--   gps.ticket_reads (new, schema gps as decided by the developer): one row per user and ticket, the
--     time the user last opened that ticket. A ticket's messages by someone else after that time (and
--     after the user's "Mark all as read" time in gps.ticket_notification_reads) are unread.
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 013 (docs/core-change-requests/013_ticket_reads.md).

BEGIN;

CREATE TABLE IF NOT EXISTS gps.ticket_reads (
    user_id    bigint NOT NULL
               REFERENCES core.app_user(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
    ticket_id  text NOT NULL REFERENCES gps.tickets(id) ON DELETE CASCADE,
    seen_at    timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, ticket_id)
);
COMMENT ON TABLE gps.ticket_reads IS
    'When each user last opened each ticket (Ticket Management unread marks).';

-- The same rights as gps.ticket_notification_reads for every role that has them (the apps' iotify_prototyper).
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'gps.ticket_notification_reads', priv) THEN
                EXECUTE format('GRANT %s ON gps.ticket_reads TO %I', priv, r.rolname);
            END IF;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
