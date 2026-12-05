-- 026 (numbered 024 on dev/ganesh): Partner device allocations, dev/ganesh, 5 Dec 2026.
-- The developer asked for a Device Allocation tab on Admin Console › Partners › Partner Details:
-- how many units of each device model the Platform has allocated to a partner, per assigned
-- product. Nothing in core held this: core.device is one row per physical unit (a partner's stock
-- is device.owner_dealer_id + status IN_STOCK, registered by the partner), quotes are sales
-- offers, and inventory_item_details belongs to the RFID Inventory product.
-- Core change request: docs/core-change-requests/010_partner_device_allocations.md
--
--   core.partner_device_allocations  one row per allocation (history; more units = a new row)
--     dealer_id        → core.dealers        the partner
--     product_id       → core.nodes          an assigned product (PLATFORM → dealer subscription)
--     device_model_id  → core.device_model   a model linked to that product (core.product_devices)
--     quantity         > 0                   units allocated by this entry
--     allocated_on     date                  allocation date
--   The same entry (partner, product, model, date, quantity) cannot be recorded twice.
--   Assigned to companies and available quantity are worked out from core.device, never stored.
--
-- Run as iotify_dev on the developer's own branch, after 025. Safe to run again.

BEGIN;

CREATE TABLE IF NOT EXISTS core.partner_device_allocations (
    id              text PRIMARY KEY,
    dealer_id       text   NOT NULL REFERENCES core.dealers (id) ON DELETE CASCADE,
    product_id      text   NOT NULL REFERENCES core.nodes (id) ON DELETE RESTRICT,
    device_model_id bigint NOT NULL REFERENCES core.device_model (id) ON DELETE RESTRICT,
    quantity        integer NOT NULL CHECK (quantity > 0 AND quantity <= 100000),
    allocated_on    date   NOT NULL DEFAULT current_date,
    note            text,
    user_id         bigint,
    user_name       text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT partner_device_allocations_no_duplicate
        UNIQUE (dealer_id, product_id, device_model_id, allocated_on, quantity)
);
CREATE INDEX IF NOT EXISTS partner_device_allocations_dealer_idx
    ON core.partner_device_allocations (dealer_id, product_id, device_model_id);

-- Same privileges as core.dealers has today, for every role.
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'core.dealers', priv) THEN
                EXECUTE format('GRANT %s ON core.partner_device_allocations TO %I', priv, r.rolname);
            END IF;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
