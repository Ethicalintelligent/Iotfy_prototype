# Core change request 007: App Features priority and release (Vehicle Tracking review)

- **What** (all additive, migration `db/migrations/core/022_app_features_priority.sql`):
  1. `core.features`: new columns `priority` (`High | Medium | Low`) and `release_stage`
     (`Current | Future`, default `Current`). Current = in the application today; Future = a
     planned enhancement (such rows also have status `Deferred`).
  2. `core.lookups`: Feature Group values `Administration` and `Reports`.
- **Data (seed, for review; CORE_RULES rule 5):**
  - Every feature gets a priority.
  - Vehicle Tracking (N004): existing features renamed to what the application shows (e.g.
    "Live location & map view", "Track history & playback", "Immobilizer (engine cut /
    restore)"). Driver management (F07) and Maintenance reminders (F08) are now also on N004
    instead of adding duplicate features.
  - 29 current features added (F73–F101): the application's menus (Dashboard, Grid View,
    Centralized Tracking, Nearby, Alerts view), the alert types of Manage › Alert Configuration
    (no transmission, power cut / battery, stop & idle, movement / towing / anti-theft, tamper,
    after-hours, unauthorized operator, harsh driving & fatigue, configuration & escalation),
    the Manage modules, Groups and Ticket Management, and the Reports menu's report families.
  - 10 future enhancements added (F102–F111): scheduled e-mail reports, route planning &
    deviation, CAN / OBD diagnostics, fuel efficiency (CAN), driver scorecard, mobile app with
    push notifications, remote device commands, share live location link, TPMS, integration API.
  - Their data points, N004 assignments (Standard / Optional) and role access (same pattern as
    existing features; commands copy Engine cut's access).
- **Shared code (core owner's approval):** `packages/data/src/schema.gen.ts` and `hooks.gen.ts`
  regenerated (`pnpm db:types`) for the two new columns.
- **Why:** the developer asked (3 Dec 2026, dev/ganesh) to refine the App Features menu for the
  complete Vehicle Tracking workflow, with a priority per feature and current features told
  apart from future enhancements. Core had no place for either.
- **Affects:** Admin Console App Features page (Priority and Release columns and fields, sorted
  Current → Future, High → Low) and the Product Tree's App Features tab. No product reads the new
  columns.
