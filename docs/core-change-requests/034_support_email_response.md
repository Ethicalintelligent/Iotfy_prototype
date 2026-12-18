# Core change request 034: Email Support response time

- **What** (migration `db/migrations/core/049_support_email_response.sql`): one new column on
  `gps.ticket_settings`: `support_email_response` (text, up to 100 characters, optional). No existing
  column or row changes.
- **Schema:** `gps` (the table is already there).
- **Why:** GPS Vehicle Tracking › Support Centre › Email Support showed "Response time: Not configured".
  Heeba asked for it to be configurable like Call Support's operating hours (16 Dec 2026, dev/heeba). The
  Company Admin sets it in Support Tickets › Settings › Email Support; the Email Support pop-up shows it.
- **Shared code:** `packages/data` types: the field on `TicketSettingsRow` and its `TABLES` columns
  (added by hand). Needs the core owner's approval, like every `packages/*` change.
- **Affects:** only Support Centre (`screens/tickets/`).
