-- 018: Vehicle tracking master data, dev/ganesh, 3 Dec 2026. DATA ONLY (no structure change).
-- The developer asked to remove all test and demo data from the whole application and load proper
-- data from the finalized Excel "Teltonika_and_Jimi_IoT_Device_Connectivity_Master" (Device Master,
-- External Sensor Mapping, Monitoring Compatibility, Sources & Verification), with one dealer whose
-- data is mapped through the application. Decisions (developer, 3 Dec 2026):
--   * remove every company and its users, assets, devices, SIMs, subscriptions, quotes, tickets,
--     geofences, alert set-up and telemetry; remove all dealers; keep only the platform admin (user 1)
--   * the hardware catalogue holds only the Excel's 14 vehicle trackers (6 Teltonika, 8 Jimi IoT);
--     every other device model, sensor model and manufacturer is removed
--   * new dealer: Al Noor Telematics, with one customer (Al Qimma Logistics); both invented (CLAUDE.md §8)
-- Kept (platform master data): product tree, features, bundle rules, price plans and rules, roles and
-- role features, networks, interfaces, data points, asset types and subtypes, lookups, product contacts.
-- VL863 and VL149 are Active (developer, 3 Dec 2026) although their Excel specification status says the
-- datasheet / TTL details are still required: linked to the base products only, their monitoring is
-- not confirmed. Hardware price amounts are not in the Excel: left empty.
--
-- DEVELOPER BRANCH ONLY (iotfy_ganesh). Never run on Neon main or staging: the clean-up deletes
-- everyone's demo data. The clean-up runs only when 'Al Noor Telematics' does not exist yet, and every
-- insert is ON CONFLICT DO NOTHING, so running the file again changes nothing.
-- Run as iotify_dev (SET ROLE iotify_dev) on the developer's own branch.

BEGIN;
SET CONSTRAINTS ALL DEFERRED;

