// Roles available to each company (core change request 021). Invented roles, not the demo data.
import { describe, expect, it } from 'vitest';
import {
  activeUsersByRole,
  checkCompanyRoles,
  companyRoleChoices,
  companyRoleIds,
  companyRoleRows,
  customerRoles,
} from '../src';
import type { RolesRow } from '@iotify/data';

const ROLES: RolesRow[] = [
  { id: 'P', level: 'Platform', name: 'Platform Owner' },
  { id: 'D', level: 'Dealer', name: 'Reseller Admin' },
  { id: 'A', level: 'Company', name: 'Boss' },
  { id: 'U1', level: 'User', name: 'Viewer' },
  { id: 'U2', level: 'User', name: 'Dispatcher' },
];

describe('company roles', () => {
  it('offers only customer-level roles, administrative ones first', () => {
    expect(customerRoles(ROLES).map((r) => r.id)).toEqual(['A', 'U2', 'U1']);
  });

  it('a company without a list may use every customer-level role (as before)', () => {
    expect(companyRoleIds(ROLES, [], 7)).toEqual(['A', 'U2', 'U1']);
  });

  it('a company with a list gets only its roles, plus the mandatory ones', () => {
    const links = [{ id: 'x', company_id: 7, role_id: 'U1' }];
    expect(companyRoleIds(ROLES, links, 7)).toEqual(['A', 'U1']);
    expect(companyRoleChoices(ROLES, links, '7').map((r) => r.name)).toEqual(['Boss', 'Viewer']);
    // another company is not affected
    expect(companyRoleIds(ROLES, links, 8)).toEqual(['A', 'U2', 'U1']);
  });

  it('never stores platform or dealer roles, and keeps mandatory ones', () => {
    expect(checkCompanyRoles(ROLES, ['P', 'D', 'U2'], {}).roleIds).toEqual(['A', 'U2']);
  });

  it('refuses to remove a role that active users have', () => {
    const users = [
      { company_id: 7, role_id: 'U1', status: 'ACTIVE' as const },
      { company_id: 7, role_id: 'U1', status: 'ACTIVE' as const },
      { company_id: 7, role_id: 'U2', status: 'DISABLED' as const },
      { company_id: 8, role_id: 'U2', status: 'ACTIVE' as const },
    ];
    const by = activeUsersByRole(users, 7);
    expect(by).toEqual({ U1: 2 });
    const r = checkCompanyRoles(ROLES, ['U2'], by);
    expect(r.blocked.map((b) => [b.role.id, b.users])).toEqual([['U1', 2]]);
    expect(checkCompanyRoles(ROLES, ['U1'], by).blocked).toEqual([]);
  });

  it('builds rows with fixed ids, so saving twice changes nothing', () => {
    expect(companyRoleRows(7, ['A', 'U1'])).toEqual([
      { id: 'CR-7-A', company_id: 7, role_id: 'A' },
      { id: 'CR-7-U1', company_id: 7, role_id: 'U1' },
    ]);
  });
});
