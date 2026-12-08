-- 029: View as Customer sessions (full Company Admin access), dev/aravind, 7 Dec 2026.
-- The developer asked for View as Customer to open the actual Customer portal of a partner's company,
-- exactly as its Company Admin sees it, with full access, instead of a separate copy of the customer
-- screens. The existing support sessions (core.support_sessions) already give the logged, one-time,
-- 2-hour link into the Customer portal, but they are view-only. A session now says which kind it is:
--   'support'  view-only support session (today's behaviour, the default for every existing row)
--   'view-as'  View as Customer: full Company Admin access, every change recorded under the partner
-- Core change request: docs/core-change-requests/013_view_as_customer_sessions.md
-- Run as the table owner (iotify_core_admin or the database owner). Safe to run again.

ALTER TABLE core.support_sessions ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'support';

ALTER TABLE core.support_sessions DROP CONSTRAINT IF EXISTS support_sessions_mode_check;
ALTER TABLE core.support_sessions ADD CONSTRAINT support_sessions_mode_check
  CHECK (mode IN ('support', 'view-as'));
