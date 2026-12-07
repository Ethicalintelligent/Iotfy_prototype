# Core change request 012: Unassigned device and SIM stock

- **What** (migration `db/migrations/core/028_unassigned_device_sim_stock.sql`): drop the check
  rules `core.device.device_owner_check` and `core.sim_card.sim_card_owner_check` (each required a
  partner `owner_dealer_id` or a company `company_id`). A device or SIM with neither is EIT's own,
  unassigned stock. No columns, tables or data change; every existing row keeps its owner.
- **Run as the database owner:** `core.device` and `core.sim_card` belong to `neondb_owner`, so
  `iotify_dev` cannot alter them.
- **Why:** the developer asked (7 Dec 2026, dev/ganesh) for **Allocate Device** and **Allocate
  SIM** on Partners › Partner Details › Allocated Inventory: the Platform Admin picks devices and
  SIMs from unassigned stock and allocates them to the partner. With the old rules unassigned stock
  could not exist, so there was nothing to allocate. Device Inventory and SIM Inventory now let the
  Platform Admin register a device or SIM without a partner.
- **Shared code:** none (`packages/data` types already allow a null partner and company).
- **Affects:** Admin Console Inventory (Partner is optional) and Partners › Allocated Inventory
  (new Allocate actions). The Partner Portal and GPS Vehicle Tracking read devices by partner or
  company, so unassigned stock simply does not appear there until it is allocated.