-- 1. Clean-up (once)
DO $$
DECLARE t record;
BEGIN
    IF EXISTS (SELECT 1 FROM core.dealers WHERE name = 'Al Noor Telematics') THEN
        RAISE NOTICE '018: clean-up already done, skipped';
        RETURN;
    END IF;

    -- telemetry: every table (positions, events, alerts, readings, live states, summaries, logs)
    FOR t IN SELECT table_name FROM information_schema.tables
             WHERE table_schema = 'telemetry' AND table_type = 'BASE TABLE' LOOP
        EXECUTE format('DELETE FROM telemetry.%I', t.table_name);
    END LOOP;

    -- gps: customer details and set-up
    DELETE FROM gps.alert_tickets;
    DELETE FROM gps.alert_recipients;
    DELETE FROM gps.alert_rules;
    DELETE FROM gps.alert_configs;
    DELETE FROM gps.notification_recipients;
    DELETE FROM gps.rule_settings;
    DELETE FROM gps.geofence_assignments;
    DELETE FROM gps.vehicle_geofences;
    DELETE FROM gps.geofences;
    DELETE FROM gps.ticket_attachments;
    DELETE FROM gps.ticket_events;
    DELETE FROM gps.ticket_notification_reads;
    DELETE FROM gps.tickets;
    DELETE FROM gps.ticket_settings;
    DELETE FROM gps.certificates;
    DELETE FROM gps.vehicle_io;
    DELETE FROM gps.asset_identifiers;
    DELETE FROM gps.vehicle_details;
    DELETE FROM gps.person_details;
    DELETE FROM gps.bin_details;
    DELETE FROM gps.generator_details;
    DELETE FROM gps.room_details;
    DELETE FROM gps.tank_details;
    DELETE FROM gps.atm_details;
    DELETE FROM gps.dispenser_details;
    DELETE FROM gps.inventory_item_details;
    DELETE FROM gps.telecom_site_details;
    DELETE FROM gps.movable_asset_details;
    DELETE FROM gps.camera_view_details;
    DELETE FROM gps.user_profiles WHERE user_id <> 1;

    -- core: sales and customer records
    DELETE FROM core.quote_lines;
    DELETE FROM core.quotes;
    DELETE FROM core.subscriptions;
    DELETE FROM core.support_sessions;
    DELETE FROM core.fuel_entries;
    DELETE FROM core.product_licenses;
    DELETE FROM core.documents WHERE owner_table IS DISTINCT FROM 'nodes';
    DELETE FROM core.sensor_units;
    DELETE FROM core.device_assignments;
    UPDATE core.device SET sim_card_id = NULL, secondary_sim_card_id = NULL, primary_unit_id = NULL;
    DELETE FROM core.device;
    DELETE FROM core.sim_card;
    UPDATE core.tracked_asset SET carried_by = NULL;
    DELETE FROM core.tracked_asset;
    DELETE FROM core.operators;
    UPDATE core.asset_group SET parent_id = NULL;
    DELETE FROM core.asset_group;
    UPDATE core.zones SET parent_zone_id = NULL;
    DELETE FROM core.zones;
    UPDATE core.branch SET parent_id = NULL;
    DELETE FROM core.branch;
    UPDATE core.dealers SET account_manager_id = NULL;
    DELETE FROM core.app_user WHERE id <> 1;
    DELETE FROM core.company;
    DELETE FROM core.dealers;
    IF to_regclass('core.partner_activity') IS NOT NULL THEN   -- 017_partner_management: log of deleted partners
        DELETE FROM core.partner_activity;
    END IF;

    -- core: hardware catalogue (replaced by the Excel's devices below)
    DELETE FROM core.hardware_prices;
    DELETE FROM core.product_devices;
    DELETE FROM core.product_sensors;
    DELETE FROM core.device_sensor_compatibility;
    DELETE FROM core.data_point_mappings;
    DELETE FROM core.device_channel_functions;
    DELETE FROM core.device_channels;
    DELETE FROM core.device_model_specs;
    DELETE FROM core.device_model_networks;
    DELETE FROM core.device_model_asset_types;
    DELETE FROM core.device_model_details;
    DELETE FROM core.device_data_points;
    DELETE FROM core.device_interfaces;
    DELETE FROM core.device_model;
    DELETE FROM core.device_manufacturer;
    DELETE FROM core.sensor_data_points;
    DELETE FROM core.sensor_interfaces;
    DELETE FROM core.sensor_models;

    -- test rows in master lists
    DELETE FROM core.interfaces WHERE id = 'I10' AND name = 'TEST';
    DELETE FROM core.product_asset_subtypes WHERE asset_subtype_id IN (SELECT id FROM core.asset_subtypes WHERE name = 'CONTAINERS');
    DELETE FROM core.asset_subtypes WHERE name = 'CONTAINERS';
END $$;

-- 2. Manufacturers and protocols
INSERT INTO core.device_manufacturer (id, name, location, website) VALUES
    (1, 'Teltonika', 'Vilnius, Lithuania', 'https://teltonika-gps.com'),
    (2, 'Jimi IoT', 'Shenzhen, China', 'https://www.jimiiot.com')
ON CONFLICT DO NOTHING;
INSERT INTO core.device_protocol (code, validate_first_packet) VALUES ('TELTONIKA', true), ('JIMI', true)
ON CONFLICT DO NOTHING;

-- 3. Interfaces the Excel needs that were missing (the test interface 'TEST' was removed above)
INSERT INTO core.interfaces (id, name, direction, medium, description, bus) VALUES
    ('I11', 'J1708', 'Both', 'Wired', 'Heavy-vehicle data bus', true),
    ('I12', 'K-Line', 'Both', 'Wired', 'Tachograph / vehicle diagnostic line', true),
    ('I13', 'OBD-II', 'In', 'Wired', 'Vehicle diagnostic port (CAN / K-Line)', true),
    ('I14', 'TTL', 'Both', 'Wired', 'TTL serial expansion', false)
ON CONFLICT DO NOTHING;

-- 4. Device models (Excel: Device Master)
INSERT INTO core.device_model (id, manufacturer_id, name, protocol_code, device_type, transport, supports_geofence, default_io_map, network, own_hardware, status, certifications, placement, server_configured) VALUES
    (1, 1, 'FMC920', 'TELTONIKA', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false),
    (2, 1, 'FMC130', 'TELTONIKA', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false),
    (3, 1, 'FMC125', 'TELTONIKA', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false),
    (4, 1, 'FMC640', 'TELTONIKA', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false),
    (5, 1, 'FMC150', 'TELTONIKA', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false),
    (6, 1, 'FMC003', 'TELTONIKA', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false),
    (7, 2, 'VL103D', 'JIMI', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false),
    (8, 2, 'VL502', 'JIMI', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false),
    (9, 2, 'VL808', 'JIMI', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false),
    (10, 2, 'VL863', 'JIMI', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false),
    (11, 2, 'VL110C', 'JIMI', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false),
    (12, 2, 'VL149', 'JIMI', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false),
    (13, 2, 'VL103M', 'JIMI', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false),
    (14, 2, 'VL512', 'JIMI', 'GPS tracker', 'TCP', false, '{}'::jsonb, 'NW01', false, 'Active', NULL, 'On asset', false)
ON CONFLICT DO NOTHING;

INSERT INTO core.device_model_details (device_model_id, model_code, description, supplier) VALUES
    (1, 'FMC920', 'LTE CAT 1 GPS tracker with Bluetooth. Basic vehicle tracker.', 'Teltonika'),
    (2, 'FMC130', 'LTE CAT 1 GPS tracker with flexible I/O and Bluetooth. Advanced vehicle tracker.', 'Teltonika'),
    (3, 'FMC125', 'LTE CAT 1 GPS tracker with RS232/RS485, 1-Wire and Bluetooth. Professional sensor / serial tracker.', 'Teltonika'),
    (4, 'FMC640', 'Professional LTE GPS tracker with multiple I/O, CAN and serial interfaces. Heavy-duty fleet / advanced telematics tracker.', 'Teltonika'),
    (5, 'FMC150', 'LTE CAT 1 GPS tracker with integrated CAN data processor and Bluetooth. CAN-enabled vehicle tracker.', 'Teltonika'),
    (6, 'FMC003', 'LTE CAT 1 OBD-II plug-and-play GPS tracker with Bluetooth. OBD-II tracker.', 'Teltonika'),
    (7, 'VL103D', '4G LTE Vehicle GPS Tracker. Vehicle tracker.', 'Jimi IoT'),
    (8, 'VL502', 'OBD-II 4G LTE GPS Tracker for Cars & Fleets. OBD-II tracker.', 'Jimi IoT'),
    (9, 'VL808', '4G LTE Vehicle GPS Tracker. Vehicle tracker.', 'Jimi IoT'),
    (10, 'VL863', '4G LTE Vehicle GPS Tracker with CAN Bus & OBD-II, Bluetooth, Remote Fuel/Power Cut-off. CAN / OBD-II vehicle tracker.', 'Jimi IoT'),
    (11, 'VL110C', '4G LTE Vehicle GPS Tracker with Wide Voltage Range. Vehicle tracker.', 'Jimi IoT'),
    (12, 'VL149', 'LTE GPS Tracker with Real-Time Tracking & Geofencing. Vehicle tracker.', 'Jimi IoT'),
    (13, 'VL103M', '4G LTE Vehicle GPS Tracker with Microphone & SOS. Vehicle tracker with microphone and SOS.', 'Jimi IoT'),
    (14, 'VL512', 'OBD-II 4G GPS Tracker with Voice Monitoring. OBD-II tracker.', 'Jimi IoT')
ON CONFLICT DO NOTHING;

INSERT INTO core.device_model_networks (id, device_model_id, network_id, is_primary) VALUES
    ('DN1', 1, 'NW01', true),
    ('DN2', 2, 'NW01', true),
    ('DN3', 3, 'NW01', true),
    ('DN4', 4, 'NW01', true),
    ('DN5', 5, 'NW01', true),
    ('DN6', 6, 'NW01', true),
    ('DN7', 7, 'NW01', true),
    ('DN8', 8, 'NW01', true),
    ('DN9', 9, 'NW01', true),
    ('DN10', 10, 'NW01', true),
    ('DN11', 11, 'NW01', true),
    ('DN12', 12, 'NW01', true),
    ('DN13', 13, 'NW01', true),
    ('DN14', 14, 'NW01', true)
ON CONFLICT DO NOTHING;

-- Supported asset types: every model fits vehicles; FMC640 also trailers (Excel column E)
INSERT INTO core.device_model_asset_types (id, device_model_id, asset_type_id) VALUES
    ('DMA1-AT1', 1, 'AT1'),
    ('DMA2-AT1', 2, 'AT1'),
    ('DMA3-AT1', 3, 'AT1'),
    ('DMA4-AT1', 4, 'AT1'),
    ('DMA4-AT12', 4, 'AT12'),
    ('DMA5-AT1', 5, 'AT1'),
    ('DMA6-AT1', 6, 'AT1'),
    ('DMA7-AT1', 7, 'AT1'),
    ('DMA8-AT1', 8, 'AT1'),
    ('DMA9-AT1', 9, 'AT1'),
    ('DMA10-AT1', 10, 'AT1'),
    ('DMA11-AT1', 11, 'AT1'),
    ('DMA12-AT1', 12, 'AT1'),
    ('DMA13-AT1', 13, 'AT1'),
    ('DMA14-AT1', 14, 'AT1')
ON CONFLICT DO NOTHING;

-- Technical specifications: every Device Master column, word for word, and the source (Sources & Verification)
INSERT INTO core.device_model_specs (id, device_model_id, name, value, sort) VALUES
    ('SP1-01', 1, 'Product name', 'LTE CAT 1 GPS tracker with Bluetooth', 1),
    ('SP1-02', 1, 'Device category', 'Basic vehicle tracker', 2),
    ('SP1-03', 1, 'Supported asset types', 'Car, taxi, van, light commercial vehicle', 3),
    ('SP1-04', 1, 'Digital inputs (DIN)', '1 Digital Input', 4),
    ('SP1-05', 1, 'Digital outputs (DOUT)', '1 Digital Output (open-collector)', 5),
    ('SP1-06', 1, 'Analog inputs (AIN)', '1 Analog Input', 6),
    ('SP1-07', 1, '1-Wire', 'No', 7),
    ('SP1-08', 1, 'Bluetooth / BLE', 'Bluetooth 4.0 / BLE', 8),
    ('SP1-09', 1, 'RS232', 'No', 9),
    ('SP1-10', 1, 'RS485', 'No', 10),
    ('SP1-11', 1, 'CAN / OBD-II / other', 'No dedicated CAN/OBD interface listed', 11),
    ('SP1-12', 1, 'Connectivity configuration', 'DIN1: ignition, door or alarm switch (signal input); AIN1: compatible voltage-output sensor; DOUT1: external relay/buzzer. BLE: compatible BLE sensors/beacons.', 12),
    ('SP1-13', 1, 'External sensor mapping', 'Fuel level sensor (analog voltage type, subject to electrical range); BLE temperature/humidity sensor; BLE beacon; relay/buzzer.', 13),
    ('SP1-14', 1, 'Specification status', 'Verified from manufacturer manual', 14),
    ('SP1-15', 1, 'Fuel monitoring', 'Supported with compatible analog fuel sender; BLE option only with supported BLE fuel sensor', 15),
    ('SP1-16', 1, 'Temperature monitoring', 'Conditional', 16),
    ('SP1-17', 1, 'Weight monitoring', 'Conditional – external weighing system required', 17),
    ('SP1-18', 1, 'AC monitoring', 'Conditional – status signal only', 18),
    ('SP1-19', 1, 'Seat belt monitoring', 'Conditional – vehicle signal required', 19),
    ('SP1-20', 1, 'Source', 'https://wiki.teltonika-gps.com/view/FMC920_General_description', 20),
    ('SP2-01', 2, 'Product name', 'LTE CAT 1 GPS tracker with flexible I/O and Bluetooth', 1),
    ('SP2-02', 2, 'Device category', 'Advanced vehicle tracker', 2),
    ('SP2-03', 2, 'Supported asset types', 'Car, van, taxi, bus, commercial vehicle', 3),
    ('SP2-04', 2, 'Digital inputs (DIN)', '3 Digital Inputs', 4),
    ('SP2-05', 2, 'Digital outputs (DOUT)', '3 Digital Outputs', 5),
    ('SP2-06', 2, 'Analog inputs (AIN)', '2 Analog Inputs', 6),
    ('SP2-07', 2, '1-Wire', '1', 7),
    ('SP2-08', 2, 'Bluetooth / BLE', 'Bluetooth 4.0 + LE', 8),
    ('SP2-09', 2, 'RS232', 'No', 9),
    ('SP2-10', 2, 'RS485', 'No', 10),
    ('SP2-11', 2, 'CAN / OBD-II / other', 'CAN adapter input / LVCAN connection (adapter-dependent)', 11),
    ('SP2-12', 2, 'Connectivity configuration', 'DIN: ignition, door, panic/tamper; DOUT: relay/immobilizer/buzzer; AIN: analog fuel/voltage sensor; 1-Wire: temperature/iButton; BLE: compatible sensors.', 12),
    ('SP2-13', 2, 'External sensor mapping', '1-Wire temperature probe; iButton driver identification; BLE temperature/humidity sensor; BLE OBD dongle; analog fuel level sensor; relay; CAN adapter (supported adapter required).', 13),
    ('SP2-14', 2, 'Specification status', 'Verified from manufacturer manual', 14),
    ('SP2-15', 2, 'Fuel monitoring', 'Supported with compatible fuel sensors / supported CAN adapter', 15),
    ('SP2-16', 2, 'Temperature monitoring', 'Supported', 16),
    ('SP2-17', 2, 'Weight monitoring', 'Conditional – external weighing system required', 17),
    ('SP2-18', 2, 'AC monitoring', 'Conditional – status signal only', 18),
    ('SP2-19', 2, 'Seat belt monitoring', 'Conditional – vehicle signal required', 19),
    ('SP2-20', 2, 'Source', 'https://wiki.teltonika-gps.com/view/FMC130_General_description', 20),
    ('SP3-01', 3, 'Product name', 'LTE CAT 1 GPS tracker with RS232/RS485, 1-Wire and Bluetooth', 1),
    ('SP3-02', 3, 'Device category', 'Professional sensor / serial tracker', 2),
    ('SP3-03', 3, 'Supported asset types', 'Car, van, bus, truck, refrigerated/commercial vehicle', 3),
    ('SP3-04', 3, 'Digital inputs (DIN)', '2 Digital Inputs', 4),
    ('SP3-05', 3, 'Digital outputs (DOUT)', '1 Digital Output', 5),
    ('SP3-06', 3, 'Analog inputs (AIN)', '1 Analog Input', 6),
    ('SP3-07', 3, '1-Wire', '1', 7),
    ('SP3-08', 3, 'Bluetooth / BLE', 'Bluetooth 4.0 + LE', 8),
    ('SP3-09', 3, 'RS232', '1', 9),
    ('SP3-10', 3, 'RS485', '1', 10),
    ('SP3-11', 3, 'CAN / OBD-II / other', 'LVCAN RX/TX (adapter-dependent)', 11),
    ('SP3-12', 3, 'Connectivity configuration', 'DIN: ignition/door/panic; DOUT: relay/buzzer; AIN: analog fuel level/voltage; 1-Wire: temperature/iButton; RS232/RS485: supported serial peripherals; BLE: compatible sensors.', 12),
    ('SP3-13', 3, 'External sensor mapping', 'Analog fuel level sensor; digital fuel level sensor via RS232/RS485 (supported protocol); 1-Wire temperature sensor; iButton; RS232/RS485 RFID reader and supported fuel/serial devices; BLE temperature/humidity sensors.', 13),
    ('SP3-14', 3, 'Specification status', 'Verified from manufacturer manual', 14),
    ('SP3-15', 3, 'Fuel monitoring', 'Supported – manufacturer lists analog and digital LLS fuel monitoring', 15),
    ('SP3-16', 3, 'Temperature monitoring', 'Supported', 16),
    ('SP3-17', 3, 'Weight monitoring', 'Conditional – external weighing system required', 17),
    ('SP3-18', 3, 'AC monitoring', 'Conditional – status signal only', 18),
    ('SP3-19', 3, 'Seat belt monitoring', 'Conditional – vehicle signal required', 19),
    ('SP3-20', 3, 'Source', 'https://wiki.teltonika-gps.com/view/FMC125_General_description', 20),
    ('SP4-01', 4, 'Product name', 'Professional LTE GPS tracker with multiple I/O, CAN and serial interfaces', 1),
    ('SP4-02', 4, 'Device category', 'Heavy-duty fleet / advanced telematics tracker', 2),
    ('SP4-03', 4, 'Supported asset types', 'Truck, lorry, bus, trailer, refrigerated transport, construction/agriculture vehicles', 3),
    ('SP4-04', 4, 'Digital inputs (DIN)', '4 Digital Inputs', 4),
    ('SP4-05', 4, 'Digital outputs (DOUT)', '4 Digital Outputs', 5),
    ('SP4-06', 4, 'Analog inputs (AIN)', '4 Analog Inputs', 6),
    ('SP4-07', 4, '1-Wire', '1', 7),
    ('SP4-08', 4, 'Bluetooth / BLE', 'Bluetooth 5.0 + LE', 8),
    ('SP4-09', 4, 'RS232', '2', 9),
    ('SP4-10', 4, 'RS485', '1', 10),
    ('SP4-11', 4, 'CAN / OBD-II / other', 'Dual CAN J1939; J1708; K-Line', 11),
    ('SP4-12', 4, 'Connectivity configuration', 'DIN: ignition, door, panic, status; DOUT: relays, immobilizer, buzzer; AIN: analog fuel/voltage sensors; 1-Wire: temperature/iButton; RS232/RS485: serial peripherals; CAN/J1939/J1708/K-Line: supported vehicle/engine/tachograph data; BLE: compatible sensors/beacons.', 12),
    ('SP4-13', 4, 'External sensor mapping', 'Analog fuel level sensor; digital fuel level sensor via RS232/RS485; 1-Wire temperature probe and iButton; RS232 RFID reader; supported RS232/RS485 fuel/serial devices; CAN FMS/J1939, J1708, K-Line/tachograph peripherals; BLE temperature/humidity sensors and beacons; relay/buzzer.', 13),
    ('SP4-14', 4, 'Specification status', 'Verified from manufacturer documentation', 14),
    ('SP4-15', 4, 'Fuel monitoring', 'Supported – manufacturer lists analog LLS, digital LLS, CAN/FMS and ultrasonic options', 15),
    ('SP4-16', 4, 'Temperature monitoring', 'Supported', 16),
    ('SP4-17', 4, 'Weight monitoring', 'Conditional – external weighing system required', 17),
    ('SP4-18', 4, 'AC monitoring', 'Conditional – status signal or supported vehicle data', 18),
    ('SP4-19', 4, 'Seat belt monitoring', 'Conditional – vehicle signal required', 19),
    ('SP4-20', 4, 'Source', 'https://wiki.teltonika-gps.com/view/FMC640_General_description', 20),
    ('SP5-01', 5, 'Product name', 'LTE CAT 1 GPS tracker with integrated CAN data processor and Bluetooth', 1),
    ('SP5-02', 5, 'Device category', 'CAN-enabled vehicle tracker', 2),
    ('SP5-03', 5, 'Supported asset types', 'Car, van, light commercial vehicle; selected trucks/buses where supported CAN vehicle list confirms', 3),
    ('SP5-04', 5, 'Digital inputs (DIN)', '1 Digital Input + 2 configurable inputs', 4),
    ('SP5-05', 5, 'Digital outputs (DOUT)', '2 Digital Outputs', 5),
    ('SP5-06', 5, 'Analog inputs (AIN)', '2 configurable analog inputs (DIN2/AIN1 and DIN3/AIN2)', 6),
    ('SP5-07', 5, '1-Wire', '1', 7),
    ('SP5-08', 5, 'Bluetooth / BLE', 'Bluetooth 4.0 LE', 8),
    ('SP5-09', 5, 'RS232', 'No', 9),
    ('SP5-10', 5, 'RS485', 'No', 10),
    ('SP5-11', 5, 'CAN / OBD-II / other', '2 CAN lines (integrated CAN data processor)', 11),
    ('SP5-12', 5, 'Connectivity configuration', 'DIN: ignition/status; configurable inputs: digital or analog; DOUT: relay/buzzer; 1-Wire: temperature/iButton; CAN: supported OEM vehicle data; BLE: compatible sensors.', 12),
    ('SP5-13', 5, 'External sensor mapping', '1-Wire temperature sensor; iButton; supported CAN vehicle data (fuel, odometer, engine parameters depending on vehicle); BLE temperature/humidity sensors and beacons; relay/buzzer.', 13),
    ('SP5-14', 5, 'Specification status', 'Verified from manufacturer manual', 14),
    ('SP5-15', 5, 'Fuel monitoring', 'Supported through compatible CAN data / supported fuel input configuration', 15),
    ('SP5-16', 5, 'Temperature monitoring', 'Supported', 16),
    ('SP5-17', 5, 'Weight monitoring', 'Conditional – external weighing system required', 17),
    ('SP5-18', 5, 'AC monitoring', 'Conditional – status signal / vehicle CAN if exposed', 18),
    ('SP5-19', 5, 'Seat belt monitoring', 'Conditional – vehicle signal required', 19),
    ('SP5-20', 5, 'Source', 'https://wiki.teltonika-gps.com/view/FMC150_General_description', 20),
    ('SP6-01', 6, 'Product name', 'LTE CAT 1 OBD-II plug-and-play GPS tracker with Bluetooth', 1),
    ('SP6-02', 6, 'Device category', 'OBD-II tracker', 2),
    ('SP6-03', 6, 'Supported asset types', 'OBD-II compatible passenger cars and light commercial vehicles', 3),
    ('SP6-04', 6, 'Digital inputs (DIN)', 'No separate external DIN', 4),
    ('SP6-05', 6, 'Digital outputs (DOUT)', 'No separate external DOUT', 5),
    ('SP6-06', 6, 'Analog inputs (AIN)', 'No separate external AIN', 6),
    ('SP6-07', 6, '1-Wire', 'No', 7),
    ('SP6-08', 6, 'Bluetooth / BLE', 'Bluetooth 4.0', 8),
    ('SP6-09', 6, 'RS232', 'No', 9),
    ('SP6-10', 6, 'RS485', 'No', 10),
    ('SP6-11', 6, 'CAN / OBD-II / other', 'OBD-II / CAN and K-Line through vehicle diagnostic port', 11),
    ('SP6-12', 6, 'Connectivity configuration', 'OBD-II plug-in connection reads supported standard and OEM vehicle parameters; Bluetooth supports compatible BLE peripherals.', 12),
    ('SP6-13', 6, 'External sensor mapping', 'Vehicle ECU data such as real odometer and fuel level where supported by vehicle; compatible BLE sensors and beacons. Not a wired external sensor hub.', 13),
    ('SP6-14', 6, 'Specification status', 'Verified from manufacturer manual', 14),
    ('SP6-15', 6, 'Fuel monitoring', 'Conditional – OBD-II vehicle data where supported; BLE sensor possible if compatible', 15),
    ('SP6-16', 6, 'Temperature monitoring', 'Conditional', 16),
    ('SP6-17', 6, 'Weight monitoring', 'Not established for direct connection', 17),
    ('SP6-18', 6, 'AC monitoring', 'Conditional – OBD-II data only if vehicle exposes HVAC/AC status', 18),
    ('SP6-19', 6, 'Seat belt monitoring', 'Conditional – OBD-II data only if vehicle exposes seat-belt status', 19),
    ('SP6-20', 6, 'Source', 'https://wiki.teltonika-gps.com/view/FMC003_General_description', 20),
    ('SP7-01', 7, 'Product name', '4G LTE Vehicle GPS Tracker', 1),
    ('SP7-02', 7, 'Device category', 'Vehicle tracker', 2),
    ('SP7-03', 7, 'Supported asset types', 'Car, motorcycle, van, light commercial vehicle (fitment confirmation required)', 3),
    ('SP7-04', 7, 'Digital inputs (DIN)', 'ACC input; SOS configurable as additional output (not a second confirmed DIN)', 4),
    ('SP7-05', 7, 'Digital outputs (DOUT)', '1 relay output; SOS can be configured as additional digital output', 5),
    ('SP7-06', 7, 'Analog inputs (AIN)', '1 ADC input, 0–5 V', 6),
    ('SP7-07', 7, '1-Wire', 'Not documented', 7),
    ('SP7-08', 7, 'Bluetooth / BLE', 'Not documented in reviewed official VL103D page', 8),
    ('SP7-09', 7, 'RS232', 'Not documented', 9),
    ('SP7-10', 7, 'RS485', '1 interface documented; sensor protocol must be confirmed', 10),
    ('SP7-11', 7, 'CAN / OBD-II / other', 'No CAN/OBD-II documented', 11),
    ('SP7-12', 7, 'Connectivity configuration', 'ACC input for ignition status; relay output for control; configurable SOS output; ADC 0–5 V; RS485 serial interface. Confirm exact pinout and protocol.', 12),
    ('SP7-13', 7, 'External sensor mapping', 'Potential analog voltage-output sensor via ADC and compatible RS485 peripheral only after Jimi confirms sensor protocol. No named fuel/temperature sensor compatibility confirmed.', 13),
    ('SP7-14', 7, 'Specification status', 'Official Jimi product page reviewed; confirm hardware revision and RS485 protocol', 14),
    ('SP7-15', 7, 'Fuel monitoring', 'Conditional – no named supported fuel sensor/protocol', 15),
    ('SP7-16', 7, 'Temperature monitoring', 'Not documented', 16),
    ('SP7-17', 7, 'Weight monitoring', 'Not documented', 17),
    ('SP7-18', 7, 'AC monitoring', 'Not documented', 18),
    ('SP7-19', 7, 'Seat belt monitoring', 'Not documented', 19),
    ('SP7-20', 7, 'Source', 'https://sp.jimiiot.com/products/vl103d-lte-gnss-terminal.html', 20),
    ('SP8-01', 8, 'Product name', 'OBD-II 4G LTE GPS Tracker for Cars & Fleets', 1),
    ('SP8-02', 8, 'Device category', 'OBD-II tracker', 2),
    ('SP8-03', 8, 'Supported asset types', 'OBD-II compatible passenger cars and light commercial vehicles', 3),
    ('SP8-04', 8, 'Digital inputs (DIN)', 'No separate external DIN documented', 4),
    ('SP8-05', 8, 'Digital outputs (DOUT)', 'No separate external DOUT documented', 5),
    ('SP8-06', 8, 'Analog inputs (AIN)', 'No separate external AIN documented', 6),
    ('SP8-07', 8, '1-Wire', 'Not documented', 7),
    ('SP8-08', 8, 'Bluetooth / BLE', 'BLE 4.0 listed for VL502-A variant; confirm exact variant', 8),
    ('SP8-09', 8, 'RS232', 'Not documented', 9),
    ('SP8-10', 8, 'RS485', 'Not documented', 10),
    ('SP8-11', 8, 'CAN / OBD-II / other', 'OBD-II vehicle ECU data via CAN Bus / K-Line', 11),
    ('SP8-12', 8, 'Connectivity configuration', 'OBD-II plug-in connection reads supported ECU data, including fuel consumption and coolant/water temperature where vehicle ECU exposes those parameters.', 12),
    ('SP8-13', 8, 'External sensor mapping', 'No separate wired external sensor port documented. Fuel and coolant temperature are vehicle ECU data via OBD-II, not external probes.', 13),
    ('SP8-14', 8, 'Specification status', 'Official Jimi product article and variant leaflet; vehicle/variant dependent', 14),
    ('SP8-15', 8, 'Fuel monitoring', 'Supported via OBD-II ECU fuel data (vehicle-dependent)', 15),
    ('SP8-16', 8, 'Temperature monitoring', 'Supported – coolant temperature via OBD-II where exposed', 16),
    ('SP8-17', 8, 'Weight monitoring', 'Not documented', 17),
    ('SP8-18', 8, 'AC monitoring', 'Not documented', 18),
    ('SP8-19', 8, 'Seat belt monitoring', 'Not documented', 19),
    ('SP8-20', 8, 'Source', 'https://sp.jimiiot.com/news/vl502-clte-obdii-tracker-can-bus-data-reading.html', 20),
    ('SP9-01', 9, 'Product name', '4G LTE Vehicle GPS Tracker', 1),
    ('SP9-02', 9, 'Device category', 'Vehicle tracker', 2),
    ('SP9-03', 9, 'Supported asset types', 'Car, van, bus, truck (vehicle voltage/installation and exact model support to verify)', 3),
    ('SP9-04', 9, 'Digital inputs (DIN)', '4 digital inputs (one shared with TTL-RX)', 4),
    ('SP9-05', 9, 'Digital outputs (DOUT)', '3 digital outputs', 5),
    ('SP9-06', 9, 'Analog inputs (AIN)', '2 analog I/O channels shared/multiplexed with digital I/O', 6),
    ('SP9-07', 9, '1-Wire', '1-Wire interface; optional temperature sensor and iButton peripherals', 7),
    ('SP9-08', 9, 'Bluetooth / BLE', 'BLE 5.0', 8),
    ('SP9-09', 9, 'RS232', 'Not documented', 9),
    ('SP9-10', 9, 'RS485', 'Not documented', 10),
    ('SP9-11', 9, 'CAN / OBD-II / other', 'TTL x1; no CAN/OBD-II documented in reviewed datasheet', 11),
    ('SP9-12', 9, 'Connectivity configuration', 'Multiple digital I/O; two shared analog/digital channels; 1-Wire; TTL; BLE 5.0. Check shared pins and exact wiring before assigning functions.', 12),
    ('SP9-13', 9, 'External sensor mapping', '1-Wire temperature probe and iButton reader are documented optional peripherals. Analog voltage sensor may be possible if electrical range/configuration is confirmed. BLE peripheral type must be verified.', 13),
    ('SP9-14', 9, 'Specification status', 'Official Jimi VL808 datasheet reviewed; check optional accessories and shared channels', 14),
    ('SP9-15', 9, 'Fuel monitoring', 'Conditional – analog input exists; specific fuel sensor not named', 15),
    ('SP9-16', 9, 'Temperature monitoring', 'Supported – 1-Wire temperature sensor', 16),
    ('SP9-17', 9, 'Weight monitoring', 'Not documented', 17),
    ('SP9-18', 9, 'AC monitoring', 'Conditional – possible spare digital input; AC sensor not named', 18),
    ('SP9-19', 9, 'Seat belt monitoring', 'Conditional – possible buckle-switch input; not listed as a supported feature', 19),
    ('SP9-20', 9, 'Source', 'https://www.jimiiot.com/wp-content/uploads/2025/05/VL808%EF%BC%88en%EF%BC%8920250512.pdf', 20),
    ('SP10-01', 10, 'Product name', '4G LTE Vehicle GPS Tracker with CAN Bus & OBD-II, Bluetooth, Remote Fuel/Power Cut-off', 1),
    ('SP10-02', 10, 'Device category', 'CAN / OBD-II vehicle tracker', 2),
    ('SP10-03', 10, 'Supported asset types', 'Car, van, bus, truck, lorry (vehicle protocol and fitment to verify)', 3),
    ('SP10-04', 10, 'Digital inputs (DIN)', 'Not published in reviewed official Jimi source', 4),
    ('SP10-05', 10, 'Digital outputs (DOUT)', 'Remote fuel/power cut-off is advertised; exact output count/pinout not published in reviewed source', 5),
    ('SP10-06', 10, 'Analog inputs (AIN)', 'Not published', 6),
    ('SP10-07', 10, '1-Wire', 'Not published', 7),
    ('SP10-08', 10, 'Bluetooth / BLE', 'Bluetooth advertised in product catalogue; version/profiles not published', 8),
    ('SP10-09', 10, 'RS232', 'Not published', 9),
    ('SP10-10', 10, 'RS485', 'Not published', 10),
    ('SP10-11', 10, 'CAN / OBD-II / other', 'CAN Bus / OBD-II advertised; exact connection method and supported vehicle parameters require datasheet', 11),
    ('SP10-12', 10, 'Connectivity configuration', 'Official catalogue advertises CAN Bus, OBD-II, Bluetooth and remote fuel/power cut-off. Detailed I/O channel counts and serial interfaces are not confirmed from accessible official documentation.', 12),
    ('SP10-13', 10, 'External sensor mapping', 'Vehicle ECU data via supported CAN/OBD-II configuration; do not assign external RS232/RS485/1-Wire sensors until Jimi provides pinout and protocol list.', 13),
    ('SP10-14', 10, 'Specification status', 'Official catalogue features confirmed; detailed hardware datasheet/pinout required', 14),
    ('SP10-15', 10, 'Fuel monitoring', 'Not confirmed – verify CAN/OBD fuel parameter or external sensor support', 15),
    ('SP10-16', 10, 'Temperature monitoring', 'Not confirmed', 16),
    ('SP10-17', 10, 'Weight monitoring', 'Not documented', 17),
    ('SP10-18', 10, 'AC monitoring', 'Not documented', 18),
    ('SP10-19', 10, 'Seat belt monitoring', 'Not documented', 19),
    ('SP10-20', 10, 'Source', 'https://www.jimiiot.com/wp-content/themes/cosmoswp/static/image/Full_product_catalog.pdf', 20),
    ('SP11-01', 11, 'Product name', '4G LTE Vehicle GPS Tracker with Wide Voltage Range', 1),
    ('SP11-02', 11, 'Device category', 'Vehicle tracker', 2),
    ('SP11-03', 11, 'Supported asset types', 'Car, van, commercial vehicle (installation range to verify)', 3),
    ('SP11-04', 11, 'Digital inputs (DIN)', 'ACC ignition input', 4),
    ('SP11-05', 11, 'Digital outputs (DOUT)', 'Relay output for remote fuel/power cut-off', 5),
    ('SP11-06', 11, 'Analog inputs (AIN)', 'Not documented', 6),
    ('SP11-07', 11, '1-Wire', 'Not documented', 7),
    ('SP11-08', 11, 'Bluetooth / BLE', 'Not documented', 8),
    ('SP11-09', 11, 'RS232', 'Not documented', 9),
    ('SP11-10', 11, 'RS485', 'Not documented', 10),
    ('SP11-11', 11, 'CAN / OBD-II / other', 'No CAN/OBD-II or external sensor bus documented in reviewed manual', 11),
    ('SP11-12', 11, 'Connectivity configuration', 'ACC detects ignition state; relay output controls an external relay for remote fuel/power cut-off. This is not fuel-level measurement.', 12),
    ('SP11-13', 11, 'External sensor mapping', 'No external fuel-level, temperature, weight, AC or seat-belt sensor interface documented in reviewed manual.', 13),
    ('SP11-14', 11, 'Specification status', 'Official Jimi VL110C user manual reviewed', 14),
    ('SP11-15', 11, 'Fuel monitoring', 'Not supported as fuel-level monitoring; relay cut-off is a control feature', 15),
    ('SP11-16', 11, 'Temperature monitoring', 'Not documented', 16),
    ('SP11-17', 11, 'Weight monitoring', 'Not documented', 17),
    ('SP11-18', 11, 'AC monitoring', 'Not documented', 18),
    ('SP11-19', 11, 'Seat belt monitoring', 'Not documented', 19),
    ('SP11-20', 11, 'Source', 'https://www.jimiiot.com/wp-content/uploads/2024/11/VL110C-user-manual-V1.1.pdf', 20),
    ('SP12-01', 12, 'Product name', 'LTE GPS Tracker with Real-Time Tracking & Geofencing', 1),
    ('SP12-02', 12, 'Device category', 'Vehicle tracker', 2),
    ('SP12-03', 12, 'Supported asset types', 'Car, motorcycle, rental vehicle (confirm exact installation variant)', 3),
    ('SP12-04', 12, 'Digital inputs (DIN)', 'Not documented', 4),
    ('SP12-05', 12, 'Digital outputs (DOUT)', 'Not documented', 5),
    ('SP12-06', 12, 'Analog inputs (AIN)', 'Not documented', 6),
    ('SP12-07', 12, '1-Wire', 'Not documented', 7),
    ('SP12-08', 12, 'Bluetooth / BLE', 'Not documented', 8),
    ('SP12-09', 12, 'RS232', 'Not documented', 9),
    ('SP12-10', 12, 'RS485', 'Not documented', 10),
    ('SP12-11', 12, 'CAN / OBD-II / other', 'Optional TTL expansion interface listed; purpose/protocol not specified', 11),
    ('SP12-12', 12, 'Connectivity configuration', 'Official catalogue mentions optional TTL expansion for function customization; exact pinout, accessory and protocol not specified.', 12),
    ('SP12-13', 12, 'External sensor mapping', 'No specific external sensor model or monitoring protocol confirmed. Obtain optional TTL accessory and protocol documentation from Jimi.', 13),
    ('SP12-14', 12, 'Specification status', 'Official catalogue reviewed; optional TTL details required', 14),
    ('SP12-15', 12, 'Fuel monitoring', 'Not documented', 15),
    ('SP12-16', 12, 'Temperature monitoring', 'Not documented', 16),
    ('SP12-17', 12, 'Weight monitoring', 'Not documented', 17),
    ('SP12-18', 12, 'AC monitoring', 'Not documented', 18),
    ('SP12-19', 12, 'Seat belt monitoring', 'Not documented', 19),
    ('SP12-20', 12, 'Source', 'https://www.jimiiot.com/wp-content/themes/cosmoswp/static/image/Full_product_catalog.pdf', 20),
    ('SP13-01', 13, 'Product name', '4G LTE Vehicle GPS Tracker with Microphone & SOS', 1),
    ('SP13-02', 13, 'Device category', 'Vehicle tracker with microphone and SOS', 2),
    ('SP13-03', 13, 'Supported asset types', 'Car, van, taxi, light commercial vehicle (fitment confirmation required)', 3),
    ('SP13-04', 13, 'Digital inputs (DIN)', 'ACC and SOS inputs', 4),
    ('SP13-05', 13, 'Digital outputs (DOUT)', 'Relay output; buzzer/horn output supported', 5),
    ('SP13-06', 13, 'Analog inputs (AIN)', 'Not documented', 6),
    ('SP13-07', 13, '1-Wire', 'Not documented', 7),
    ('SP13-08', 13, 'Bluetooth / BLE', 'Not documented in reviewed official specification', 8),
    ('SP13-09', 13, 'RS232', 'Not documented', 9),
    ('SP13-10', 13, 'RS485', 'Not documented', 10),
    ('SP13-11', 13, 'CAN / OBD-II / other', 'No CAN/OBD-II documented', 11),
    ('SP13-12', 13, 'Connectivity configuration', 'ACC and SOS inputs; relay and buzzer/horn outputs. Microphone and SOS are device features, not proof of external sensor buses.', 12),
    ('SP13-13', 13, 'External sensor mapping', 'No external fuel-level, temperature, weight, AC or seat-belt sensor compatibility documented in reviewed official specification.', 13),
    ('SP13-14', 13, 'Specification status', 'Official Jimi product page/leaflet reviewed', 14),
    ('SP13-15', 13, 'Fuel monitoring', 'Not supported as fuel-level monitoring; relay cut-off is not measurement', 15),
    ('SP13-16', 13, 'Temperature monitoring', 'Not documented', 16),
    ('SP13-17', 13, 'Weight monitoring', 'Not documented', 17),
    ('SP13-18', 13, 'AC monitoring', 'Not documented', 18),
    ('SP13-19', 13, 'Seat belt monitoring', 'Not documented', 19),
    ('SP13-20', 13, 'Source', 'https://vn.jimiiot.com/products/4g-multifunctional-vehicle-tracker.html ; https://navixy.com/en/devices/jimi-iot-concox/jimi-jm-vl103m/', 20),
    ('SP14-01', 14, 'Product name', 'OBD-II 4G GPS Tracker with Voice Monitoring', 1),
    ('SP14-02', 14, 'Device category', 'OBD-II tracker', 2),
    ('SP14-03', 14, 'Supported asset types', 'OBD-II compatible passenger cars and light commercial vehicles', 3),
    ('SP14-04', 14, 'Digital inputs (DIN)', '1 Digital Input', 4),
    ('SP14-05', 14, 'Digital outputs (DOUT)', 'No separate external DOUT documented', 5),
    ('SP14-06', 14, 'Analog inputs (AIN)', 'No separate external AIN documented', 6),
    ('SP14-07', 14, '1-Wire', 'Not documented', 7),
    ('SP14-08', 14, 'Bluetooth / BLE', 'Not confirmed in reviewed VL512 manual', 8),
    ('SP14-09', 14, 'RS232', 'Not documented', 9),
    ('SP14-10', 14, 'RS485', 'Not documented', 10),
    ('SP14-11', 14, 'CAN / OBD-II / other', 'OBD-II plug-in connection; official manual lists fuel monitoring via OBD-II', 11),
    ('SP14-12', 14, 'Connectivity configuration', 'Reads supported vehicle ECU data through OBD-II. Official manual explicitly lists fuel monitoring; availability depends on vehicle/ECU.', 12),
    ('SP14-13', 14, 'External sensor mapping', 'No separate wired external sensor port documented. Fuel monitoring is via vehicle ECU, not an external fuel probe.', 13),
    ('SP14-14', 14, 'Specification status', 'Official Jimi VL512 user manual reviewed', 14),
    ('SP14-15', 14, 'Fuel monitoring', 'Supported via OBD-II ECU fuel data (vehicle-dependent)', 15),
    ('SP14-16', 14, 'Temperature monitoring', 'Not confirmed in reviewed official VL512 manual', 16),
    ('SP14-17', 14, 'Weight monitoring', 'Not documented', 17),
    ('SP14-18', 14, 'AC monitoring', 'Not documented', 18),
    ('SP14-19', 14, 'Seat belt monitoring', 'Not documented', 19),
    ('SP14-20', 14, 'Source', 'https://www.jimiiot.com/wp-content/uploads/2023/05/VL512-User-Manual-V1.1.pdf ; https://navixy.com/en/devices/jimi-iot-concox/jimi-vl512/', 20)
ON CONFLICT DO NOTHING;

-- 5. Supported interfaces (count = ports) and one channel per port; BLE is one radio channel
INSERT INTO core.device_interfaces (id, device_model_id, interface_id, count) VALUES
    ('DI1-I01', 1, 'I01', 1),
    ('DI1-I02', 1, 'I02', 1),
    ('DI1-I03', 1, 'I03', 1),
    ('DI1-I08', 1, 'I08', 1),
    ('DI2-I01', 2, 'I01', 3),
    ('DI2-I02', 2, 'I02', 3),
    ('DI2-I03', 2, 'I03', 2),
    ('DI2-I04', 2, 'I04', 1),
    ('DI2-I07', 2, 'I07', 1),
    ('DI2-I08', 2, 'I08', 1),
    ('DI3-I01', 3, 'I01', 2),
    ('DI3-I02', 3, 'I02', 1),
    ('DI3-I03', 3, 'I03', 1),
    ('DI3-I04', 3, 'I04', 1),
    ('DI3-I06', 3, 'I06', 1),
    ('DI3-I05', 3, 'I05', 1),
    ('DI3-I07', 3, 'I07', 1),
    ('DI3-I08', 3, 'I08', 1),
    ('DI4-I01', 4, 'I01', 4),
    ('DI4-I02', 4, 'I02', 4),
    ('DI4-I03', 4, 'I03', 4),
    ('DI4-I04', 4, 'I04', 1),
    ('DI4-I06', 4, 'I06', 2),
    ('DI4-I05', 4, 'I05', 1),
    ('DI4-I07', 4, 'I07', 2),
    ('DI4-I11', 4, 'I11', 1),
    ('DI4-I12', 4, 'I12', 1),
    ('DI4-I08', 4, 'I08', 1),
    ('DI5-I01', 5, 'I01', 3),
    ('DI5-I02', 5, 'I02', 2),
    ('DI5-I03', 5, 'I03', 2),
    ('DI5-I04', 5, 'I04', 1),
    ('DI5-I07', 5, 'I07', 2),
    ('DI5-I08', 5, 'I08', 1),
    ('DI6-I13', 6, 'I13', 1),
    ('DI6-I08', 6, 'I08', 1),
    ('DI7-I01', 7, 'I01', 1),
    ('DI7-I02', 7, 'I02', 2),
    ('DI7-I03', 7, 'I03', 1),
    ('DI7-I05', 7, 'I05', 1),
    ('DI8-I13', 8, 'I13', 1),
    ('DI8-I08', 8, 'I08', 1),
    ('DI9-I01', 9, 'I01', 4),
    ('DI9-I02', 9, 'I02', 3),
    ('DI9-I03', 9, 'I03', 2),
    ('DI9-I04', 9, 'I04', 1),
    ('DI9-I08', 9, 'I08', 1),
    ('DI9-I14', 9, 'I14', 1),
    ('DI10-I02', 10, 'I02', 1),
    ('DI10-I07', 10, 'I07', 1),
    ('DI10-I08', 10, 'I08', 1),
    ('DI11-I01', 11, 'I01', 1),
    ('DI11-I02', 11, 'I02', 1),
    ('DI12-I14', 12, 'I14', 1),
    ('DI13-I01', 13, 'I01', 2),
    ('DI13-I02', 13, 'I02', 2),
    ('DI14-I01', 14, 'I01', 1),
    ('DI14-I13', 14, 'I13', 1)
ON CONFLICT DO NOTHING;

INSERT INTO core.device_channels (id, device_model_id, interface_id, channel_no, label, direction, signal_type, electrical_range, min_value, max_value, unit, protocol, settings) VALUES
    ('CH1-I01-1', 1, 'I01', 1, 'DIN 1', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH1-I02-1', 1, 'I02', 1, 'DOUT 1', 'Out', 'Digital (open-collector)', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH1-I03-1', 1, 'I03', 1, 'AIN 1', 'In', 'Analog voltage', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH1-I08-1', 1, 'I08', 1, 'BLE', 'Both', 'Bluetooth LE', NULL, NULL, NULL, NULL, NULL, '{"version":"4.0"}'::jsonb),
    ('CH2-I01-1', 2, 'I01', 1, 'DIN 1', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH2-I01-2', 2, 'I01', 2, 'DIN 2', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH2-I01-3', 2, 'I01', 3, 'DIN 3', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH2-I02-1', 2, 'I02', 1, 'DOUT 1', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH2-I02-2', 2, 'I02', 2, 'DOUT 2', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH2-I02-3', 2, 'I02', 3, 'DOUT 3', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH2-I03-1', 2, 'I03', 1, 'AIN 1', 'In', 'Analog voltage', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH2-I03-2', 2, 'I03', 2, 'AIN 2', 'In', 'Analog voltage', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH2-I04-1', 2, 'I04', 1, '1-Wire', 'Both', '1-Wire', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH2-I07-1', 2, 'I07', 1, 'CAN', 'Both', 'CAN bus', NULL, NULL, NULL, NULL, 'LVCAN / CAN adapter', '{"notes":"CAN adapter input; supported adapter required"}'::jsonb),
    ('CH2-I08-1', 2, 'I08', 1, 'BLE', 'Both', 'Bluetooth LE', NULL, NULL, NULL, NULL, NULL, '{"version":"4.0"}'::jsonb),
    ('CH3-I01-1', 3, 'I01', 1, 'DIN 1', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH3-I01-2', 3, 'I01', 2, 'DIN 2', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH3-I02-1', 3, 'I02', 1, 'DOUT 1', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH3-I03-1', 3, 'I03', 1, 'AIN 1', 'In', 'Analog voltage', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH3-I04-1', 3, 'I04', 1, '1-Wire', 'Both', '1-Wire', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH3-I06-1', 3, 'I06', 1, 'RS232', 'Both', 'Serial', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH3-I05-1', 3, 'I05', 1, 'RS485', 'Both', 'Serial', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH3-I07-1', 3, 'I07', 1, 'CAN', 'Both', 'CAN bus', NULL, NULL, NULL, NULL, 'LVCAN RX/TX', '{"notes":"Adapter-dependent"}'::jsonb),
    ('CH3-I08-1', 3, 'I08', 1, 'BLE', 'Both', 'Bluetooth LE', NULL, NULL, NULL, NULL, NULL, '{"version":"4.0"}'::jsonb),
    ('CH4-I01-1', 4, 'I01', 1, 'DIN 1', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I01-2', 4, 'I01', 2, 'DIN 2', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I01-3', 4, 'I01', 3, 'DIN 3', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I01-4', 4, 'I01', 4, 'DIN 4', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I02-1', 4, 'I02', 1, 'DOUT 1', 'Out', 'Digital (open-collector)', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I02-2', 4, 'I02', 2, 'DOUT 2', 'Out', 'Digital (open-collector)', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I02-3', 4, 'I02', 3, 'DOUT 3', 'Out', 'Digital (open-collector)', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I02-4', 4, 'I02', 4, 'DOUT 4', 'Out', 'Digital (open-collector)', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I03-1', 4, 'I03', 1, 'AIN 1', 'In', 'Analog voltage', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I03-2', 4, 'I03', 2, 'AIN 2', 'In', 'Analog voltage', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I03-3', 4, 'I03', 3, 'AIN 3', 'In', 'Analog voltage', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I03-4', 4, 'I03', 4, 'AIN 4', 'In', 'Analog voltage', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I04-1', 4, 'I04', 1, '1-Wire', 'Both', '1-Wire', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I06-1', 4, 'I06', 1, 'RS232 1', 'Both', 'Serial', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I06-2', 4, 'I06', 2, 'RS232 2', 'Both', 'Serial', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I05-1', 4, 'I05', 1, 'RS485', 'Both', 'Serial', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH4-I07-1', 4, 'I07', 1, 'CAN 1', 'Both', 'CAN bus', NULL, NULL, NULL, NULL, 'J1939', '{"can_standard":"J1939, FMS","notes":"Dual CAN J1939 (FMS / engine data)"}'::jsonb),
    ('CH4-I07-2', 4, 'I07', 2, 'CAN 2', 'Both', 'CAN bus', NULL, NULL, NULL, NULL, 'J1939', '{"can_standard":"J1939, FMS","notes":"Dual CAN J1939 (FMS / engine data)"}'::jsonb),
    ('CH4-I11-1', 4, 'I11', 1, 'J1708', 'Both', 'J1708', NULL, NULL, NULL, NULL, 'J1708', '{}'::jsonb),
    ('CH4-I12-1', 4, 'I12', 1, 'K-Line', 'Both', 'K-Line', NULL, NULL, NULL, NULL, 'K-Line', '{"notes":"Tachograph / vehicle data"}'::jsonb),
    ('CH4-I08-1', 4, 'I08', 1, 'BLE', 'Both', 'Bluetooth LE', NULL, NULL, NULL, NULL, NULL, '{"version":"5.0"}'::jsonb),
    ('CH5-I01-1', 5, 'I01', 1, 'DIN 1', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH5-I01-2', 5, 'I01', 2, 'DIN 2 / AIN 1', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{"notes":"Configurable input: digital or analog"}'::jsonb),
    ('CH5-I01-3', 5, 'I01', 3, 'DIN 3 / AIN 2', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{"notes":"Configurable input: digital or analog"}'::jsonb),
    ('CH5-I02-1', 5, 'I02', 1, 'DOUT 1', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH5-I02-2', 5, 'I02', 2, 'DOUT 2', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH5-I03-1', 5, 'I03', 1, 'AIN 1 (DIN 2)', 'In', 'Analog voltage', NULL, NULL, NULL, NULL, NULL, '{"notes":"Shared with DIN 2"}'::jsonb),
    ('CH5-I03-2', 5, 'I03', 2, 'AIN 2 (DIN 3)', 'In', 'Analog voltage', NULL, NULL, NULL, NULL, NULL, '{"notes":"Shared with DIN 3"}'::jsonb),
    ('CH5-I04-1', 5, 'I04', 1, '1-Wire', 'Both', '1-Wire', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH5-I07-1', 5, 'I07', 1, 'CAN 1', 'Both', 'CAN bus', NULL, NULL, NULL, NULL, 'Integrated CAN data processor', '{"notes":"Supported OEM vehicle data"}'::jsonb),
    ('CH5-I07-2', 5, 'I07', 2, 'CAN 2', 'Both', 'CAN bus', NULL, NULL, NULL, NULL, 'Integrated CAN data processor', '{"notes":"Supported OEM vehicle data"}'::jsonb),
    ('CH5-I08-1', 5, 'I08', 1, 'BLE', 'Both', 'Bluetooth LE', NULL, NULL, NULL, NULL, NULL, '{"version":"4.0"}'::jsonb),
    ('CH6-I13-1', 6, 'I13', 1, 'OBD-II', 'In', 'OBD-II', NULL, NULL, NULL, NULL, 'OBD-II (CAN / K-Line)', '{"notes":"Plug-in vehicle diagnostic port"}'::jsonb),
    ('CH6-I08-1', 6, 'I08', 1, 'BLE', 'Both', 'Bluetooth LE', NULL, NULL, NULL, NULL, NULL, '{"version":"4.0"}'::jsonb),
    ('CH7-I01-1', 7, 'I01', 1, 'ACC', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{"notes":"Ignition status"}'::jsonb),
    ('CH7-I02-1', 7, 'I02', 1, 'Relay', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH7-I02-2', 7, 'I02', 2, 'SOS (configurable output)', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{"notes":"SOS can be configured as an additional digital output"}'::jsonb),
    ('CH7-I03-1', 7, 'I03', 1, 'ADC', 'In', 'Analog voltage', '0–5 V', 0, 5, 'V', NULL, '{}'::jsonb),
    ('CH7-I05-1', 7, 'I05', 1, 'RS485', 'Both', 'Serial', NULL, NULL, NULL, NULL, NULL, '{"notes":"Sensor protocol must be confirmed by Jimi"}'::jsonb),
    ('CH8-I13-1', 8, 'I13', 1, 'OBD-II', 'In', 'OBD-II', NULL, NULL, NULL, NULL, 'OBD-II (CAN / K-Line)', '{"notes":"Vehicle ECU data"}'::jsonb),
    ('CH8-I08-1', 8, 'I08', 1, 'BLE', 'Both', 'Bluetooth LE', NULL, NULL, NULL, NULL, NULL, '{"version":"4.0","notes":"BLE 4.0 listed for the VL502-A variant; confirm the exact variant"}'::jsonb),
    ('CH9-I01-1', 9, 'I01', 1, 'DIN 1', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH9-I01-2', 9, 'I01', 2, 'DIN 2', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH9-I01-3', 9, 'I01', 3, 'DIN 3', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH9-I01-4', 9, 'I01', 4, 'DIN 4 (shared with TTL-RX)', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{"notes":"Shared with TTL-RX"}'::jsonb),
    ('CH9-I02-1', 9, 'I02', 1, 'DOUT 1', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH9-I02-2', 9, 'I02', 2, 'DOUT 2', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH9-I02-3', 9, 'I02', 3, 'DOUT 3', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH9-I03-1', 9, 'I03', 1, 'AIN 1', 'In', 'Analog voltage', '0–36 V', 0, 36, 'V', NULL, '{"notes":"Shared / multiplexed with digital I/O"}'::jsonb),
    ('CH9-I03-2', 9, 'I03', 2, 'AIN 2', 'In', 'Analog voltage', '0–36 V', 0, 36, 'V', NULL, '{"notes":"Shared / multiplexed with digital I/O"}'::jsonb),
    ('CH9-I04-1', 9, 'I04', 1, '1-Wire', 'Both', '1-Wire', NULL, NULL, NULL, NULL, NULL, '{"notes":"Optional temperature sensor and iButton peripherals"}'::jsonb),
    ('CH9-I08-1', 9, 'I08', 1, 'BLE', 'Both', 'Bluetooth LE', NULL, NULL, NULL, NULL, NULL, '{"version":"5.0"}'::jsonb),
    ('CH9-I14-1', 9, 'I14', 1, 'TTL', 'Both', 'TTL serial', NULL, NULL, NULL, NULL, NULL, '{"notes":"Check shared pins before assigning functions"}'::jsonb),
    ('CH10-I02-1', 10, 'I02', 1, 'Fuel / power cut-off', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{"notes":"Exact output count and pinout not published"}'::jsonb),
    ('CH10-I07-1', 10, 'I07', 1, 'CAN', 'Both', 'CAN bus', NULL, NULL, NULL, NULL, 'CAN bus / OBD-II', '{"notes":"Advertised; exact connection method requires the datasheet"}'::jsonb),
    ('CH10-I08-1', 10, 'I08', 1, 'BLE', 'Both', 'Bluetooth LE', NULL, NULL, NULL, NULL, NULL, '{"notes":"Bluetooth advertised; version and profiles not published"}'::jsonb),
    ('CH11-I01-1', 11, 'I01', 1, 'ACC', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{"notes":"Ignition status"}'::jsonb),
    ('CH11-I02-1', 11, 'I02', 1, 'Relay (fuel / power cut-off)', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{"notes":"Control feature, not fuel-level measurement"}'::jsonb),
    ('CH12-I14-1', 12, 'I14', 1, 'TTL expansion (optional)', 'Both', 'TTL serial', NULL, NULL, NULL, NULL, NULL, '{"notes":"Purpose and protocol not specified; obtain from Jimi"}'::jsonb),
    ('CH13-I01-1', 13, 'I01', 1, 'ACC', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{"notes":"Ignition status"}'::jsonb),
    ('CH13-I01-2', 13, 'I01', 2, 'SOS', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH13-I02-1', 13, 'I02', 1, 'Relay', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH13-I02-2', 13, 'I02', 2, 'Buzzer / horn', 'Out', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH14-I01-1', 14, 'I01', 1, 'DIN 1', 'In', 'Digital', NULL, NULL, NULL, NULL, NULL, '{}'::jsonb),
    ('CH14-I13-1', 14, 'I13', 1, 'OBD-II', 'In', 'OBD-II', NULL, NULL, NULL, NULL, 'OBD-II', '{"notes":"Fuel monitoring via OBD-II (vehicle-dependent)"}'::jsonb)
ON CONFLICT DO NOTHING;

-- What each channel may be used for (Device Master: Connectivity configuration; Monitoring Compatibility)
INSERT INTO core.device_channel_functions (id, channel_id, data_point_id) VALUES
    ('CH1-I01-1-DP03', 'CH1-I01-1', 'DP03'),
    ('CH1-I01-1-DP09', 'CH1-I01-1', 'DP09'),
    ('CH1-I01-1-DP13', 'CH1-I01-1', 'DP13'),
    ('CH1-I01-1-DP15', 'CH1-I01-1', 'DP15'),
    ('CH1-I01-1-DP16', 'CH1-I01-1', 'DP16'),
    ('CH1-I02-1-DP05', 'CH1-I02-1', 'DP05'),
    ('CH1-I02-1-DP30', 'CH1-I02-1', 'DP30'),
    ('CH1-I02-1-DP31', 'CH1-I02-1', 'DP31'),
    ('CH1-I03-1-DP06', 'CH1-I03-1', 'DP06'),
    ('CH1-I03-1-DP08', 'CH1-I03-1', 'DP08'),
    ('CH1-I08-1-DP07', 'CH1-I08-1', 'DP07'),
    ('CH1-I08-1-DP14', 'CH1-I08-1', 'DP14'),
    ('CH1-I08-1-DP06', 'CH1-I08-1', 'DP06'),
    ('CH2-I01-1-DP03', 'CH2-I01-1', 'DP03'),
    ('CH2-I01-1-DP09', 'CH2-I01-1', 'DP09'),
    ('CH2-I01-1-DP17', 'CH2-I01-1', 'DP17'),
    ('CH2-I01-1-DP15', 'CH2-I01-1', 'DP15'),
    ('CH2-I01-1-DP16', 'CH2-I01-1', 'DP16'),
    ('CH2-I01-2-DP03', 'CH2-I01-2', 'DP03'),
    ('CH2-I01-2-DP09', 'CH2-I01-2', 'DP09'),
    ('CH2-I01-2-DP17', 'CH2-I01-2', 'DP17'),
    ('CH2-I01-2-DP15', 'CH2-I01-2', 'DP15'),
    ('CH2-I01-2-DP16', 'CH2-I01-2', 'DP16'),
    ('CH2-I01-3-DP03', 'CH2-I01-3', 'DP03'),
    ('CH2-I01-3-DP09', 'CH2-I01-3', 'DP09'),
    ('CH2-I01-3-DP17', 'CH2-I01-3', 'DP17'),
    ('CH2-I01-3-DP15', 'CH2-I01-3', 'DP15'),
    ('CH2-I01-3-DP16', 'CH2-I01-3', 'DP16'),
    ('CH2-I02-1-DP05', 'CH2-I02-1', 'DP05'),
    ('CH2-I02-1-DP30', 'CH2-I02-1', 'DP30'),
    ('CH2-I02-1-DP31', 'CH2-I02-1', 'DP31'),
    ('CH2-I02-2-DP05', 'CH2-I02-2', 'DP05'),
    ('CH2-I02-2-DP30', 'CH2-I02-2', 'DP30'),
    ('CH2-I02-2-DP31', 'CH2-I02-2', 'DP31'),
    ('CH2-I02-3-DP05', 'CH2-I02-3', 'DP05'),
    ('CH2-I02-3-DP30', 'CH2-I02-3', 'DP30'),
    ('CH2-I02-3-DP31', 'CH2-I02-3', 'DP31'),
    ('CH2-I03-1-DP06', 'CH2-I03-1', 'DP06'),
    ('CH2-I03-1-DP08', 'CH2-I03-1', 'DP08'),
    ('CH2-I03-2-DP06', 'CH2-I03-2', 'DP06'),
    ('CH2-I03-2-DP08', 'CH2-I03-2', 'DP08'),
    ('CH2-I04-1-DP07', 'CH2-I04-1', 'DP07'),
    ('CH2-I04-1-DP28', 'CH2-I04-1', 'DP28'),
    ('CH2-I07-1-DP04', 'CH2-I07-1', 'DP04'),
    ('CH2-I07-1-DP06', 'CH2-I07-1', 'DP06'),
    ('CH2-I07-1-DP16', 'CH2-I07-1', 'DP16'),
    ('CH2-I08-1-DP07', 'CH2-I08-1', 'DP07'),
    ('CH2-I08-1-DP14', 'CH2-I08-1', 'DP14'),
    ('CH2-I08-1-DP06', 'CH2-I08-1', 'DP06'),
    ('CH3-I01-1-DP03', 'CH3-I01-1', 'DP03'),
    ('CH3-I01-1-DP09', 'CH3-I01-1', 'DP09'),
    ('CH3-I01-1-DP17', 'CH3-I01-1', 'DP17'),
    ('CH3-I01-1-DP15', 'CH3-I01-1', 'DP15'),
    ('CH3-I01-1-DP16', 'CH3-I01-1', 'DP16'),
    ('CH3-I01-2-DP03', 'CH3-I01-2', 'DP03'),
    ('CH3-I01-2-DP09', 'CH3-I01-2', 'DP09'),
    ('CH3-I01-2-DP17', 'CH3-I01-2', 'DP17'),
    ('CH3-I01-2-DP15', 'CH3-I01-2', 'DP15'),
    ('CH3-I01-2-DP16', 'CH3-I01-2', 'DP16'),
    ('CH3-I02-1-DP05', 'CH3-I02-1', 'DP05'),
    ('CH3-I02-1-DP30', 'CH3-I02-1', 'DP30'),
    ('CH3-I02-1-DP31', 'CH3-I02-1', 'DP31'),
    ('CH3-I03-1-DP06', 'CH3-I03-1', 'DP06'),
    ('CH3-I03-1-DP08', 'CH3-I03-1', 'DP08'),
    ('CH3-I04-1-DP07', 'CH3-I04-1', 'DP07'),
    ('CH3-I04-1-DP28', 'CH3-I04-1', 'DP28'),
    ('CH3-I06-1-DP06', 'CH3-I06-1', 'DP06'),
    ('CH3-I06-1-DP08', 'CH3-I06-1', 'DP08'),
    ('CH3-I06-1-DP28', 'CH3-I06-1', 'DP28'),
    ('CH3-I05-1-DP06', 'CH3-I05-1', 'DP06'),
    ('CH3-I05-1-DP08', 'CH3-I05-1', 'DP08'),
    ('CH3-I07-1-DP04', 'CH3-I07-1', 'DP04'),
    ('CH3-I07-1-DP06', 'CH3-I07-1', 'DP06'),
    ('CH3-I07-1-DP16', 'CH3-I07-1', 'DP16'),
    ('CH3-I08-1-DP07', 'CH3-I08-1', 'DP07'),
    ('CH3-I08-1-DP14', 'CH3-I08-1', 'DP14'),
    ('CH4-I01-1-DP03', 'CH4-I01-1', 'DP03'),
    ('CH4-I01-1-DP09', 'CH4-I01-1', 'DP09'),
    ('CH4-I01-1-DP17', 'CH4-I01-1', 'DP17'),
    ('CH4-I01-1-DP13', 'CH4-I01-1', 'DP13'),
    ('CH4-I01-1-DP15', 'CH4-I01-1', 'DP15'),
    ('CH4-I01-1-DP16', 'CH4-I01-1', 'DP16'),
    ('CH4-I01-2-DP03', 'CH4-I01-2', 'DP03'),
    ('CH4-I01-2-DP09', 'CH4-I01-2', 'DP09'),
    ('CH4-I01-2-DP17', 'CH4-I01-2', 'DP17'),
    ('CH4-I01-2-DP13', 'CH4-I01-2', 'DP13'),
    ('CH4-I01-2-DP15', 'CH4-I01-2', 'DP15'),
    ('CH4-I01-2-DP16', 'CH4-I01-2', 'DP16'),
    ('CH4-I01-3-DP03', 'CH4-I01-3', 'DP03'),
    ('CH4-I01-3-DP09', 'CH4-I01-3', 'DP09'),
    ('CH4-I01-3-DP17', 'CH4-I01-3', 'DP17'),
    ('CH4-I01-3-DP13', 'CH4-I01-3', 'DP13'),
    ('CH4-I01-3-DP15', 'CH4-I01-3', 'DP15'),
    ('CH4-I01-3-DP16', 'CH4-I01-3', 'DP16'),
    ('CH4-I01-4-DP03', 'CH4-I01-4', 'DP03'),
    ('CH4-I01-4-DP09', 'CH4-I01-4', 'DP09'),
    ('CH4-I01-4-DP17', 'CH4-I01-4', 'DP17'),
    ('CH4-I01-4-DP13', 'CH4-I01-4', 'DP13'),
    ('CH4-I01-4-DP15', 'CH4-I01-4', 'DP15'),
    ('CH4-I01-4-DP16', 'CH4-I01-4', 'DP16'),
    ('CH4-I02-1-DP05', 'CH4-I02-1', 'DP05'),
    ('CH4-I02-1-DP30', 'CH4-I02-1', 'DP30'),
    ('CH4-I02-1-DP31', 'CH4-I02-1', 'DP31'),
    ('CH4-I02-2-DP05', 'CH4-I02-2', 'DP05'),
    ('CH4-I02-2-DP30', 'CH4-I02-2', 'DP30'),
    ('CH4-I02-2-DP31', 'CH4-I02-2', 'DP31'),
    ('CH4-I02-3-DP05', 'CH4-I02-3', 'DP05'),
    ('CH4-I02-3-DP30', 'CH4-I02-3', 'DP30'),
    ('CH4-I02-3-DP31', 'CH4-I02-3', 'DP31'),
    ('CH4-I02-4-DP05', 'CH4-I02-4', 'DP05'),
    ('CH4-I02-4-DP30', 'CH4-I02-4', 'DP30'),
    ('CH4-I02-4-DP31', 'CH4-I02-4', 'DP31'),
    ('CH4-I03-1-DP06', 'CH4-I03-1', 'DP06'),
    ('CH4-I03-1-DP08', 'CH4-I03-1', 'DP08'),
    ('CH4-I03-2-DP06', 'CH4-I03-2', 'DP06'),
    ('CH4-I03-2-DP08', 'CH4-I03-2', 'DP08'),
    ('CH4-I03-3-DP06', 'CH4-I03-3', 'DP06'),
    ('CH4-I03-3-DP08', 'CH4-I03-3', 'DP08'),
    ('CH4-I03-4-DP06', 'CH4-I03-4', 'DP06'),
    ('CH4-I03-4-DP08', 'CH4-I03-4', 'DP08'),
    ('CH4-I04-1-DP07', 'CH4-I04-1', 'DP07'),
    ('CH4-I04-1-DP28', 'CH4-I04-1', 'DP28'),
    ('CH4-I06-1-DP06', 'CH4-I06-1', 'DP06'),
    ('CH4-I06-1-DP08', 'CH4-I06-1', 'DP08'),
    ('CH4-I06-1-DP28', 'CH4-I06-1', 'DP28'),
    ('CH4-I06-1-DP07', 'CH4-I06-1', 'DP07'),
    ('CH4-I06-2-DP06', 'CH4-I06-2', 'DP06'),
    ('CH4-I06-2-DP08', 'CH4-I06-2', 'DP08'),
    ('CH4-I06-2-DP28', 'CH4-I06-2', 'DP28'),
    ('CH4-I06-2-DP07', 'CH4-I06-2', 'DP07'),
    ('CH4-I05-1-DP06', 'CH4-I05-1', 'DP06'),
    ('CH4-I05-1-DP08', 'CH4-I05-1', 'DP08'),
    ('CH4-I05-1-DP07', 'CH4-I05-1', 'DP07'),
    ('CH4-I07-1-DP04', 'CH4-I07-1', 'DP04'),
    ('CH4-I07-1-DP06', 'CH4-I07-1', 'DP06'),
    ('CH4-I07-1-DP07', 'CH4-I07-1', 'DP07'),
    ('CH4-I07-1-DP15', 'CH4-I07-1', 'DP15'),
    ('CH4-I07-1-DP16', 'CH4-I07-1', 'DP16'),
    ('CH4-I07-2-DP04', 'CH4-I07-2', 'DP04'),
    ('CH4-I07-2-DP06', 'CH4-I07-2', 'DP06'),
    ('CH4-I07-2-DP07', 'CH4-I07-2', 'DP07'),
    ('CH4-I07-2-DP15', 'CH4-I07-2', 'DP15'),
    ('CH4-I07-2-DP16', 'CH4-I07-2', 'DP16'),
    ('CH4-I11-1-DP04', 'CH4-I11-1', 'DP04'),
    ('CH4-I11-1-DP06', 'CH4-I11-1', 'DP06'),
    ('CH4-I08-1-DP07', 'CH4-I08-1', 'DP07'),
    ('CH4-I08-1-DP14', 'CH4-I08-1', 'DP14'),
    ('CH5-I01-1-DP03', 'CH5-I01-1', 'DP03'),
    ('CH5-I01-1-DP13', 'CH5-I01-1', 'DP13'),
    ('CH5-I01-1-DP15', 'CH5-I01-1', 'DP15'),
    ('CH5-I01-1-DP16', 'CH5-I01-1', 'DP16'),
    ('CH5-I01-2-DP03', 'CH5-I01-2', 'DP03'),
    ('CH5-I01-2-DP13', 'CH5-I01-2', 'DP13'),
    ('CH5-I01-2-DP15', 'CH5-I01-2', 'DP15'),
    ('CH5-I01-2-DP16', 'CH5-I01-2', 'DP16'),
    ('CH5-I01-3-DP03', 'CH5-I01-3', 'DP03'),
    ('CH5-I01-3-DP13', 'CH5-I01-3', 'DP13'),
    ('CH5-I01-3-DP15', 'CH5-I01-3', 'DP15'),
    ('CH5-I01-3-DP16', 'CH5-I01-3', 'DP16'),
    ('CH5-I02-1-DP05', 'CH5-I02-1', 'DP05'),
    ('CH5-I02-1-DP30', 'CH5-I02-1', 'DP30'),
    ('CH5-I02-1-DP31', 'CH5-I02-1', 'DP31'),
    ('CH5-I02-2-DP05', 'CH5-I02-2', 'DP05'),
    ('CH5-I02-2-DP30', 'CH5-I02-2', 'DP30'),
    ('CH5-I02-2-DP31', 'CH5-I02-2', 'DP31'),
    ('CH5-I03-1-DP06', 'CH5-I03-1', 'DP06'),
    ('CH5-I03-1-DP08', 'CH5-I03-1', 'DP08'),
    ('CH5-I03-2-DP06', 'CH5-I03-2', 'DP06'),
    ('CH5-I03-2-DP08', 'CH5-I03-2', 'DP08'),
    ('CH5-I04-1-DP07', 'CH5-I04-1', 'DP07'),
    ('CH5-I04-1-DP28', 'CH5-I04-1', 'DP28'),
    ('CH5-I07-1-DP04', 'CH5-I07-1', 'DP04'),
    ('CH5-I07-1-DP06', 'CH5-I07-1', 'DP06'),
    ('CH5-I07-1-DP15', 'CH5-I07-1', 'DP15'),
    ('CH5-I07-1-DP16', 'CH5-I07-1', 'DP16'),
    ('CH5-I07-2-DP04', 'CH5-I07-2', 'DP04'),
    ('CH5-I07-2-DP06', 'CH5-I07-2', 'DP06'),
    ('CH5-I07-2-DP15', 'CH5-I07-2', 'DP15'),
    ('CH5-I07-2-DP16', 'CH5-I07-2', 'DP16'),
    ('CH5-I08-1-DP07', 'CH5-I08-1', 'DP07'),
    ('CH5-I08-1-DP14', 'CH5-I08-1', 'DP14'),
    ('CH6-I13-1-DP04', 'CH6-I13-1', 'DP04'),
    ('CH6-I13-1-DP06', 'CH6-I13-1', 'DP06'),
    ('CH6-I13-1-DP15', 'CH6-I13-1', 'DP15'),
    ('CH6-I13-1-DP16', 'CH6-I13-1', 'DP16'),
    ('CH6-I08-1-DP07', 'CH6-I08-1', 'DP07'),
    ('CH6-I08-1-DP14', 'CH6-I08-1', 'DP14'),
    ('CH6-I08-1-DP06', 'CH6-I08-1', 'DP06'),
    ('CH7-I01-1-DP03', 'CH7-I01-1', 'DP03'),
    ('CH7-I02-1-DP05', 'CH7-I02-1', 'DP05'),
    ('CH7-I02-1-DP31', 'CH7-I02-1', 'DP31'),
    ('CH7-I02-2-DP31', 'CH7-I02-2', 'DP31'),
    ('CH7-I03-1-DP06', 'CH7-I03-1', 'DP06'),
    ('CH8-I13-1-DP04', 'CH8-I13-1', 'DP04'),
    ('CH8-I13-1-DP06', 'CH8-I13-1', 'DP06'),
    ('CH8-I13-1-DP07', 'CH8-I13-1', 'DP07'),
    ('CH9-I01-1-DP03', 'CH9-I01-1', 'DP03'),
    ('CH9-I01-1-DP09', 'CH9-I01-1', 'DP09'),
    ('CH9-I01-1-DP17', 'CH9-I01-1', 'DP17'),
    ('CH9-I01-1-DP15', 'CH9-I01-1', 'DP15'),
    ('CH9-I01-1-DP16', 'CH9-I01-1', 'DP16'),
    ('CH9-I01-2-DP03', 'CH9-I01-2', 'DP03'),
    ('CH9-I01-2-DP09', 'CH9-I01-2', 'DP09'),
    ('CH9-I01-2-DP17', 'CH9-I01-2', 'DP17'),
    ('CH9-I01-2-DP15', 'CH9-I01-2', 'DP15'),
    ('CH9-I01-2-DP16', 'CH9-I01-2', 'DP16'),
    ('CH9-I01-3-DP03', 'CH9-I01-3', 'DP03'),
    ('CH9-I01-3-DP09', 'CH9-I01-3', 'DP09'),
    ('CH9-I01-3-DP17', 'CH9-I01-3', 'DP17'),
    ('CH9-I01-3-DP15', 'CH9-I01-3', 'DP15'),
    ('CH9-I01-3-DP16', 'CH9-I01-3', 'DP16'),
    ('CH9-I01-4-DP03', 'CH9-I01-4', 'DP03'),
    ('CH9-I01-4-DP09', 'CH9-I01-4', 'DP09'),
    ('CH9-I01-4-DP17', 'CH9-I01-4', 'DP17'),
    ('CH9-I01-4-DP15', 'CH9-I01-4', 'DP15'),
    ('CH9-I01-4-DP16', 'CH9-I01-4', 'DP16'),
    ('CH9-I02-1-DP05', 'CH9-I02-1', 'DP05'),
    ('CH9-I02-1-DP31', 'CH9-I02-1', 'DP31'),
    ('CH9-I02-2-DP05', 'CH9-I02-2', 'DP05'),
    ('CH9-I02-2-DP31', 'CH9-I02-2', 'DP31'),
    ('CH9-I02-3-DP05', 'CH9-I02-3', 'DP05'),
    ('CH9-I02-3-DP31', 'CH9-I02-3', 'DP31'),
    ('CH9-I03-1-DP06', 'CH9-I03-1', 'DP06'),
    ('CH9-I03-2-DP06', 'CH9-I03-2', 'DP06'),
    ('CH9-I04-1-DP07', 'CH9-I04-1', 'DP07'),
    ('CH9-I04-1-DP28', 'CH9-I04-1', 'DP28'),
    ('CH10-I02-1-DP05', 'CH10-I02-1', 'DP05'),
    ('CH10-I02-1-DP31', 'CH10-I02-1', 'DP31'),
    ('CH11-I01-1-DP03', 'CH11-I01-1', 'DP03'),
    ('CH11-I02-1-DP05', 'CH11-I02-1', 'DP05'),
    ('CH11-I02-1-DP31', 'CH11-I02-1', 'DP31'),
    ('CH13-I01-1-DP03', 'CH13-I01-1', 'DP03'),
    ('CH13-I01-2-DP17', 'CH13-I01-2', 'DP17'),
    ('CH13-I02-1-DP05', 'CH13-I02-1', 'DP05'),
    ('CH13-I02-1-DP31', 'CH13-I02-1', 'DP31'),
    ('CH13-I02-2-DP30', 'CH13-I02-2', 'DP30'),
    ('CH14-I01-1-DP03', 'CH14-I01-1', 'DP03'),
    ('CH14-I01-1-DP09', 'CH14-I01-1', 'DP09'),
    ('CH14-I13-1-DP06', 'CH14-I13-1', 'DP06')
ON CONFLICT DO NOTHING;

-- Built-in data points of every tracker: GPS position, speed, external (vehicle) voltage
INSERT INTO core.device_data_points (id, device_model_id, data_point_id) VALUES
    ('DD1-DP01', 1, 'DP01'),
    ('DD1-DP02', 1, 'DP02'),
    ('DD1-DP10', 1, 'DP10'),
    ('DD2-DP01', 2, 'DP01'),
    ('DD2-DP02', 2, 'DP02'),
    ('DD2-DP10', 2, 'DP10'),
    ('DD3-DP01', 3, 'DP01'),
    ('DD3-DP02', 3, 'DP02'),
    ('DD3-DP10', 3, 'DP10'),
    ('DD4-DP01', 4, 'DP01'),
    ('DD4-DP02', 4, 'DP02'),
    ('DD4-DP10', 4, 'DP10'),
    ('DD5-DP01', 5, 'DP01'),
    ('DD5-DP02', 5, 'DP02'),
    ('DD5-DP10', 5, 'DP10'),
    ('DD6-DP01', 6, 'DP01'),
    ('DD6-DP02', 6, 'DP02'),
    ('DD6-DP10', 6, 'DP10'),
    ('DD7-DP01', 7, 'DP01'),
    ('DD7-DP02', 7, 'DP02'),
    ('DD7-DP10', 7, 'DP10'),
    ('DD8-DP01', 8, 'DP01'),
    ('DD8-DP02', 8, 'DP02'),
    ('DD8-DP10', 8, 'DP10'),
    ('DD9-DP01', 9, 'DP01'),
    ('DD9-DP02', 9, 'DP02'),
    ('DD9-DP10', 9, 'DP10'),
    ('DD10-DP01', 10, 'DP01'),
    ('DD10-DP02', 10, 'DP02'),
    ('DD10-DP10', 10, 'DP10'),
    ('DD11-DP01', 11, 'DP01'),
    ('DD11-DP02', 11, 'DP02'),
    ('DD11-DP10', 11, 'DP10'),
    ('DD12-DP01', 12, 'DP01'),
    ('DD12-DP02', 12, 'DP02'),
    ('DD12-DP10', 12, 'DP10'),
    ('DD13-DP01', 13, 'DP01'),
    ('DD13-DP02', 13, 'DP02'),
    ('DD13-DP10', 13, 'DP10'),
    ('DD14-DP01', 14, 'DP01'),
    ('DD14-DP02', 14, 'DP02'),
    ('DD14-DP10', 14, 'DP10')
ON CONFLICT DO NOTHING;

-- 6. Sensors and accessories (Excel: External Sensor Mapping, Monitoring Compatibility, Monitoring Guide)
INSERT INTO core.sensor_models (id, sensor_type_id, maker, model, category, description, status) VALUES
    ('S01', 1, NULL, 'Ignition / ACC wire', 'Vehicle signal', 'Input signal from ignition circuit. Monitors: Ignition ON/OFF status. Check: Tracker must have an available DIN and correct polarity/voltage configuration', 'Active'),
    ('S02', 2, NULL, 'Door open/close switch', 'Vehicle signal', 'Door switch provides ON/OFF signal. Monitors: Door open/closed alert. Check: Available DIN; configure input logic and debounce', 'Active'),
    ('S03', 3, NULL, 'Panic / SOS button', 'Safety', 'Button changes input state. Monitors: Panic/SOS event. Check: Use supported input and suitable button wiring; device-integrated SOS is a separate feature', 'Active'),
    ('S04', 4, NULL, 'Relay / immobilizer', 'Output control', 'Tracker output drives a suitable relay control circuit. Monitors: Remote immobilization / fuel-pump control. Check: Use an automotive-rated relay and professional installation; never drive high-current loads directly from tracker output', 'Active'),
    ('S05', 5, NULL, 'Buzzer / warning lamp', 'Output control', 'Output switches relay/buzzer circuit. Monitors: Audible/visual alert. Check: Check output type/current rating; relay may be required', 'Active'),
    ('S06', 6, NULL, 'Analog fuel level sender', 'Fuel', 'Reads supported voltage signal from sender. Monitors: Fuel level / fuel percentage. Check: Confirm sensor output range, calibration curve and input voltage limits', 'Active'),
    ('S07', 7, NULL, 'Digital fuel level sensor (LLS)', 'Fuel', 'Serial data from compatible fuel sensor. Monitors: Fuel volume / level. Check: Tracker must support the sensor protocol, baud rate and message format; configure correct port mode', 'Active'),
    ('S08', 8, NULL, '1-Wire temperature probe', 'Temperature', 'Digital temperature sensor bus. Monitors: Cargo / cabin / reefer temperature. Check: Use compatible 1-Wire sensor; check supported sensor model and wiring length', 'Active'),
    ('S09', 9, NULL, 'iButton reader', 'Driver identification', 'Reads driver iButton key ID. Monitors: Driver identification. Check: Use supported iButton reader and configure driver ID workflow', 'Active'),
    ('S10', 10, NULL, 'BLE temperature/humidity sensor', 'Temperature', 'Wireless sensor advertises readings over Bluetooth LE. Monitors: Cargo temperature / humidity. Check: Pair supported BLE sensor; confirm sensor model, beacon format and max sensor count', 'Active'),
    ('S11', 11, NULL, 'BLE fuel level sensor', 'Fuel', 'Wireless fuel sensor over Bluetooth LE. Monitors: Fuel level. Check: use only a BLE fuel sensor the tracker supports (Monitoring Compatibility).', 'Active'),
    ('S12', 12, NULL, 'BLE beacon / tag', 'Identification', 'Wireless beacon broadcasts ID. Monitors: Asset/driver proximity or identification. Check: Tracker firmware must support beacon scanning and data format', 'Active'),
    ('S13', 13, NULL, 'RFID reader', 'Driver identification', 'Reads card/tag identifier. Monitors: Driver identification / access logging. Check: Choose reader interface supported by tracker and configure protocol', 'Active'),
    ('S14', 14, NULL, 'Refrigeration unit / reefer controller', 'Temperature', 'Reads data from supported refrigeration controller/sensor. Monitors: Cargo temperature and reefer status. Check: Check supported controller brand, protocol and port mode', 'Active'),
    ('S15', 15, NULL, 'AC ON/OFF status signal', 'Vehicle signal', 'Isolated AC ON/OFF status output into a spare digital input. Monitors: AC status. Check: requires a safe isolated signal and a spare DIN; not direct HVAC telemetry (Monitoring Guide).', 'Active'),
    ('S16', 16, NULL, 'Seat-belt buckle switch', 'Safety', 'Buckle switch signal or isolated vehicle status output into a spare digital input. Monitors: Seat belt status. Check: requires a suitable signal and a spare DIN (Monitoring Guide).', 'Active'),
    ('S17', 17, NULL, 'Weighing indicator (load-cell amplifier)', 'Weight', 'Load cells connect to a weighing indicator first; its analog or RS232/RS485 output connects to the tracker. Monitors: Weight. Check: confirm the indicator protocol, baud rate and output range (Monitoring Guide).', 'Active')
ON CONFLICT DO NOTHING;

INSERT INTO core.sensor_interfaces (id, sensor_model_id, interface_id, protocol) VALUES
    ('SI-S01-I01', 'S01', 'I01', NULL),
    ('SI-S02-I01', 'S02', 'I01', NULL),
    ('SI-S03-I01', 'S03', 'I01', NULL),
    ('SI-S04-I02', 'S04', 'I02', NULL),
    ('SI-S05-I02', 'S05', 'I02', NULL),
    ('SI-S06-I03', 'S06', 'I03', 'Analog voltage'),
    ('SI-S07-I06', 'S07', 'I06', 'LLS'),
    ('SI-S07-I05', 'S07', 'I05', 'LLS'),
    ('SI-S08-I04', 'S08', 'I04', '1-Wire'),
    ('SI-S09-I04', 'S09', 'I04', '1-Wire'),
    ('SI-S10-I08', 'S10', 'I08', NULL),
    ('SI-S11-I08', 'S11', 'I08', NULL),
    ('SI-S12-I08', 'S12', 'I08', NULL),
    ('SI-S13-I06', 'S13', 'I06', 'Reader protocol'),
    ('SI-S13-I04', 'S13', 'I04', '1-Wire reader mode'),
    ('SI-S13-I08', 'S13', 'I08', NULL),
    ('SI-S14-I06', 'S14', 'I06', NULL),
    ('SI-S14-I05', 'S14', 'I05', NULL),
    ('SI-S14-I08', 'S14', 'I08', NULL),
    ('SI-S15-I01', 'S15', 'I01', NULL),
    ('SI-S16-I01', 'S16', 'I01', NULL),
    ('SI-S17-I03', 'S17', 'I03', 'Analog voltage'),
    ('SI-S17-I06', 'S17', 'I06', NULL),
    ('SI-S17-I05', 'S17', 'I05', NULL)
ON CONFLICT DO NOTHING;

-- sensor_data_points.sensor_model_id points to sensor_models.sensor_type_id (a number)
INSERT INTO core.sensor_data_points (id, sensor_model_id, data_point_id) VALUES
    ('SD-S01-DP03', 1, 'DP03'),
    ('SD-S02-DP09', 2, 'DP09'),
    ('SD-S03-DP17', 3, 'DP17'),
    ('SD-S04-DP05', 4, 'DP05'),
    ('SD-S04-DP31', 4, 'DP31'),
    ('SD-S05-DP30', 5, 'DP30'),
    ('SD-S06-DP06', 6, 'DP06'),
    ('SD-S07-DP06', 7, 'DP06'),
    ('SD-S08-DP07', 8, 'DP07'),
    ('SD-S09-DP28', 9, 'DP28'),
    ('SD-S10-DP07', 10, 'DP07'),
    ('SD-S10-DP14', 10, 'DP14'),
    ('SD-S11-DP06', 11, 'DP06'),
    ('SD-S13-DP28', 13, 'DP28'),
    ('SD-S14-DP07', 14, 'DP07'),
    ('SD-S15-DP15', 15, 'DP15'),
    ('SD-S16-DP16', 16, 'DP16'),
    ('SD-S17-DP08', 17, 'DP08')
ON CONFLICT DO NOTHING;

-- Which sensor works with which device model (External Sensor Mapping: Device Examples)
INSERT INTO core.device_sensor_compatibility (id, device_model_id, sensor_model_id, interface_id, protocol) VALUES
    ('DSC1-S01-I01', 1, 'S01', 'I01', NULL),
    ('DSC2-S01-I01', 2, 'S01', 'I01', NULL),
    ('DSC3-S01-I01', 3, 'S01', 'I01', NULL),
    ('DSC4-S01-I01', 4, 'S01', 'I01', NULL),
    ('DSC5-S01-I01', 5, 'S01', 'I01', NULL),
    ('DSC7-S01-I01', 7, 'S01', 'I01', NULL),
    ('DSC9-S01-I01', 9, 'S01', 'I01', NULL),
    ('DSC11-S01-I01', 11, 'S01', 'I01', NULL),
    ('DSC13-S01-I01', 13, 'S01', 'I01', NULL),
    ('DSC1-S02-I01', 1, 'S02', 'I01', NULL),
    ('DSC2-S02-I01', 2, 'S02', 'I01', NULL),
    ('DSC3-S02-I01', 3, 'S02', 'I01', NULL),
    ('DSC4-S02-I01', 4, 'S02', 'I01', NULL),
    ('DSC9-S02-I01', 9, 'S02', 'I01', NULL),
    ('DSC2-S03-I01', 2, 'S03', 'I01', NULL),
    ('DSC3-S03-I01', 3, 'S03', 'I01', NULL),
    ('DSC4-S03-I01', 4, 'S03', 'I01', NULL),
    ('DSC9-S03-I01', 9, 'S03', 'I01', NULL),
    ('DSC13-S03-I01', 13, 'S03', 'I01', NULL),
    ('DSC1-S04-I02', 1, 'S04', 'I02', NULL),
    ('DSC2-S04-I02', 2, 'S04', 'I02', NULL),
    ('DSC3-S04-I02', 3, 'S04', 'I02', NULL),
    ('DSC4-S04-I02', 4, 'S04', 'I02', NULL),
    ('DSC5-S04-I02', 5, 'S04', 'I02', NULL),
    ('DSC7-S04-I02', 7, 'S04', 'I02', NULL),
    ('DSC11-S04-I02', 11, 'S04', 'I02', NULL),
    ('DSC13-S04-I02', 13, 'S04', 'I02', NULL),
    ('DSC1-S05-I02', 1, 'S05', 'I02', NULL),
    ('DSC2-S05-I02', 2, 'S05', 'I02', NULL),
    ('DSC3-S05-I02', 3, 'S05', 'I02', NULL),
    ('DSC4-S05-I02', 4, 'S05', 'I02', NULL),
    ('DSC5-S05-I02', 5, 'S05', 'I02', NULL),
    ('DSC13-S05-I02', 13, 'S05', 'I02', NULL),
    ('DSC1-S06-I03', 1, 'S06', 'I03', NULL),
    ('DSC2-S06-I03', 2, 'S06', 'I03', NULL),
    ('DSC3-S06-I03', 3, 'S06', 'I03', NULL),
    ('DSC4-S06-I03', 4, 'S06', 'I03', NULL),
    ('DSC5-S06-I03', 5, 'S06', 'I03', NULL),
    ('DSC7-S06-I03', 7, 'S06', 'I03', NULL),
    ('DSC9-S06-I03', 9, 'S06', 'I03', NULL),
    ('DSC3-S07-I06', 3, 'S07', 'I06', 'LLS'),
    ('DSC3-S07-I05', 3, 'S07', 'I05', 'LLS'),
    ('DSC4-S07-I06', 4, 'S07', 'I06', 'LLS'),
    ('DSC4-S07-I05', 4, 'S07', 'I05', 'LLS'),
    ('DSC2-S08-I04', 2, 'S08', 'I04', NULL),
    ('DSC3-S08-I04', 3, 'S08', 'I04', NULL),
    ('DSC4-S08-I04', 4, 'S08', 'I04', NULL),
    ('DSC5-S08-I04', 5, 'S08', 'I04', NULL),
    ('DSC9-S08-I04', 9, 'S08', 'I04', NULL),
    ('DSC2-S09-I04', 2, 'S09', 'I04', NULL),
    ('DSC3-S09-I04', 3, 'S09', 'I04', NULL),
    ('DSC4-S09-I04', 4, 'S09', 'I04', NULL),
    ('DSC5-S09-I04', 5, 'S09', 'I04', NULL),
    ('DSC9-S09-I04', 9, 'S09', 'I04', NULL),
    ('DSC1-S10-I08', 1, 'S10', 'I08', NULL),
    ('DSC2-S10-I08', 2, 'S10', 'I08', NULL),
    ('DSC3-S10-I08', 3, 'S10', 'I08', NULL),
    ('DSC4-S10-I08', 4, 'S10', 'I08', NULL),
    ('DSC5-S10-I08', 5, 'S10', 'I08', NULL),
    ('DSC6-S10-I08', 6, 'S10', 'I08', NULL),
    ('DSC1-S11-I08', 1, 'S11', 'I08', NULL),
    ('DSC2-S11-I08', 2, 'S11', 'I08', NULL),
    ('DSC6-S11-I08', 6, 'S11', 'I08', NULL),
    ('DSC1-S12-I08', 1, 'S12', 'I08', NULL),
    ('DSC2-S12-I08', 2, 'S12', 'I08', NULL),
    ('DSC3-S12-I08', 3, 'S12', 'I08', NULL),
    ('DSC4-S12-I08', 4, 'S12', 'I08', NULL),
    ('DSC5-S12-I08', 5, 'S12', 'I08', NULL),
    ('DSC6-S12-I08', 6, 'S12', 'I08', NULL),
    ('DSC3-S13-I06', 3, 'S13', 'I06', NULL),
    ('DSC3-S13-I04', 3, 'S13', 'I04', NULL),
    ('DSC4-S13-I06', 4, 'S13', 'I06', NULL),
    ('DSC4-S13-I04', 4, 'S13', 'I04', NULL),
    ('DSC4-S14-I06', 4, 'S14', 'I06', NULL),
    ('DSC4-S14-I05', 4, 'S14', 'I05', NULL),
    ('DSC4-S14-I08', 4, 'S14', 'I08', NULL),
    ('DSC1-S15-I01', 1, 'S15', 'I01', NULL),
    ('DSC2-S15-I01', 2, 'S15', 'I01', NULL),
    ('DSC3-S15-I01', 3, 'S15', 'I01', NULL),
    ('DSC4-S15-I01', 4, 'S15', 'I01', NULL),
    ('DSC5-S15-I01', 5, 'S15', 'I01', NULL),
    ('DSC9-S15-I01', 9, 'S15', 'I01', NULL),
    ('DSC1-S16-I01', 1, 'S16', 'I01', NULL),
    ('DSC2-S16-I01', 2, 'S16', 'I01', NULL),
    ('DSC3-S16-I01', 3, 'S16', 'I01', NULL),
    ('DSC4-S16-I01', 4, 'S16', 'I01', NULL),
    ('DSC5-S16-I01', 5, 'S16', 'I01', NULL),
    ('DSC9-S16-I01', 9, 'S16', 'I01', NULL),
    ('DSC1-S17-I03', 1, 'S17', 'I03', NULL),
    ('DSC2-S17-I03', 2, 'S17', 'I03', NULL),
    ('DSC3-S17-I03', 3, 'S17', 'I03', NULL),
    ('DSC3-S17-I06', 3, 'S17', 'I06', NULL),
    ('DSC3-S17-I05', 3, 'S17', 'I05', NULL),
    ('DSC4-S17-I03', 4, 'S17', 'I03', NULL),
    ('DSC4-S17-I06', 4, 'S17', 'I06', NULL),
    ('DSC4-S17-I05', 4, 'S17', 'I05', NULL),
    ('DSC5-S17-I03', 5, 'S17', 'I03', NULL)
ON CONFLICT DO NOTHING;

-- 7. Product links. GPS Vehicle Tracking (N004) and Fleet Management (N003): every Active model (FMC130 default).
--    Add-ons: only models whose Excel monitoring status is Supported or Conditional, Supported first.
INSERT INTO core.product_devices (id, product_id, device_model_id, priority) VALUES
    ('PD-N004-2', 'N004', 2, 1),
    ('PD-N003-2', 'N003', 2, 1),
    ('PD-N004-1', 'N004', 1, 2),
    ('PD-N003-1', 'N003', 1, 2),
    ('PD-N004-5', 'N004', 5, 3),
    ('PD-N003-5', 'N003', 5, 3),
    ('PD-N004-3', 'N004', 3, 4),
    ('PD-N003-3', 'N003', 3, 4),
    ('PD-N004-4', 'N004', 4, 5),
    ('PD-N003-4', 'N003', 4, 5),
    ('PD-N004-6', 'N004', 6, 6),
    ('PD-N003-6', 'N003', 6, 6),
    ('PD-N004-7', 'N004', 7, 7),
    ('PD-N003-7', 'N003', 7, 7),
    ('PD-N004-13', 'N004', 13, 8),
    ('PD-N003-13', 'N003', 13, 8),
    ('PD-N004-11', 'N004', 11, 9),
    ('PD-N003-11', 'N003', 11, 9),
    ('PD-N004-9', 'N004', 9, 10),
    ('PD-N003-9', 'N003', 9, 10),
    ('PD-N004-8', 'N004', 8, 11),
    ('PD-N003-8', 'N003', 8, 11),
    ('PD-N004-14', 'N004', 14, 12),
    ('PD-N003-14', 'N003', 14, 12),
    ('PD-N004-10', 'N004', 10, 13),
    ('PD-N003-10', 'N003', 10, 13),
    ('PD-N004-12', 'N004', 12, 14),
    ('PD-N003-12', 'N003', 12, 14),
    ('PD-N005-2', 'N005', 2, 1),
    ('PD-N005-1', 'N005', 1, 2),
    ('PD-N005-5', 'N005', 5, 3),
    ('PD-N005-3', 'N005', 3, 4),
    ('PD-N005-4', 'N005', 4, 5),
    ('PD-N005-8', 'N005', 8, 6),
    ('PD-N005-14', 'N005', 14, 7),
    ('PD-N005-6', 'N005', 6, 8),
    ('PD-N005-7', 'N005', 7, 9),
    ('PD-N005-9', 'N005', 9, 10),
    ('PD-N006-2', 'N006', 2, 1),
    ('PD-N006-5', 'N006', 5, 2),
    ('PD-N006-3', 'N006', 3, 3),
    ('PD-N006-4', 'N006', 4, 4),
    ('PD-N006-9', 'N006', 9, 5),
    ('PD-N006-8', 'N006', 8, 6),
    ('PD-N006-1', 'N006', 1, 7),
    ('PD-N006-6', 'N006', 6, 8),
    ('PD-N007-2', 'N007', 2, 1),
    ('PD-N007-1', 'N007', 1, 2),
    ('PD-N007-5', 'N007', 5, 3),
    ('PD-N007-3', 'N007', 3, 4),
    ('PD-N007-4', 'N007', 4, 5),
    ('PD-N044-2', 'N044', 2, 1),
    ('PD-N044-1', 'N044', 1, 2),
    ('PD-N044-5', 'N044', 5, 3),
    ('PD-N044-3', 'N044', 3, 4),
    ('PD-N044-4', 'N044', 4, 5),
    ('PD-N044-6', 'N044', 6, 6),
    ('PD-N044-9', 'N044', 9, 7),
    ('PD-N045-2', 'N045', 2, 1),
    ('PD-N045-1', 'N045', 1, 2),
    ('PD-N045-5', 'N045', 5, 3),
    ('PD-N045-3', 'N045', 3, 4),
    ('PD-N045-4', 'N045', 4, 5),
    ('PD-N045-6', 'N045', 6, 6),
    ('PD-N045-9', 'N045', 9, 7)
ON CONFLICT DO NOTHING;

INSERT INTO core.product_sensors (id, product_id, sensor_model_id) VALUES
    ('PS-N004-S01', 'N004', 'S01'),
    ('PS-N004-S02', 'N004', 'S02'),
    ('PS-N004-S03', 'N004', 'S03'),
    ('PS-N004-S04', 'N004', 'S04'),
    ('PS-N004-S05', 'N004', 'S05'),
    ('PS-N004-S09', 'N004', 'S09'),
    ('PS-N004-S12', 'N004', 'S12'),
    ('PS-N004-S13', 'N004', 'S13'),
    ('PS-N005-S06', 'N005', 'S06'),
    ('PS-N005-S07', 'N005', 'S07'),
    ('PS-N005-S11', 'N005', 'S11'),
    ('PS-N006-S08', 'N006', 'S08'),
    ('PS-N006-S10', 'N006', 'S10'),
    ('PS-N006-S14', 'N006', 'S14'),
    ('PS-N007-S17', 'N007', 'S17'),
    ('PS-N044-S15', 'N044', 'S15'),
    ('PS-N045-S16', 'N045', 'S16')
ON CONFLICT DO NOTHING;

-- Price lines for each Active model (amounts are not in the Excel: left empty for the Pricing page)
INSERT INTO core.hardware_prices (id, model_kind, model_id, sold_to, supply, price, min_term_months, currency) VALUES
    ('HP2-D', 'Device', '2', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP2-C', 'Device', '2', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP2-R', 'Device', '2', 'Company', 'Rented', NULL, 12, 'SAR'),
    ('HP1-D', 'Device', '1', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP1-C', 'Device', '1', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP1-R', 'Device', '1', 'Company', 'Rented', NULL, 12, 'SAR'),
    ('HP5-D', 'Device', '5', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP5-C', 'Device', '5', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP5-R', 'Device', '5', 'Company', 'Rented', NULL, 12, 'SAR'),
    ('HP3-D', 'Device', '3', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP3-C', 'Device', '3', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP3-R', 'Device', '3', 'Company', 'Rented', NULL, 12, 'SAR'),
    ('HP4-D', 'Device', '4', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP4-C', 'Device', '4', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP4-R', 'Device', '4', 'Company', 'Rented', NULL, 12, 'SAR'),
    ('HP6-D', 'Device', '6', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP6-C', 'Device', '6', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP6-R', 'Device', '6', 'Company', 'Rented', NULL, 12, 'SAR'),
    ('HP7-D', 'Device', '7', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP7-C', 'Device', '7', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP7-R', 'Device', '7', 'Company', 'Rented', NULL, 12, 'SAR'),
    ('HP13-D', 'Device', '13', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP13-C', 'Device', '13', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP13-R', 'Device', '13', 'Company', 'Rented', NULL, 12, 'SAR'),
    ('HP11-D', 'Device', '11', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP11-C', 'Device', '11', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP11-R', 'Device', '11', 'Company', 'Rented', NULL, 12, 'SAR'),
    ('HP9-D', 'Device', '9', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP9-C', 'Device', '9', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP9-R', 'Device', '9', 'Company', 'Rented', NULL, 12, 'SAR'),
    ('HP8-D', 'Device', '8', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP8-C', 'Device', '8', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP8-R', 'Device', '8', 'Company', 'Rented', NULL, 12, 'SAR'),
    ('HP14-D', 'Device', '14', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP14-C', 'Device', '14', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP14-R', 'Device', '14', 'Company', 'Rented', NULL, 12, 'SAR'),
    ('HP10-D', 'Device', '10', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP10-C', 'Device', '10', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP10-R', 'Device', '10', 'Company', 'Rented', NULL, 12, 'SAR'),
    ('HP12-D', 'Device', '12', 'Dealer', 'Sold', NULL, NULL, 'SAR'),
    ('HP12-C', 'Device', '12', 'Company', 'Sold', NULL, NULL, 'SAR'),
    ('HP12-R', 'Device', '12', 'Company', 'Rented', NULL, 12, 'SAR')
ON CONFLICT DO NOTHING;
-- 8. Dealer: Al Noor Telematics (invented company, CLAUDE.md §8)
INSERT INTO core.dealers (id, code, name, business_name, country, contact, email, phone, alt_contact_name, alt_phone, address, city, state, pincode, tax_id, status, reseller_type, account_manager_id) VALUES
    ('DL1', 'PTR-0001', 'Al Noor Telematics', 'Al Noor Telematics Co.', 'Saudi Arabia', 'Faisal Al-Harbi', 'info@alnoortelematics.demo', '+966 11 245 7800', 'Noura Al-Qahtani', '+966 55 310 4421', 'Office 402, Al Olaya Towers, King Fahd Road', 'Riyadh', 'Riyadh Province', '12214', '310458273600003', 'Active', 'Reseller', 1)
ON CONFLICT DO NOTHING;

-- The dealer sells the vehicle tracking family (PLATFORM -> dealer, dealer price plans)
INSERT INTO core.subscriptions (id, seller_id, buyer_id, product_id, plan_id, start, status) VALUES
    ('SUB001', 'PLATFORM', 'DL1', 'N004', 'PP01', '2026-12-01', 'Active'),
    ('SUB002', 'PLATFORM', 'DL1', 'N003', 'PP03', '2026-12-01', 'Active'),
    ('SUB003', 'PLATFORM', 'DL1', 'N005', 'PP05', '2026-12-01', 'Active'),
    ('SUB004', 'PLATFORM', 'DL1', 'N006', 'PP25', '2026-12-01', 'Active'),
    ('SUB005', 'PLATFORM', 'DL1', 'N007', 'PP26', '2026-12-01', 'Active'),
    ('SUB006', 'PLATFORM', 'DL1', 'N044', 'PP53', '2026-12-01', 'Active'),
    ('SUB007', 'PLATFORM', 'DL1', 'N045', 'PP54', '2026-12-01', 'Active')
ON CONFLICT DO NOTHING;

-- 9. The dealer's customer: Al Qimma Logistics (invented)
INSERT INTO core.company (id, public_id, name, legal_name, status, timezone, country_code, retention_days, dealer_id, contact, legacy) VALUES
    (1, gen_random_uuid(), 'Al Qimma Logistics', 'Al Qimma Logistics Co.', 'ACTIVE', 'Asia/Riyadh', 'SA', 90, 'DL1', '+966 11 478 2200', '{"country": "Saudi Arabia", "status": "Active"}')
ON CONFLICT DO NOTHING;

INSERT INTO core.subscriptions (id, seller_id, buyer_id, product_id, plan_id, qty, tier, start, min_term_months, status) VALUES
    ('SUB008', 'DL1', '1', 'N004', 'PP02', 11, 'Standard', '2026-12-01', 12, 'Active'),
    ('SUB009', 'DL1', '1', 'N005', 'PP06', 4, NULL, '2026-12-01', 12, 'Active'),
    ('SUB010', 'DL1', '1', 'N006', 'PP07', 2, NULL, '2026-12-01', 12, 'Active')
ON CONFLICT DO NOTHING;

-- 10. Sign-in users (any password works in the prototype; the hash is the demo password)
INSERT INTO core.app_user (id, public_id, company_id, dealer_id, user_type, role_id, email, name, mobile, status, asset_group, legacy, password_hash) VALUES
    (2, gen_random_uuid(), NULL, 'DL1', 'DEALER', 'R2', 'admin@alnoortelematics.demo', 'Faisal Al-Harbi', '+966 50 418 2290', 'ACTIVE', NULL, '{"level": "Dealer", "account_id": "DL1"}', '$2a$10$20fDFMGVZjgA2D9LpV6UHeMnozocwa5Bmhtxa8BRrcI5BpsZPN3n2'),
    (3, gen_random_uuid(), 1, NULL, 'COMPANY_ADMIN', 'R3', 'khalid.alotaibi@alqimma.demo', 'Khalid Al-Otaibi', '+966 50 772 1180', 'ACTIVE', NULL, '{"level": "Company", "account_id": "1"}', '$2a$10$20fDFMGVZjgA2D9LpV6UHeMnozocwa5Bmhtxa8BRrcI5BpsZPN3n2'),
    (4, gen_random_uuid(), 1, NULL, 'USER', 'R4', 'sara.aldossary@alqimma.demo', 'Sara Al-Dossary', '+966 55 640 3317', 'ACTIVE', NULL, '{"level": "Company", "account_id": "1"}', '$2a$10$20fDFMGVZjgA2D9LpV6UHeMnozocwa5Bmhtxa8BRrcI5BpsZPN3n2'),
    (5, gen_random_uuid(), 1, NULL, 'USER', 'R5', 'majed.alshehri@alqimma.demo', 'Majed Al-Shehri', '+966 53 219 8064', 'ACTIVE', 'Eastern Province Haulage', '{"level": "Company", "account_id": "1"}', '$2a$10$20fDFMGVZjgA2D9LpV6UHeMnozocwa5Bmhtxa8BRrcI5BpsZPN3n2')
ON CONFLICT DO NOTHING;

INSERT INTO gps.user_profiles (user_id, first_name, last_name, user_name, mobile, address_line1, city, state, country, postal_code) VALUES
    (2, 'Faisal', 'Al-Harbi', 'faisal.alharbi', '+966 50 418 2290', 'Office 402, Al Olaya Towers, King Fahd Road', 'Riyadh', 'Riyadh Province', 'Saudi Arabia', '12214'),
    (3, 'Khalid', 'Al-Otaibi', 'khalid.alotaibi', '+966 50 772 1180', 'Building 7, Street 120, Al Sulay', 'Riyadh', 'Riyadh Province', 'Saudi Arabia', '14322'),
    (4, 'Sara', 'Al-Dossary', 'sara.aldossary', '+966 55 640 3317', 'Building 7, Street 120, Al Sulay', 'Riyadh', 'Riyadh Province', 'Saudi Arabia', '14322'),
    (5, 'Majed', 'Al-Shehri', 'majed.alshehri', '+966 53 219 8064', 'Second Industrial City', 'Dammam', 'Eastern Province', 'Saudi Arabia', '34857')
ON CONFLICT DO NOTHING;

-- 11. Branches, groups, drivers
INSERT INTO core.branch (id, company_id, code, name, location, status) VALUES
    (1, 1, 'RUH-HO', 'Riyadh Head Office', 'Al Sulay Industrial Area, Riyadh', 'Active'),
    (2, 1, 'DMM-01', 'Dammam Depot', 'Second Industrial City, Dammam', 'Active')
ON CONFLICT DO NOTHING;
INSERT INTO core.asset_group (id, public_id, company_id, name, description) VALUES
    (1, gen_random_uuid(), 1, 'Riyadh Distribution', 'City and regional delivery fleet based in Riyadh'),
    (2, gen_random_uuid(), 1, 'Eastern Province Haulage', 'Long-haul and refrigerated trucks based in Dammam')
ON CONFLICT DO NOTHING;
INSERT INTO core.operators (id, company_id, name, tag_id, designation, contact_no, city, country, date_of_joining, license_number, license_category, license_expiry, status) VALUES
    ('OP1', 1, 'Abdullah Al-Mutairi', 'IB-01A4F27C', 'Senior driver', '+966 50 331 0412', 'Dammam', 'Saudi Arabia', '2021-03-14', 'KSA-HV-208431', 'Heavy', '2028-03-13', 'Active'),
    ('OP2', 1, 'Hassan Al-Ghamdi', 'IB-01A4F2B1', 'Driver', '+966 55 812 7730', 'Dammam', 'Saudi Arabia', '2022-07-03', 'KSA-HV-311905', 'Heavy', '2027-07-02', 'Active'),
    ('OP3', 1, 'Yasser Al-Zahrani', 'IB-01A4F2E8', 'Driver', '+966 54 207 9915', 'Dammam', 'Saudi Arabia', '2023-01-22', 'KSA-HV-402276', 'Heavy', '2029-01-21', 'Active'),
    ('OP4', 1, 'Turki Al-Anazi', 'IB-01A4F31D', 'Driver', '+966 56 118 4027', 'Riyadh', 'Saudi Arabia', '2022-10-09', 'KSA-LV-517340', 'Light', '2027-10-08', 'Active'),
    ('OP5', 1, 'Ibrahim Al-Juhani', 'IB-01A4F352', 'Driver', '+966 50 964 2281', 'Riyadh', 'Saudi Arabia', '2024-02-18', 'KSA-LV-620183', 'Light', '2029-02-17', 'Active'),
    ('OP6', 1, 'Nasser Al-Subaie', 'IB-01A4F38A', 'Bus driver', '+966 53 470 6639', 'Riyadh', 'Saudi Arabia', '2021-11-28', 'KSA-PB-118052', 'Heavy', '2027-11-27', 'Active')
ON CONFLICT DO NOTHING;

-- Value lists for the vehicle form (added only when missing)
INSERT INTO core.vehicle_lookups (id, kind, value, parent)
SELECT v.id, v.kind, v.value, v.parent FROM (VALUES
    ('VL-MK-1', 'make', 'Mercedes-Benz', NULL), ('VL-MK-2', 'make', 'Volvo', NULL), ('VL-MK-3', 'make', 'Toyota', NULL), ('VL-MK-4', 'make', 'Nissan', NULL),
    ('VL-MD-1', 'model', 'Actros 1845', 'Mercedes-Benz'), ('VL-MD-2', 'model', 'FH 460', 'Volvo'), ('VL-MD-3', 'model', 'FVR 34', 'Isuzu'),
    ('VL-MD-4', 'model', 'Hiace', 'Toyota'), ('VL-MD-5', 'model', 'Hilux', 'Toyota'), ('VL-MD-6', 'model', 'Camry', 'Toyota'),
    ('VL-MD-7', 'model', 'Coaster', 'Toyota'), ('VL-MD-8', 'model', 'Navara', 'Nissan'), ('VL-MD-9', 'model', 'Sonata', 'Hyundai')
) AS v (id, kind, value, parent)
WHERE NOT EXISTS (SELECT 1 FROM core.vehicle_lookups l WHERE l.kind = v.kind AND l.value = v.value AND l.parent IS NOT DISTINCT FROM v.parent)
ON CONFLICT (id) DO NOTHING;

-- 12. Vehicles of Al Qimma Logistics (plate in code)
INSERT INTO core.tracked_asset (id, public_id, company_id, asset_type, asset_type_id, code, name, branch_id, group_id, status) VALUES
    (1, gen_random_uuid(), 1, 'VEHICLE', 'AT1', '4821 RJA', 'Actros 4821', 2, 2, 'ACTIVE'),
    (2, gen_random_uuid(), 1, 'VEHICLE', 'AT1', '5307 RJB', 'Reefer FVR 5307', 2, 2, 'ACTIVE'),
    (3, gen_random_uuid(), 1, 'VEHICLE', 'AT1', '6194 RJD', 'Volvo FH 6194', 2, 2, 'ACTIVE'),
    (4, gen_random_uuid(), 1, 'VEHICLE', 'AT1', '7032 RJE', 'Reefer NPR 7032', 1, 1, 'ACTIVE'),
    (5, gen_random_uuid(), 1, 'VEHICLE', 'AT1', '2148 RSA', 'Hiace 2148', 1, 1, 'ACTIVE'),
    (6, gen_random_uuid(), 1, 'VEHICLE', 'AT1', '2265 RSB', 'H-1 2265', 1, 1, 'ACTIVE'),
    (7, gen_random_uuid(), 1, 'VEHICLE', 'AT1', '3390 RSD', 'Coaster 3390', 1, 1, 'ACTIVE'),
    (8, gen_random_uuid(), 1, 'VEHICLE', 'AT1', '8456 RSE', 'Hilux 8456', 1, 1, 'ACTIVE'),
    (9, gen_random_uuid(), 1, 'VEHICLE', 'AT1', '9071 RSG', 'Camry 9071', 1, 1, 'ACTIVE'),
    (10, gen_random_uuid(), 1, 'VEHICLE', 'AT1', '9183 RSH', 'Sonata 9183', 1, 1, 'ACTIVE'),
    (11, gen_random_uuid(), 1, 'VEHICLE', 'AT1', '1527 RSJ', 'Navara 1527', 2, 2, 'ACTIVE')
ON CONFLICT DO NOTHING;
INSERT INTO gps.vehicle_details (asset_id, category, vehicle_type, make, model, year, color, odometer_km, speed_limit_kmh, ownership, branch, fleet_manager_id, supervisor_id, operator_id, operator_name, fuel_type, tank_capacity_l, tracking_type, registration_date) VALUES
    (1, 'Truck', 'Heavy', 'Mercedes-Benz', 'Actros 1845', 2022, 'White', 184250, 80, 'Owned', 'Dammam Depot', 4, 5, 'OP1', 'Abdullah Al-Mutairi', 'Diesel', 400, 'Tracking', '2026-12-01'),
    (2, 'Truck', 'Heavy', 'Isuzu', 'FVR 34', 2021, 'White', 236910, 80, 'Owned', 'Dammam Depot', 4, 5, 'OP2', 'Hassan Al-Ghamdi', 'Diesel', 200, 'Tracking', '2026-12-01'),
    (3, 'Truck', 'Heavy', 'Volvo', 'FH 460', 2023, 'Blue', 98420, 80, 'Leased', 'Dammam Depot', 4, 5, 'OP3', 'Yasser Al-Zahrani', 'Diesel', 450, 'Tracking', '2026-12-01'),
    (4, 'Truck', 'Medium', 'Isuzu', 'NPR', 2022, 'White', 121305, 80, 'Owned', 'Riyadh Head Office', 4, 5, 'OP4', 'Turki Al-Anazi', 'Diesel', 100, 'Tracking', '2026-12-01'),
    (5, 'Van', 'Light', 'Toyota', 'Hiace', 2023, 'Silver', 64280, 100, 'Owned', 'Riyadh Head Office', 4, 5, 'OP5', 'Ibrahim Al-Juhani', 'Petrol', 70, 'Tracking', '2026-12-01'),
    (6, 'Van', 'Light', 'Hyundai', 'H-1', 2021, 'White', 142770, 100, 'Owned', 'Riyadh Head Office', 4, 5, NULL, NULL, 'Diesel', 75, 'Tracking', '2026-12-01'),
    (7, 'Bus', 'Medium', 'Toyota', 'Coaster', 2020, 'White', 201540, 90, 'Owned', 'Riyadh Head Office', 4, 5, 'OP6', 'Nasser Al-Subaie', 'Diesel', 95, 'Tracking', '2026-12-01'),
    (8, 'Pickup - 1 cabin', 'Light', 'Toyota', 'Hilux', 2022, 'White', 87610, 100, 'Owned', 'Riyadh Head Office', 4, 5, NULL, NULL, 'Diesel', 80, 'Tracking', '2026-12-01'),
    (9, 'Car', 'Light', 'Toyota', 'Camry', 2024, 'Black', 18240, 120, 'Leased', 'Riyadh Head Office', 4, 5, NULL, NULL, 'Petrol', 60, 'Tracking', '2026-12-01'),
    (10, 'Car', 'Light', 'Hyundai', 'Sonata', 2023, 'Silver', 33905, 120, 'Leased', 'Riyadh Head Office', 4, 5, NULL, NULL, 'Petrol', 60, 'Tracking', '2026-12-01'),
    (11, 'Pickup - 1 cabin', 'Light', 'Nissan', 'Navara', 2021, 'White', 156330, 100, 'Owned', 'Dammam Depot', 4, 5, NULL, NULL, 'Diesel', 80, 'Tracking', '2026-12-01')
ON CONFLICT DO NOTHING;

-- 13. SIM cards (Saudi operators; ICCIDs with a valid check digit), installed and dealer stock
INSERT INTO core.sim_card (id, public_id, company_id, owner_dealer_id, iccid, msisdn, provider, plan, support_no, network_id, identifier_type, billing, purchase_date, subscription_date, status) VALUES
    (1, gen_random_uuid(), 1, 'DL1', '8996602603410007912', '966553101213', 'STC', 'Fleet M2M Unlimited', '1100', 'NW01', 'ICCID', 'Bundled', '2026-11-24', '2026-12-01', 'ACTIVE'),
    (2, gen_random_uuid(), 1, 'DL1', '8996602603410015832', '966553102426', 'STC', 'Fleet M2M Unlimited', '1100', 'NW01', 'ICCID', 'Bundled', '2026-11-24', '2026-12-01', 'ACTIVE'),
    (3, gen_random_uuid(), 1, 'DL1', '8996032603410023752', '966553103639', 'Mobily', 'IoT Data 5 GB', '1100', 'NW01', 'ICCID', 'Bundled', '2026-11-24', '2026-12-01', 'ACTIVE'),
    (4, gen_random_uuid(), 1, 'DL1', '8996032603410031672', '966553104852', 'Mobily', 'IoT Data 5 GB', '1100', 'NW01', 'ICCID', 'Bundled', '2026-11-24', '2026-12-01', 'ACTIVE'),
    (5, gen_random_uuid(), 1, 'DL1', '8996042603410039590', '966553106065', 'Zain', 'IoT Data 1 GB', '959', 'NW01', 'ICCID', 'Bundled', '2026-11-24', '2026-12-01', 'ACTIVE'),
    (6, gen_random_uuid(), 1, 'DL1', '8996042603410047510', '966553107278', 'Zain', 'IoT Data 1 GB', '959', 'NW01', 'ICCID', 'Bundled', '2026-11-24', '2026-12-01', 'ACTIVE'),
    (7, gen_random_uuid(), 1, 'DL1', '8996602603410055432', '966553108491', 'STC', 'IoT Data 5 GB', '1100', 'NW01', 'ICCID', 'Bundled', '2026-11-24', '2026-12-01', 'ACTIVE'),
    (8, gen_random_uuid(), 1, 'DL1', '8996032603410063352', '966553109704', 'Mobily', 'IoT Data 1 GB', '1100', 'NW01', 'ICCID', 'Bundled', '2026-11-24', '2026-12-01', 'ACTIVE'),
    (9, gen_random_uuid(), 1, 'DL1', '8996042603410071270', '966553110917', 'Zain', 'IoT Data 1 GB', '959', 'NW01', 'ICCID', 'Bundled', '2026-11-24', '2026-12-01', 'ACTIVE'),
    (10, gen_random_uuid(), 1, 'DL1', '8996602603410079192', '966553112130', 'STC', 'IoT Data 1 GB', '1100', 'NW01', 'ICCID', 'Bundled', '2026-11-24', '2026-12-01', 'ACTIVE'),
    (11, gen_random_uuid(), 1, 'DL1', '8996032603410087104', '966553113343', 'Mobily', 'IoT Data 1 GB', '1100', 'NW01', 'ICCID', 'Bundled', '2026-11-24', '2026-12-01', 'ACTIVE'),
    (12, gen_random_uuid(), NULL, 'DL1', '8996602603410095024', '966553114556', 'STC', 'IoT Data 1 GB', '1100', 'NW01', 'ICCID', 'Bundled', '2026-11-24', NULL, 'IN_STOCK'),
    (13, gen_random_uuid(), NULL, 'DL1', '8996602603410102945', '966553115769', 'STC', 'IoT Data 1 GB', '1100', 'NW01', 'ICCID', 'Bundled', '2026-11-24', NULL, 'IN_STOCK'),
    (14, gen_random_uuid(), NULL, 'DL1', '8996032603410110864', '966553116982', 'Mobily', 'IoT Data 1 GB', '1100', 'NW01', 'ICCID', 'Bundled', '2026-11-24', NULL, 'IN_STOCK'),
    (15, gen_random_uuid(), NULL, 'DL1', '8996042603410118782', '966553118195', 'Zain', 'IoT Data 1 GB', '959', 'NW01', 'ICCID', 'Bundled', '2026-11-24', NULL, 'IN_STOCK')
ON CONFLICT DO NOTHING;

-- 14. Device units (IMEIs with a valid check digit): installed in the vehicles, and dealer stock
INSERT INTO core.device (id, public_id, company_id, owner_dealer_id, imei, serial_no, protocol, model, model_id, sim_card_id, asset_id, purchase_date, warranty_expiry, status, active) VALUES
    (1, gen_random_uuid(), 1, 'DL1', '352093080044117', '1104000137', 'TELTONIKA', 'FMC640', 4, 1, 1, '2026-11-20', '2028-11-19', 'ACTIVE', true),
    (2, gen_random_uuid(), 1, 'DL1', '352093080044125', '1104000274', 'TELTONIKA', 'FMC640', 4, 2, 2, '2026-11-20', '2028-11-19', 'ACTIVE', true),
    (3, gen_random_uuid(), 1, 'DL1', '352093080044133', '1104000411', 'TELTONIKA', 'FMC125', 3, 3, 3, '2026-11-20', '2028-11-19', 'ACTIVE', true),
    (4, gen_random_uuid(), 1, 'DL1', '352093080044141', '1104000548', 'TELTONIKA', 'FMC125', 3, 4, 4, '2026-11-20', '2028-11-19', 'ACTIVE', true),
    (5, gen_random_uuid(), 1, 'DL1', '352093080044158', '1104000685', 'TELTONIKA', 'FMC130', 2, 5, 5, '2026-11-20', '2028-11-19', 'ACTIVE', true),
    (6, gen_random_uuid(), 1, 'DL1', '352093080044166', '1104000822', 'TELTONIKA', 'FMC130', 2, 6, 6, '2026-11-20', '2028-11-19', 'ACTIVE', true),
    (7, gen_random_uuid(), 1, 'DL1', '352093080044174', '1104000959', 'TELTONIKA', 'FMC150', 5, 7, 7, '2026-11-20', '2028-11-19', 'ACTIVE', true),
    (8, gen_random_uuid(), 1, 'DL1', '352093080044182', '1104001096', 'TELTONIKA', 'FMC920', 1, 8, 8, '2026-11-20', '2028-11-19', 'ACTIVE', true),
    (9, gen_random_uuid(), 1, 'DL1', '352093080044190', '1104001233', 'TELTONIKA', 'FMC003', 6, 9, 9, '2026-11-20', '2028-11-19', 'ACTIVE', true),
    (10, gen_random_uuid(), 1, 'DL1', '869297050012717', 'JMVL502240530', 'JIMI', 'VL502', 8, 10, 10, '2026-11-20', '2028-11-19', 'ACTIVE', true),
    (11, gen_random_uuid(), 1, 'DL1', '869297050012725', 'JMVL103D240583', 'JIMI', 'VL103D', 7, 11, 11, '2026-11-20', '2028-11-19', 'ACTIVE', true),
    (12, gen_random_uuid(), NULL, 'DL1', '352093080044208', '1104001644', 'TELTONIKA', 'FMC920', 1, NULL, NULL, '2026-11-20', '2028-11-19', 'IN_STOCK', true),
    (13, gen_random_uuid(), NULL, 'DL1', '352093080044216', '1104001781', 'TELTONIKA', 'FMC920', 1, NULL, NULL, '2026-11-20', '2028-11-19', 'IN_STOCK', true),
    (14, gen_random_uuid(), NULL, 'DL1', '352093080044224', '1104001918', 'TELTONIKA', 'FMC130', 2, NULL, NULL, '2026-11-20', '2028-11-19', 'IN_STOCK', true),
    (15, gen_random_uuid(), NULL, 'DL1', '352093080044232', '1104002055', 'TELTONIKA', 'FMC130', 2, NULL, NULL, '2026-11-20', '2028-11-19', 'IN_STOCK', true),
    (16, gen_random_uuid(), NULL, 'DL1', '352093080044240', '1104002192', 'TELTONIKA', 'FMC003', 6, NULL, NULL, '2026-11-20', '2028-11-19', 'IN_STOCK', true),
    (17, gen_random_uuid(), NULL, 'DL1', '869297050012733', 'JMVL103M240901', 'JIMI', 'VL103M', 13, NULL, NULL, '2026-11-20', '2028-11-19', 'IN_STOCK', true),
    (18, gen_random_uuid(), NULL, 'DL1', '869297050012741', 'JMVL110C240954', 'JIMI', 'VL110C', 11, NULL, NULL, '2026-11-20', '2028-11-19', 'IN_STOCK', true),
    (19, gen_random_uuid(), NULL, 'DL1', '869297050012758', 'JMVL512241007', 'JIMI', 'VL512', 14, NULL, NULL, '2026-11-20', '2028-11-19', 'IN_STOCK', true)
ON CONFLICT DO NOTHING;

-- 15. Sensors fitted to the trackers (each through an interface the Excel lists as compatible), and dealer stock
INSERT INTO core.sensor_units (id, sensor_model_id, serial, owner_dealer_id, device_unit_id, interface_id, slot, calibration, slave_address) VALUES
    ('SU1', 'S07', 'LLS-2611-0841', 'DL1', 1, 'I06', 'RS232 1', 'Calibrated', NULL),
    ('SU2', 'S09', 'IBR-2611-0217', 'DL1', 1, 'I04', '1-Wire 1', NULL, NULL),
    ('SU3', 'S07', 'LLS-2611-0842', 'DL1', 2, 'I05', 'RS485 1', 'Calibrated', '1'),
    ('SU4', 'S08', 'TMP-2611-1530', 'DL1', 2, 'I04', '1-Wire 1', NULL, NULL),
    ('SU5', 'S07', 'LLS-2611-0843', 'DL1', 3, 'I05', 'RS485 1', 'Calibrated', '1'),
    ('SU6', 'S08', 'TMP-2611-1531', 'DL1', 4, 'I04', '1-Wire 1', NULL, NULL),
    ('SU7', 'S06', 'AFS-2611-0392', 'DL1', 5, 'I03', 'AIN 1', 'Calibrated', NULL),
    ('SU8', 'S04', 'RLY-2611-0075', 'DL1', 7, 'I02', 'DOUT 1', NULL, NULL),
    ('SU9', 'S04', 'RLY-2611-0076', 'DL1', 8, 'I02', 'DOUT 1', NULL, NULL),
    ('SU10', 'S07', 'LLS-2611-0844', 'DL1', NULL, NULL, NULL, NULL, NULL),
    ('SU11', 'S08', 'TMP-2611-1532', 'DL1', NULL, NULL, NULL, NULL, NULL)
ON CONFLICT DO NOTHING;

-- 16. Company set-up: ticket service levels, depots as geofences, overspeed alerts at each vehicle's limit
INSERT INTO gps.ticket_settings (company_id, sla_critical_h, sla_high_h, sla_medium_h, sla_low_h, escalation_enabled, escalate_to, auto_close_days) VALUES
    (1, 4, 8, 24, 72, true, 'Support Desk', 7)
ON CONFLICT DO NOTHING;
INSERT INTO gps.geofences (id, company_id, name, shape, center_lat, center_lng, radius_m, status, zone_type, active) VALUES
    ('GF1', 1, 'Riyadh Head Office', 'Circle', 24.5783, 46.8452, 400, 'Active', 'General', true),
    ('GF2', 1, 'Dammam Depot', 'Circle', 26.2980, 50.0870, 500, 'Active', 'General', true)
ON CONFLICT DO NOTHING;
INSERT INTO gps.vehicle_geofences (asset_id, geofence_id, days, on_enter, on_leave, notify_push, notify_sms, notify_email)
SELECT a.id, CASE WHEN a.branch_id = 2 THEN 'GF2' ELSE 'GF1' END, ARRAY['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], true, true, true, false, false
FROM core.tracked_asset a WHERE a.company_id = 1
ON CONFLICT DO NOTHING;
INSERT INTO gps.alert_configs (id, company_id, asset_id, alert_type, enabled, severity, threshold, threshold_unit, ignore_seconds, interval_value, interval_unit, days, start_time, end_time, notify_push, notify_sms, notify_email)
SELECT 'AC' || a.id, 1, a.id, 'Overspeed', true, 'High', v.speed_limit_kmh, 'km/h', 20, 10, 'Minutes',
       ARRAY['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], '00:00', '23:59', true, false, true
FROM core.tracked_asset a JOIN gps.vehicle_details v ON v.asset_id = a.id WHERE a.company_id = 1
ON CONFLICT DO NOTHING;

-- 17. Number sequences: each must be at or above the highest id, so new records (useNextIds) don't
--     collide. iotify_dev may advance (nextval) but not reset these sequences, so they only move forward.
DO $$
DECLARE r record;
BEGIN
    FOR r IN SELECT * FROM (VALUES
        ('core.company', 'id'), ('core.app_user', 'id'), ('core.branch', 'id'), ('core.asset_group', 'id'),
        ('core.tracked_asset', 'id'), ('core.device', 'id'), ('core.sim_card', 'id'),
        ('core.device_model', 'id'), ('core.device_manufacturer', 'id'), ('core.sensor_models', 'sensor_type_id')
    ) AS v (tbl, col) LOOP
        EXECUTE format(
            'DO $x$ BEGIN LOOP EXIT WHEN nextval(%L) >= COALESCE((SELECT max(%I) FROM %s), 0); END LOOP; END $x$',
            pg_get_serial_sequence(r.tbl, r.col), r.col, r.tbl);
    END LOOP;
END $$;
SELECT setval('core.dealers_code_seq', GREATEST((SELECT count(*) FROM core.dealers), 1));

COMMIT;
