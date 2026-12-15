# Core change request 023: User activity log

- **What** (new table, migration `db/migrations/core/038_user_activity.sql`): `core.user_activity`, one row
  per thing a user did: `company_id` → `core.company` (null for people without a company), `module`
  ('Manage', 'Profile'), `section` (the Manage module: Vehicle, Device, Operator, SIM card, User, Alert
  configuration, Geo configuration, Geo association; or "My profile"), `action` (RECORD_ADDED, RECORD_EDITED,
  RECORD_DELETED, RECORDS_IMPORTED, PROFILE_CHANGED, PASSWORD_CHANGED), `record_table` / `record_id` /
  `record_name` (name copied in, so the log reads well after a delete), `field`, `old_value`, `new_value`,
  `user_id` → `core.app_user` (ON DELETE SET NULL, name copied in `user_name`), `ip_address` (empty until a
  backend adds it), `device` ("Chrome 131 · Windows"). Index on (company_id, created_at DESC).
- **Why:** bug sheet, Report #3 (15 Dec 2026): actions in GPS Vehicle Tracking › Manage (add, edit, delete) and
  My Profile edits were not recorded, so Reports › User Activity Report showed only generated demo rows.
- **How it is written:** in the same transaction as the change itself (a failed save logs nothing): one row per
  added or deleted record, one row per changed field of an edit (old → new, ids shown as names), passwords only
  as "Password changed" without values, more than 10 records added at once as one "Bulk upload" row.
- **Shared code (core owner's approval):** `packages/data` (generated types for the table, and
  `useCachedRows`: the rows screens have already read, to know the values before a save); `packages/auth`
  (`useActivitySave` in `src/activity.ts`, with unit tests; My Profile's Save Changes uses it).
- **Requested by:** the developer, 15 Dec 2026, dev/irfan (bug sheet Report #3).
- **Affects:** GPS Vehicle Tracking › Manage (every module) and Reports › User Activity Report (now reads this
  table, labelled "Recorded activity" instead of "Demo data"); My Profile in every application (its edits are
  logged; only the GPS Vehicle Tracking report shows them today). Nothing else changes.
- **More values, same table (15 Dec 2026, dev/irfan, bug sheet Report #11, #13; no column change):** `module` also
  'Reports', 'Tracking', 'Auth'; `action` also RECORD_VIEWED (Manage › Vehicle / Device / SIM card / Operator
  View), REPORT_RUN (a report shown: name, period, vehicles in `new_value`), LIVE_TRACK_VIEWED and
  LOCATION_HISTORY_VIEWED (Tracking, the vehicle and the days in `new_value`), LOGOUT (a company user's sign-out,
  `section` 'Sign out'). Written as single rows by `useActivityLog` (views) and `AuthProvider.signOut` (sign-out)
  in `packages/auth` (shared: core owner's approval), never blocking the screen; nothing during a support session.
