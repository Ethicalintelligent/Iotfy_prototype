// The roles a company's User Management may offer (core change request 021): the company's own
// list in core.company_roles, or every customer-level role for a company without a list. The rules
// are in @iotify/core (companyRoles.ts); this only loads the rows.
import { useMemo } from 'react';
import { useCompanyRoles, useRoles, type RolesRow } from '@iotify/data';
import { companyRoleChoices } from '@iotify/core';

/**
 * Roles for a company's role dropdown. `keepRoleId` (the role an edited user already has) stays in
 * the list even if the company no longer offers it, so the form can still show it.
 */
export function useCompanyRoleChoices(
  companyId: number | string | null | undefined,
  keepRoleId?: string | null,
): { roles: RolesRow[]; loading: boolean; error: unknown } {
  const roles = useRoles();
  const links = useCompanyRoles(
    companyId != null && companyId !== '' ? { company_id: Number(companyId) } : undefined,
    {
      enabled: companyId != null && companyId !== '',
    },
  );
  const list = useMemo(() => {
    const all = roles.data ?? [];
    const out = companyRoleChoices(all, links.data ?? [], companyId);
    const keep = keepRoleId ? all.find((r) => r.id === keepRoleId) : undefined;
    return keep && !out.some((r) => r.id === keep.id) ? [...out, keep] : out;
  }, [roles.data, links.data, companyId, keepRoleId]);
  return {
    roles: list,
    loading: roles.isLoading || links.isLoading,
    error: roles.error ?? links.error,
  };
}
