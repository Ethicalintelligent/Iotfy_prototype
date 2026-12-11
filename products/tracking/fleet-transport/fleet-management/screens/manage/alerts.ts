// Fleet Management's alerts and reminders, worked out from the Manage records (no alert table):
// expired / expiring documents and insurance, missing mandatory documents, overdue / due service
// plans, open incidents, vehicles in the workshop, driver licences, tyre warranties and monthly fuel /
// maintenance limits. Administration › Alert Configuration (gps.fleet_alert_settings) decides which
// alerts are on, their severity, days before, limits and vehicles; an alert without a setting uses
// the defaults below. Pure function, so the Alerts screen and the Alerts report show the same list.
import type { FleetRecords } from './source';
import { refOf } from './source';
import { daysBetween, daysLeftText, expiryStatus, money, num, serviceStatus, showDate } from './format';

export type AlertLevel = 'Critical' | 'High' | 'Medium' | 'Low';
export interface FleetAlert {
  id: string;
  level: AlertLevel;
  type: string;
  category:
    | 'Documents'
    | 'Insurance'
    | 'Planning'
    | 'Incidents'
    | 'Maintenance'
    | 'Drivers'
    | 'Tyres'
    | 'Expenses';
  vehicle: string;
  vehicleImg?: string;
  details: string;
  due: string;
  when: string;
  ref: string;
  /** Sort key: most urgent first. */
  rank: number;
}

const str = (v: unknown) => (v == null ? '' : String(v));
const OPEN_INCIDENT = new Set(['Reported', 'Under Investigation', 'Claim Filed']);
const LEVEL_RANK: Record<AlertLevel, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };

interface Setting {
  on: boolean;
  level: AlertLevel | null;
  days: number | null;
  limit: number | null;
  vehicles: Set<string> | null;
}
/** The company's Alert Configuration by alert type (missing = on, default rules). */
function settingsOf(rec: FleetRecords): (type: string) => Setting {
  const by = new Map(rec.rows.alertcfg.map((r) => [str(r.alert_type), r]));
  return (type) => {
    const r = by.get(type);
    if (!r) return { on: true, level: null, days: null, limit: null, vehicles: null };
    const lvl = str(r.severity) as AlertLevel;
    return {
      on: r.enabled !== 'No',
      level: LEVEL_RANK[lvl] == null ? null : lvl,
      days: num(r.days_before),
      limit: num(r.threshold),
      vehicles:
        r.applies_to === 'Selected Vehicles' && Array.isArray(r.vehicle_ids)
          ? new Set((r.vehicle_ids as unknown[]).map(String))
          : null,
    };
  };
}

