// Roles available to each company (core.company_roles, core change request 021).
// One Role Master (core.roles); a company only picks which customer-level roles it may use.
// No role names are written here: the level decides.
//   Company → administrative roles (Company Admin): always available, can't be removed
//   User    → the other customer roles (Fleet Manager, Fleet Supervisor, …): chosen per company
//   Platform, Dealer → never offered to a customer company
import type { AppUserRow, CompanyRolesRow, RolesRow } from '@iotify/data';

/** Role levels a customer company can use. */
export const CUSTOMER_ROLE_LEVELS = ['Company', 'User'] as const;

/** Customer-level roles of the Role Master, Company-level (administrative) first, then by name. */
export function customerRoles(roles: readonly RolesRow[]): RolesRow[] {
  return roles
    .filter((r) => r.level === 'Company' || r.level === 'User')
    .slice()
    .sort(
      (a, b) =>
        Number(b.level === 'Company') - Number(a.level === 'Company') ||
        (a.name ?? '').localeCompare(b.name ?? ''),
    );
}

/** A role every company keeps (administrative, needed to run the company). */
export const isMandatoryRole = (role: RolesRow | undefined): boolean => role?.level === 'Company';

/**
 * The role ids a company may use. A company with no rows yet (created before core change request
 * 021, or by a SQL script) may use every customer-level role, as before. Mandatory roles are always
 * included, and only customer-level roles are returned.
 */
export function companyRoleIds(
  roles: readonly RolesRow[],
  links: readonly CompanyRolesRow[],
  companyId: number | string | null | undefined,
): string[] {
  const customer = customerRoles(roles);
  const own = links.filter((l) => String(l.company_id) === String(companyId));
  if (!own.length) return customer.map((r) => r.id);
  const chosen = new Set(own.map((l) => l.role_id));
  return customer.filter((r) => isMandatoryRole(r) || chosen.has(r.id)).map((r) => r.id);
}

/** The roles a company's User Management may offer (same order as customerRoles). */
export function companyRoleChoices(
  roles: readonly RolesRow[],
  links: readonly CompanyRolesRow[],
  companyId: number | string | null | undefined,
): RolesRow[] {
  const ids = new Set(companyRoleIds(roles, links, companyId));
  return customerRoles(roles).filter((r) => ids.has(r.id));
}

/** Active users of a company per role id (users who would lose access if the role were removed). */
export function activeUsersByRole(
  users: readonly Pick<AppUserRow, 'company_id' | 'role_id' | 'status'>[],
  companyId: number | string,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const u of users) {
    if (String(u.company_id) !== String(companyId) || !u.role_id) continue;
    if (String(u.status ?? 'ACTIVE').toUpperCase() !== 'ACTIVE') continue;
    out[u.role_id] = (out[u.role_id] ?? 0) + 1;
  }
  return out;
}

export interface CompanyRolesCheck {
  /** Role ids to save: the selection plus the mandatory roles, customer-level only. */
  roleIds: string[];
  /** Roles the selection leaves out although active users have them (saving is refused). */
  blocked: { role: RolesRow; users: number }[];
}

/**
 * Checks a company's new role selection: adds the mandatory roles, drops anything that is not a
 * customer-level role, and lists the roles that can't be removed because active users have them.
 */
export function checkCompanyRoles(
  roles: readonly RolesRow[],
  selected: readonly string[],
  activeByRole: Record<string, number>,
): CompanyRolesCheck {
  const customer = customerRoles(roles);
  const want = new Set(selected);
  const roleIds = customer.filter((r) => isMandatoryRole(r) || want.has(r.id)).map((r) => r.id);
  const keep = new Set(roleIds);
  const blocked = customer
    .filter((r) => !keep.has(r.id) && (activeByRole[r.id] ?? 0) > 0)
    .map((role) => ({ role, users: activeByRole[role.id]! }));
  return { roleIds, blocked };
}

/** The core.company_roles rows for a company's role ids (deterministic ids: saving twice is a no-op). */
export const companyRoleRows = (companyId: number, roleIds: readonly string[]): CompanyRolesRow[] =>
  roleIds.map((role_id) => ({ id: `CR-${companyId}-${role_id}`, company_id: companyId, role_id }));
