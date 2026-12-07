-- 028: Unassigned device and SIM stock (Allocate Device / Allocate SIM), dev/ganesh, 7 Dec 2026.
-- The developer asked for the Platform Admin to allocate physical devices and SIM cards to a partner
-- from Partners › Allocated Inventory, picking from unassigned stock. Until now a device or SIM had to
-- belong to a partner or a company (device_owner_check / sim_card_owner_check), so unassigned stock
-- could not exist. Those two rules are dropped: a row with neither is EIT's own (unassigned) stock.
-- Nothing else changes; every existing row keeps its partner or company.
-- Core change request: docs/core-change-requests/012_unassigned_device_sim_stock.md
--
-- Run as the database owner (neondb_owner) on the developer's own branch, after 027: core.device and
-- core.sim_card are owned by neondb_owner, so iotify_dev cannot alter them. Safe to run again.

BEGIN;

ALTER TABLE core.device DROP CONSTRAINT IF EXISTS device_owner_check;
ALTER TABLE core.sim_card DROP CONSTRAINT IF EXISTS sim_card_owner_check;

COMMIT;
