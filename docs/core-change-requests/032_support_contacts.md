# Core change request 032: Support Centre regional contacts

- **What** (migration `db/migrations/core/047_support_contacts.sql`): new table `gps.support_contacts`
  (company_id + region IN / SA as the key; label, phone, email, time zone, weekly schedule `week` jsonb,
  `exceptions` jsonb list, `demo` flag, created / updated). Same rights as `gps.ticket_reads`. Inserts two
  invented demo rows (labelled Demo on screen) for company 1 only when it has none.
- **Schema:** `gps` (setup table, decided by the developer, Heeba, 16 Dec 2026).
- **Why:** Heeba's brief (16 Dec 2026, dev/heeba): Call Support and Email Support show India and Saudi Arabia
  numbers / emails with their full operating schedules (weekdays, weekends, weekly off days, exceptions,
  open / close times, time zone); the Company Admin edits them in Support Tickets › Settings. The older
  single `ticket_settings.support_phone` / `support_hours` columns are no longer shown (kept, not dropped).
- **Shared code:** `packages/data` types: `SupportContactsRow`, its `TABLES` entry and the
  `useSupportContacts` hook (added by hand). Needs the core owner's approval, like every `packages/*` change.
- **Affects:** only Support Centre (`screens/tickets/`).
