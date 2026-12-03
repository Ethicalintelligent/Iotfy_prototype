-- 016: a device model is linked to a product at most once, dev/ganesh, 3 Dec 2026.
-- core.product_devices was only unique per (product, priority), so the same model could be linked
-- twice (it happened for GPS Vehicle Tracking / FMC130; removed by 015). Index only; no row changes.
-- Undo: DROP INDEX core.product_devices_product_model_unique;
-- Run as the database owner or iotify_dev on a developer's own branch. Safe to run again.
-- Reaches main only through docs/core-change-requests/005_hardware_configuration.md.

BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS product_devices_product_model_unique
    ON core.product_devices (product_id, device_model_id);

COMMIT;