export function buildAlerts(rec: FleetRecords, today: string): FleetAlert[] {
  const setting = settingsOf(rec);
  /** Whether an alert type is on for a vehicle. */
  const on = (s: Setting, assetId: unknown) =>
    s.on && (!s.vehicles || s.vehicles.has(str(assetId)));
  const veh = new Map(rec.vehicles.map((v) => [v.id, v]));
  const vehicle = (id: unknown) => veh.get(str(id));
  const out: FleetAlert[] = [];
  const push = (a: Omit<FleetAlert, 'rank'>, days: number) =>
    out.push({ ...a, rank: LEVEL_RANK[a.level] * 100000 + days });
  const types = new Map(rec.rows.doctypes.map((t) => [str(t.id), t]));

  const docSet = setting('Document Expiry');
  for (const d of rec.rows.documents) {
    if (!on(docSet, d.asset_id)) continue;
    const t = types.get(str(d.document_type_id));
    const exp = str(d.expiry_date);
    const st = expiryStatus(
      exp || null,
      today,
      docSet.days ?? (t?.reminder_days as number | null) ?? null,
    );
    if (st !== 'Expired' && st !== 'Expiring Soon') continue;
    const v = vehicle(d.asset_id);
    const days = daysBetween(today, exp);
    push(
      {
        id: `doc-${str(d.id)}`,
        level: st === 'Expired' ? 'Critical' : (docSet.level ?? (days <= 7 ? 'High' : 'Medium')),
        type: st === 'Expired' ? 'Document Expired' : 'Document Expiring',
        category: 'Documents',
        vehicle: v?.label ?? str(d.asset_id),
        vehicleImg: v?.img,
        details: `${str(t?.name ?? d.document_type_id)} ${str(d.document_no)}`.trim(),
        due: showDate(exp),
        when: daysLeftText(exp, today),
        ref: str(d.document_no),
      },
      days,
    );
  }

  // Mandatory document types every vehicle must have (valid or not yet expired).
  const mandatory = rec.rows.doctypes.filter(
    (t) => t.mandatory === 'Yes' && t.status !== 'Inactive',
  );
  const missSet = setting('Missing Mandatory Document');
  for (const v of rec.vehicles)
    for (const t of mandatory) {
      if (!on(missSet, v.id)) continue;
      const has = rec.rows.documents.some(
        (d) => str(d.asset_id) === v.id && str(d.document_type_id) === str(t.id),
      );
      if (has) continue;
      push(
        {
          id: `miss-${v.id}-${str(t.id)}`,
          level: missSet.level ?? 'High',
          type: 'Missing Document',
          category: 'Documents',
          vehicle: v.label,
          vehicleImg: v.img,
          details: `No ${str(t.name)} recorded`,
          due: '',
          when: '',
          ref: '',
        },
        0,
      );
    }

  const insSet = setting('Insurance Renewal');
  for (const p of rec.rows.insurance) {
    if (p.status === 'Cancelled' || !on(insSet, p.asset_id)) continue;
    const end = str(p.end_date);
    const st = expiryStatus(
      end || null,
      today,
      insSet.days ?? (p.reminder_days as number | null) ?? 30,
    );
    if (st !== 'Expired' && st !== 'Expiring Soon') continue;
    const v = vehicle(p.asset_id);
    const days = daysBetween(today, end);
    push(
      {
        id: `ins-${str(p.id)}`,
        level: st === 'Expired' ? 'Critical' : (insSet.level ?? (days <= 7 ? 'High' : 'Medium')),
        type: st === 'Expired' ? 'Insurance Expired' : 'Insurance Renewal Due',
        category: 'Insurance',
        vehicle: v?.label ?? str(p.asset_id),
        vehicleImg: v?.img,
        details: `${str(p.insurer)} · ${str(p.policy_no)}`,
        due: showDate(end),
        when: daysLeftText(end, today),
        ref: str(p.policy_no),
      },
      days,
    );
  }

  const dueSet = setting('Service Due');
  const overSet = setting('Service Overdue');
  for (const s of rec.rows.preventive) {
    if (s.status === 'Completed') continue;
    const due = str(s.next_due_date);
    const st = serviceStatus(
      due || null,
      today,
      dueSet.days ?? (s.reminder_days as number | null) ?? 15,
    );
    if (st === 'Upcoming') continue;
    const set = st === 'Overdue' ? overSet : dueSet;
    if (!on(set, s.asset_id)) continue;
    const v = vehicle(s.asset_id);
    const days = due ? daysBetween(today, due) : 0;
    push(
      {
        id: `pms-${str(s.id)}`,
        level: set.level ?? (st === 'Overdue' ? 'High' : 'Medium'),
        type: st === 'Overdue' ? 'Service Overdue' : 'Service Due',
        category: 'Planning',
        vehicle: v?.label ?? str(s.asset_id),
        vehicleImg: v?.img,
        details: str(s.service_task),
        due: showDate(due),
        when: daysLeftText(due || null, today),
        ref: refOf(str(s.id)),
      },
      days,
    );
  }

  const incSet = setting('Incident Reported');
  for (const i of rec.rows.incidents) {
    if (!OPEN_INCIDENT.has(str(i.status)) || !on(incSet, i.asset_id)) continue;
    const v = vehicle(i.asset_id);
    const sev = str(i.severity) as AlertLevel;
    push(
      {
        id: `inc-${str(i.id)}`,
        level: LEVEL_RANK[sev] == null ? 'Medium' : sev,
        type: `Open Incident · ${str(i.status)}`,
        category: 'Incidents',
        vehicle: v?.label ?? str(i.asset_id),
        vehicleImg: v?.img,
        details: `${str(i.incident_type)}: ${str(i.description)}`,
        due: showDate(str(i.incident_date)),
        when: `${daysBetween(str(i.incident_date), today)} days open`,
        ref: refOf(str(i.id)),
      },
      -daysBetween(str(i.incident_date), today),
    );
  }

  const shopSet = setting('Vehicle in Workshop');
  for (const m of rec.rows.maintenance) {
    if (m.status !== 'In Progress' && m.status !== 'Scheduled') continue;
    if (!on(shopSet, m.asset_id)) continue;
    const v = vehicle(m.asset_id);
    push(
      {
        id: `mnt-${str(m.id)}`,
        level: shopSet.level ?? 'Low',
        type: m.status === 'In Progress' ? 'Vehicle in Workshop' : 'Maintenance Scheduled',
        category: 'Maintenance',
        vehicle: v?.label ?? str(m.asset_id),
        vehicleImg: v?.img,
        details: `${str(m.maintenance_type)} at ${str(m.workshop) || 'workshop'}`,
        due: showDate(str(m.service_date)),
        when: daysLeftText(str(m.service_date) || null, today),
        ref: refOf(str(m.id)),
      },
      daysBetween(today, str(m.service_date) || today),
    );
  }

  // Driver licences (the vehicles each driver is assigned to are named).
  const licSet = setting('Driver Licence Expiry');
  if (licSet.on)
    for (const o of rec.operators) {
      if (o.status === 'Inactive' || !o.license_expiry) continue;
      const exp = str(o.license_expiry);
      const st = expiryStatus(exp, today, licSet.days ?? 30);
      if (st !== 'Expired' && st !== 'Expiring Soon') continue;
      const cars = rec.rows.vehicles.filter((x) => str(x.operator_id) === o.id);
      if (licSet.vehicles && !cars.some((c) => licSet.vehicles!.has(str(c.id)))) continue;
      const v = vehicle(cars[0]?.id);
      const days = daysBetween(today, exp);
      push(
        {
          id: `lic-${o.id}`,
          level: st === 'Expired' ? 'Critical' : (licSet.level ?? 'Medium'),
          type: st === 'Expired' ? 'Driver Licence Expired' : 'Driver Licence Expiring',
          category: 'Drivers',
          vehicle: cars.map((c) => str(c.code)).join(', ') || 'Not assigned',
          vehicleImg: v?.img,
          details: `${str(o.name)} · ${str(o.license_number)}`,
          due: showDate(exp),
          when: daysLeftText(exp, today),
          ref: str(o.license_number),
        },
        days,
      );
    }

  // Tyre warranties ending soon (only the latest tyre record of each vehicle and position).
  const tyreSet = setting('Tyre Warranty Expiry');
  const seen = new Set<string>();
  for (const t of [...rec.rows.tyre].sort((a, b) => str(b.tyre_date).localeCompare(str(a.tyre_date)))) {
    const key = `${str(t.asset_id)}|${str(t.tyre_position)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const exp = str(t.warranty_until);
    if (!exp || !on(tyreSet, t.asset_id)) continue;
    const st = expiryStatus(exp, today, tyreSet.days ?? 30);
    if (st !== 'Expiring Soon') continue;
    const v = vehicle(t.asset_id);
    push(
      {
        id: `tyr-${str(t.id)}`,
        level: tyreSet.level ?? 'Low',
        type: 'Tyre Warranty Expiring',
        category: 'Tyres',
        vehicle: v?.label ?? str(t.asset_id),
        vehicleImg: v?.img,
        details: `${str(t.brand)} ${str(t.tyre_size)} · ${str(t.tyre_position)}`.trim(),
        due: showDate(exp),
        when: daysLeftText(exp, today),
        ref: refOf(str(t.id)),
      },
      daysBetween(today, exp),
    );
  }

  // Monthly limits per vehicle (this month's fuel / maintenance spend above the configured limit).
  const month = today.slice(0, 7);
  const limits: [string, 'fuel' | 'maintenance', string, string][] = [
    ['Fuel Expense Limit', 'fuel', 'filled_on', 'amount'],
    ['Maintenance Cost Limit', 'maintenance', 'service_date', 'total_amount'],
  ];
  for (const [type, mod, dateCol, amountCol] of limits) {
    const set = setting(type);
    if (!set.on || set.limit == null) continue;
    const spend = new Map<string, number>();
    for (const r of rec.rows[mod])
      if (str(r[dateCol]).startsWith(month))
        spend.set(str(r.asset_id), (spend.get(str(r.asset_id)) ?? 0) + (num(r[amountCol]) ?? 0));
    for (const [assetId, total] of spend) {
      if (total <= set.limit || !on(set, assetId)) continue;
      const v = vehicle(assetId);
      push(
        {
          id: `lim-${mod}-${assetId}`,
          level: set.level ?? 'Medium',
          type: `${type} Crossed`,
          category: 'Expenses',
          vehicle: v?.label ?? assetId,
          vehicleImg: v?.img,
          details: `₹${money(total)} this month (limit ₹${money(set.limit)})`,
          due: '',
          when: 'This month',
          ref: '',
        },
        0,
      );
    }
  }

  return out.sort((a, b) => a.rank - b.rank);
}
