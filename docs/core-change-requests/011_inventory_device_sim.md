# Core change request 011 (numbered 010 on dev/ganesh): Inventory (device product, SIM IMSI and APN, unique ICCID)

- **What** (migration `db/migrations/core/027_inventory_device_sim.sql`, all additive):
  1. `core.device.product_id` → `core.nodes` (ON DELETE SET NULL): the product a physical unit is
     registered for.
  2. `core.sim_card.imsi` and `core.sim_card.apn` (text).
  3. Unique `core.sim_card.iccid` (no duplicates existed) and unique `imsi` when given.
  4. `core.lookups` list `Network Operator`, from the operators already on SIM cards (Mobily, STC,
     Zain).
- **Run as the database owner:** `core.device` and `core.sim_card` belong to `neondb_owner`, so
  `iotify_dev` cannot alter them.
- **Why:** the developer asked (5 Dec 2026, dev/ganesh) for an Inventory menu in the Admin
  Console (Device Inventory, SIM Inventory). The existing registries are reused, with no new
  tables: `core.device` (IMEI already unique; one company and one vehicle at a time) and
  `core.sim_card` (a SIM is fitted through `core.device.sim_card_id`, already unique). Only the
  product on a device, IMSI and APN on a SIM, and ICCID uniqueness were missing.
- **Shared code (core owner's approval):** `packages/data/src/schema.gen.ts` and `hooks.gen.ts`
  regenerated (`pnpm db:types`).
- **Affects:** Admin Console Inventory › Device Inventory and › SIM Inventory (new). The Partner
  Portal (stock, fitting on a vehicle) and GPS Vehicle Tracking are unchanged; a device registered
  by the Platform Admin appears in the partner's stock through the existing `owner_dealer_id`.
