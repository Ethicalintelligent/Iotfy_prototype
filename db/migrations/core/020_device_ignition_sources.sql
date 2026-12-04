-- 020: Ignition detection checked on the internet, dev/ganesh, 3 Dec 2026. DATA ONLY.
-- The Excel did not say whether these trackers detect ignition; the developer asked to check
-- online sources. Each finding is stored with its source in the model's specifications.
--   FMC003  built-in ignition (power voltage / movement)  Teltonika wiki, FMC003 System settings
--   VL502   built-in ignition (external power voltage)    FCC filing 2AMLF-VL502
--   VL149   ACC wire in the power cable (B+/ACC/GND), ignition by wire & motion: one digital input
--           "ACC" with the Ignition / ACC wire sensor      iconcox.in VL149 page (distributor; confirm with Jimi)
--   VL863   not confirmed (official page could not be read): unchanged
-- Run as iotify_dev on the developer's own branch, after 019. Safe to run again.

BEGIN;
SET CONSTRAINTS ALL DEFERRED;

-- FMC003 (6) and VL502 (8): ignition is built in
INSERT INTO core.device_data_points (id, device_model_id, data_point_id) VALUES
    ('DD6-DP03', 6, 'DP03'),
    ('DD8-DP03', 8, 'DP03')
ON CONFLICT DO NOTHING;

-- VL149 (12): ACC input
INSERT INTO core.device_interfaces (id, device_model_id, interface_id, count) VALUES ('DI12-I01', 12, 'I01', 1)
ON CONFLICT DO NOTHING;
INSERT INTO core.device_channels (id, device_model_id, interface_id, channel_no, label, direction, signal_type, settings)
VALUES ('CH12-I01-1', 12, 'I01', 1, 'ACC', 'In', 'Digital', '{"notes": "ACC wire in the power cable (B+/ACC/GND); confirm with Jimi"}'::jsonb)
ON CONFLICT DO NOTHING;
INSERT INTO core.device_channel_functions (id, channel_id, data_point_id) VALUES ('CH12-I01-1-DP03', 'CH12-I01-1', 'DP03')
ON CONFLICT DO NOTHING;
INSERT INTO core.device_sensor_compatibility (id, device_model_id, sensor_model_id, interface_id) VALUES ('DSC12-S01-I01', 12, 'S01', 'I01')
ON CONFLICT DO NOTHING;

-- Sources in the specifications
INSERT INTO core.device_model_specs (id, device_model_id, name, value, sort) VALUES
    ('SP6-21', 6, 'Ignition detection', 'Built in: power voltage or movement (selectable ignition source)', 21),
    ('SP6-22', 6, 'Ignition source', 'https://wiki.teltonika-gps.com/view/FMC003_System_settings', 22),
    ('SP8-21', 8, 'Ignition detection', 'Built in: detected from the vehicle power voltage (9–36 V)', 21),
    ('SP8-22', 8, 'Ignition source', 'https://fcc.report/FCC-ID/2AMLF-VL502/6714186.pdf', 22),
    ('SP12-21', 12, 'Ignition detection', 'ACC wire in the power cable (B+/ACC/GND); detection by wire and motion. Distributor source; confirm with Jimi', 21),
    ('SP12-22', 12, 'Ignition source', 'https://iconcox.in/vl149.html', 22)
ON CONFLICT DO NOTHING;

COMMIT;
