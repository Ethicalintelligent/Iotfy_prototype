-- 054: starter data so Manage › Vehicle can read devices and sensors from the Hardware Catalogue
-- (29 Dec 2026, dev/aravind, prompt P-0139). Data only, no structure change. Safe to run again:
-- it only fills what is empty and never changes a value somebody set.
--   1. The Sensor Category list (core.lookups).
--   2. A category for the vehicle sensor models that have none (matched by name, not by id).
--   3. An ignition wire sensor model, when the catalogue has none (Digital input 1 = Engine).
--   4. Compatible sensors for GPS trackers that have interfaces but no compatible sensor at all:
--      each vehicle sensor through every interface both sides have. Models already set up by hand
--      (e.g. FMC125) are left alone. Remove a pair in Hardware Catalogue › Sensor Compatibility.
--   5. Number sequences for vehicles, devices and SIM cards moved up to the highest id in use. The
--      sample fleets (demo/005) numbered their rows without them, so a new vehicle or device got an
--      id already taken and its save overwrote the existing row. Forward only (as in 018, step 17).
-- Runs as iotify_dev on the developer's own branch.
-- applied-when: EXISTS (SELECT 1 FROM core.lookups WHERE list = 'Sensor Category')

BEGIN;

INSERT INTO core.lookups (id, list, value, sort, active)
SELECT 'LK-SC-' || x.code, 'Sensor Category', x.value, x.sort, true
FROM (VALUES
    ('FUEL', 'Fuel Level Sensor', 1),
    ('TEMP', 'Temperature Sensor', 2),
    ('ENGINE', 'Engine', 3),
    ('DOOR', 'Door Sensor', 4),
    ('AC', 'A/C', 5),
    ('SEATBELT', 'Seatbelt', 6),
    ('PANIC', 'Panic Button', 7),
    ('RELAY', 'Relay / Immobilizer', 8),
    ('WEIGHT', 'Load / Weight Sensor', 9),
    ('DRIVER', 'Driver Identification', 10),
    ('SHOCK', 'Vibration / Shock Sensor', 11)
) AS x(code, value, sort)
WHERE NOT EXISTS (
    SELECT 1 FROM core.lookups l WHERE l.list = 'Sensor Category' AND l.value = x.value
)
ON CONFLICT (id) DO NOTHING;

UPDATE core.sensor_models m
SET category = c.category, updated_at = now()
FROM (
    SELECT id, CASE
        WHEN model ILIKE '%fuel%' OR model ILIKE '%eurosens%' OR model ILIKE '%italon%' THEN 'Fuel Level Sensor'
        WHEN model ILIKE '%temperature%' THEN 'Temperature Sensor'
        WHEN model ILIKE '%ignition%' THEN 'Engine'
        WHEN model ILIKE '%door%' THEN 'Door Sensor'
        WHEN model ILIKE 'AC %' THEN 'A/C'
        WHEN model ILIKE '%seat%belt%' THEN 'Seatbelt'
        WHEN model ILIKE '%panic%' THEN 'Panic Button'
        WHEN model ILIKE '%immobili%' THEN 'Relay / Immobilizer'
        WHEN model ILIKE '%load cell%' THEN 'Load / Weight Sensor'
        WHEN model ILIKE '%rfid%' OR model ILIKE '%ibutton%' THEN 'Driver Identification'
        WHEN model ILIKE '%vibration%' THEN 'Vibration / Shock Sensor'
    END AS category
    FROM core.sensor_models
) c
WHERE c.id = m.id AND c.category IS NOT NULL AND coalesce(btrim(m.category), '') = '';

INSERT INTO core.sensor_models (id, sensor_type_id, maker, model, category, status)
SELECT 'S-IGNITION', (SELECT coalesce(max(sensor_type_id), 0) + 1 FROM core.sensor_models),
       'Generic', 'Ignition wire', 'Engine', 'Active'
WHERE NOT EXISTS (
    SELECT 1 FROM core.sensor_models WHERE model ILIKE '%ignition%' OR category = 'Engine'
);
INSERT INTO core.sensor_interfaces (id, sensor_model_id, interface_id)
SELECT 'SI-S-IGNITION-' || i.id, 'S-IGNITION', i.id
FROM core.interfaces i
WHERE i.name = 'DI' AND EXISTS (SELECT 1 FROM core.sensor_models WHERE id = 'S-IGNITION')
ON CONFLICT DO NOTHING;

INSERT INTO core.device_sensor_compatibility (id, device_model_id, sensor_model_id, interface_id, protocol)
SELECT 'DSC-' || d.device_model_id || '-' || s.id || '-' || d.interface_id,
       d.device_model_id, s.id, d.interface_id, si.protocol
FROM core.device_interfaces d
JOIN core.device_model m ON m.id = d.device_model_id AND m.device_type = 'GPS tracker'
JOIN core.sensor_interfaces si ON si.interface_id = d.interface_id
JOIN core.sensor_models s ON s.id = si.sensor_model_id AND s.status = 'Active'
JOIN core.interfaces i ON i.id = d.interface_id
    AND upper(i.name) IN ('DI', 'DO', 'AI', '1-WIRE', 'BLE', 'RS232', 'RS485')
WHERE coalesce(btrim(s.category), '') <> ''
  AND NOT EXISTS (
      SELECT 1 FROM core.device_sensor_compatibility x WHERE x.device_model_id = d.device_model_id
  )
ON CONFLICT DO NOTHING;

-- 5. Number sequences: at or above the highest id in use.
DO $$
DECLARE
    r record;
    seq text;
    top bigint;
    at_no bigint;
BEGIN
    FOR r IN SELECT * FROM (VALUES ('core.tracked_asset'), ('core.device'), ('core.sim_card')) AS v (tbl) LOOP
        seq := pg_get_serial_sequence(r.tbl, 'id');
        EXECUTE format('SELECT COALESCE(max(id), 0) FROM %s', r.tbl) INTO top;
        EXECUTE format('SELECT last_value FROM %s', seq) INTO at_no;
        WHILE at_no < top LOOP
            at_no := nextval(seq);
        END LOOP;
    END LOOP;
END $$;

COMMIT;
