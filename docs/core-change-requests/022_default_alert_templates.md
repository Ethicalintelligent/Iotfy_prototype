# Core change request 022: Global default alerts for every new vehicle

- **What** (migration `db/migrations/core/037_default_alert_templates.sql`): no new table. The
  existing, unused `gps.alert_rule_templates` holds the platform's default alerts: one row per product
  and alert type (new unique index on `product_id`, `event_type`; id `ART-<product>-<type>`),
  `enabled_default` = created automatically for a new vehicle, `params` = `{ fields, severity }`. Same
  privileges as `gps.alert_configs`.
- **History:** every change is a row in `telemetry.product_activity` (product N004, `ref_table`
  `gps.alert_rule_templates`, one row per changed value, with who and when).
- **Rules** (`packages/core/src/defaultAlerts.ts`, with unit tests): one list for the whole platform
  (never per partner or company); an alert the company's plan doesn't include (Standard features of
  its subscribed products) is skipped, never granted; fuel alerts only for vehicles with a fuel
  sensor; never created twice, never overwriting a vehicle's alerts; only vehicles created after a
  change get it (existing vehicles are untouched).
- **Where it applies:** GPS Vehicle Tracking › Manage › Vehicle (add) and bulk upload, Fleet
  Management › Vehicle (add); the rows are saved in the same transaction as the vehicle.
- **Shared code (core owner's approval):** `packages/core` (rules), `packages/app-kit`
  (`useDefaultAlertPicker`).
- **Requested by:** the developer, 12 Dec 2026, dev/aravind. Edited in Partner Portal › Setup ›
  Default alerts by the platform-staff partner only (other partners see it read-only).
