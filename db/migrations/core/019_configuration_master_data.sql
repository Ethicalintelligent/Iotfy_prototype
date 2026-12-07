-- 019: Configuration Management master data, dev/ganesh, 3 Dec 2026. DATA ONLY (no structure change).
-- The developer asked that every Configuration Management submenu (Data Points, Interfaces, Networks,
-- Asset Types) hold valid data, checked against the finalized Excel
-- "Teltonika_and_Jimi_IoT_Device_Connectivity_Master" from the vehicle tracking point of view.
--   Data Points  + vehicle data the Excel names (External Sensor Mapping "Vehicle ECU / engine data":
--                  RPM, odometer, fuel, coolant temperature, fault codes; VL502: VIN, fuel consumption;
--                  BLE beacon ID; reefer status; K-Line tachograph). Units filled where empty.
--                  'Pressure' removed: unused and not in the Excel.
--                  ECU data is built in (device_data_points) on the trackers that read the vehicle
--                  network themselves: FMC640 (dual CAN J1939), FMC150 (integrated CAN processor),
--                  FMC003 and VL502 (OBD-II), VL512 (OBD-II fuel). FMC130 / FMC125 read it only
--                  through a CAN adapter, so there it stays a channel function, not built in.
--                  Coolant moves from 'Temperature' (cargo temperature) to 'Coolant temperature'.
--   Interfaces   descriptions say what connects to each port (External Sensor Mapping).
--   Networks     4G LTE notes name the trackers that use it.
--   Asset Types  vehicle subtypes from the Excel's "Supported asset types"; Fleet Management (N003),
--                which uses the same 14 trackers, gets the Vehicle and Trailer asset types and subtypes.
-- Rows used by other products (RFID, video, LoRaWAN, site monitoring…) are valid and kept.
-- Run as iotify_dev on the developer's own branch, after 018. Safe to run again.

BEGIN;
SET CONSTRAINTS ALL DEFERRED;

-- 1. Data points ------------------------------------------------------------------------------
INSERT INTO core.data_points (id, name, unit, direction) VALUES
    ('DP33', 'Engine RPM', 'rpm', 'In'),
    ('DP34', 'Coolant temperature', '°C', 'In'),
    ('DP35', 'Fuel consumption', 'L', 'In'),
    ('DP36', 'Diagnostic trouble codes (DTC)', 'code', 'In'),
    ('DP37', 'Vehicle identification number (VIN)', 'text', 'In'),
    ('DP38', 'BLE beacon ID', 'ID', 'In'),
    ('DP39', 'Reefer status', 'status', 'In'),
    ('DP40', 'Tachograph data', 'record', 'In')
ON CONFLICT DO NOTHING;

UPDATE core.data_points SET unit = 'lat / lng' WHERE id = 'DP01' AND unit IS NULL;
UPDATE core.data_points SET unit = 'event'     WHERE id = 'DP27' AND unit IS NULL;
UPDATE core.data_points SET unit = 'ID', name = 'RFID / iButton ID read'
 WHERE id = 'DP28' AND name = 'RFID card read (ID)';
UPDATE core.data_points SET unit = 'clip'      WHERE id = 'DP29' AND unit IS NULL;

DELETE FROM core.device_channel_functions WHERE data_point_id = 'DP32';
DELETE FROM core.data_points d WHERE d.id = 'DP32' AND d.name = 'Pressure'
   AND NOT EXISTS (SELECT 1 FROM core.feature_data_points x WHERE x.data_point_id = d.id)
   AND NOT EXISTS (SELECT 1 FROM core.device_data_points x WHERE x.data_point_id = d.id)
   AND NOT EXISTS (SELECT 1 FROM core.sensor_data_points x WHERE x.data_point_id = d.id);

