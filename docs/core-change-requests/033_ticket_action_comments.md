# Core change request 033: comments and files with ticket actions

- **What** (migration `db/migrations/core/048_ticket_action_comments.sql`): `gps.ticket_events.comment`
  (text, up to 4,000 characters, optional) and `gps.ticket_attachments.event_id` (text, optional, refers to
  `gps.ticket_events(id)`, set to null if the entry is removed; indexed). No existing column or row changes.
- **Schema:** `gps` (both tables are already there).
- **Why:** Heeba's brief (16 Dec 2026, dev/heeba): every ticket action (change status, resolve, reopen,
  change priority or another field) opens a dialog with a comment and attachments; Add comment takes files
  too. The comment is saved on the action's history entry and each file points to its entry, so Ticket
  Activity History shows them under the right action in one transaction, without duplicate records.
- **Shared code:** `packages/data` types: the two fields and their `TABLES` columns (added by hand). Needs
  the core owner's approval, like every `packages/*` change.
- **Affects:** only Support Centre (`screens/tickets/`).
