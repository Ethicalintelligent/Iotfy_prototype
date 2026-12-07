-- 021: Jimi IoT VL863 from its official overview, dev/ganesh, 3 Dec 2026. DATA ONLY.
-- Source: the VL863 overview page (Key Features and Specifications), screenshot given by the developer.
-- The page's separate "Specifications" card with camera, night vision and AI features describes a
-- dashcam, not the VL863 (its own overview names no camera), so it is not used.
-- From the overview:
--   CAN Bus (J1939) & OBD-II: read fuel, engine and vehicle data   -> CAN J1939 + OBD-II, built-in fuel / RPM
--   Bluetooth & wired sensors (e.g. environmental sensors)          -> BLE temperature / humidity sensors
--   Remote immobilization: fuel or power cut-off                    -> DO relay (already there)
--   Multiple digital & analog I/O, including SOS button             -> DI (2) and AI (1); exact counts not published
--   GPS + BDS + GLONASS, 4G LTE                                     -> specifications
-- Ignition: any free digital input takes the Ignition / ACC wire (Excel, External Sensor Mapping).
-- Products: fuel data via CAN -> Fuel Monitoring; BLE environmental sensors -> Temperature Monitoring.
-- Run as iotify_dev on the developer's own branch, after 020. Safe to run again.

BEGIN;
SET CONSTRAINTS ALL DEFERRED;

-- Interfaces and channels (model 10 = VL863)
INSERT INTO core.device_interfaces (id, device_model_id, interface_id, count) VALUES
    ('DI10-I01', 10, 'I01', 2),
    ('DI10-I03', 10, 'I03', 1),
    ('DI10-I13', 10, 'I13', 1)
ON CONFLICT DO NOTHING;

INSERT INTO core.device_channels (id, device_model_id, interface_id, channel_no, label, direction, signal_type, protocol, settings) VALUES
    ('CH10-I01-1', 10, 'I01', 1, 'DIN 1', 'In', 'Digital', NULL, '{"notes": "Multiple digital inputs; exact count not published"}'::jsonb),
    ('CH10-I01-2', 10, 'I01', 2, 'DIN 2', 'In', 'Digital', NULL, '{"notes": "Multiple digital inputs; exact count not published"}'::jsonb),
    ('CH10-I03-1', 10, 'I03', 1, 'AIN 1', 'In', 'Analog voltage', NULL, '{"notes": "Analog I/O listed; exact count and range not published"}'::jsonb),
    ('CH10-I13-1', 10, 'I13', 1, 'OBD-II', 'In', 'OBD-II', 'OBD-II', '{"notes": "Fuel, engine and vehicle data"}'::jsonb)
ON CONFLICT DO NOTHING;

UPDATE core.device_channels
   SET protocol = 'J1939', settings = '{"can_standard": "J1939", "notes": "Fuel, engine and vehicle data in real time"}'::jsonb, updated_at = now()
 WHERE id = 'CH10-I07-1' AND protocol IS DISTINCT FROM 'J1939';
UPDATE core.device_channels
   SET settings = '{"notes": "Bluetooth sensors, e.g. environmental sensors"}'::jsonb, updated_at = now()
 WHERE id = 'CH10-I08-1' AND NOT (settings ? 'notes' AND settings->>'notes' LIKE 'Bluetooth sensors%');
UPDATE core.device_channels
   SET settings = '{"notes": "Remote fuel / power cut-off"}'::jsonb, updated_at = now()
 WHERE id = 'CH10-I02-1' AND settings->>'notes' = 'Exact output count and pinout not published';

INSERT INTO core.device_channel_functions (id, channel_id, data_point_id)
SELECT v.ch || '-' || v.dp, v.ch, v.dp FROM (VALUES
    ('CH10-I01-1', 'DP03'), ('CH10-I01-1', 'DP17'), ('CH10-I01-1', 'DP09'),
    ('CH10-I01-2', 'DP03'), ('CH10-I01-2', 'DP17'), ('CH10-I01-2', 'DP09'),
    ('CH10-I03-1', 'DP06'),
    ('CH10-I07-1', 'DP04'), ('CH10-I07-1', 'DP06'), ('CH10-I07-1', 'DP33'),
    ('CH10-I13-1', 'DP04'), ('CH10-I13-1', 'DP06'), ('CH10-I13-1', 'DP33'),
    ('CH10-I08-1', 'DP07'), ('CH10-I08-1', 'DP14')
) AS v (ch, dp)
JOIN core.device_channels c ON c.id = v.ch
ON CONFLICT DO NOTHING;

-- Built in: vehicle fuel and engine data
INSERT INTO core.device_data_points (id, device_model_id, data_point_id) VALUES
    ('DD10-DP06', 10, 'DP06'), ('DD10-DP33', 10, 'DP33')
ON CONFLICT DO NOTHING;

-- Sensors: ignition wire, SOS button, relay, BLE environmental sensor
INSERT INTO core.device_sensor_compatibility (id, device_model_id, sensor_model_id, interface_id) VALUES
    ('DSC10-S01-I01', 10, 'S01', 'I01'),
    ('DSC10-S03-I01', 10, 'S03', 'I01'),
    ('DSC10-S04-I02', 10, 'S04', 'I02'),
    ('DSC10-S10-I08', 10, 'S10', 'I08')
ON CONFLICT DO NOTHING;

-- Products: Fuel Monitoring (CAN fuel data) and Temperature Monitoring (BLE environmental sensors)
INSERT INTO core.product_devices (id, product_id, device_model_id, priority)
SELECT 'PD-' || v.p || '-10', v.p, 10,
       COALESCE((SELECT max(priority) FROM core.product_devices x WHERE x.product_id = v.p), 0) + 1
FROM (VALUES ('N005'), ('N006')) AS v (p)
WHERE NOT EXISTS (SELECT 1 FROM core.product_devices x WHERE x.product_id = v.p AND x.device_model_id = 10)
ON CONFLICT DO NOTHING;

-- Specifications from the overview (the Excel's own rows are kept as they were)
INSERT INTO core.device_model_specs (id, device_model_id, name, value, sort) VALUES
    ('SP10-21', 10, 'Overview', 'Advanced 4G LTE vehicle telematics terminal for professional fleets. Reads CAN Bus and OBD-II data, connects Bluetooth sensors, and can remotely cut fuel or power.', 21),
    ('SP10-22', 10, 'Positioning', 'GPS, BDS, GLONASS', 22),
    ('SP10-23', 10, 'Vehicle data', 'CAN Bus J1939, OBD-II: fuel, engine and vehicle data in real time', 23),
    ('SP10-24', 10, 'Expansion', 'Bluetooth + wired I/O (multiple digital and analog I/O, SOS button support; environmental sensors)', 24),
    ('SP10-25', 10, 'Immobilization', 'Fuel / power cut-off', 25),
    ('SP10-26', 10, 'Ideal for', 'Trucks and heavy vehicles, logistics fleets, buses, construction equipment', 26),
    ('SP10-27', 10, 'Overview source', 'Jimi IoT VL863 official overview (screenshot provided by the developer, 3 Dec 2026)', 27)
ON CONFLICT DO NOTHING;

COMMIT;
