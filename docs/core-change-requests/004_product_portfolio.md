# Core change request 004: Product Portfolio (Product Tree tabs)

- **What** (all additive):
  1. `core.nodes`: new `description text`, `product_owner_id`, `sales_owner_id`,
     `technical_owner_id` (`bigint`, links to `core.app_user`).
  2. New table `core.product_sensors`: sensor models linked to a product
     (`product_id` → `core.nodes`, `sensor_model_id` → `core.sensor_models`, unique pair), the
     sensor counterpart of `core.product_devices`.
  3. New table `core.product_licenses`: licence configurations of a product (name, code, type,
     duration in months, valid from / until, device limit, status Active | Inactive, optional
     partner `dealer_id` → `core.dealers`; unique name per product, unique code).
  4. `core.documents`: new `version_label text`, `uploaded_by bigint` (→ `core.app_user`),
     `status text` (Active | Archived, default Active) and an index on `(owner_table, owner_id)`.
  5. `core.lookups`: values for the new lists `License Type` (Subscription, Perpetual, Trial) and
     `Document Category` (Product Brochure, Product Specification, User Manual, Installation Guide,
     Technical Documentation, API Documentation, Certificates, Release Notes).
  6. New table `telemetry.product_activity` (schema chosen by the developer): the product
     activity log (action, field, old → new value, related row, user id and name, time). No
     foreign keys, so the log outlives deleted rows. Migration
     `db/migrations/telemetry/001_product_activity.sql`.
  7. Overview redesign (migration `014_product_overview.sql`, 3 Dec 2026):
     - `core.nodes.category` (values from the new `Product Category` lookup, pre-filled from
       today's top-level groups; each product gets its top-level group's name);
     - new `core.product_contacts` (name, role, optional unique link to `core.app_user`); the three
       owner columns become `text` links to it (existing owners become linked contacts);
     - new `core.asset_subtypes` (subtype → `core.asset_types`, starting with Vehicle → Car, Van,
       Truck, Bus, Motorcycle) and `core.product_asset_subtypes` (product ↔ subtype); kept apart
       from `asset_types` so the screens listing asset types are unchanged;
     - unique index on `lower(code)` of `core.nodes` when filled (no duplicates existed).
- **Shared code (core owner's approval):** new `ComboBoxField` in `packages/ui` (searchable drop-down, catalogue entry added). `packages/app-kit/src/rules-data.ts` now loads
  `product_devices` into the rules data. It was missing, so `rules.defaultDeviceModel` and the
  Partner Portal's "default model first" hardware suggestion never had data in the apps (unit
  tests passed because they supply their own data). The Partner Portal's Compatibility page
  (`packages/app-kit/src/screens/CompatibilityScreen.tsx`) now shows each picked product's
  approved device and sensor models and marks approved models in its result table.
- **Why:** the Product Tree becomes the Product Portfolio (developer's master prompt, 2 Dec
  2026, dev/ganesh): each product shows its owners, description, compatible sensors, licences and
  documents. Core had no place for these. The developer chose the `core` schema.
- **Not new (reused):** partner assignment is the existing PLATFORM → dealer row in
  `core.subscriptions` (what `rules.dealerProducts` and the Partner Portal already use); compatible
  device models are `core.product_devices` (priority 1 = default, 2+ = other compatible models);
  product files are `core.documents` rows with `owner_table = 'nodes'`.
- **Effect:** additive only; every existing row and app keeps working. `version_label` (not
  `version`) keeps `version` in the generated number-column list (`quotes.version`).
- **Affects:** Admin Console › Product Tree. Other apps are unaffected; the Partner Portal's
  existing product and hardware logic is unchanged.
- **Migration:** `db/migrations/core/013_product_portfolio.sql` and
  `db/migrations/core/014_product_overview.sql` and
  `db/migrations/telemetry/001_product_activity.sql` (all safe to run twice). Applied on
  `iotfy_ganesh` on 2–3 Dec 2026. Apply to `main` as `iotify_core_admin` and log it in
  `public.merge_log`, then run `pnpm db:types`.
