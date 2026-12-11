# Core change request 020 (numbered 018 on dev/azeem): Fleet Management Planning, Vendors and Administration (gps)

- **What** (all additive, migration `db/migrations/core/035_fleet_management_setup.sql`; schema
  chosen by the developer, 7 Dec 2026):
  1. `gps.fleet_vendors`: workshops, fuel stations, tyre dealers, insurers, parts suppliers, towing
     (type, contact, address, services, tax no, payment terms, rating, status; name unique per company).
  2. `gps.fleet_alert_settings`: Administration › Alert Configuration, one row per alert type and
     company (on / off, severity, days before, monthly limit, all or selected vehicles, channels,
     recipients).
  3. `gps.fleet_setup_lists`: the choice lists the forms offer (expense categories, maintenance
     types, service tasks, incident types, payment modes, fuel types, tyre brands; value unique per
     company and list).
  4. `gps.fleet_preventive_maintenance.plan_type` (Preventive / Repair / Inspection, default
     Preventive): Planning & Scheduling's job type.
  5. `gps.fleet_maintenance_expenses.plan_id` → `gps.fleet_preventive_maintenance` (set null on
     delete): the planned job a maintenance expense completed.
  Text ids, the company (`core.company`, cascade). Privileges copy `gps.tickets` for every role.
- **Data (demo, for review; CORE_RULES rule 5):** `db/migrations/demo/007_company_a_fleet_setup_samples.sql`:
  19 invented vendors (the names the 004 records already use), 11 alert settings, 55 setup list
  values and 4 repair / inspection plans for Sample Company A.
- **Shared code (core owner's approval):** `packages/data/src/schema.gen.ts` and `hooks.gen.ts` got
  the three tables and the two columns (only these entries; the developer's branch database is
  behind `main`). `products/.../gps-vehicle-tracking/index.ts` also exports `loadTicketsScreen`
  (Ticket Management, loaded on demand) for Fleet Management's Ticket Management menu item; the
  screen itself is unchanged.
- **Also written by Fleet Management (no structure change):** Fleet Management › Vehicle adds, edits
  and deletes `core.tracked_asset` rows (name, plate, status) with their `gps.vehicle_details`
  vehicle columns (category, type, make, model, year, colour, VIN, engine no, ownership,
  registration date, odometer, driver, branch, photo name); hardware and fuel columns are not
  touched. Driver / Operator adds, edits and deletes `core.operators`. Photos and licence copies are
  `core.documents` rows, as in Vehicle Tracking.
- **Why:** the developer asked (7 Dec 2026, dev/azeem) for Fleet Management to manage vehicles and
  drivers, plan service and maintenance work on a calendar, manage vendors and workshops, open
  Ticket Management, and keep configuration (alert settings, document types, setup lists) under
  Administration, with no form duplicated across menus.
- **Affects:** Fleet Management (N003). Vehicle Tracking sees the same vehicles and operators
  (shared core rows); nothing else reads the new tables.
