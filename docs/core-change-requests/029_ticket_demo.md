# Core change request 029: demo marker on support tickets

- **What** (migration `db/migrations/core/044_ticket_demo.sql`): `gps.tickets` gets `demo` (boolean,
  not null, default false). Tickets whose description starts with "Demo ticket:" are marked demo and
  that prefix is removed from their description. No other row or column changes.
- **Schema:** `gps` (the table's schema since IT-0042).
- **Why:** Heeba (16 Dec 2026): the invented demo tickets showed "Demo ticket:" inside the description.
  Root `CLAUDE.md` §8 still requires demo data to be labelled, so the label moves to a field and is shown
  as a "Demo" tag in the ticket details (like the demo tag on support emails).
- **Shared code:** `packages/data` type `TicketsRow` and the `tickets` column list get `demo` (edited by
  hand). Needs the core owner's approval, like every `packages/*` change.
- **Affects:** GPS Vehicle Tracking › Support Centre ticket details (`screens/tickets/`). Fleet
  Management's Ticket Management uses the same screen, so it shows the tag too.
