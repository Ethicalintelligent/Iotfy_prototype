// The vehicles, groups and users the reports run on (Neon), shared by the Reports page and Grid View's
// Vehicle Report popup (P-0103: the popup runs the Reports page's own reports on the same vehicles).
import { useMemo } from 'react';
import { useOperators, useRoles, useUserActivity, useVehicleDetails } from '@iotify/data';
import {
  useFleetAssets,
  useFleetDevices,
  useFleetGroups,
  useFleetModels,
  useFleetSims,
  useFleetUsers,
} from '../fleet-rows';
import { useTempSetupSync } from '../shared/tempSetup';
import type { ReportUser, ReportVehicle } from './demo';
import type { Scope } from './FilterDrawer';

export function useReportData(companyId: string, assetGroup: string | null) {
  // Temperature reports measure against the company's cargo profiles, vehicle setup and rules (Manage)
  useTempSetupSync(companyId);
  const assets = useFleetAssets(companyId);
  const assetIds = useMemo(() => (assets.data ?? []).map((a) => a.id), [assets.data]);
  const some = { enabled: assetIds.length > 0 };
  const details = useVehicleDetails({ asset_id: assetIds.map(Number) }, some);
  const groups = useFleetGroups(companyId);
  const operators = useOperators({ company_id: Number(companyId) });
  // Devices (their details are columns of core.device) and SIMs of the company (fleet-rows).
  const devices = useFleetDevices(companyId);
  const sims = useFleetSims(companyId);
  const models = useFleetModels();
  const users = useFleetUsers(companyId);
  const roles = useRoles();
  // User Activity Report: what the company's users really did (core.user_activity, bug sheet
  // Report #3). Read again on every visit, so other users' changes show up.
  const activity = useUserActivity({ company_id: Number(companyId) });

  const scope = useMemo(() => {
    if (!assets.data || !groups.data || (assetIds.length && !details.data)) return undefined;
    const all = groups.data.map((g) => ({ id: g.id, name: g.name, parentId: g.parent_id ?? null }));
    // A user limited to a group sees that group and its sub-groups.
    let allowed: Set<string> | null = null;
    if (assetGroup) {
      const top = all.find((g) => g.name === assetGroup);
      allowed = new Set(top ? [top.id] : []);
      for (let grew = true; grew;) {
        grew = false;
        for (const g of all)
          if (g.parentId && allowed.has(g.parentId) && !allowed.has(g.id)) {
            allowed.add(g.id);
            grew = true;
          }
      }
    }
    const isVehicle = new Set((details.data ?? []).map((d) => String(d.asset_id)));
    const byName = new Map(all.map((g) => [g.name, g.id]));
    const vehicles = assets.data
      .filter((a) => isVehicle.has(a.id))
      .map((a) => ({
        id: a.id,
        name: a.plate_serial?.trim() || '—', // P-0079: the plate, no call-sign fallback
        groupId: (a.asset_group && byName.get(a.asset_group)) || null,
      }))
      .filter((a) => !allowed || (a.groupId && allowed.has(a.groupId)))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const groupsShown = allowed ? all.filter((g) => allowed!.has(g.id)) : all;
    return { groups: groupsShown, assets: vehicles } satisfies Scope;
  }, [assets.data, groups.data, details.data, assetIds.length, assetGroup]);

  const vehicles = useMemo((): Map<string, ReportVehicle> => {
    const out = new Map<string, ReportVehicle>();
    if (!scope) return out;
    const groupName = new Map(scope.groups.map((g) => [g.id, g.name]));
    const detail = new Map((details.data ?? []).map((d) => [String(d.asset_id), d] as const));
    const op = new Map((operators.data ?? []).map((o) => [o.id, o]));
    const device = new Map(
      (devices.data ?? []).filter((d) => d.asset_id).map((d) => [d.asset_id!, d] as const),
    );
    const sim = new Map((sims.data ?? []).map((s) => [s.device_unit_id, s]));
    const model = new Map((models.data ?? []).map((m) => [m.id, m]));
    for (const a of scope.assets) {
      const d = detail.get(a.id);
      const o = d?.operator_id ? op.get(d.operator_id) : undefined;
      const unit = device.get(a.id);
      const m = unit?.device_model_id ? model.get(unit.device_model_id) : undefined;
      out.set(a.id, {
        id: a.id,
        name: a.name,
        groupId: a.groupId,
        group: a.groupId ? (groupName.get(a.groupId) ?? null) : null,
        vehicleType: d?.vehicle_type || d?.category || null,
        model: [d?.make, d?.model].filter(Boolean).join(' ') || null,
        operator: o
          ? { name: o.name, contact: o.contact_no, tagId: o.tag_id, branch: o.branch_location }
          : null,
        imei: unit?.imei ?? null,
        simNo: unit ? (sim.get(unit.id)?.number ?? null) : null,
        deviceMake: m?.maker ?? null,
        deviceModel: m?.model ?? null,
        purchaseDate: unit?.purchase_date?.slice(0, 10) ?? null,
        hasTracker: !!unit,
        ownRate: d?.cost_per_l == null ? null : Number(d.cost_per_l),
      });
    }
    return out;
  }, [scope, details.data, operators.data, devices.data, sims.data, models.data]);

  const people = useMemo((): ReportUser[] | undefined => {
    if (!users.data) return undefined;
    const roleName = new Map((roles.data ?? []).map((r) => [r.id, r.name]));
    return users.data.map((u) => ({
      id: u.id,
      name: u.name || u.email || u.id,
      email: u.email ?? null,
      role: u.role_id ? roleName.get(u.role_id) : null,
    }));
  }, [users.data, roles.data]);

  const vehicleError = (assets.error ?? groups.error ?? details.error ?? null) as Error | null;
  return {
    scope,
    vehicles,
    users: people,
    vehiclesPending: !scope && !vehicleError,
    vehicleError,
    usersPending: users.isPending,
    usersError: (users.error ?? null) as Error | null,
    activity: activity.data,
    activityPending: activity.isPending,
    activityError: (activity.error ?? null) as Error | null,
    retry: () => {
      void activity.refetch();
      void assets.refetch();
      void groups.refetch();
      void details.refetch();
      void users.refetch();
    },
  };
}
