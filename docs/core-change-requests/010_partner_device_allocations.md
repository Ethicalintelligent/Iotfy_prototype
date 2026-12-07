# Core change request 010 (numbered 009 on dev/ganesh): Partner device allocations

- **What** (new table, migration `db/migrations/core/026_partner_device_allocations.sql`):
  `core.partner_device_allocations`: one row per allocation of device units to a partner
  (`dealer_id` → `core.dealers`, `product_id` → `core.nodes`, `device_model_id` →
  `core.device_model`, `quantity` 1–100 000, `allocated_on` date, optional `note`, who recorded
  it). More units = a new row, so the rows are the allocation history. The same entry (partner,
  product, model, date, quantity) can't be recorded twice (unique constraint).
- **Not stored:** "assigned to companies" and "available" are worked out from `core.device`
  (units of the model at the partner's companies that subscribe to the product).
- **Why a new table:** nothing in core held allocated quantities. `core.device` is one row per
  physical unit (the partner registers its stock in the Partner Portal: `owner_dealer_id`, status
  `IN_STOCK`), quotes are sales offers, and `inventory_item_details` belongs to the RFID Inventory
  product. Allocation (Platform → partner, a quantity) is not stock receipt (the partner adding
  real devices).
- **Shared code (core owner's approval):** `packages/data/src/schema.gen.ts` and `hooks.gen.ts`
  regenerated (`pnpm db:types`).
- **Requested by:** the developer, 5 Dec 2026, dev/ganesh: a Device Allocation tab on Admin
  Console › Partners › Partner Details.
- **Affects:** Admin Console Partners › Device Allocation (new tab) and the partner Activity
  History ("Devices allocated", "Device allocation removed"). No other screen reads the table.
