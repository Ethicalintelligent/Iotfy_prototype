# Core change request 032: Vehicle temperature setup and temperature rules (Temperature Monitoring)

- **What** (migration `db/migrations/core/047_vehicle_temp_settings.sql`): two new tables.
  - `gps.vehicle_temp_settings`: one row per vehicle that has a temperature sensor. `asset_id` (key)
    → `core.tracked_asset`, `company_id` → `core.company`, `cargo_profile_id` → `gps.cargo_profiles`
    (a profile in use cannot be deleted), `probes` (1–4), `probe_names`, `main_probe`, the vehicle's own
    range `temp_min_c` / `temp_max_c` (both or neither; overrides the profile) and humidity range,
    `sensor_model`, `sensor_id`, `calibrated_on`, `calibration_due`, `reefer_model`, `reefer_source`
    ('Digital input' | 'CAN bus' | 'Assume on'), `reefer_input`, `reefer_fuel_lph` (default 2.0, 0–20),
    `door_input`, `reading_interval_min` (1, 2, 5, 10, 15 or 30), timestamps.
  - `gps.temp_rules`: one row per company (`company_id` key). `caution_margin_c` (5), `dew_gap_c` (2),
    `dew_min_minutes` (30), `in_range_target_pct` (80), `offline_after_min` (30), with checks. A company
    without a row uses these defaults.
  - No seed rows. Same rights as `gps.vehicle_details`. No existing table, column or row changes.
- **Schema:** `gps` (setup tables, decided by the developer, 15 Dec 2026, dev/azeem).
- **Why:** Temperature Monitoring needs per-vehicle setup (which cargo profile it carries, its probes,
  sensor and calibration, reefer unit and running cost) and company-wide rules (caution band, dew-risk
  rule, in-range target, sensor offline time). Until now these were fixed demo values in the code.
- **Shared code:** `packages/data` types: `VehicleTempSettingsRow`, `TempRulesRow`,
  `useVehicleTempSettings`, `useTempRules` (added by hand in the generated files exactly as
  `pnpm db:types` writes them, because the developer's database is behind main). Needs the core owner's
  approval, like every `packages/*` change.
- **Affects:** only GPS Vehicle Tracking: Manage › Temperature Setup
  (`screens/manage/cargo/TempSetupModule.tsx`, with the Temperature rules drawer) writes them; the
  Dashboard Temperature tab, Grid View's Temperature Details and Reports read them through
  `screens/shared/tempSetup.ts` (`useTempSetupSync`). Without the tables those screens keep the demo
  ranges and Temperature Setup shows Neon's error.
