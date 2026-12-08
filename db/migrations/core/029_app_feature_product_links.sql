-- 029: App feature ↔ product links cleaned up (App Features review), dev/ganesh, 7 Dec 2026.
-- Every feature stays one global record (core.features); only the product links
-- (core.product_features) change. Checked against the Product Tree and the GPS Vehicle Tracking
-- application (menu, Manage › Alerts rules, Reports). No feature is deleted or changed.
-- Core change request: docs/core-change-requests/013_app_feature_product_links.md
--
--   1. Features linked to no product get their product:
--        F67 Humidity alerts, F68 Humidity report          → N027 Data Centre Environment Monitoring
--        F69 Dashcam event video, F70 Driver distraction   → N008 GPS Dashcam
--        F71 Bin pickup confirmation, F72 Missed pickup    → N010 GPS RFID Waste Monitoring
--   2. Alerts the GPS Vehicle Tracking app raises but its features lacked (Optional: need the
--      hardware): F26 Panic / SOS alert, F17 Door open alert → N004 GPS Vehicle Tracking
--   3. Duplicate direct links removed from N004 GPS Vehicle Tracking:
--        F21 AC on / off status, F23 AC on while engine off → come through its add-on N044 AC
--        Monitoring (which keeps them)
--        F41 Vibration / shock alert → the vehicle app has no such alert (stays on ATM Monitoring)
--
-- Runs as iotify_dev on the developer's own branch (data only). Safe to run again.

BEGIN;

INSERT INTO core.product_features (id, product_id, feature_id, availability) VALUES
    ('PF-N027-F67', 'N027', 'F67', 'Standard'),
    ('PF-N027-F68', 'N027', 'F68', 'Standard'),
    ('PF-N008-F69', 'N008', 'F69', 'Standard'),
    ('PF-N008-F70', 'N008', 'F70', 'Standard'),
    ('PF-N010-F71', 'N010', 'F71', 'Standard'),
    ('PF-N010-F72', 'N010', 'F72', 'Standard'),
    ('PF-N004-F26', 'N004', 'F26', 'Optional'),
    ('PF-N004-F17', 'N004', 'F17', 'Optional')
ON CONFLICT (product_id, feature_id) DO NOTHING;

DELETE FROM core.product_features
WHERE product_id = 'N004' AND feature_id IN ('F21', 'F23', 'F41');

COMMIT;
