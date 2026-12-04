-- telemetry 001: Product activity log (Product Tree › Overview › Recent Activity), dev/ganesh, 2 Dec 2026.
-- Schema chosen by the developer: telemetry (append-only activity logs, CLAUDE.md §5).
-- One row per thing that happened to a product: created, updated (one row per changed field),
-- owner changed, status changed, partner assigned / status / removed, hardware linked / unlinked,
-- document uploaded / updated / deleted. Written in the same transaction as the change itself.
-- No foreign keys: the log outlives deleted products, partners and users (names are copied in).
-- Run as the database owner or iotify_dev on a developer's own branch. Safe to run again.
-- Reaches main only through docs/core-change-requests/004_product_portfolio.md.

BEGIN;

CREATE TABLE IF NOT EXISTS telemetry.product_activity (
    id         text PRIMARY KEY,
    product_id text NOT NULL,
    action     text NOT NULL,
    field      text,
    old_value  text,
    new_value  text,
    ref_table  text,
    ref_id     text,
    user_id    bigint,
    user_name  text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS product_activity_product_idx ON telemetry.product_activity (product_id, created_at DESC);

-- Same privileges as core.product_devices has today, for every role.
DO $$
DECLARE
    r    record;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
            IF has_table_privilege(r.rolname, 'core.product_devices', priv) THEN
                EXECUTE format('GRANT %s ON telemetry.product_activity TO %I', priv, r.rolname);
            END IF;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
