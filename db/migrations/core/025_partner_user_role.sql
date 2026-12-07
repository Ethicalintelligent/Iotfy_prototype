-- 025 (numbered 023 on dev/ganesh): Partner User role, dev/ganesh, 4 Dec 2026.
-- The developer asked for a full Add Partner User form in the Admin Console (Partners › Partner
-- Users) with the role "Partner Admin or Partner User". core.roles had only one Dealer-level role
-- (R2 Dealer Admin, shown as Partner Admin). This adds the second one. Data only, no structure
-- change. Core change request: docs/core-change-requests/009_partner_user_role.md
--
--   core.roles  + R6 Dealer User (level Dealer), shown as "Partner User"
--
-- Run as iotify_dev on the developer's own branch, after 024. Safe to run again.

BEGIN;

INSERT INTO core.roles (id, level, name, permissions)
VALUES ('R6', 'Dealer', 'Dealer User', 'Partner Portal: works with the partner''s companies and devices; cannot manage partner users')
ON CONFLICT (id) DO NOTHING;

COMMIT;
