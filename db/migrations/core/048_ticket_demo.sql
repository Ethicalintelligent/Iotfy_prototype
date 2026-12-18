-- 048 (dev/heeba): demo marker on support tickets (Heeba, 16 Dec 2026).
--   The invented demo tickets carried their demo label as text ("Demo ticket: …") at the start of the
--   description. They get a yes/no column instead, shown on screen as a "Demo" tag (root CLAUDE.md §8),
--   and the prefix is removed from their descriptions. Tickets people create are not demo (default false).
-- Run as the database owner (iotify_core_admin) on a fresh copy of main. Safe to run again.
-- Reaches main through core change request 033 (docs/core-change-requests/033_ticket_demo.md).

BEGIN;

ALTER TABLE gps.tickets ADD COLUMN IF NOT EXISTS demo boolean NOT NULL DEFAULT false;

UPDATE gps.tickets
   SET demo = true,
       description = regexp_replace(description, '^Demo ticket:\s*', '', 'i')
 WHERE description ~* '^Demo ticket:';

COMMIT;
