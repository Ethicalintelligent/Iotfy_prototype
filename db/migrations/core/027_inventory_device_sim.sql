-- 027 (numbered 025 on dev/ganesh): Inventory (Device Inventory, SIM Inventory), dev/ganesh, 5 Dec 2026.
-- The developer asked for an Inventory menu in the Admin Console to register physical devices and
-- SIM cards. The registries already exist and are reused: core.device (one row per physical unit,
-- IMEI already unique, one company and one vehicle at a time) and core.sim_card. Only what was
-- missing is added. Core change request: docs/core-change-requests/011_inventory_device_sim.md
--
--   core.device    + product_id → core.nodes   the product the unit is registered for
--   core.sim_card  + imsi, + apn               IMSI and access point name
--                  ICCID unique (no duplicates existed); IMSI unique when given
--   core.lookups   + list 'Network Operator'    from the operators already on SIM cards
--
-- Run as the database owner (neondb_owner) on the developer's own branch, after 026: core.device and
-- core.sim_card are owned by neondb_owner, so iotify_dev cannot alter them. Safe to run again.

BEGIN;

ALTER TABLE core.device ADD COLUMN IF NOT EXISTS product_id text;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'device_product_id_fkey') THEN
        ALTER TABLE core.device ADD CONSTRAINT device_product_id_fkey
            FOREIGN KEY (product_id) REFERENCES core.nodes (id) ON DELETE SET NULL;
    END IF;
END $$;

ALTER TABLE core.sim_card ADD COLUMN IF NOT EXISTS imsi text;
ALTER TABLE core.sim_card ADD COLUMN IF NOT EXISTS apn text;
CREATE UNIQUE INDEX IF NOT EXISTS sim_card_iccid_key ON core.sim_card (iccid);
CREATE UNIQUE INDEX IF NOT EXISTS sim_card_imsi_key ON core.sim_card (imsi) WHERE imsi IS NOT NULL;

INSERT INTO core.lookups (id, list, value, sort, active)
SELECT 'LK-NOP-' || upper(regexp_replace(p, '[^A-Za-z0-9]', '', 'g')), 'Network Operator', p,
       row_number() OVER (ORDER BY p), true
FROM (SELECT DISTINCT provider AS p FROM core.sim_card WHERE coalesce(provider, '') <> '') x
ON CONFLICT (id) DO NOTHING;

COMMIT;
