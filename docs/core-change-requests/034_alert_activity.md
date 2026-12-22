# Core change request 034: Alerts page acknowledgement, comments and resolution

- **What** (migration `db/migrations/core/049_alert_activity.sql`): new table `gps.alert_activity`
  (text id; company, the Alerts page's alert key, optional vehicle and alert type; `kind` acknowledged /
  comment / resolved; `body` (comment or resolution remarks, required for comment and resolved); author id
  and name; created / updated). Acknowledged and resolved at most once per alert (partial unique index).
  Same rights as `gps.ticket_reads`. No demo rows.
- **Schema:** `gps` (decided by the developer, Heeba, 17 Dec 2026).
- **Why:** Heeba's brief (17 Dec 2026, dev/heeba): on Alerts, users acknowledge an alert (optional comment),
  add investigation comments and resolve it (remarks required), with who and when, and see the alert's
  activity history. The page's alerts are demo alerts made on screen until devices report, so the rows
  point to the page's alert key, not to `telemetry.alerts`.
- **Shared code:** `packages/data` types: `AlertActivityRow`, its `TABLES` entry and the `useAlertActivity`
  hook (added by hand). Needs the core owner's approval, like every `packages/*` change.
- **Affects:** only GPS Vehicle Tracking › Alerts (`screens/alerts/`).
