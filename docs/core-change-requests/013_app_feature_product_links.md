# Core change request 013: App feature ↔ product links cleaned up

- **What** (migration `db/migrations/core/029_app_feature_product_links.sql`, data only, no
  structure change): `core.product_features` rows.
  1. Six features that were linked to no product get one: humidity alert and report → Data
     Centre Environment Monitoring; dashcam event video and driver distraction / fatigue → GPS
     Dashcam; bin pickup confirmation and missed pickup report → GPS RFID Waste Monitoring.
  2. Panic / SOS alert and Door open alert are linked to GPS Vehicle Tracking (Optional): the
     application's alert setup (Manage › Alerts) already raises them.
  3. Removed from GPS Vehicle Tracking: AC on / off status and AC on while engine off (they come
     through its add-on AC Monitoring, which keeps them) and Vibration / shock alert (the vehicle
     application has no such alert; ATM Monitoring keeps it).
- **Why:** the developer asked (7 Dec 2026, dev/ganesh) for a review of App Features against the
  Product Tree and the Vehicle Tracking application: one global record per feature, accurate
  product links, no duplicates. No feature record is deleted or changed (the 111 features are all
  valid; none is test data).
- **Run as:** `iotify_dev` (data only). Safe to run again.
- **Shared code:** none.
- **Affects:** Admin Console App Features and Product Tree › App Features; the products' feature
  lists that `@iotify/core` works out (featuresOf). GPS Vehicle Tracking still gets the AC
  features when its AC Monitoring add-on is bought.
