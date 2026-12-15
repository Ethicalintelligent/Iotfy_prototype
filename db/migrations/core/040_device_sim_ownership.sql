-- 038: Who owns a device or SIM card: the partner or the customer, dev/aravind, 14 Dec 2026.
-- The developer asked that customers can add their own devices and SIMs, that those show in the
-- Partner Portal too, and that the grids tell partner devices from the customer's own. The customer
-- chooses it in GPS Vehicle Tracking › Manage › Device / SIM Card ("Own device" / "Own SIM" or
-- "Assigned by partner"); units the partner assigns in the Partner Portal are the partner's.
-- Core change request: docs/core-change-requests/025_device_sim_ownership.md
--
--   core.device.ownership    'PARTNER' (given by the Platform Admin / partner) or 'CUSTOMER' (the
--   core.sim_card.ownership  company's own); NOT NULL, default 'PARTNER'
--
-- Existing rows become 'PARTNER' (today every unit was treated as the partner's), so nothing changes
-- until a customer marks a device or SIM as its own.
--
-- Run on the developer's own branch, after 037. Safe to run again.

BEGIN;

ALTER TABLE core.device ADD COLUMN IF NOT EXISTS ownership text NOT NULL DEFAULT 'PARTNER';
ALTER TABLE core.sim_card ADD COLUMN IF NOT EXISTS ownership text NOT NULL DEFAULT 'PARTNER';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'device_ownership_check') THEN
        ALTER TABLE core.device
            ADD CONSTRAINT device_ownership_check CHECK (ownership IN ('PARTNER', 'CUSTOMER'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sim_card_ownership_check') THEN
        ALTER TABLE core.sim_card
            ADD CONSTRAINT sim_card_ownership_check CHECK (ownership IN ('PARTNER', 'CUSTOMER'));
    END IF;
END $$;

COMMENT ON COLUMN core.device.ownership IS
    'PARTNER = given by the Platform Admin / partner; CUSTOMER = the company''s own device';
COMMENT ON COLUMN core.sim_card.ownership IS
    'PARTNER = given by the Platform Admin / partner; CUSTOMER = the company''s own SIM card';

COMMIT;
