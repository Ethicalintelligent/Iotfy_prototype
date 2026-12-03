-- 013: Product Portfolio (Product Tree tabs), dev/ganesh, 2 Dec 2026. Schema chosen by the developer: core.
--   core.nodes            + description, product_owner_id, sales_owner_id, technical_owner_id (links to core.app_user)
--   core.product_sensors  new: sensor models linked to a product (like core.product_devices for device models)
--   core.product_licenses new: licence configurations of a product (optionally for one partner)
--   core.documents        + version_label, uploaded_by (link to core.app_user), status; product files use
--                           owner_table 'nodes', owner_id = the product id, kind = the document category
--   core.lookups          + 'License Type' and 'Document Category' values (editable on the Lookups page)
-- Partners are not a new table: a partner has a product through an active PLATFORM -> dealer row in
-- core.subscriptions, which the Partner Portal already uses (rules.dealerProducts).
-- Run as the database owner or iotify_dev on a developer's own branch. Safe to run again.
-- Reaches main only through docs/core-change-requests/004_product_portfolio.md.

BEGIN;

ALTER TABLE core.nodes
    ADD COLUMN IF NOT EXISTS description        text,
    ADD COLUMN IF NOT EXISTS product_owner_id   bigint REFERENCES core.app_user (id) DEFERRABLE INITIALLY DEFERRED,
    ADD COLUMN IF NOT EXISTS sales_owner_id     bigint REFERENCES core.app_user (id) DEFERRABLE INITIALLY DEFERRED,
    ADD COLUMN IF NOT EXISTS technical_owner_id bigint REFERENCES core.app_user (id) DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE IF NOT EXISTS core.product_sensors (
    id              text PRIMARY KEY,
    product_id      text NOT NULL REFERENCES core.nodes (id) DEFERRABLE INITIALLY DEFERRED,
    sensor_model_id text NOT NULL REFERENCES core.sensor_models (id) DEFERRABLE INITIALLY DEFERRED,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (product_id, sensor_model_id)
);
CREATE INDEX IF NOT EXISTS product_sensors_sensor_model_id_idx ON core.product_sensors (sensor_model_id);

CREATE TABLE IF NOT EXISTS core.product_licenses (
    id              text PRIMARY KEY,
    product_id      text NOT NULL REFERENCES core.nodes (id) DEFERRABLE INITIALLY DEFERRED,
    dealer_id       text REFERENCES core.dealers (id) DEFERRABLE INITIALLY DEFERRED,
    name            text NOT NULL,
    code            text UNIQUE,
    license_type    text,
    duration_months integer CHECK (duration_months IS NULL OR duration_months > 0),
    valid_from      date,
    valid_until     date,
    device_limit    integer CHECK (device_limit IS NULL OR device_limit >= 0),
    status          text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    CHECK (valid_until IS NULL OR valid_from IS NULL OR valid_until >= valid_from),
    UNIQUE (product_id, name)
);
CREATE INDEX IF NOT EXISTS product_licenses_product_id_idx ON core.product_licenses (product_id);
CREATE INDEX IF NOT EXISTS product_licenses_dealer_id_idx  ON core.product_licenses (dealer_id);

ALTER TABLE core.documents
    ADD COLUMN IF NOT EXISTS version_label text,
    ADD COLUMN IF NOT EXISTS uploaded_by bigint REFERENCES core.app_user (id) DEFERRABLE INITIALLY DEFERRED,
    ADD COLUMN IF NOT EXISTS status      text NOT NULL DEFAULT 'Active';
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'documents_status_check') THEN
        ALTER TABLE core.documents ADD CONSTRAINT documents_status_check CHECK (status IN ('Active', 'Archived'));
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS documents_owner_idx ON core.documents (owner_table, owner_id);

-- Value lists (the developer's master prompt, 2 Dec 2026). Added only when the list has no such value.
INSERT INTO core.lookups (id, list, value, sort, active)
SELECT v.id, v.list, v.value, v.sort, true
FROM (VALUES
    ('LK-LT-1', 'License Type', 'Subscription', 1),
    ('LK-LT-2', 'License Type', 'Perpetual', 2),
    ('LK-LT-3', 'License Type', 'Trial', 3),
    ('LK-DC-1', 'Document Category', 'Product Brochure', 1),
    ('LK-DC-2', 'Document Category', 'Product Specification', 2),
    ('LK-DC-3', 'Document Category', 'User Manual', 3),
    ('LK-DC-4', 'Document Category', 'Installation Guide', 4),
    ('LK-DC-5', 'Document Category', 'Technical Documentation', 5),
    ('LK-DC-6', 'Document Category', 'API Documentation', 6),
    ('LK-DC-7', 'Document Category', 'Certificates', 7),
    ('LK-DC-8', 'Document Category', 'Release Notes', 8)
) AS v (id, list, value, sort)
WHERE NOT EXISTS (SELECT 1 FROM core.lookups l WHERE l.list = v.list AND l.value = v.value)
ON CONFLICT (id) DO NOTHING;

-- Same privileges as core.product_devices has today, for every role.
DO $$
DECLARE
    r    record;
    t    text;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH t IN ARRAY ARRAY['core.product_sensors', 'core.product_licenses'] LOOP
            FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
                IF has_table_privilege(r.rolname, 'core.product_devices', priv) THEN
                    EXECUTE format('GRANT %s ON %s TO %I', priv, t, r.rolname);
                END IF;
            END LOOP;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
