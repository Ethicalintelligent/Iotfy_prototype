# Core change request 005: Product-first Hardware Catalogue (device model configuration)

- **What** (all additive; structure reviewed and approved by the developer, schema `core`):
  1. New `core.device_model_details` (one row per device model): `model_code` (unique when filled),
     `description`, `purchase_price`, `purchase_currency`, `supplier`, `purchase_unit`,
     `purchase_reference`. A companion table because `core.device_model` is owned by the database
     owner on developer branches. Purchase cost only: selling prices stay in `hardware_prices`.
  2. New `core.device_model_asset_types` (device model ↔ asset type).
  3. New `core.device_model_networks` (device model ↔ network, one primary). `device_model.network`
     keeps the primary, so existing logic reads the same value. Seeded from `device_model.network`.
  4. New `core.device_channels`: one row per port / channel of a supported interface (label,
     direction, signal type, electrical range, min / max, unit, protocol, `settings` jsonb for
     baud rate, Bluetooth version, max connections…). `device_interfaces.count` stays equal to the
     channel count (wired) or max connections (wireless). Seeded from the existing counts.
  5. New `core.device_channel_functions` (channel ↔ data point): the allowed functions of each
     channel, chosen from the Data Points master (developer's choice).
  6. New `core.device_sensor_compatibility` (device model ↔ sensor model, through an interface and
     optionally a channel, with protocol).
  7. New `core.device_model_specs` (name, value, unit).
  8. `core.data_point_mappings`: new `interface_id`, `channel_id`, `sensor_model_id` (the source of a
     mapped data point); `access` also allows `Read/Write`.
  9. `core.sensor_models`: new `category` (lookup `Sensor Category`), `range_min`, `range_max`,
     `description`.
  10. Lookups: Device Type += Sensor Gateway, Data Logger. Data points += Buzzer, Relay control,
      Pressure (channel functions).
  11. Duplicate `product_devices` links removed (same product and model twice; the lowest
      priority is kept). The developer approved it for GPS Vehicle Tracking / FMC130.
  12. Unique index on `core.product_devices (product_id, device_model_id)`: a device model is linked
      to a product at most once (migration `016_product_device_unique.sql`; undo = drop the index).
- **Shared code (core owner's approval):** `packages/app-kit/src/table-kit.tsx` (TableRecordCard)
  refuses to save a required field that was emptied in Edit ("Fill in: Unit."), like the Add form.
- **Why:** the Hardware Catalogue is organised product-first (pick a product → its device models →
  each model's own configuration), and the configuration must be ready for Add Vehicle in the
  Partner Portal and Company Admin later (channels and functions match `gps.vehicle_io` port kinds).
- **Effect:** additive. `device_data_points` keeps meaning "built-in", so the compatibility rules
  (`@iotify/core`) are unchanged. Partner Portal and Company Admin are not changed.
- **Affects:** Admin Console › Hardware Catalogue (By Product, Device Models with the new
  configuration page, Sensor Models). The Product Tree Hardware tab reads the same links.
- **Migration:** `db/migrations/core/015_hardware_configuration.sql` and
  `016_product_device_unique.sql` (both safe to run twice). Applied
  on `iotfy_ganesh` on 3 Dec 2026. Apply to `main` as `iotify_core_admin` and log it in
  `public.merge_log`, then run `pnpm db:types`. On `main` the companion table is still preferred
  over new `device_model` columns, so the two branches keep one shape.
