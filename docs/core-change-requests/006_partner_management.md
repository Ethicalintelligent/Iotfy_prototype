# Core change request 006: Partner Management (Dealers become Partners)

- **What** (all additive):
  1. `core.dealers`: new columns `code` (Partner Code, unique, filled by the database from the
     new sequence `core.dealers_code_seq` as `PTR-0001`, `PTR-0002` …; existing rows numbered in
     creation order), `business_name`, `tax_id` (GSTIN / Tax ID), `email`, `phone`,
     `alt_contact_name`, `alt_phone`, `address`, `city`, `state`, `pincode` (all `text`) and
     `account_manager_id` (`bigint` → `core.app_user`, `ON DELETE SET NULL`).
  2. `core.dealers.status`: allowed values become `Active | Inactive | Suspended` (was
     `Active | Suspended`).
  3. New table `core.partner_activity` (schema chosen by the developer: core): the partner
     activity log (partner `dealer_id`, action, description, related row, user id and name,
     time). No foreign keys, so the log outlives deleted partners and users. Same privileges as
     `core.dealers`.
- **Shared code (core owner's approval):**
  - `packages/auth/src/logic.ts`: `dealerSuspended` is now true for **Inactive** as well as
    Suspended, so an Inactive partner's people can't sign in to the Partner Portal and are
    signed out (developer's decision, 3 Dec 2026). The refusal names the status ("… is inactive,
    so its people can’t sign in"). Unit test added.
  - `packages/auth/src/AuthProvider.tsx`: a partner user's sign-in writes a `Partner login` row
    to `core.partner_activity` (Last Login, Activity History). A failed log write never blocks
    the sign-in.
  - `packages/auth/src/SignInAccounts.tsx`: two optional props, `extraColumns` (more list
    columns) and `onAccountAdded` (after an account is saved). Existing callers are unchanged.
- **Why:** the Admin Console's Dealers page becomes Partner Management (developer's prompt,
  3 Dec 2026, dev/ganesh): Overview with real company and device counts, Companies, Devices,
  Assigned Products, Partner Users, Activity History and Partner Information. Core had no place
  for the partner's contact, address, business details, code, account manager or activity.
- **Not new (reused):** partners are the existing `core.dealers` rows; companies are
  `core.company.dealer_id`; devices are `core.device` of those companies (plus partner stock:
  `owner_dealer_id` with no company); assigned products are the existing PLATFORM → dealer rows in
  `core.subscriptions` (what `rules.dealerProducts` and the Partner Portal use); partner users are
  `core.app_user.dealer_id`; `contact` is the Primary Contact Person and `reseller_type` the
  Partner Type. Login ID and password stay on the sign-in accounts. Tables, columns, ids and the
  Partner Portal keep the dealer name; only the words on screen change.
- **Effect:** additive; every existing row and app keeps working. The Partner Portal only
  changes in that an Inactive partner can no longer sign in.
- **Affects:** Admin Console › Partners (was Dealers; `/dealers` links redirect to
  `/partners`), Partner Portal sign-in (Inactive blocked, sign-ins logged).
- **Migration:** `db/migrations/core/017_partner_management.sql` (safe to run twice). Applied on
  `iotfy_ganesh` on 3 Dec 2026. Apply to `main` as `iotify_core_admin` and log it in
  `public.merge_log`, then run `pnpm db:types`.
