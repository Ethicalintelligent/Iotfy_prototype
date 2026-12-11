# Core change request 018: Language in Application Settings (gps)

- **What:** new column `gps.user_settings.language` (`text`, not null, default `'en'`, check
  `language IN ('en', 'ar')`). Nothing removed or renamed; existing rows get English.
- **Schema:** `gps` (the table's own schema, from change request 008).
- **Why:** dev/heeba, 10 Dec 2026: GPS Vehicle Tracking offers English and Arabic (right to left).
  The header switcher and Application Settings › Language save the user's choice here, so it follows
  the account to every browser and is restored at the next sign-in.
- **Shared code:** `packages/data` types: `UserSettingsRow.language` and the column list (written by
  hand, the same as `pnpm db:types` gives once 033 is run); `packages/ui` (`i18n.ts`,
  `LanguageSwitch`), `packages/auth` (Application Settings, sign-in restore), `packages/app-kit`
  (`AppShell` `languageSwitch`, `ProductSpec.i18n`). Needs the core owner's approval, like every
  `packages/*` change.
- **Affects:** only products that offer languages (GPS Vehicle Tracking). Without this column the
  language still switches in the browser; saving it shows Neon's error text.
- **Migration:** `db/migrations/core/033_user_settings_language.sql`, after 024. Run as the table
  owner. Safe to run again.
- **Status:** applied to `iotfy_heeba` on 10 Dec 2026; not yet on `main`.
