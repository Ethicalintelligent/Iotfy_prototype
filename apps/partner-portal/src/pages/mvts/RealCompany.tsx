// Partner Portal › Customers: real companies and sign-in accounts (developer's request, 12 Dec 2026;
// not in the MVTS design, see CLAUDE.md). When a customer is activated it is created in the
// database (core.company under the signed-in partner, a core.subscriptions row per solution, its
// roles in core.company_roles, and every company user in core.app_user), so its users can sign in
// to the Customer portal. The partner sets each user's password (no invitation or reset link);
// only its PBKDF2 hash is kept (core.app_user.password_hash; in the browser demo data before
// activation), never the password itself.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useAppUser, useNextIds, useRoles, useSaveBatch, type AppUserRow } from '@iotify/data';
import { companyRoleRows, customerRoles, isMandatoryRole } from '@iotify/core';
import { hashPassword, useAuth, userEmail } from '@iotify/auth';
import { CTY_TZ, type Company } from './data/store';

/** The design's solutions → products of the product tree. */
export const SOL_PRODUCT: Record<string, string> = {
  vt: 'N004', // GPS Vehicle Tracking
  fm: 'N005', // Fuel Monitoring
  tm: 'N006', // Temperature Monitoring
  at: 'N019', // GPS Asset Tracking
  wm: 'N010', // GPS RFID Waste Monitoring
};
/** The design's countries → country codes (core.company.country_code). */
export const CTY_CODE: Record<string, string> = { India: 'IN', UAE: 'AE', 'Saudi Arabia': 'SA' };

/** Why a password can't be used, or '' when it can (at least 8 characters, a letter and a digit). */
export function passwordProblem(pw: string, again: string): string {
  if (!pw) return 'Enter a password.';
  if (pw.length < 8) return 'The password needs at least 8 characters.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw))
    return 'The password needs at least one letter and one digit.';
  if (pw !== again) return 'The two passwords are not the same.';
  return '';
}

export { hashPassword };

/** Whether an e-mail already signs in somewhere (any real account). */
export function useEmailTaken() {
  const users = useAppUser();
  return (email: string, exceptId?: number) => {
    const em = email.trim().toLowerCase();
    return (users.data ?? []).some((u) => u.id !== exceptId && userEmail(u).toLowerCase() === em);
  };
}

/** The customer roles of the Role Master, and the Company-level (admin) role for the first user. */
export function useCustomerRoles() {
  const roles = useRoles();
  const list = customerRoles(roles.data ?? []);
  return { list, admin: list.find((r) => isMandatoryRole(r)), loading: roles.isLoading };
}

/** user_type of a customer user by its role. */
const userType = (roleLevel: string | null | undefined): AppUserRow['user_type'] =>
  roleLevel === 'Company' ? 'COMPANY_ADMIN' : 'USER';

/**
 * Creates the real company of a design company being activated, in one transaction. Resolves to
 * { id } or { error } (Neon's text). Users need a password set (u.pw, a hash); the design's
 * "Admin" role is the Role Master's Company-level role.
 */
export function useCreateRealCompany() {
  const auth = useAuth();
  const roles = useRoles();
  const save = useSaveBatch();
  const nextIds = useNextIds();
  const taken = useEmailTaken();
  return async (co: Company): Promise<{ id: number } | { error: string }> => {
    const all = roles.data ?? [];
    const cust = customerRoles(all);
    const admin = cust.find((r) => isMandatoryRole(r));
    const users: any[] = (co.users || []).filter((u: any) => u.status !== 'Inactive');
    const missing = users.filter((u) => !u.pw);
    if (missing.length)
      return { error: `Set a password for ${missing.map((u) => u.name).join(', ')} first.` };
    const dup = users.find((u) => taken(u.email));
    if (dup) return { error: `${dup.email} already signs in to IoTIFY. Use another e-mail.` };
    if (!admin) return { error: 'The Role Master has no Company Admin role.' };
    const dealer = auth.account;
    if (!dealer) return { error: 'Sign in as a partner to activate customers.' };
    try {
      const [companyId] = await nextIds('company');
      const userIds = users.length ? await nextIds('app_user', users.length) : [];
      const now = new Date().toISOString();
      const roleIds = Array.isArray(co.roles) ? (co.roles as string[]) : cust.map((r) => r.id);
      const roleOf = (u: any) =>
        (u.roleId && all.find((r) => r.id === u.roleId)) ||
        (u.role === 'Admin' ? admin : cust.find((r) => r.name === u.role)) ||
        admin;
      await save.mutateAsync({
        upserts: [
          {
            table: 'company',
            rows: [
              {
                id: companyId!,
                public_id: crypto.randomUUID(),
                name: co.n,
                status: 'ACTIVE',
                timezone: co.tz || CTY_TZ[co.cty] || 'UTC',
                country_code: CTY_CODE[co.cty] ?? null,
                dealer_id: dealer,
                contact: [co.contact?.name, co.contact?.email, co.contact?.phone]
                  .filter(Boolean)
                  .join(' · '),
                updated_at: now,
              },
            ],
          },
          {
            table: 'subscriptions',
            rows: co.sol
              .filter((k) => SOL_PRODUCT[k])
              .map((k) => ({
                id: `SUB-${companyId}-${SOL_PRODUCT[k]}`,
                seller_id: dealer,
                buyer_id: String(companyId),
                product_id: SOL_PRODUCT[k],
                qty: 1,
                tier: 'Standard',
                status: 'Active' as const,
                start: now.slice(0, 10),
              })),
          },
          {
            table: 'company_roles',
            rows: companyRoleRows(companyId!, [...new Set([...roleIds, admin.id])]),
          },
          {
            table: 'app_user',
            rows: users.map((u, i) => {
              const r = roleOf(u)!;
              return {
                id: userIds[i]!,
                public_id: crypto.randomUUID(),
                company_id: companyId!,
                user_type: userType(r.level),
                email: u.email.trim(),
                name: u.name.trim(),
                status: 'ACTIVE' as const,
                password_hash: u.pw,
                role_id: r.id,
                password_changed_at: now,
                updated_at: now,
              };
            }),
          },
        ],
      });
      return { id: companyId! };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  };
}
