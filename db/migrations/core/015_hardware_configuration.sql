-- 015: Product-first Hardware Catalogue (device model configuration), dev/ganesh, 3 Dec 2026.
-- Structure reviewed and approved by the developer (schema: core). All additive; existing rows kept.
--   core.device_model_details       model_code (unique when filled), description, purchase_* (the
--                                   internal purchase cost; selling prices stay in hardware_prices)
--   core.device_model_asset_types   asset types a device model supports
--   core.device_model_networks      networks a device model supports (one primary); the existing
--                                   device_model.network keeps the primary, so current logic is unchanged
--   core.device_channels            one row per port / channel of a supported interface (DI 1, DI 2,
--                                   AI 1, RS485 1, BLE radio…) with its electrical and protocol settings;
--                                   device_interfaces.count stays equal to the channel count
--   core.device_channel_functions   what each channel may be used for, chosen from core.data_points
--   core.device_sensor_compatibility sensor models that work with a device model (through an interface
--                                   and optionally a channel)
--   core.device_model_specs         technical specifications (name, value, unit)
--   core.data_point_mappings        + interface_id, channel_id, sensor_model_id (source of a data point);
--                                   access also allows 'Read/Write'
--   core.sensor_models              + category, range_min, range_max, description
--   core.lookups                    Device Type += Sensor Gateway, Data Logger
--   core.data_points                + Buzzer, Relay control, Pressure (channel functions)
--   core.product_devices            duplicate product/model links removed (the lowest priority is kept)
-- Seeded from existing facts only: channels from device_interfaces.count, networks from device_model.network.
-- Run as the database owner or iotify_dev on a developer's own branch. Safe to run again.
-- Reaches main only through docs/core-change-requests/005_hardware_configuration.md.

BEGIN;

