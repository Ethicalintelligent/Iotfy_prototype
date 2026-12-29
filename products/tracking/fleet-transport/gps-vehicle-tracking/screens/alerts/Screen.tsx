// IT-0036. Alerts ("Live Alerts"), rebuilt in React from the owner's page
// (Alerts.html, removed in IT-0037 (git history), the reference): same layout, texts, filters and behaviour.
// Vehicles, their details, trackers and operators come from Neon through @iotify/data; alert
// severities from the company's alert_configs where one matches. The alerts themselves and the
// vehicles' live status are the original's demo generator applied to those vehicles (no table
// yet), labelled "Demo data" (root CLAUDE.md §8).
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { ScreenContext } from '@iotify/app-kit';
import { useAlertConfigs, useGeofences, useOperators, useVehicleDetails } from '@iotify/data';
import { useFleetAssets, useFleetDevices, useFleetGroups } from '../fleet-rows';
import { Icon, SmartTrackPage, registerIcons } from '../smart-track/kit';
import {
  ALERT_NAMES,
  NEVER,
  alertHistory,
  alertStyle,
  configType,
  severityOf,
  SEVERITY_LABEL,
  noTransmissionAlert,
  startPosition,
  statusOf,
  step,
  type Position,
} from './demo';
import {
  AlertFilters,
  DEFAULT_FILTER,
  NO_OPERATOR,
  SearchBox,
  windowOf,
  type AlertFilter,
  type VehicleGroup,
} from './filters';
import {
  AlertCard,
  AlertHead,
  SeverityPill,
  VehicleInfo,
  alertKey,
  type AlertRow,
  type VehicleRow,
} from './side';
import { ZONE, localStamp, today, formatStamp } from './time';
import { defaultSeverity } from '../manage/alerts/severity';
import { vehicleImage } from './vehicle-image';
import { PAGE_ICONS } from './icons';
import { fuelSeverity, useFuelAlerts, FUEL_VALUED, type FuelDemoAlert } from './fuel';
import { FuelCard } from './FuelCard';
import { ALERTS_OPEN_KEY, type AlertsRequest } from '../grid/popups/viewAlerts';
import { useFuelMonitoring } from '../shared/fuelAccess';
import { fuelCost, SAR, useFuelRates } from '../shared/fuel';
import './alerts.css';
import './alerts.fix.css';
import '../shared/header-26.css';
import { FilterCount } from '../shared/FilterCount';
import { Pager } from '../manage/grid/DataGrid';
import { PAGE_SIZES } from '../manage/grid/filters';
import './fuel.css';
import { useT } from '@iotify/ui';
import { NS, descText, typeText } from './locales';
import { descShown } from './side';
import {
  AlertHandling,
  StatusCell,
  autoTicketLevel,
  escalationSteps,
  ticketForAlert,
  useAlertHandling,
  type TicketRequest,
} from './handling';
import { shortId } from '../tickets/format';
import { OPEN_TICKET_KEY, useTicketData, type TicketAction } from '../tickets/useTicketData';

registerIcons(PAGE_ICONS);

/** The original asks the server for at most 200 alerts; more shows as "(200+)". */
const PAGE_SIZE = 200;
/** The original's live position feed and status clock. */
const FEED_MS = 10_000;
const CLOCK_MS = 5_000;
/** The ticket category of an automatic ticket (the Service Desk's categories per feature). */
function autoCategory(type: string, fuel: boolean): string {
  if (fuel) {
    if (/SENSOR|DISCONNECT|OFFLINE/.test(type)) return 'Fuel Sensor Offline';
    if (/THEFT|DRAIN|LEAK/.test(type)) return 'Fuel Theft / Drain Alert';
    return 'Other';
  }
  if (type === 'DEVICE_OFFLINE') return 'Device Offline';
  if (type === 'POWER_CUT' || type === 'LOW_BATTERY') return 'Hardware Fault';
  return 'Other';
}

// Stored-style text ("12,345 km"); its unit is translated where it is shown (side.tsx).
const km = (n: number | null | undefined) =>
  n == null ? null : `${Math.round(n).toLocaleString('en-IN')} km`;

/** Ids of a group and all its sub-groups (a user limited to a group sees those too). */
function groupAndBelow(
  groups: { name: string; id: string; parent_id?: string | null }[],
  name: string,
) {
  const top = groups.find((g) => g.name === name);
  const names = new Set([name]);
  if (!top) return names;
  const ids = new Set([top.id]);
  for (let grew = true; grew;) {
    grew = false;
    for (const g of groups)
      if (g.parent_id && ids.has(g.parent_id) && !ids.has(g.id)) {
        ids.add(g.id);
        names.add(g.name);
        grew = true;
      }
  }
  return names;
}

