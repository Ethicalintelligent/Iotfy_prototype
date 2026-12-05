# Core change request 009 (numbered 008 on dev/ganesh): Partner User role

- **What** (data only, migration `db/migrations/core/025_partner_user_role.sql`):
  `core.roles` gets `R6 Dealer User` (level `Dealer`). The Admin Console shows the two Dealer
  roles as **Partner Admin** (R2 Dealer Admin) and **Partner User** (R6 Dealer User).
- **Shared code (core owner's approval):** the PBKDF2 password hash moved from GPS Vehicle
  Tracking (`screens/manage/modules/password.ts`, now a re-export) to `@iotify/auth`
  (`packages/auth/src/password.ts`), so the Admin Console's Partner Users form stores passwords
  as a hash in the same way.
- **Why:** the developer asked (4 Dec 2026, dev/ganesh) for a complete Add / Edit / Delete Partner
  User form in Partners › Partner Users, with the role "Partner Admin or Partner User".
- **Affects:** Admin Console Partners › Partner Users. Both roles sign in to the Partner Portal;
  the portal does not yet limit what a Partner User can do (same screens as a Partner Admin).
