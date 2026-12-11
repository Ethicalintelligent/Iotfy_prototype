# Core change request 008 (numbered 004 on dev/heeba): profile photo and Application Settings (gps)

- **What:** two additions in schema `gps` (the developer's choice; `docs/TABLE_CREATION.md`), nothing
  removed or renamed:
  - `gps.user_profiles.photo text` (new column): the user's profile photo as a small data URL (the app
    shrinks it to 256 px), with a check `length(photo) <= 1048576` (1 MB, like ticket attachments).
    The address fields the design needs are already there: `address_line1`, `address_line2`, `city`,
    `state`, `country`, and `postal_code` (shown as "Pincode").
  - `gps.user_settings` (new table, one row per user, `user_id bigint` primary key → `core.app_user(id)`,
    on delete cascade): `theme_mode` (Light / Dark), `theme_color` (Green / Blue / Purple / Orange /
    Teal), `landing_page`, `map_type` (Standard / Satellite / Hybrid / Terrain), `currency`,
    `time_zone`, `distance_unit` (km / mi), `speed_unit` (kmh / mph), `temperature_unit` (c / f),
    `created_at`, `updated_at`. Every column has the design's first option as its default. The roles that
    can use `gps.user_profiles` (the apps' `iotify_prototyper`) get the same rights on it.
  - **No structure change in `core`.** The My Profile panel also edits the signed-in user's own
    `core.app_user` row (`name`, `email`, `mobile`, and `password_hash` + `password_changed_at` when a
    new password is typed, as the same PBKDF2 hash as Manage > User, IT-0038). These are row changes
    only, with the rights the apps already have.
- **Why:** IT-0077 (Heeba, approved design "EIT Track - Full Prototype"): the account menu (avatar, top
  right of the shared header) gets **My Profile** (view, Edit Profile with photo, address and password)
  and **Application Settings** (theme, landing page, map type, currency, time zone, units). The
  settings are stored now; applying them across the apps (dark theme, accent colour, units…) is a
  later step.
- **Affects:** `packages/auth` (`UserMenu` and the new `account/` panels) in all three apps (Admin
  Console, Partner Portal, Customer Apps), and `packages/data`'s generated types (`UserSettingsRow`,
  `useUserSettings`, `UserProfilesRow.photo`). No product screen changes. Without this change on a
  branch, My Profile still shows and saves names and the address, but the photo and Application
  Settings can't be saved there (Neon's error is shown), and the Admin Console's data-source row count
  fails on the missing table.
- **Migration:** `db/migrations/core/024_user_profile_settings.sql` (gps tables go in the core
  folder, `docs/TABLE_CREATION.md`). Adds only, safe to run twice, run as `iotify_core_admin`.
- **Status:** written 4 Dec 2026. **Not yet applied anywhere**, including the developer branch
  `iotfy_heeba` (see the IT-0077 notes: the app login `iotify_dev` on that branch has no owner rights,
  so it must be run by the database owner there). Then `pnpm db:types` (the generated types were
  updated by hand to match it). Needs the core owner's approval for `main`.
  **Applied to `main` on 10 Dec 2026** by the admin, together with 032 (change request 017), as the
  database owner (logged in `public.merge_log`). Also applied to `iotfy_irfan` the same day. Other
  developer branches get it from `pnpm db:migrate` or a reset from `main`.
