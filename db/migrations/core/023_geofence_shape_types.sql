-- 023: add Roadmap and Landmark as valid geofence shape types (IT-0014).
-- The existing shape check only allows Circle / Polygon / Freeform.
-- Roadmap is a polyline (requires points); Landmark is a pin (requires center lat/lng, no radius).
-- Safe to run again.

ALTER TABLE gps.geofences DROP CONSTRAINT IF EXISTS geofences_shape_check;
ALTER TABLE gps.geofences ADD CONSTRAINT geofences_shape_check
  CHECK (shape IN ('Circle', 'Polygon', 'Freeform', 'Roadmap', 'Landmark'));

ALTER TABLE gps.geofences DROP CONSTRAINT IF EXISTS geofences_check;
ALTER TABLE gps.geofences ADD CONSTRAINT geofences_check
  CHECK (
    (shape = 'Circle'  AND radius_m IS NOT NULL) OR
    (shape IN ('Polygon', 'Freeform', 'Roadmap') AND points IS NOT NULL) OR
    (shape = 'Landmark' AND center_lat IS NOT NULL AND center_lng IS NOT NULL)
  );
