# Core change request 023: Ticket statuses Awaiting Response and Visit Scheduled

- **What** (migration `db/migrations/core/038_ticket_awaiting_visit.sql`): `gps.tickets.status`
  also accepts `Awaiting Response` and `Visit Scheduled`; new nullable columns on `gps.tickets`:
  `sla_paused_at`, `visit_at`, `visit_technician`, `visit_note`; `gps.ticket_events.kind` also
  accepts `Visit`. No existing row changes; no new table.
- **Schema:** `gps` (the existing ticket tables).
- **Why:** GPS Vehicle Tracking › Support Tickets (Heeba, 14 Dec 2026, dev/heeba). "Awaiting
  response" separates waiting for the customer from internal holds: the SLA clock pauses, a reply
  from the requester moves the ticket back to In Progress, and with no reply it auto-closes after
  the company's auto-close days. "Visit scheduled" books a field visit (installation, repair,
  replacement) with its date, technician and note; it can be rescheduled and pauses the SLA too.
- **Shared code:** `packages/data` types regenerated (`pnpm db:types`): `TicketsRow` and
  `TicketEventsRow` (needs the core owner's approval, like every `packages/*` change).
- **Affects:** only Support Tickets (`tickets.ts`, `screens/tickets/`). Without the migration the
  page reports Neon's check-constraint error when one of the new statuses is set.
