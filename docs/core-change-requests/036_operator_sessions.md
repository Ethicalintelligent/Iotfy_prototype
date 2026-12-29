# Core change request 036: who drove the vehicle, and when (operator sessions)

**Status:** proposal, not built. The schema has to be confirmed before any table is created (`docs/TABLE_CREATION.md`); no migration exists yet.
**Raised by:** Heeba (29 Dec 2026, dev/heeba), GPS Vehicle Tracking (N004).

## Problem

The database stores only the operator **assigned to a vehicle now**. Today that is `gps.vehicle_details.operator_id` → `core.operators`, set in Manage › Vehicle. Nothing records who actually drove the vehicle at a given time. So:

- **Alerts:** there is no way to record who was driving when an alert was triggered. Since 29 Dec 2026 the Alerts page's Vehicle Info › Operator info shows the **driver at the alert's time** (name, signed-in time range, Operator ID, contact; "No driver signed in" or "Not assigned" otherwise), but from the same **demo** operator log as Track History below (`alerts/side.tsx`), not recorded data. The Operator filter still uses today's assigned operator.
- **Support tickets** raised from an alert can't name the driver at the time. Today's operator would be wrong for older alerts, and a ticket keeps its text for good.
- **Tracking › Track History** and **Centralized Tracking** show "the operator at the playback time" from a **demo** operator log (`demoOperatorLog` in `screens/tracking/demo.ts`; `central/overview.tsx`). That log is made up from the current operator, not recorded.
- **Reports** (Operator Performance, trips by driver) and the **Unauthorized Operator** alert (IT-0067) need the same history.

## Proposal

A new table with one row per period an operator was driving (signed in to) a vehicle.

**Proposed schema:** `telemetry`. A row is written whenever a driver signs in or out, or the device reads a driver tag, so the table grows all the time and is read by time (the `telemetry` rule in `docs/SCHEMAS.md`). **Open question for the core owner:** confirm `telemetry`, or choose `gps` if sessions are expected to be few and entered by hand.

**Proposed table:** `telemetry.operator_sessions`

| Column | Type | Notes |
|---|---|---|
| `id` | bigint, database-numbered | given by the database (as `telemetry.alerts`) |
| `company_id` | → `core.company` | every row belongs to one company |
| `asset_id` | → `core.tracked_asset` | the vehicle |
| `operator_id` | → `core.operators`, nullable | null = an unknown driver tag was read (also what the Unauthorized Operator alert needs) |
| `started_at` | timestamptz | sign-in / tag read |
| `ended_at` | timestamptz, nullable | sign-out, the next driver's sign-in, or ignition off past a timeout; null = still driving |
| `source` | text, checked | `'tag'` (RFID / iButton read by the device), `'app'` (sign-in in a driver app), `'manual'` (entered in Manage), `'assignment'` (copied from the vehicle's assigned operator when nothing else is known) |
| `tag_id` | text, nullable | the raw driver tag read by the device, kept for checks |
| `created_at` | timestamptz | |

**Index:** `(asset_id, started_at desc)`, so "who drove vehicle X at time T" is one lookup:
`started_at <= T and (ended_at is null or ended_at > T)`.

**Rules:**
- A vehicle has at most one open session at a time. A new sign-in closes the previous one.
- An alert, trip or ticket reads the driver from the session that covers its time. Nothing is copied into those tables, so a corrected session corrects them all.
- A ticket raised from an alert may also store the driver's name as it was at creation (ticket text stays as written).

## Until it exists: the live application (rule, Heeba, 29 Dec 2026)

The prototype's "Driver at the alert" uses the **demo** operator log: the name is the vehicle's operator assigned today, but the "Signed in" time range and the "No driver signed in" days are made up. On real data that would be misleading. So, when the Alerts page is merged into the main application (`docs/MERGE_TO_MAIN_APP.md`) before this table exists:

- Vehicle Info › Operator info shows **only the assigned operator** (name, Operator ID, contact) under the label **"Assigned operator"**, as Grid View does; "Not assigned" when the vehicle has none.
- **No** "Signed in" row and **no** "No driver signed in": nothing about who drove at the alert's time is shown.
- Once `operator_sessions` exists, it switches to "Driver at the alert" with the real session (below).

## What it changes on the screens (after it exists)

- **Alerts page:** Vehicle Info › Operator info reads the driver at the alert's time from these rows instead of the demo log (the screen stays as it is), and the Operator filter uses it too. The table could then get a "Driver" column, and the "Raised from alert" ticket card a "Driver at the time" row (Heeba's question, 29 Dec 2026: left out until this exists, because today's operator would be misleading).
- **Tracking / Centralized Tracking:** the demo operator log is replaced by these rows.
- **Grid View › Vehicle Details › Operator info:** unchanged. It shows the vehicle's current operator, which is right there, because Grid View shows the vehicle now. It may show "Driving since …" from the open session.
- **Reports:** Operator Performance and per-driver figures read from the sessions.

## What it needs outside this table

A source for who is driving: a driver tag reader on the device (the device reports the tag in its position / event data), or a sign-in / sign-out in a driver app, or both. Until one exists, rows could only be entered by hand (`source = 'manual'`) or copied from the assignment (`'assignment'`), which records no more than today.

## Shared code

- `packages/data`: generated types and a hook such as `useOperatorSessions(assetId, from, to)` / `driverAt(assetId, time)`.
- Needs the core owner's approval, like every `packages/*` change and every new table.
- Migration file to be added in `db/migrations/telemetry/` (or `core/` for `gps`) once the schema is confirmed.
