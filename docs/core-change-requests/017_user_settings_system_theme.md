# Core change request 017: "System" theme mode in Application Settings (gps)

- **What:** `gps.user_settings.theme_mode` also allows `'System'` (the check becomes
  `theme_mode IN ('Light', 'Dark', 'System')`). Nothing removed or renamed; existing rows stay valid;
  the default stays `'Light'`.
- **Schema:** `gps` (the table's own schema, from change request 008).
- **Why:** dev/britney, 10 Dec 2026: Application Settings now really switches the Customer Apps
  between light and dark, and **System** follows the computer's own light / dark setting (the
  panel's helper text already promised "a light, dark, or system-matched interface").
- **Shared code:** `packages/data` types: `UserSettingsRow.theme_mode` gets `'System'` (written by
  hand on dev/britney because that branch's database does not have `gps.user_settings` yet; the same
  as `pnpm db:types` gives once 024 and 032 are run). Needs the core owner's approval, like every
  `packages/*` change.
- **Affects:** `packages/auth` (Application Settings) and the Customer Apps' theme. Without this
  change, saving **System** shows Neon's check-constraint error; Light and Dark save as before.
- **Migration:** `db/migrations/core/032_user_settings_system_theme.sql`, after 024. Run as the table
  owner. Safe to run again.
- **Status:** applied to `main` on 10 Dec 2026 by the admin, right after 024 (change request 008),
  logged in `public.merge_log`.
