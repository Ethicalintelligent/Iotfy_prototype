# Core change request 021: Roles available to each company

- **What** (new table, migration `db/migrations/core/036_company_roles.sql`): `core.company_roles`,
  one row per customer company and role it may use (`company_id` → `core.company`, `role_id` →
  `core.roles`, unique per company and role, id `CR-<company>-<role>`). Existing companies get every
  customer-level role (level Company or User), so nothing changes for them until their list is edited.
- **Why a new table:** nothing linked a company to roles; every company saw every customer-level
  role. Roles themselves stay in `core.roles` (one Role Master, no copies per company).
- **Rules** (`packages/core/src/companyRoles.ts`, with unit tests): only roles of level Company or
  User can be chosen; Company-level roles (Company Admin) are always kept; a role can't be removed
  while an active user of that company has it; a company with no rows (e.g. created by a SQL script)
  offers every customer-level role.
- **Shared code (core owner's approval):** `packages/core` (the rules above), `packages/data`
  types and hooks for the new table, `packages/app-kit` Users screen, `packages/auth` sign-in
  accounts (role list filtered by company).
- **Requested by:** the developer, 12 Dec 2026, dev/aravind (company-level role assignment).
- **Affects:** Partner Portal › Customers (Onboard customer, Overview › Roles), GPS Vehicle
  Tracking › Manage › User (form and bulk upload), the customer apps' Users and Team screens (role
  lists). No role permissions change.
