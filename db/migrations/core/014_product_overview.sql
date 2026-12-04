-- 014: Product Overview redesign, dev/ganesh, 3 Dec 2026. Schema chosen by the developer: core.
--   core.nodes.category          new: product category, values from the 'Product Category' lookup;
--                                filled from each product's top-level group (what the page showed)
--   core.product_contacts        new: people who can own a product (name, role, optional link to an
--                                existing core.app_user, so no extra application users are created)
--   core.nodes.*_owner_id        product / sales / technical owner now point at core.product_contacts
--                                (existing owners become contacts linked to their user)
--   core.asset_subtypes          new: subtype master under core.asset_types (Vehicle -> Car, Van ...);
--                                separate from asset_types so screens listing asset types are unchanged
--   core.product_asset_subtypes  new: subtypes chosen for a product
--   core.nodes.code              unique (case-insensitive) when filled
-- Run as the database owner or iotify_dev on a developer's own branch. Safe to run again.
-- Reaches main only through docs/core-change-requests/004_product_portfolio.md.

BEGIN;

-- 1. Category
ALTER TABLE core.nodes ADD COLUMN IF NOT EXISTS category text;

INSERT INTO core.lookups (id, list, value, sort, active)
SELECT 'LK-PCAT-' || g.id, 'Product Category', g.name, COALESCE(g.sort, 0)::int, true
FROM core.nodes g
WHERE g.type = 'Group' AND g.parent_id IS NULL AND g.name IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM core.lookups l WHERE l.list = 'Product Category' AND l.value = g.name)
ON CONFLICT (id) DO NOTHING;

WITH RECURSIVE up AS (
    SELECT id AS product_id, parent_id, NULL::text AS root_name FROM core.nodes WHERE type = 'Product'
    UNION ALL
    SELECT up.product_id, n.parent_id, CASE WHEN n.parent_id IS NULL THEN n.name END
    FROM up JOIN core.nodes n ON n.id = up.parent_id
)
UPDATE core.nodes p SET category = up.root_name
FROM up
WHERE p.id = up.product_id AND up.root_name IS NOT NULL AND p.category IS NULL;

-- 2. Product contacts, and the owner fields pointing at them
CREATE TABLE IF NOT EXISTS core.product_contacts (
    id          text PRIMARY KEY,
    name        text NOT NULL,
    role        text,
    app_user_id bigint UNIQUE REFERENCES core.app_user (id) DEFERRABLE INITIALLY DEFERRED,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE c text;
BEGIN
    FOREACH c IN ARRAY ARRAY['product_owner_id', 'sales_owner_id', 'technical_owner_id'] LOOP
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'core' AND table_name = 'nodes' AND column_name = c
                     AND data_type = 'bigint') THEN
            -- An owner who is a user becomes a contact linked to that user.
            EXECUTE format(
                'INSERT INTO core.product_contacts (id, name, role, app_user_id)
                 SELECT ''PC-U'' || u.id, u.name, ''Platform admin'', u.id
                 FROM core.app_user u WHERE u.id IN (SELECT %I FROM core.nodes WHERE %I IS NOT NULL)
                 ON CONFLICT DO NOTHING', c, c);
            EXECUTE format('ALTER TABLE core.nodes DROP CONSTRAINT IF EXISTS %I', 'nodes_' || c || '_fkey');
            EXECUTE format('ALTER TABLE core.nodes ALTER COLUMN %I TYPE text
                            USING CASE WHEN %I IS NULL THEN NULL ELSE ''PC-U'' || %I END', c, c, c);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'nodes_' || c || '_contact_fkey') THEN
            EXECUTE format('ALTER TABLE core.nodes ADD CONSTRAINT %I FOREIGN KEY (%I)
                            REFERENCES core.product_contacts (id) DEFERRABLE INITIALLY DEFERRED',
                           'nodes_' || c || '_contact_fkey', c);
        END IF;
    END LOOP;
END $$;
ALTER TABLE core.nodes ADD COLUMN IF NOT EXISTS product_owner_id   text REFERENCES core.product_contacts (id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE core.nodes ADD COLUMN IF NOT EXISTS sales_owner_id     text REFERENCES core.product_contacts (id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE core.nodes ADD COLUMN IF NOT EXISTS technical_owner_id text REFERENCES core.product_contacts (id) DEFERRABLE INITIALLY DEFERRED;

-- 3. Asset subtypes and the product's chosen subtypes
CREATE TABLE IF NOT EXISTS core.asset_subtypes (
    id            text PRIMARY KEY,
    asset_type_id text NOT NULL REFERENCES core.asset_types (id) DEFERRABLE INITIALLY DEFERRED,
    name          text NOT NULL,
    sort          integer,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now(),
    UNIQUE (asset_type_id, name)
);
CREATE TABLE IF NOT EXISTS core.product_asset_subtypes (
    id               text PRIMARY KEY,
    product_id       text NOT NULL REFERENCES core.nodes (id) DEFERRABLE INITIALLY DEFERRED,
    asset_subtype_id text NOT NULL REFERENCES core.asset_subtypes (id) DEFERRABLE INITIALLY DEFERRED,
    created_at       timestamptz NOT NULL DEFAULT now(),
    updated_at       timestamptz NOT NULL DEFAULT now(),
    UNIQUE (product_id, asset_subtype_id)
);
CREATE INDEX IF NOT EXISTS product_asset_subtypes_subtype_idx ON core.product_asset_subtypes (asset_subtype_id);

-- Starting subtypes (the developer's example, 3 Dec 2026), only when Vehicle exists.
INSERT INTO core.asset_subtypes (id, asset_type_id, name, sort)
SELECT v.id, t.id, v.name, v.sort
FROM (VALUES ('AST1', 'Car', 1), ('AST2', 'Van', 2), ('AST3', 'Truck', 3),
             ('AST4', 'Bus', 4), ('AST5', 'Motorcycle', 5)) AS v (id, name, sort)
JOIN core.asset_types t ON t.name = 'Vehicle'
ON CONFLICT DO NOTHING;

-- 4. Product codes are unique when filled (none were duplicated when this was written).
CREATE UNIQUE INDEX IF NOT EXISTS nodes_code_unique ON core.nodes (lower(code)) WHERE code IS NOT NULL AND code <> '';

-- Same privileges as core.product_devices has today, for every role.
DO $$
DECLARE
    r    record;
    t    text;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH t IN ARRAY ARRAY['core.product_contacts', 'core.asset_subtypes', 'core.product_asset_subtypes'] LOOP
            FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
                IF has_table_privilege(r.rolname, 'core.product_devices', priv) THEN
                    EXECUTE format('GRANT %s ON %s TO %I', priv, t, r.rolname);
                END IF;
            END LOOP;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
