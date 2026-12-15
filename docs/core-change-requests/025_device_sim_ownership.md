# Core change request 025: Who owns a device or SIM card

- **What** (two new columns, migration `db/migrations/core/040_device_sim_ownership.sql`):
  `core.device.ownership` and `core.sim_card.ownership`, text `'PARTNER'` or `'CUSTOMER'` (check
  constraint), NOT NULL, default `'PARTNER'`. Existing rows become `'PARTNER'`, so nothing changes
  until a customer marks a unit as its own.
- **Why:** customers can add their own devices and SIM cards (GPS Vehicle Tracking › Manage). Those
  already reach the partner (`owner_dealer_id` = the company's partner), but nothing said whether a
  unit was supplied by the partner or bought by the customer, so the Partner Portal could not tell
  them apart and offered Reassign / Return to stock on the customer's own units.
- **Where it is set:**
  - GPS Vehicle Tracking › Manage › Device and SIM Card forms: required choice "Own device" / "Own
    SIM" (`CUSTOMER`) or "Assigned by partner" (`PARTNER`); shown as a column in both grids; bulk
    upload saves the customer's own (`CUSTOMER`).
  - Partner Portal › Fleet and devices: Assign keeps `PARTNER`; the Devices and SIM cards tabs show
    "Partner" / "Customer's own", filter by it, and the customer's own units cannot be reassigned
    or returned to the partner's stock.
- **Shared code (core owner's approval):** `packages/data` generated types (`schema.gen.ts`),
  `packages/app-kit` `fleet-rows.ts` (`ownership` on `FleetDevice` / `FleetSim`).
- **Requested by:** the developer, 14 Dec 2026, dev/aravind.
- **Affects:** GPS Vehicle Tracking › Manage (Device, SIM Card; Fleet Management uses the same
  forms), Partner Portal › Fleet and devices. No existing value changes.
