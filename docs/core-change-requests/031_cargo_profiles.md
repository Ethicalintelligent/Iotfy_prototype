# Core change request 031: Cargo profiles (Temperature Monitoring)

- **What** (migration `db/migrations/core/046_cargo_profiles.sql`): new table `gps.cargo_profiles`
  (`id` text, `company_id` → `core.company`, `code` (e.g. TP-01, unique per company), `name` (unique per
  company, any case), `cargo`, `min_temp_c`, `max_temp_c`, `setpoint_c`, `alarm_delay_min`,
  `humidity_min_pct`, `humidity_max_pct`, `color`, `active`, `notes`, `created_at`, `updated_at`;
  checks: min < max, −50 to 60 °C, setpoint inside the range, delay 0–240 min, humidity 0–100 % and
  min < max). Rows go with their company. Each existing company gets the five standard profiles
  (Frozen −25…−15, Chilled 2…8, Pharma 2…8, Dairy 0…4, Ambient 15…25 °C; demo data). Same rights as
  `gps.vehicle_details`. No existing table, column or row changes.
- **Schema:** `gps` (setup table, decided by the developer, 15 Dec 2026, dev/azeem).
- **Why:** GPS Vehicle Tracking › Temperature Monitoring needs each company's cargo types and their
  allowed temperature and humidity range (the Temperature tab, Grid View's Temperature Details, alerts
  and reports all measure against it). Until now the ranges were fixed demo values in the code.
- **Shared code:** `packages/data` types: `CargoProfilesRow` and `useCargoProfiles` (added by hand in
  the generated files exactly as `pnpm db:types` writes them, because the developer's database is behind
  main; re-generating on an up-to-date database gives the same lines). Needs the core owner's approval,
  like every `packages/*` change.
- **Affects:** only GPS Vehicle Tracking › Manage › Cargo Profile
  (`screens/manage/cargo/CargoProfileModule.tsx`). Without the table that module shows Neon's error;
  nothing else reads it yet.