-- 1. Device model: identity, description, purchase information. One row per device model in a
--    companion table: core.device_model is owned by the database owner on developer branches, so its
--    columns can't be added by iotify_dev; the companion table needs no change to device_model.
CREATE TABLE IF NOT EXISTS core.device_model_details (
    device_model_id    bigint PRIMARY KEY REFERENCES core.device_model (id) DEFERRABLE INITIALLY DEFERRED,
    model_code         text,
    description        text,
    purchase_price     numeric(12, 2) CHECK (purchase_price IS NULL OR purchase_price >= 0),
    purchase_currency  text,
    supplier           text,
    purchase_unit      text,
    purchase_reference text,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS device_model_details_code_unique
    ON core.device_model_details (lower(model_code)) WHERE model_code IS NOT NULL AND model_code <> '';

-- 2. Supported asset types
CREATE TABLE IF NOT EXISTS core.device_model_asset_types (
    id              text PRIMARY KEY,
    device_model_id bigint NOT NULL REFERENCES core.device_model (id) DEFERRABLE INITIALLY DEFERRED,
    asset_type_id   text NOT NULL REFERENCES core.asset_types (id) DEFERRABLE INITIALLY DEFERRED,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (device_model_id, asset_type_id)
);

-- 3. Supported networks (one primary, mirrored in device_model.network)
CREATE TABLE IF NOT EXISTS core.device_model_networks (
    id              text PRIMARY KEY,
    device_model_id bigint NOT NULL REFERENCES core.device_model (id) DEFERRABLE INITIALLY DEFERRED,
    network_id      text NOT NULL REFERENCES core.networks (id) DEFERRABLE INITIALLY DEFERRED,
    is_primary      boolean NOT NULL DEFAULT false,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (device_model_id, network_id)
);
INSERT INTO core.device_model_networks (id, device_model_id, network_id, is_primary)
SELECT 'DN' || m.id, m.id, m.network, true
FROM core.device_model m
JOIN core.networks n ON n.id = m.network
ON CONFLICT DO NOTHING;

-- 4. Channels of each supported interface
CREATE TABLE IF NOT EXISTS core.device_channels (
    id               text PRIMARY KEY,
    device_model_id  bigint NOT NULL REFERENCES core.device_model (id) DEFERRABLE INITIALLY DEFERRED,
    interface_id     text NOT NULL REFERENCES core.interfaces (id) DEFERRABLE INITIALLY DEFERRED,
    channel_no       integer NOT NULL CHECK (channel_no > 0),
    label            text,
    direction        text CHECK (direction IS NULL OR direction IN ('In', 'Out', 'Both')),
    signal_type      text,
    electrical_range text,
    min_value        numeric,
    max_value        numeric,
    unit             text,
    protocol         text,
    settings         jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at       timestamptz NOT NULL DEFAULT now(),
    updated_at       timestamptz NOT NULL DEFAULT now(),
    UNIQUE (device_model_id, interface_id, channel_no),
    CHECK (min_value IS NULL OR max_value IS NULL OR max_value >= min_value)
);
CREATE INDEX IF NOT EXISTS device_channels_model_idx ON core.device_channels (device_model_id);
-- Wired interfaces: one channel per counted port. Wireless (BLE, LoRaWAN): one radio channel whose
-- max_connections is the count.
INSERT INTO core.device_channels (id, device_model_id, interface_id, channel_no, label, direction, settings)
SELECT 'CH' || di.device_model_id || '-' || i.id || '-' || g.n,
       di.device_model_id, i.id, g.n,
       i.name || ' ' || g.n,
       i.direction,
       '{}'::jsonb
FROM core.device_interfaces di
JOIN core.interfaces i ON i.id = di.interface_id AND i.medium = 'Wired'
CROSS JOIN LATERAL generate_series(1, GREATEST(COALESCE(di.count, 1), 1)) AS g (n)
WHERE di.device_model_id IS NOT NULL
ON CONFLICT DO NOTHING;
INSERT INTO core.device_channels (id, device_model_id, interface_id, channel_no, label, direction, settings)
SELECT 'CH' || di.device_model_id || '-' || i.id || '-1',
       di.device_model_id, i.id, 1, i.name, i.direction,
       jsonb_build_object('max_connections', COALESCE(di.count, 1))
FROM core.device_interfaces di
JOIN core.interfaces i ON i.id = di.interface_id AND i.medium = 'Wireless'
WHERE di.device_model_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- 5. What each channel may be used for (central list: data points)
CREATE TABLE IF NOT EXISTS core.device_channel_functions (
    id            text PRIMARY KEY,
    channel_id    text NOT NULL REFERENCES core.device_channels (id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
    data_point_id text NOT NULL REFERENCES core.data_points (id) DEFERRABLE INITIALLY DEFERRED,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now(),
    UNIQUE (channel_id, data_point_id)
);

-- 6. Device model <-> sensor model compatibility
CREATE TABLE IF NOT EXISTS core.device_sensor_compatibility (
    id              text PRIMARY KEY,
    device_model_id bigint NOT NULL REFERENCES core.device_model (id) DEFERRABLE INITIALLY DEFERRED,
    sensor_model_id text NOT NULL REFERENCES core.sensor_models (id) DEFERRABLE INITIALLY DEFERRED,
    interface_id    text NOT NULL REFERENCES core.interfaces (id) DEFERRABLE INITIALLY DEFERRED,
    channel_id      text REFERENCES core.device_channels (id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED,
    protocol        text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (device_model_id, sensor_model_id, interface_id)
);

-- 7. Technical specifications
CREATE TABLE IF NOT EXISTS core.device_model_specs (
    id              text PRIMARY KEY,
    device_model_id bigint NOT NULL REFERENCES core.device_model (id) DEFERRABLE INITIALLY DEFERRED,
    name            text NOT NULL,
    value           text,
    unit            text,
    sort            integer,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (device_model_id, name)
);

-- 8. Data point mapping: where a data point comes from
ALTER TABLE core.data_point_mappings
    ADD COLUMN IF NOT EXISTS interface_id    text REFERENCES core.interfaces (id) DEFERRABLE INITIALLY DEFERRED,
    ADD COLUMN IF NOT EXISTS channel_id      text REFERENCES core.device_channels (id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED,
    ADD COLUMN IF NOT EXISTS sensor_model_id text REFERENCES core.sensor_models (id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE core.data_point_mappings DROP CONSTRAINT IF EXISTS data_point_mappings_access_check;
ALTER TABLE core.data_point_mappings ADD CONSTRAINT data_point_mappings_access_check
    CHECK (access IN ('Read', 'Write', 'Read/Write'));
CREATE INDEX IF NOT EXISTS data_point_mappings_model_idx ON core.data_point_mappings (model_kind, model_id);

-- 9. Sensor model information
ALTER TABLE core.sensor_models
    ADD COLUMN IF NOT EXISTS category    text,
    ADD COLUMN IF NOT EXISTS range_min   numeric,
    ADD COLUMN IF NOT EXISTS range_max   numeric,
    ADD COLUMN IF NOT EXISTS description text;

-- 10. Value lists and data points the channels need (only when missing)
INSERT INTO core.lookups (id, list, value, sort, active)
SELECT v.id, 'Device Type', v.value, v.sort, true
FROM (VALUES ('LK-DT-SG', 'Sensor Gateway', 15), ('LK-DT-DL', 'Data Logger', 16)) AS v (id, value, sort)
WHERE NOT EXISTS (SELECT 1 FROM core.lookups l WHERE l.list = 'Device Type' AND l.value = v.value)
ON CONFLICT (id) DO NOTHING;
INSERT INTO core.data_points (id, name, unit, direction)
SELECT v.id, v.name, v.unit, v.direction
FROM (VALUES ('DP30', 'Buzzer', 'on/off', 'Out'),
             ('DP31', 'Relay control', 'on/off', 'Out'),
             ('DP32', 'Pressure', 'bar', 'In')) AS v (id, name, unit, direction)
WHERE NOT EXISTS (SELECT 1 FROM core.data_points d WHERE lower(d.name) = lower(v.name))
ON CONFLICT (id) DO NOTHING;

-- 11. Duplicate product <-> device model links (the developer's decision): keep the lowest priority.
DELETE FROM core.product_devices p
USING core.product_devices q
WHERE p.product_id = q.product_id AND p.device_model_id = q.device_model_id
  AND (p.priority > q.priority OR (p.priority = q.priority AND p.id > q.id));

-- Same privileges as core.product_devices has today, for every role.
DO $$
DECLARE
    r    record;
    t    text;
    priv text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\_%' LOOP
        FOREACH t IN ARRAY ARRAY['core.device_model_details', 'core.device_model_asset_types', 'core.device_model_networks',
                                 'core.device_channels', 'core.device_channel_functions',
                                 'core.device_sensor_compatibility', 'core.device_model_specs'] LOOP
            FOREACH priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
                IF has_table_privilege(r.rolname, 'core.product_devices', priv) THEN
                    EXECUTE format('GRANT %s ON %s TO %I', priv, t, r.rolname);
                END IF;
            END LOOP;
        END LOOP;
    END LOOP;
END $$;

COMMIT;
