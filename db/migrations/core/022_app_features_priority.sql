-- 022: App Features review for Vehicle Tracking, dev/ganesh, 3 Dec 2026.
-- The developer asked to refine the App Features catalogue for the complete Vehicle Tracking
-- workflow: give every feature a priority (High / Medium / Low), tell current features from
-- future enhancements, add what the application already does but the catalogue missed, and
-- merge duplicates. Core change request: docs/core-change-requests/007_app_features_priority.md
--
--   core.features   + priority      ('High' | 'Medium' | 'Low')
--                   + release_stage ('Current' = in the application today, 'Future' = planned)
--   core.lookups    + Feature Group 'Administration' and 'Reports'
--   Vehicle Tracking (N004): existing features renamed to what the application shows, Driver
--   management (F07) and Maintenance reminders (F08) shared with Fleet Management instead of new
--   copies, 29 current features added (menus, alert types, Manage modules, report families of the
--   application), 10 future enhancements added (status Deferred, release Future).
--   Every other feature gets a priority and release Current; nothing else about it changes.
--
-- Run as iotify_dev on the developer's own branch, after 021. Safe to run again.

BEGIN;
SET CONSTRAINTS ALL DEFERRED;

-- 1. Columns ------------------------------------------------------------------------------------
ALTER TABLE core.features
    ADD COLUMN IF NOT EXISTS priority      text,
    ADD COLUMN IF NOT EXISTS release_stage text NOT NULL DEFAULT 'Current';
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'features_priority_check') THEN
        ALTER TABLE core.features ADD CONSTRAINT features_priority_check
            CHECK (priority IN ('High', 'Medium', 'Low'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'features_release_stage_check') THEN
        ALTER TABLE core.features ADD CONSTRAINT features_release_stage_check
            CHECK (release_stage IN ('Current', 'Future'));
    END IF;
END $$;

-- 2. Feature groups ------------------------------------------------------------------------------
INSERT INTO core.lookups (id, list, value, sort, active)
SELECT v.id, 'Feature Group', v.value, v.sort, true
FROM (VALUES ('LK-FG-ADM', 'Administration', 30), ('LK-FG-REP', 'Reports', 31)) AS v (id, value, sort)
WHERE NOT EXISTS (SELECT 1 FROM core.lookups l WHERE l.list = 'Feature Group' AND l.value = v.value)
ON CONFLICT (id) DO NOTHING;

-- 3. Vehicle Tracking features that exist: names as the application shows them, priority ------
UPDATE core.features f SET name = v.name, feature_group = v.grp, type = v.type, priority = v.prio,
       release_stage = 'Current', updated_at = now()
FROM (VALUES
    ('F01', 'Live location & map view',            'Tracking', 'Screen',  'High'),
    ('F02', 'Track history & playback',            'Tracking', 'Screen',  'High'),
    ('F03', 'Geofence entry / exit alerts',        'Alerts',   'Alert',   'High'),
    ('F04', 'Overspeed alerts',                    'Alerts',   'Alert',   'High'),
    ('F05', 'Ignition / engine status alerts',     'Alerts',   'Alert',   'Medium'),
    ('F06', 'Immobilizer (engine cut / restore)',  'Commands', 'Command', 'High'),
    ('F07', 'Driver / operator management',        'Fleet',    'Screen',  'High'),
    ('F08', 'Maintenance reminders',               'Fleet',    'Screen',  'Medium'),
    ('F09', 'Fuel log & expenses',                 'Fleet',    'Report',  'Low'),
    ('F10', 'Fuel level graph & report',           'Fuel',     'Screen',  'High'),
    ('F11', 'Fuel filling (refuel) alert',         'Fuel',     'Alert',   'Medium'),
    ('F12', 'Fuel drain (theft) alert',            'Fuel',     'Alert',   'High'),
    ('F13', 'Temperature alerts',                  'Environment', 'Alert',  'High'),
    ('F14', 'Temperature report',                  'Environment', 'Report', 'Medium'),
    ('F15', 'Load weight report',                  'Weight',   'Report',  'Medium'),
    ('F16', 'Overload alert',                      'Weight',   'Alert',   'High'),
    ('F17', 'Door open alert',                     'Alerts',   'Alert',   'Medium'),
    ('F21', 'AC on / off status',                  'AC',       'Screen',  'Medium'),
    ('F22', 'AC running hours report',             'AC',       'Report',  'Low'),
    ('F23', 'AC on while engine off alert',        'AC',       'Alert',   'Medium'),
    ('F24', 'Seat belt alert',                     'Safety',   'Alert',   'Medium'),
    ('F25', 'Seat belt report',                    'Safety',   'Report',  'Low'),
    ('F26', 'Panic / SOS alert',                   'Safety',   'Alert',   'High'),
    ('F27', 'Data forwarding to government server','Compliance','Setting','High')
) AS v (id, name, grp, type, prio)
WHERE f.id = v.id;

-- 4. New features: current (in the application today) and future enhancements -------------------
INSERT INTO core.features (id, feature_group, name, is_command, status, type, latency_need, priority, release_stage)
VALUES
    -- Current: menus of the application
    ('F73', 'Tracking',       'Fleet dashboard',                                   false, 'Active', 'Screen',  'Periodic',       'High',   'Current'),
    ('F74', 'Tracking',       'Grid view (vehicle cards with live status)',        false, 'Active', 'Screen',  'Near real-time', 'Medium', 'Current'),
    ('F75', 'Tracking',       'Centralized tracking (several vehicles on one screen)', false, 'Active', 'Screen', 'Real-time',   'Medium', 'Current'),
    ('F76', 'Tracking',       'Nearby vehicles',                                   false, 'Active', 'Screen',  'Near real-time', 'Low',    'Current'),
    ('F77', 'Alerts',         'Alerts view (every alert with map and details)',    false, 'Active', 'Screen',  'Near real-time', 'High',   'Current'),
    -- Current: alert types of Manage > Alert Configuration
    ('F78', 'Alerts',         'No transmission (device offline) alert',            false, 'Active', 'Alert',   'Near real-time', 'High',   'Current'),
    ('F79', 'Alerts',         'Power cut & low battery alerts',                    false, 'Active', 'Alert',   'Real-time',      'High',   'Current'),
    ('F80', 'Alerts',         'Stop & idle alerts',                                false, 'Active', 'Alert',   'Near real-time', 'Medium', 'Current'),
    ('F81', 'Alerts',         'Movement, towing & anti-theft alerts',              false, 'Active', 'Alert',   'Real-time',      'Medium', 'Current'),
    ('F82', 'Alerts',         'Device tamper (panel) alert',                       false, 'Active', 'Alert',   'Real-time',      'Medium', 'Current'),
    ('F83', 'Alerts',         'After-hours use (operation time) alert',            false, 'Active', 'Alert',   'Near real-time', 'Medium', 'Current'),
    ('F84', 'Alerts',         'Unauthorized operator alert',                       false, 'Active', 'Alert',   'Near real-time', 'Low',    'Current'),
    ('F85', 'Safety',         'Harsh driving & fatigue alerts',                    false, 'Active', 'Alert',   'Real-time',      'Medium', 'Current'),
    ('F86', 'Alerts',         'Alert configuration & escalation (schedules, SMS / e-mail recipients)', false, 'Active', 'Setting', 'Periodic', 'High', 'Current'),
    -- Current: Manage modules, Groups, Ticket Management
    ('F87', 'Administration', 'Vehicle, device & SIM card management',             false, 'Active', 'Screen',  'Periodic',       'High',   'Current'),
    ('F88', 'Administration', 'User management & access',                          false, 'Active', 'Screen',  'Periodic',       'High',   'Current'),
    ('F89', 'Administration', 'Vehicle & user groups',                             false, 'Active', 'Screen',  'Periodic',       'Medium', 'Current'),
    ('F90', 'Administration', 'Geofence (zone) setup & vehicle association',       false, 'Active', 'Setting', 'Periodic',       'High',   'Current'),
    ('F91', 'Administration', 'Bulk import (vehicles, devices, SIM cards)',        false, 'Active', 'Setting', 'Periodic',       'Low',    'Current'),
    ('F92', 'Administration', 'Ticket management (support tickets & SLA)',         false, 'Active', 'Screen',  'Periodic',       'Medium', 'Current'),
    -- Current: report families of the Reports menu
    ('F93', 'Reports',        'Trip & movement reports',                           false, 'Active', 'Report',  'Periodic',       'High',   'Current'),
    ('F94', 'Reports',        'Fleet status & summary reports',                    false, 'Active', 'Report',  'Periodic',       'High',   'Current'),
    ('F95', 'Reports',        'Speed & overspeed reports',                         false, 'Active', 'Report',  'Periodic',       'High',   'Current'),
    ('F96', 'Reports',        'Idle, engine hours & utilization reports',          false, 'Active', 'Report',  'Periodic',       'Medium', 'Current'),
    ('F97', 'Reports',        'Alert & alert e-mail reports',                      false, 'Active', 'Report',  'Periodic',       'Medium', 'Current'),
    ('F98', 'Reports',        'Geofence (fence) report',                           false, 'Active', 'Report',  'Periodic',       'Medium', 'Current'),
    ('F99', 'Reports',        'Driver behaviour & operator reports',               false, 'Active', 'Report',  'Periodic',       'Medium', 'Current'),
    ('F100', 'Reports',       'No transmission report',                            false, 'Active', 'Report',  'Periodic',       'Medium', 'Current'),
    ('F101', 'Reports',       'User activity & audit logs',                        false, 'Active', 'Report',  'Periodic',       'Low',    'Current'),
    -- Future enhancements (not in the application yet)
    ('F102', 'Reports',       'Scheduled e-mail reports',                          false, 'Deferred', 'Setting', 'Periodic',     'Medium', 'Future'),
    ('F103', 'Tracking',      'Route planning & route deviation alert',            false, 'Deferred', 'Alert',   'Near real-time','Medium', 'Future'),
    ('F104', 'Fleet',         'Vehicle health & diagnostics (CAN / OBD fault codes)', false, 'Deferred', 'Screen', 'Periodic',   'Medium', 'Future'),
    ('F105', 'Fuel',          'Fuel consumption & efficiency (CAN)',               false, 'Deferred', 'Report',  'Periodic',     'Medium', 'Future'),
    ('F106', 'Safety',        'Driver scorecard & ranking',                        false, 'Deferred', 'Report',  'Periodic',     'Medium', 'Future'),
    ('F107', 'Tracking',      'Mobile app with push notifications',                false, 'Deferred', 'Screen',  'Near real-time','Medium', 'Future'),
    ('F108', 'Commands',      'Remote device commands (request location, reboot, speed limit)', true, 'Deferred', 'Command', 'Real-time', 'Low', 'Future'),
    ('F109', 'Tracking',      'Share live location link (time-limited)',           false, 'Deferred', 'Screen',  'Real-time',    'Low',    'Future'),
    ('F110', 'Safety',        'Tyre pressure monitoring (TPMS)',                   false, 'Deferred', 'Alert',   'Near real-time','Low',    'Future'),
    ('F111', 'Administration','Integration API & webhooks',                        false, 'Deferred', 'Setting', 'Periodic',     'Low',    'Future')
ON CONFLICT (id) DO NOTHING;

-- 5. Data points the new features need -----------------------------------------------------------
INSERT INTO core.feature_data_points (id, feature_id, data_point_id, required, alt_group)
VALUES
    ('FD-F73-1', 'F73', 'DP01', true,  NULL), ('FD-F73-2', 'F73', 'DP03', false, NULL),
    ('FD-F74-1', 'F74', 'DP01', true,  NULL), ('FD-F74-2', 'F74', 'DP03', false, NULL),
    ('FD-F75-1', 'F75', 'DP01', true,  NULL),
    ('FD-F76-1', 'F76', 'DP01', true,  NULL),
    ('FD-F78-1', 'F78', 'DP01', true,  NULL),
    ('FD-F79-1', 'F79', 'DP10', true,  NULL),
    ('FD-F80-1', 'F80', 'DP02', true,  NULL), ('FD-F80-2', 'F80', 'DP03', true,  NULL),
    ('FD-F81-1', 'F81', 'DP01', true,  NULL), ('FD-F81-2', 'F81', 'DP03', true,  NULL),
    ('FD-F82-1', 'F82', 'DP20', true,  NULL),
    ('FD-F83-1', 'F83', 'DP03', true,  NULL),
    ('FD-F84-1', 'F84', 'DP28', true,  NULL),
    ('FD-F85-1', 'F85', 'DP27', true,  NULL),
    ('FD-F90-1', 'F90', 'DP01', true,  NULL),
    ('FD-F93-1', 'F93', 'DP01', true,  NULL), ('FD-F93-2', 'F93', 'DP03', false, NULL),
    ('FD-F94-1', 'F94', 'DP01', true,  NULL), ('FD-F94-2', 'F94', 'DP03', false, NULL),
    ('FD-F95-1', 'F95', 'DP02', true,  NULL),
    ('FD-F96-1', 'F96', 'DP03', true,  NULL),
    ('FD-F98-1', 'F98', 'DP01', true,  NULL),
    ('FD-F99-1', 'F99', 'DP27', false, NULL), ('FD-F99-2', 'F99', 'DP28', false, NULL),
    ('FD-F100-1','F100','DP01', true,  NULL),
    ('FD-F103-1','F103','DP01', true,  NULL),
    ('FD-F104-1','F104','DP36', true,  NULL), ('FD-F104-2','F104','DP33', false, NULL), ('FD-F104-3','F104','DP34', false, NULL),
    ('FD-F105-1','F105','DP35', true,  NULL),
    ('FD-F106-1','F106','DP27', true,  NULL),
    ('FD-F108-1','F108','DP31', true,  NULL),
    ('FD-F109-1','F109','DP01', true,  NULL)
ON CONFLICT (id) DO NOTHING;

-- 6. Vehicle Tracking (N004) switches them on ---------------------------------------------------
--    Standard = always on; Optional = only where the hardware supports it.
INSERT INTO core.product_features (id, product_id, feature_id, availability)
SELECT 'PF-N004-' || v.f, 'N004', v.f, v.a
FROM (VALUES
    ('F07', 'Standard'), ('F08', 'Standard'),
    ('F73', 'Standard'), ('F74', 'Standard'), ('F75', 'Standard'), ('F76', 'Standard'), ('F77', 'Standard'),
    ('F78', 'Standard'), ('F79', 'Optional'), ('F80', 'Standard'), ('F81', 'Standard'), ('F82', 'Optional'),
    ('F83', 'Standard'), ('F84', 'Optional'), ('F85', 'Optional'), ('F86', 'Standard'),
    ('F87', 'Standard'), ('F88', 'Standard'), ('F89', 'Standard'), ('F90', 'Standard'), ('F91', 'Standard'),
    ('F92', 'Standard'),
    ('F93', 'Standard'), ('F94', 'Standard'), ('F95', 'Standard'), ('F96', 'Standard'), ('F97', 'Standard'),
    ('F98', 'Standard'), ('F99', 'Standard'), ('F100', 'Standard'), ('F101', 'Standard'),
    ('F102', 'Standard'), ('F103', 'Standard'), ('F104', 'Optional'), ('F105', 'Optional'), ('F106', 'Standard'),
    ('F107', 'Standard'), ('F108', 'Optional'), ('F109', 'Standard'), ('F110', 'Optional'), ('F111', 'Standard')
) AS v (f, a)
WHERE NOT EXISTS (SELECT 1 FROM core.product_features p WHERE p.product_id = 'N004' AND p.feature_id = v.f)
ON CONFLICT (id) DO NOTHING;

-- 7. Roles: same access as the existing features (commands copy Engine cut's access) -------------
INSERT INTO core.role_features (id, role_id, feature_id, access)
SELECT 'RF-' || f.id || '-' || r.id, r.id, f.id,
       CASE WHEN f.is_command THEN coalesce((SELECT rf.access FROM core.role_features rf
                                              WHERE rf.feature_id = 'F06' AND rf.role_id = r.id), 'Hidden')
            WHEN r.id IN ('R1', 'R2', 'R3') THEN 'Use' ELSE 'View' END
FROM core.features f CROSS JOIN core.roles r
WHERE f.id IN ('F73','F74','F75','F76','F77','F78','F79','F80','F81','F82','F83','F84','F85','F86',
               'F87','F88','F89','F90','F91','F92','F93','F94','F95','F96','F97','F98','F99','F100',
               'F101','F102','F103','F104','F105','F106','F107','F108','F109','F110','F111')
  AND r.id IN ('R1', 'R2', 'R3', 'R4', 'R5')
  AND NOT EXISTS (SELECT 1 FROM core.role_features x WHERE x.role_id = r.id AND x.feature_id = f.id)
ON CONFLICT (id) DO NOTHING;

-- 8. Priority of every other feature (other products; names unchanged) -------------------------
UPDATE core.features f SET priority = v.prio, updated_at = now()
FROM (VALUES
    ('F18', 'Medium'), ('F19', 'High'),   ('F20', 'Medium'),
    ('F28', 'High'),   ('F29', 'High'),   ('F30', 'High'),   ('F31', 'High'),
    ('F32', 'High'),   ('F33', 'Medium'), ('F34', 'Low'),    ('F35', 'High'),   ('F36', 'Medium'), ('F37', 'Medium'),
    ('F38', 'High'),   ('F39', 'High'),   ('F40', 'Medium'), ('F41', 'High'),   ('F42', 'High'),   ('F43', 'Medium'),
    ('F44', 'High'),   ('F45', 'Medium'), ('F46', 'High'),   ('F47', 'Medium'), ('F48', 'Medium'),
    ('F49', 'High'),   ('F50', 'Medium'), ('F51', 'Medium'),
    ('F52', 'High'),   ('F53', 'High'),   ('F54', 'Medium'),
    ('F55', 'High'),   ('F56', 'High'),   ('F57', 'High'),   ('F58', 'Medium'), ('F59', 'Medium'),
    ('F60', 'High'),   ('F61', 'High'),   ('F62', 'High'),   ('F63', 'High'),   ('F64', 'Medium'), ('F65', 'Medium'), ('F66', 'Medium'),
    ('F67', 'Medium'), ('F68', 'Low'),
    ('F69', 'High'),   ('F70', 'High'),
    ('F71', 'High'),   ('F72', 'Medium')
) AS v (id, prio)
WHERE f.id = v.id AND f.priority IS NULL;

COMMIT;