-- Built-in vehicle data of the trackers that read the vehicle network themselves (model ids from 018)
INSERT INTO core.device_data_points (id, device_model_id, data_point_id)
SELECT 'DD' || v.m || '-' || v.dp, v.m, v.dp FROM (VALUES
    (4, 'DP04'), (4, 'DP06'), (4, 'DP33'), (4, 'DP34'), (4, 'DP36'),                 -- FMC640
    (5, 'DP04'), (5, 'DP06'), (5, 'DP33'), (5, 'DP34'), (5, 'DP36'),                 -- FMC150
    (6, 'DP04'), (6, 'DP06'), (6, 'DP33'), (6, 'DP34'), (6, 'DP36'),                 -- FMC003
    (8, 'DP04'), (8, 'DP33'), (8, 'DP34'), (8, 'DP35'), (8, 'DP37'),                 -- VL502
    (14, 'DP06')                                                                      -- VL512
) AS v (m, dp)
JOIN core.device_model m ON m.id = v.m
ON CONFLICT DO NOTHING;

-- Odometer on every tracker (GPS-calculated distance), the developer's decision 3 Dec 2026: the Excel
-- lists the ECU odometer only for the CAN / OBD models, but every tracker calculates distance from GPS.
INSERT INTO core.device_data_points (id, device_model_id, data_point_id)
SELECT 'DD' || m.id || '-DP04', m.id, 'DP04' FROM core.device_model m
ON CONFLICT DO NOTHING;

-- Channel functions: coolant is not cargo temperature
DELETE FROM core.device_channel_functions
 WHERE data_point_id = 'DP07' AND channel_id IN ('CH4-I07-1', 'CH4-I07-2', 'CH8-I13-1');
INSERT INTO core.device_channel_functions (id, channel_id, data_point_id)
SELECT c.id || '-' || v.dp, c.id, v.dp FROM (VALUES
    -- CAN: FMC130, FMC125 (adapter), FMC640 (J1939), FMC150 (integrated)
    ('CH2-I07-1', 'DP33'), ('CH2-I07-1', 'DP34'), ('CH2-I07-1', 'DP36'),
    ('CH3-I07-1', 'DP33'), ('CH3-I07-1', 'DP34'), ('CH3-I07-1', 'DP36'),
    ('CH4-I07-1', 'DP33'), ('CH4-I07-1', 'DP34'), ('CH4-I07-1', 'DP36'),
    ('CH4-I07-2', 'DP33'), ('CH4-I07-2', 'DP34'), ('CH4-I07-2', 'DP36'),
    ('CH5-I07-1', 'DP33'), ('CH5-I07-1', 'DP34'), ('CH5-I07-1', 'DP36'),
    ('CH5-I07-2', 'DP33'), ('CH5-I07-2', 'DP34'), ('CH5-I07-2', 'DP36'),
    -- J1708 and K-Line (FMC640)
    ('CH4-I11-1', 'DP33'), ('CH4-I12-1', 'DP40'),
    -- OBD-II: FMC003, VL502
    ('CH6-I13-1', 'DP33'), ('CH6-I13-1', 'DP34'), ('CH6-I13-1', 'DP36'),
    ('CH8-I13-1', 'DP33'), ('CH8-I13-1', 'DP34'), ('CH8-I13-1', 'DP35'), ('CH8-I13-1', 'DP37'),
    -- BLE beacons on the Teltonika BLE models
    ('CH1-I08-1', 'DP38'), ('CH2-I08-1', 'DP38'), ('CH3-I08-1', 'DP38'),
    ('CH4-I08-1', 'DP38'), ('CH5-I08-1', 'DP38'), ('CH6-I08-1', 'DP38'),
    -- Reefer controller (FMC640 serial ports and BLE)
    ('CH4-I06-1', 'DP39'), ('CH4-I06-2', 'DP39'), ('CH4-I05-1', 'DP39'), ('CH4-I08-1', 'DP39')
) AS v (ch, dp)
JOIN core.device_channels c ON c.id = v.ch
ON CONFLICT DO NOTHING;

