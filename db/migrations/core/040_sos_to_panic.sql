-- 040: SOS and Panic are one alert (Jameel's bug sheet S.No 79, dev/jameel, 16 Dec 2026; prompt P-0037).
-- applied-when: NOT EXISTS (SELECT 1 FROM gps.alert_configs WHERE lower(alert_type) = 'sos') AND NOT EXISTS (SELECT 1 FROM gps.alert_rule_templates WHERE event_type = 'SOS')
-- Manage › Alert Configuration no longer offers SOS, only Panic. Existing SOS setups become Panic:
--   * a vehicle that already has a Panic rule: its SOS rule is removed (with its settings and recipients),
--     so the same button press never raises two alerts;
--   * otherwise the SOS rule is renamed to Panic and keeps its settings, recipients, severity and schedule.
-- The same for the platform's default alerts (gps.alert_rule_templates, Partner Portal › Setup › Default alerts).
-- Data only, no structure change. Run on the developer's own branch. Safe to run again.

BEGIN;

-- 1. SOS rules of vehicles that already have a Panic rule: drop them and what hangs on them.
CREATE TEMP TABLE sos_dupes ON COMMIT DROP AS
SELECT s.id::text AS id
  FROM gps.alert_configs s
 WHERE lower(s.alert_type) = 'sos'
   AND EXISTS (SELECT 1 FROM gps.alert_configs p
                WHERE lower(p.alert_type) = 'panic' AND p.asset_id = s.asset_id);

DELETE FROM gps.rule_settings
 WHERE source_table = 'gps.alert_configs' AND source_id IN (SELECT id FROM sos_dupes);
DELETE FROM gps.notification_recipients
 WHERE source_table = 'gps.alert_configs' AND source_id IN (SELECT id FROM sos_dupes);
DELETE FROM gps.alert_configs WHERE id::text IN (SELECT id FROM sos_dupes);

-- 2. The other SOS rules become Panic (the label the form saves).
UPDATE gps.alert_configs SET alert_type = 'Panic' WHERE lower(alert_type) = 'sos';

-- 3. Default alerts: keep Panic if it is there, else rename SOS to Panic.
DELETE FROM gps.alert_rule_templates s
 WHERE s.event_type = 'SOS'
   AND EXISTS (SELECT 1 FROM gps.alert_rule_templates p
                WHERE p.event_type = 'PANIC' AND p.product_id = s.product_id);
UPDATE gps.alert_rule_templates SET event_type = 'PANIC' WHERE event_type = 'SOS';

COMMIT;