/** The company's vehicles (Neon) with their live demo status. */
function useVehicles(companyId: string, assetGroup: string | null) {
  const assets = useFleetAssets(companyId);
  const details = useVehicleDetails();
  const devices = useFleetDevices(companyId);
  const operators = useOperators({ company_id: Number(companyId) });
  const groups = useFleetGroups(companyId);

  const base = useMemo(() => {
    const byAsset = new Map((details.data ?? []).map((d) => [String(d.asset_id), d] as const));
    const ops = new Map((operators.data ?? []).map((o) => [o.id, o]));
    const tracked = new Set(
      (devices.data ?? []).filter((d) => d.asset_id).map((d) => d.asset_id as string),
    );
    const allowed = assetGroup ? groupAndBelow(groups.data ?? [], assetGroup) : null;
    return (assets.data ?? [])
      .filter((a) => byAsset.has(a.id))
      .filter((a) => !allowed || (a.asset_group != null && allowed.has(a.asset_group)))
      .map((a) => {
        const d = byAsset.get(a.id)!;
        const op = (d.operator_id && ops.get(d.operator_id)) || null;
        return {
          id: a.id,
          name: a.name ?? a.id,
          groupId: a.group_id,
          plate: a.plate_serial || a.name || a.id,
          model: [d.make, d.model].filter(Boolean).join(' ') || null,
          type: d.vehicle_type ?? null,
          odometer: km(d.odometer_km),
          image: vehicleImage({ category: d.category, make: d.make, model: d.model, name: a.name }),
          limit: d.speed_limit_kmh ?? null,
          tracked: tracked.has(a.id),
          /** the assigned operator's id (the filter's Operator, 23 Dec 2026); null when none is assigned */
          operatorId: op ? String(op.id) : null,
          operator: op
            ? { name: op.name, tagId: op.tag_id ?? null, contact: op.contact_no ?? null }
            : null,
        };
      })
      .sort((x, y) => x.name.localeCompare(y.name, undefined, { numeric: true }));
  }, [assets.data, details.data, devices.data, operators.data, groups.data, assetGroup]);

  // Live positions (demo): vehicles with a tracker report; a few move on every 10 s.
  const trackedIds = base
    .filter((v) => v.tracked)
    .map((v) => v.id)
    .join(',');
  const [positions, setPositions] = useState(new Map<string, Position>());
  useEffect(() => {
    const ids = trackedIds ? trackedIds.split(',') : [];
    setPositions(new Map(ids.map((id) => [id, startPosition(id)])));
    const t = setInterval(() => setPositions((p) => step(p)), FEED_MS);
    return () => clearInterval(t);
  }, [trackedIds]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => clearInterval(t);
  }, []);

  const rows: (VehicleRow & { tracked: boolean; groupId: string | null })[] = useMemo(
    () =>
      base.map((v) => {
        const p = positions.get(v.id);
        return { ...v, status: p ? statusOf(p, now, v.limit) : NEVER };
      }),
    [base, positions, now],
  );
  const all = [assets, details, devices, operators, groups];
  return {
    rows,
    positions,
    now,
    groups: groups.data ?? [],
    isPending: all.some((q) => q.isPending),
    error: all.find((q) => q.isError)?.error ?? null,
    refetch: () => all.forEach((q) => void q.refetch()),
  };
}

