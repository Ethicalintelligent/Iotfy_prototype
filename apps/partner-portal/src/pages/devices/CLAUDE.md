# Partner Portal › Device inventory: rules for this folder

- **What:** the Partner → Customer step of the device hierarchy, on the real database (IT-0081, 5 Dec 2026, developer aravind). Menu "Devices › Device inventory", route `/devices`.
- **Hierarchy, one row per unit (core.device), never a second inventory:**
  - Platform Admin gives a unit to a partner: `owner_dealer_id` (Admin Console › Inventory › Device Inventory, owned by the Admin Console; not changed here).
  - The partner gives it to one of its companies: `company_id` (this page: Assign, Reassign, Return to stock).
  - The partner or the company fits it on a vehicle: `asset_id` (existing install workflow, unchanged).
- **Rules enforced here:** only units with this partner's `owner_dealer_id` are read; only the partner's own companies (`core.company.dealer_id`) that are not suspended are offered; only units in partner stock (no company, not faulty / inactive) can be assigned; a unit fitted on a vehicle cannot be reassigned or returned (the customer removes it from the vehicle first); every save re-reads the rows first and refuses units changed in the meantime. Each change writes a `core.partner_activity` row in the same save, like the Admin Console. Without that table (migration 017 missing on a database) the page says so and saves without the log row.
- **Statuses:** Assignment (In partner stock, With customer, Installed, Faulty, Inactive) is the Admin Console's `deviceStatus` seen from the partner. Operational (Online, No transmission, Never reported) uses the Admin Console's rule: online when a live state arrived in the last 30 minutes. Both are worked out from the rows; nothing is stored twice.
- **History:** position and alert rows carry their own `company_id`, so history recorded while a unit was with one customer stays with that customer after a move.
- **UI:** Design System and `@iotify/ui` (root CLAUDE.md §3). `KpiCards.tsx` is a copy of the Admin Console's card component (apps can't import each other); moving it to `@iotify/app-kit` needs the core owner.
- **Not changed here (other owners):** the customer app still lets a company add its own devices (GPS Vehicle Tracking › Manage › Device, `owner_dealer_id` = its partner). Limiting customers to partner-assigned units is a change for that product's owner.
