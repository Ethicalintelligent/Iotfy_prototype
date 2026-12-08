# Core change request 013: Ticket reads (read on open)

- **What** (migration `db/migrations/core/029_ticket_reads.sql`): new table `gps.ticket_reads`
  (`user_id` → `core.app_user`, `ticket_id` → `gps.tickets`, `seen_at`, `created_at`,
  `updated_at`; primary key `user_id, ticket_id`; rows go with their user or ticket). Same rights as
  `gps.ticket_notification_reads`. No existing table, column or row changes.
- **Schema:** `gps` (a detail table of tickets, decided by the developer, 8 Dec 2026, dev/heeba).
- **Why:** GPS Vehicle Tracking › Ticket Management follows the approved design (IT-0082), where
  opening an unread ticket makes it read: its dot, bold subject and "new replies" badge go away. The
  database only kept one "Mark all as read" time per user (`gps.ticket_notification_reads`), so
  per-ticket read state needed its own table. It follows the user on every browser and device.
- **Shared code:** `packages/data` types regenerated (`pnpm db:types`): `TicketReadsRow` and
  `useTicketReads` (needs the core owner's approval, like every `packages/*` change).
- **Affects:** only Ticket Management (`screens/tickets/useTicketData.ts`). Without the table the
  page reports Neon's error when a ticket is opened.