export default function AlertsScreen({ companyId, assetGroup, readOnly, onNavigate }: ScreenContext) {
  const t = useT(NS);
  const fleet = useVehicles(companyId, assetGroup);
  const configs = useAlertConfigs({ company_id: Number(companyId) });
  const fences = useGeofences({ company_id: Number(companyId) });
  // 29 Dec 2026 (Heeba): Grid View's vehicle popup "View all" opens this page filtered to that vehicle (today's
  // alerts, as the popup's Alerts card shows); read once, then forgotten so a later visit opens unfiltered.
  const [opened] = useState<AlertsRequest | null>(() => {
    try {
      const raw = sessionStorage.getItem(ALERTS_OPEN_KEY);
      return raw ? (JSON.parse(raw) as AlertsRequest) : null;
    } catch {
      return null;
    }
  });
  const [filter, setFilter] = useState<AlertFilter>(() =>
    opened
      ? { ...DEFAULT_FILTER, vins: new Set([opened.vehicleId]), types: opened.types?.length ? new Set(opened.types) : null }
      : DEFAULT_FILTER,
  );
  // forgotten after the first render (not inside the initializer, which React may run twice)
  useEffect(() => {
    try {
      sessionStorage.removeItem(ALERTS_OPEN_KEY);
    } catch {
      /* storage blocked */
    }
  }, []);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // 9 Dec 2026 (Heeba): the list is paged with the Manage table's pager; a new search, filter or
  // page size goes back to page 1.
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(PAGE_SIZES[1]!);
  useEffect(() => setPage(0), [filter, query, size]);

  // The demo alert history, made once per day for the vehicles with a tracker.
  const day = today();
  const trackedIds = fleet.rows
    .filter((v) => v.tracked)
    .map((v) => v.id)
    .join(',');
  const fenceNames = (fences.data ?? [])
    .map((f) => f.name)
    .filter(Boolean)
    .join('|');
  const midnight = useMemo(() => localMidnight(), [day]); // eslint-disable-line react-hooks/exhaustive-deps
  // Fuel monitoring alerts (demo) from the shared fuel data, for vehicles with a fuel sensor.
  const fuelAll = useFuelAlerts(companyId, fleet.rows, midnight);
  // Fuel Monitoring (N005) only: a Vehicle Solution company sees no fuel alerts and no fuel alert names
  const fuelOn = useFuelMonitoring(companyId);
  const fuelAlerts = useMemo(() => (fuelOn ? fuelAll.alerts : []), [fuelOn, fuelAll.alerts]);
  const fuel = { ...fuelAll, alerts: fuelAlerts };
  const alertNames = useMemo(
    () => (fuelOn ? ALERT_NAMES : ALERT_NAMES.filter((t) => !t.id.startsWith('FUEL_'))),
    [fuelOn],
  );
  // No Transmission (12 Dec 2026): one alert per change to No Transmit, from the vehicle status;
  // none for a vehicle whose No Transmission rule is switched off in Alert Configuration.
  const ntOff = useMemo(
    () =>
      new Set(
        (configs.data ?? [])
          .filter((c) => c.enabled === false && configType(c.alert_type) === 'DEVICE_OFFLINE')
          .map((c) => String(c.asset_id)),
      ),
    [configs.data],
  );
  const ntKey = fleet.rows
    .filter((v) => v.status.id === 'offline' && !ntOff.has(v.id))
    .map((v) => v.id + '@' + (fleet.positions.get(v.id)?.ts ?? ''))
    .join(',');
  const noTransmission = useMemo(
    () =>
      (ntKey ? ntKey.split(',') : [])
        .map((k) => fleet.positions.get(k.slice(0, k.indexOf('@'))))
        .map((p) => (p ? noTransmissionAlert(p, fleet.now) : null))
        .filter((a): a is NonNullable<typeof a> => !!a),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-made when a vehicle changes status or reports
    [ntKey],
  );
  const history = useMemo(
    () =>
      [
        ...alertHistory(
          trackedIds ? trackedIds.split(',') : [],
          fenceNames ? fenceNames.split('|') : [],
          midnight,
        ),
        ...fuel.alerts,
        ...noTransmission,
      ].sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts)),
    [trackedIds, fenceNames, midnight, fuel.alerts, noTransmission],
  );
  /** The fuel vehicles, for the fuel price pop-up's Vehicles column. */
  const priceVehicles = useMemo(() => {
    const m = new Map<string, { id: string; plate: string; fuelType: string; ownRate: number | null }>();
    for (const a of fuel.alerts) m.set(a.assetId, { ...a.fuel.vehicle, fuelType: a.fuel.record.fuelType });
    return [...m.values()];
  }, [fuel.alerts]);
  const rates = useFuelRates();

  /** Severity set for this vehicle and alert type in Manage › Alert Configuration (Neon). */
  const severity = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of configs.data ?? []) {
      const type = configType(c.alert_type);
      if (type && c.enabled !== false && c.severity) m.set(`${c.asset_id}|${type}`, c.severity);
    }
    return m;
  }, [configs.data]);

  /** IT-0085: the vehicle's own rule, else Alert Configuration's default for the alert type. */
  const severityFor = (assetId: string, type: string) => {
    const own = severity.get(`${assetId}|${type}`);
    if (own) return { severity: own, severityDefault: false };
    const d = defaultSeverity(type);
    return { severity: d, severityDefault: d != null };
  };

  const vehicles = useMemo(() => new Map(fleet.rows.map((v) => [v.id, v])), [fleet.rows]);
  // 17 Dec 2026, Heeba: acknowledge / comment / resolve and the escalation plan of each alert
  const handlingApi = useAlertHandling(companyId, configs.data ?? []);
  // Create ticket on every alert (21 Dec 2026, Heeba): the Service Desk's tickets and actions
  const ticketApi = useTicketData(companyId, readOnly);
  // the table's Ticket column asks the selected alert's panel to open the drawer or the ticket (23 Dec 2026)
  const [ticketReq, setTicketReq] = useState<TicketRequest | null>(null);
  const openTicket = (id: string) => {
    try {
      sessionStorage.setItem(OPEN_TICKET_KEY, id);
    } catch {
      /* storage blocked: the Service Desk opens without the ticket */
    }
    onNavigate?.('tickets');
  };
  const stateOf = (a: AlertRow) => {
    const h = handlingApi.handlingOf(a);
    return { state: h.state, level: escalationSteps(a, handlingApi.planOf(a), h, Date.now()).level };
  };
  const names = useMemo(() => new Map(ALERT_NAMES.map((t) => [t.id, t.label])), []);
  const loaded = !fleet.isPending && !configs.isPending && !fences.isPending;
  const error = fleet.error ?? configs.error ?? fences.error;

  // Automatic tickets (21 Dec 2026, Heeba): when an alert reaches an escalation level set to
  // "Create a ticket automatically" (any one of the level's conditions hit), one ticket is raised for
  // that alert (Source Alert, created by System) and listed in the Service Desk's From alerts. Like
  // the Service Desk's SLA escalation, it runs while a writer has this page open (no server job yet).
  // Only levels reached in the last 24 hours, so turning the option on does not raise tickets for old
  // alerts; one ticket per alert (same vehicle, type and alert time as a manual one).
  const autoBusy = useRef(false);
  const autoDone = useRef(new Set<string>());
  const [autoError, setAutoError] = useState<string | null>(null);
  useEffect(() => {
    const td = ticketApi.data;
    if (!loaded || readOnly || autoBusy.current || td.loading || !td.can.create) return;
    const since = fleet.now - 24 * 3_600_000;
    const raised = new Set(
      td.tickets
        .filter((x) => x.source === 'Alert')
        .map((x) => `${x.asset_id}|${x.alert_type}|${Date.parse(x.alert_at ?? '')}`),
    );
    const PRIO: Record<string, string> = { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };
    const keys: string[] = [];
    const items: Extract<TicketAction, { kind: 'auto' }>['items'] = [];
    for (const a of history) {
      const key = `${a.assetId}|${a.type}|${Date.parse(a.ts)}`;
      if (autoDone.current.has(key) || raised.has(key)) continue;
      const f = 'fuel' in a ? (a as FuelDemoAlert).fuel : undefined;
      const row: AlertRow = {
        id: a.id,
        at: localStamp(new Date(a.ts)),
        ts: a.ts,
        type: a.type,
        label: names.get(a.type) ?? alertStyle(a.type).label,
        description: a.message || alertStyle(a.type).about,
        plateNo: vehicles.get(a.assetId)?.plate ?? a.assetId,
        assetId: a.assetId,
        location: f?.at ?? null,
        lat: a.lat,
        lng: a.lng,
        speed: a.speed,
        ...severityFor(a.assetId, a.type),
      };
      const hit = autoTicketLevel(row, handlingApi.planOf(row), handlingApi.handlingOf(row), fleet.now);
      if (!hit || hit.at < since) continue;
      const place = row.location ?? (row.lat != null ? `${row.lat}, ${row.lng}` : null);
      const text = [row.label, row.plateNo, formatStamp(row.at), place].filter(Boolean).join(' · ');
      keys.push(key);
      items.push({
        level: hit.level,
        alert: { type: a.type, at: a.ts, location: place },
        fields: {
          subject: `${row.label} – ${row.plateNo}`.slice(0, 120),
          asset_id: a.assetId,
          feature: f ? 'N005' : 'N004',
          category: autoCategory(a.type, !!f),
          priority: PRIO[(row.severity ?? '').toUpperCase()] ?? 'Medium',
          description: `${text}\nEscalation level ${hit.level} reached.`,
        } as Extract<TicketAction, { kind: 'auto' }>['items'][number]['fields'],
      });
    }
    if (!items.length) return;
    autoBusy.current = true;
    keys.forEach((k) => autoDone.current.add(k));
    ticketApi
      .apply({ kind: 'auto', items })
      .then(() => setAutoError(null), (msg: string) => setAutoError(String(msg)))
      .finally(() => {
        autoBusy.current = false;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-checked on the clock tick and when tickets, rules or actions change
  }, [loaded, readOnly, fleet.now, history, ticketApi.data.tickets, ticketApi.data.loading, configs.data, handlingApi.planOf, handlingApi.handlingOf]);

  const { rows: all, more } = useMemo(() => {
    if (!loaded) return { rows: [] as AlertRow[], more: false };
    const w = windowOf(filter);
    const inRange = history.filter((a) => {
      const t = Date.parse(a.ts);
      return (
        t >= w.from.getTime() &&
        t < w.to.getTime() &&
        (!filter.vins || filter.vins.has(a.assetId)) &&
        (!filter.types || filter.types.has(a.type)) &&
        // Operator (23 Dec 2026, Heeba): the operator assigned to the vehicle now (no driver history yet)
        (!filter.operator ||
          (vehicles.get(a.assetId)?.operatorId ?? NO_OPERATOR) === filter.operator)
      );
    });
    const rows = inRange.slice(0, PAGE_SIZE).map((a): AlertRow => {
      const style = alertStyle(a.type);
      const v = vehicles.get(a.assetId);
      const f = 'fuel' in a ? (a as FuelDemoAlert).fuel : undefined;
      const fuelSev = f && !severity.has(`${a.assetId}|${a.type}`) ? fuelSeverity(a.type, f) : null;
      return {
        id: a.id,
        at: localStamp(new Date(a.ts)),
        ts: a.ts,
        type: a.type,
        label: names.get(a.type) ?? style.label,
        description: a.message || style.about,
        plateNo: v?.plate ?? t('page.vehicleFallback', { id: a.assetId.slice(0, 8) }),
        assetId: a.assetId,
        location: f?.at ?? null,
        lat: a.lat,
        lng: a.lng,
        speed: a.speed,
        // The vehicle's own rule in Alert Configuration; else, for fuel alerts, the fuel design's
        // severity; else Alert Configuration's default for the type (merged 10 Dec 2026)
        ...(fuelSev ? { severity: fuelSev, severityDefault: false } : severityFor(a.assetId, a.type)),
        fuel: f,
      };
    });
    return { rows, more: inRange.length > rows.length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, filter, history, vehicles, names, severity]);

  const q = query.trim().toLowerCase();
  const rows = q
    ? all.filter((a) => {
        const s = severityOf(a.severity);
        // English values plus the texts shown, so a search in the language on screen finds them too
        return `${a.plateNo} ${a.label} ${a.description || ''} ${s ? SEVERITY_LABEL[s] : ''} ${a.fuel?.status ?? ''} ${typeText(a.type, a.label)} ${descText(a.description || '')} ${s ? t(`severity.${s}`) : ''} ${a.fuel ? t(`fuel.${a.fuel.status}`) : ''}`
          .toLowerCase()
          .includes(q);
      })
    : all;
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(page, pages - 1);
  const pageRows = rows.slice(at * size, at * size + size);
  // A clicked alert in Grid View's popup (29 Dec 2026): once the alerts are in, select the vehicle's alert of that
  // id (the popup lists the page's own alerts), else the alert of that type nearest the clicked time of day (fuel
  // alerts; company time); none found = the newest stays selected.
  const pickDone = useRef(false);
  useEffect(() => {
    const want = opened?.pick;
    if (!want || pickDone.current || !rows.length) return;
    pickDone.current = true;
    const mins = (at: string) => {
      const p = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(new Date(at));
      return Number(p.find((x) => x.type === 'hour')?.value) * 60 + Number(p.find((x) => x.type === 'minute')?.value);
    };
    const exact = want.id ? rows.find((a) => a.id === want.id) : undefined;
    const best = exact ?? rows
      .filter((a) => a.assetId === opened.vehicleId && a.type === want.type)
      .sort((x, y) => Math.abs(mins(x.at) - want.minutes) - Math.abs(mins(y.at) - want.minutes))[0];
    if (best) setPicked(alertKey(best));
  }, [rows, opened]);
  const selected = rows.find((a) => alertKey(a) === picked) || pageRows[0] || null;
  const active = [
    filter.range !== DEFAULT_FILTER.range,
    !!filter.operator,
    filter.vins,
    filter.types,
  ].filter(Boolean).length;
  const empty = loaded
    ? q || active
      ? t('page.noMatch')
      : t('page.noAlerts')
    : error
      ? ''
      : t('page.loading');

  // The filter's Operator choices (23 Dec 2026): the operators assigned to the company's vehicles, by name,
  // then "Not assigned" when some vehicle has none.
  const filterOperators = useMemo(() => {
    const seen = new Map<string, string>();
    let unassigned = false;
    for (const v of fleet.rows) {
      if (v.operatorId && v.operator) seen.set(v.operatorId, v.operator.name);
      else unassigned = true;
    }
    const list = [...seen].map(([id, label]) => ({ id, label }));
    list.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
    return unassigned ? [...list, { id: NO_OPERATOR, label: '' }] : list;
  }, [fleet.rows]);

  // IT-0085: the Vehicle filter's tree, one branch per fleet group (sub-groups show their path).
  const filterVehicles = useMemo((): VehicleGroup[] => {
    const all = fleet.groups;
    const byId = new Map(all.map((g) => [g.id, g]));
    const path = (id: string) => {
      const names: string[] = [];
      for (
        let g = byId.get(id), n = 0;
        g && n < 10;
        g = g.parent_id ? byId.get(g.parent_id) : undefined, n++
      )
        names.unshift(g.name);
      return names.join(' › ');
    };
    const branches = new Map<string, VehicleGroup>();
    for (const v of fleet.rows) {
      const key = v.groupId ?? '';
      const b: VehicleGroup = branches.get(key) ?? {
        id: key || 'none',
        label: key ? path(key) || t('page.ungrouped') : t('page.ungrouped'),
        items: [],
      };
      b.items.push({ id: v.id, label: v.plate });
      branches.set(key, b);
    }
    return [...branches.values()].sort((x, y) =>
      x.id === 'none'
        ? 1
        : y.id === 'none'
          ? -1
          : x.label.localeCompare(y.label, undefined, { numeric: true }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fleet.rows, fleet.groups]);

  return (
    <SmartTrackPage scope="st-alerts">
      <div className="td-alerts">
        <section className="td-card  td-alerts__list ">
          <header className="td-card__head">
            <span className="td-badge td-badge--solid tone-brand">
              <Icon name="Bell" size={16} />
            </span>
            <div className="td-card__titles">
              <h2 className="td-card__title ">{t('page.title', { n: `${rows.length.toLocaleString()}${more && !q ? '+' : ''}` })}</h2>
            </div>
            <div className="td-card__right">
              <SearchBox
                id="td-alerts-q"
                value={query}
                onChange={setQuery}
                placeholder={t('page.search')}
                label={t('page.searchLabel')}
              >
                <span
                  className="td-tpage__demo"
                  title={t('page.demoTitle')}
                >
                  {t('page.demo')}
                </span>
              </SearchBox>
              <div className="td-alerts__filter">
                <button
                  type="button"
                  className="td-btn td-filter-btn td-alerts__filter-btn td-alerts__filter-btn--icon"
                  aria-expanded={filtersOpen}
                  aria-haspopup="dialog"
                  aria-label={active > 0 ? t('page.filtersActive', { n: active }) : t('page.filters')}
                  title={t('page.filters')}
                  onClick={() => setFiltersOpen((o) => !o)}
                >
                  <Icon name="Funnel" size={14} />
                  <FilterCount n={active} />
                </button>
                {filtersOpen && (
                  <AlertFilters
                    value={filter}
                    vehicles={filterVehicles}
                    operators={filterOperators}
                    alertNames={alertNames}
                    onApply={(f) => {
                      setFilter(f);
                      setFiltersOpen(false);
                    }}
                    onClose={() => setFiltersOpen(false)}
                  />
                )}
              </div>
            </div>
          </header>
          <div className="td-card__body ">
            {/* 21 Dec 2026: an automatic ticket that could not be saved shows Neon's own text */}
            {autoError && (
              <p className="td-alerts__error" role="status">
                <Icon name="CircleAlert" size={15} />
                {t('handle.autoTicketError', { msg: autoError })}
              </p>
            )}
            {error && (
              <p className="td-alerts__error" role="status">
                <Icon name="CircleAlert" size={15} />
                {t('page.loadError', { msg: error.message })}
                <button
                  type="button"
                  className="td-link"
                  onClick={() => {
                    fleet.refetch();
                    void configs.refetch();
                    void fences.refetch();
                  }}
                >
                  {t('page.retry')}
                </button>
              </p>
            )}
            <AlertTable
              rows={pageRows}
              selected={selected}
              onSelect={(a) => setPicked(alertKey(a))}
              empty={empty}
              rates={rates}
              stateOf={stateOf}
              ticketOf={(a) => ticketForAlert(ticketApi.data, a)}
              canCreate={ticketApi.data.can.create && !ticketApi.data.loading}
              onTicket={(a, kind) => {
                // select the alert, then its panel opens the drawer or the ticket
                setPicked(alertKey(a));
                setTicketReq((r) => ({ key: alertKey(a)!, kind, n: (r?.n ?? 0) + 1 }));
              }}
            />
            <Pager
              page={at}
              pages={pages}
              total={rows.length}
              entries={rows.length}
              size={size}
              onPage={setPage}
              onSize={setSize}
            />
          </div>
        </section>
        <aside className="td-alerts__side">
          {selected ? (
            <section className="td-card ah-panel" aria-label={t('page.selectedAlert')}>
              <AlertHead alert={selected} />
              <div className="ah-panel__body">
              {/* 20 Dec 2026 (Alert Management brief #1): Vehicle Details stay fixed at the top of the
                  panel (sticky); the map and everything below scroll under them */}
              <div className="ah-fixed">
                <VehicleInfo
                  alert={selected}
                  vehicle={vehicles.get(selected.assetId)}
                  position={fleet.positions.get(selected.assetId) ?? null}
                />
              </div>
              <section className="td-card td-avd ah-mapsec">
                <div className="td-avd__sec">
                  <AlertCard key={alertKey(selected)} alert={selected} inInfo />
                </div>
              </section>
              <AlertHandling
                key={`handle:${alertKey(selected)}`}
                alert={selected}
                companyId={companyId}
                plan={handlingApi.planOf(selected)}
                handling={handlingApi.handlingOf(selected)}
                onSaved={() => void handlingApi.refetch()}
                tickets={{ data: ticketApi.data, apply: ticketApi.apply, onOpen: openTicket }}
                facts={
                  selected.fuel && (
                    <FuelCard
                      key={`fuel:${alertKey(selected)}`}
                      alert={{ ...selected, fuel: selected.fuel }}
                      plan={handlingApi.planOf(selected)}
                      vehicles={priceVehicles}
                      onSaveOwn={fuel.saveOwnRate}
                    />
                  )
                }
                request={ticketReq}
              />
              </div>
            </section>
          ) : (
            <section className="td-card td-avd td-avd--empty">
              <span className="td-badge td-badge--xl tone-gray">
                <Icon name="Bell" size={22} />
              </span>
              <p>{t('page.selectHint')}</p>
            </section>
          )}
        </aside>
      </div>
    </SmartTrackPage>
  );
}

function AlertTable({
  rows,
  selected,
  onSelect,
  empty,
  rates,
  stateOf,
  ticketOf,
  canCreate,
  onTicket,
}: {
  /** the ticket raised from an alert, if any (the Ticket column, 23 Dec 2026) */
  ticketOf: (a: AlertRow) => { id: string; status?: string } | undefined;
  /** this user may raise tickets */
  canCreate: boolean;
  onTicket: (a: AlertRow, kind: 'create' | 'view') => void;
  stateOf: (a: AlertRow) => { state: 'new' | 'acknowledged' | 'resolved'; level: number };
  rows: AlertRow[];
  selected: AlertRow | null;
  onSelect: (a: AlertRow) => void;
  empty: string;
  rates: ReturnType<typeof useFuelRates>;
}) {
  const t = useT(NS);
  // The fuel design's fuel columns, shown when every listed alert is a fuel alert.
  // 24 Dec 2026, Heeba: one table for every list. The fuel-only Litres / Fuel value / Level columns
  // (IT-0091, dev/irfan) made the table scroll sideways and hid Status; the litres and levels are already
  // in the description, the fuel value is added to its end, the rest is in the "Fuel at this alert" card.
  const descOf = (a: AlertRow) => {
    const d = descShown(a);
    const v = a.fuel ? fuelValueText(a as AlertRow & { fuel: NonNullable<AlertRow['fuel']> }, rates) : null;
    return v ? (d ? `${d} · ${v}` : v) : d;
  };
  const choose = (e: MouseEvent | KeyboardEvent, a: AlertRow) => {
    if (e.type === 'click' || ('key' in e && (e.key === 'Enter' || e.key === ' '))) {
      e.preventDefault();
      onSelect(a);
    }
  };
  return (
    <div className="td-alerts__table">
      <table className="td-alerts__grid">
        <thead>
          <tr>
            <th>{t('table.plate')}</th>
            <th>{t('table.name')}</th>
            <th>{t('table.severity')}</th>
            <th>{t('table.description')}</th>
            <th>{t('table.status')}</th>
            <th>{t('table.time')}</th>
            <th className="td-alerts__acts">{t('table.actions')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => {
            const style = alertStyle(a.type);
            const on = alertKey(selected) === alertKey(a);
            return (
              <tr
                key={alertKey(a)}
                className={`tone-${style.tone} ${on ? 'is-active' : ''}`}
                tabIndex={0}
                aria-selected={on}
                onClick={(e) => choose(e, a)}
                onKeyDown={(e) => choose(e, a)}
              >
                <td className="td-alerts__plate">{a.plateNo}</td>
                <td>
                  <span className="td-alerts__type">
                    <span className="td-badge td-badge--solid td-alerts__icon">
                      <Icon name={style.icon} size={13} />
                    </span>
                    <span className="td-alerts__tname">{typeText(a.type, a.label)}</span>
                  </span>
                </td>
                <td
                  className="td-alerts__sev"
                  title={
                    a.severityDefault
                      ? t('table.defaultSeverity')
                      : undefined
                  }
                >
                  {severityOf(a.severity) ? <SeverityPill value={a.severity} /> : '—'}
                </td>
                <td className="td-alerts__desc" title={descOf(a)}>
                  {descOf(a) || '—'}
                </td>
                {/* 28 Dec 2026, Heeba: Status shows only the status; the ticket icons (view / create) have
                    their own last column, Actions */}
                <td className="td-alerts__status">
                  <StatusCell {...stateOf(a)} />
                </td>
                <td className="td-alerts__time">{formatStamp(a.at)}</td>
                <td className="td-alerts__acts">
                  <TicketCell
                    ticket={ticketOf(a)}
                    canCreate={canCreate && stateOf(a).state !== 'resolved'}
                    onCreate={() => onTicket(a, 'create')}
                    onView={() => onTicket(a, 'view')}
                  />
                </td>
              </tr>
            );
          })}
          {!rows.length && empty && (
            <tr>
              <td colSpan={7} className="td-empty">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** The Ticket column (23 Dec 2026, Heeba; was the Create ticket button at the panel's bottom): the
 *  ticket's id with its status dot (opens the ticket), or a ticket button that opens the Create ticket
 *  drawer; nothing on a resolved alert without a ticket, or for users who cannot raise tickets. The
 *  buttons do not select the row twice: the click stops here and selects it itself. */
function TicketCell({
  ticket,
  canCreate,
  onCreate,
  onView,
}: {
  ticket?: { id: string; status?: string };
  canCreate: boolean;
  onCreate: () => void;
  onView: () => void;
}) {
  const t = useT(NS);
  const stop = (e: MouseEvent | KeyboardEvent) => e.stopPropagation();
  if (ticket) {
    // 28 Dec 2026 (Actions column): the grey ticket is the View button, it opens the alert's ticket
    const done = ticket.status === 'Resolved' || ticket.status === 'Closed';
    return (
      <button
        type="button"
        className="td-alerts__tkmark"
        title={`${shortId(ticket.id)} · ${t('handle.viewTicketHere')}`}
        aria-label={t('handle.viewTicketHere')}
        onClick={(e) => {
          stop(e);
          onView();
        }}
        onKeyDown={stop}
      >
        <Icon name="Ticket" size={13} />
        <span className={`ah-tkdot ${done ? 'is-done' : 'is-open'}`} aria-hidden="true" />
      </button>
    );
  }
  if (!canCreate) return null;
  return (
    <button
      type="button"
      className="td-alerts__tkbtn"
      title={t('handle.createTicketTip')}
      aria-label={t('handle.createTicket')}
      onClick={(e) => {
        stop(e);
        onCreate();
      }}
      onKeyDown={stop}
    >
      <Icon name="Ticket" size={13} />
      <Icon name="Plus" size={9} strokeWidth={3} />
    </button>
  );
}

/** Litres, Fuel Value and Level Before → After of a fuel alert (the fuel design's columns). */
/** The fuel value of a fuel alert ("SAR 226.80"), or null when it has none (no price, or a type without litres). */
function fuelValueText(a: AlertRow & { fuel: NonNullable<AlertRow['fuel']> }, rates: ReturnType<typeof useFuelRates>) {
  const f = a.fuel;
  const cost = fuelCost(f.vehicle, f.record.fuelType, rates);
  return cost.rate && f.litres != null && FUEL_VALUED.has(a.type) ? SAR(f.litres * cost.rate) : null;
}

/** The original's demo history starts from the browser's own midnight (not the company's). */
function localMidnight() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
