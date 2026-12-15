# Core change request 026: Call Support number and hours

- **What** (migration `db/migrations/core/041_support_call_settings.sql`): two new columns on
  `gps.ticket_settings`: `support_phone` (text, digits, spaces, "+", "-", brackets, 4–30 characters) and
  `support_hours` (text, up to 100 characters). Both optional. No existing column or row changes.
- **Schema:** `gps` (the table is already there).
- **Why:** GPS Vehicle Tracking › Support Centre › Call Support showed "Not configured". Heeba asked to
  show the number and the hours (15 Dec 2026, dev/heeba). The Company Admin sets them in Support
  Tickets › Settings; the Call Support drawer shows them and "Call now" dials the number.
- **Shared code:** `packages/data` types: the two fields on `TicketSettingsRow` and its `TABLES` columns
  (added by hand). Needs the core owner's approval, like every `packages/*` change.
- **Affects:** only Support Centre (`screens/tickets/`).
