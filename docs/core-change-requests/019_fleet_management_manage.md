# Core change request 019 (numbered 017 on dev/azeem): Fleet Management Manage tables (gps)

- **What** (all additive, migration `db/migrations/core/034_fleet_management_manage.sql`): nine new
  tables in the `gps` schema (schema chosen by the developer, 7 Dec 2026), each with a text id, the
  company (`core.company`) and, except document types, the vehicle (`core.tracked_asset`, cascade
  on delete); the driver is a `core.operators` row (set null on delete):
  1. `gps.fleet_fuel_expenses`: fill-ups (fuel type, litres, rate, amount, odometer, station, payment, receipt).
  2. `gps.fleet_maintenance_expenses`: repair and breakdown jobs (type, workshop, labour, parts, tax, total, invoice, status, downtime).
  3. `gps.fleet_preventive_maintenance`: planned services (task, interval km / days, last and next due, estimated / actual cost, status, reminder days).
  4. `gps.fleet_tyre_expenses`: tyre fitment, replacement, repair, rotation (position, brand, size, serial, quantity, cost, expected life, warranty).
  5. `gps.fleet_insurance_policies`: policies (policy no, insurer, type, period, premium, insured value, agent, reminder days, status).
  6. `gps.fleet_document_types`: the company's document types (category, has expiry, reminder days, mandatory, status; name unique per company).
  7. `gps.fleet_vehicle_documents`: each vehicle's documents (type, number, issued by, issue / expiry date, renewal cost). Files in `core.documents` (`owner_table` `fleet_vehicle_documents`).
  8. `gps.fleet_incidents`: accidents, theft, damage, violations (type, severity, location, third party, injuries, police report, claim, repair cost, status).
  9. `gps.fleet_other_expenses`: tolls, parking, fines, permits, cleaning, allowances (category, amount, payment, paid to, reference).
  Privileges copy `gps.tickets` for every role.
- **Data (demo, for review; CORE_RULES rule 5):** `db/migrations/demo/006_company_a_fleet_manage_samples.sql`,
  167 invented records for Sample Company A (company 1) on its 12 vehicles and operators OP1–OP7.
- **Shared code (core owner's approval):** `packages/data/src/schema.gen.ts` and `hooks.gen.ts` got
  the nine tables (only these entries were added; the developer's branch database is behind `main`,
  so a full `pnpm db:types` there would have dropped other tables).
  `products/.../gps-vehicle-tracking`: `index.ts` exports `loadManageKit` (the Manage page kit,
  loaded on demand, new file `screens/manage/kit.ts`) and its types; `ModulePicker` got an optional
  `label` (default "Manage Module", so Vehicle Tracking is unchanged).
- **Why:** the developer asked (7 Dec 2026, dev/azeem) for Fleet Management's Manage screens to add,
  edit and delete fuel, maintenance, insurance, preventive, tyre and other expenses, documents and
  document types and incidents, with reports and alerts. Core had no tables for any of them.
- **Affects:** Fleet Management (N003) only: Expense Management, Documents & Compliance, Incident
  Management, Alerts & Notifications and Reports & Analytics. No other product reads these tables.
