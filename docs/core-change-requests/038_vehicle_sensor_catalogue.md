# Core change request 038: starter data for the vehicle form's sensors

- **What** (migration `db/migrations/core/054_vehicle_sensor_catalogue.sql`, data only, no structure change):
  1. The "Sensor Category" list in `core.lookups` (11 values).
  2. `core.sensor_models.category` for vehicle sensor models that have none (matched by name).
  3. One sensor model "Ignition wire" (Generic, Engine, DI) when the catalogue has none.
  4. `core.device_sensor_compatibility` rows for GPS trackers that have interfaces but no compatible sensor.
     Models already set up by hand are left alone.
  5. The id sequences of `core.tracked_asset`, `core.device` and `core.sim_card` moved up to the highest id in
     use. `db/migrations/demo/005_partner_sample_fleets.sql` numbered its rows without them, so a new vehicle got
     an id already taken and its save overwrote the existing vehicle.
- **Schema:** `core`. Safe to run again: it only fills what is empty and moves sequences forward.
- **Why:** Manage › Vehicle reads devices and sensors from the Hardware Catalogue (prompt P-0139).
- **How data is used without new columns:** the interface of `device_sensor_compatibility` is required by the table
  but decides nothing. `core.sensor_interfaces` decides: a sensor model without rows there fits every interface of
  the device. "Needs no external sensors" is a `core.device_model_specs` row, sensors per port is
  `device_channels.settings.max_devices`, and each input's sensor model is in
  `core.tracked_asset.asset_info.trackerSensors`.
- **Shared code:** none (`packages/*` unchanged).
- **Affects:** Admin Console › Hardware Catalogue, GPS Vehicle Tracking › Manage (Vehicle, Device, Fuel
  Configuration).
- **For the owner to review:** the sensor links of point 4, and whether other demo scripts number rows without the
  sequences.