-- Sensors: beacon gives its ID, reefer controller its status (sensor_model_id = sensor_type_id)
INSERT INTO core.sensor_data_points (id, sensor_model_id, data_point_id)
SELECT 'SD-' || s.id || '-' || v.dp, s.sensor_type_id, v.dp
FROM (VALUES ('S12', 'DP38'), ('S14', 'DP39')) AS v (sid, dp)
JOIN core.sensor_models s ON s.id = v.sid
ON CONFLICT DO NOTHING;

-- 2. Interfaces: what connects to each port --------------------------------------------------
UPDATE core.interfaces i SET description = v.d, updated_at = now()
FROM (VALUES
    ('I01', 'Digital input: ignition (ACC), door, panic / SOS, AC and seat-belt status signals'),
    ('I02', 'Digital output: relay / immobilizer (fuel or power cut-off), buzzer or warning lamp'),
    ('I03', 'Analog voltage input: analog fuel level sender, weighing indicator output'),
    ('I04', '1-Wire bus: temperature probes, iButton driver identification'),
    ('I05', 'RS485 serial bus: digital fuel level sensors (LLS), weighing indicators, reefer controllers'),
    ('I06', 'RS232 serial: digital fuel level sensors (LLS), RFID readers, reefer controllers'),
    ('I07', 'Vehicle CAN bus (J1939 / FMS or OEM data, direct or through a CAN adapter)'),
    ('I08', 'Bluetooth Low Energy: wireless temperature / humidity and fuel sensors, beacons'),
    ('I09', 'Long-range radio for LoRaWAN sensors and gateways'),
    ('I11', 'Heavy-vehicle data bus (J1708)'),
    ('I12', 'K-Line: tachograph and vehicle diagnostic data'),
    ('I13', 'Vehicle diagnostic port: ECU data over CAN / K-Line (odometer, fuel, RPM, coolant, fault codes)'),
    ('I14', 'TTL serial expansion: accessory-specific; protocol from the manufacturer')
) AS v (id, d)
WHERE i.id = v.id AND i.description IS DISTINCT FROM v.d;

-- 3. Networks ---------------------------------------------------------------------------------
UPDATE core.networks SET notes = 'Phase 1. Network of every vehicle tracker in the catalogue (Teltonika FMC series, Jimi IoT VL series: LTE Cat 1 / 4G LTE)', updated_at = now()
 WHERE id = 'NW01' AND notes = 'Phase 1';

-- 4. Asset types: vehicle subtypes and Fleet Management ---------------------------------------
INSERT INTO core.asset_subtypes (id, asset_type_id, name, sort)
SELECT v.id, 'AT1', v.name, v.sort FROM (VALUES
    ('AST7', 'Taxi', 6), ('AST8', 'Light commercial vehicle', 7), ('AST9', 'Pickup', 8),
    ('AST10', 'Refrigerated truck', 9), ('AST11', 'Construction vehicle', 10), ('AST12', 'Agricultural vehicle', 11)
) AS v (id, name, sort)
WHERE NOT EXISTS (SELECT 1 FROM core.asset_subtypes s WHERE s.asset_type_id = 'AT1' AND lower(s.name) = lower(v.name))
ON CONFLICT DO NOTHING;

INSERT INTO core.product_asset_types (id, product_id, asset_type_id) VALUES
    ('PA-N003-AT1', 'N003', 'AT1'), ('PA-N003-AT12', 'N003', 'AT12')
ON CONFLICT DO NOTHING;

INSERT INTO core.product_asset_subtypes (id, product_id, asset_subtype_id)
SELECT 'PAS-' || p.id || '-' || s.id, p.id, s.id
FROM core.asset_subtypes s CROSS JOIN (VALUES ('N003'), ('N004')) AS p (id)
WHERE s.asset_type_id = 'AT1'
  AND NOT EXISTS (SELECT 1 FROM core.product_asset_subtypes x WHERE x.product_id = p.id AND x.asset_subtype_id = s.id)
ON CONFLICT DO NOTHING;

COMMIT;
