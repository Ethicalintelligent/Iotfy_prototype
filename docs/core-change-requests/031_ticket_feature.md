# Core change request 031: Ticket feature and feature categories

- **What** (migration `db/migrations/core/046_ticket_feature.sql`): one new column on `gps.tickets`:
  `feature` (text, up to 20 characters, optional: the `core.nodes` id of the company's product the
  ticket is about; empty = N004 GPS Vehicle Tracking). The `tickets_category_check` list gets nine more
  categories for Fuel Monitoring (Fuel Sensor Offline, Fuel Level Inaccurate, Fuel Theft / Drain Alert,
  Refuel Not Detected, Fuel Reports) and Temperature Monitoring (Temperature Sensor Offline, Temperature
  Reading Inaccurate, Temperature Alert, Temperature Reports); Sensor Calibration, Installation, Billing and
  Other are shared. No existing row changes.
- **Schema:** `gps` (the table is already there).
- **Why:** Heeba's brief (16 Dec 2026, dev/heeba): in Add Ticket the user first picks the Feature (one of
  the company's products from `core.subscriptions`), and the Category list follows that feature.
- **Shared code:** `packages/data` types: `feature` and the longer category union on `TicketsRow`, its
  `TABLES` columns and enum list (added by hand). Needs the core owner's approval, like every
  `packages/*` change.
- **Affects:** only Support Centre (`screens/tickets/`).
