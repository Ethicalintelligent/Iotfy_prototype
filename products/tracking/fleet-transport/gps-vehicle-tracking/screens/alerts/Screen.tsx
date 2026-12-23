// IT-0036. Alerts ("Live Alerts"), rebuilt in React from the owner's page
// (Alerts.html, removed in IT-0037 (git history), the reference): same layout, texts, filters and behaviour.
// Vehicles, their details, trackers and operators come from Neon through @iotify/data; alert
// severities from the company's alert_configs where one matches. The alerts themselves and the
// vehicles' live status are the original's demo generator applied to those vehicles (no table
// yet), labelled "Demo data" (root CLAUDE.md §8).
import { clearAlertsSearch, peekAlertsSearch } from '../shared/alertsSearch';
import { useEffect, useMemo, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { ScreenContext } from '@iotify/app-kit';
import {
  useAlertConfigs,
  useGeofences,
  useOperators,
  useVehicleDetails,
  useVehicleGeofences,
} from '@iotify/data';
import { useFleetAssets, useFleetDevices, useFleetGroups } from '../fleet-rows';
import { useFleetLive } from '../map/useFleetLive';
import { statusOf as liveStatusOf } from '../map/model';
import { Icon, ScopeAs, SmartTrackPage, registerIcons } from '../smart-track/kit';
import { ColumnMenu } from '../manage/grid/DataGrid';
import {
  applyView,
  filterActive,
  type ColumnFilter,
  type GridColumn,
  type Sort,
} from '../manage/grid/filters';
import { t as mt } from '../manage/locales';
// Bug #68: the column menus are Manage's own, shown in Manage's pop-up layer and look.
import '../manage/manage.css';
import '../manage/manage.fix.css';
import {
  ALERT_NAMES,
  NEVER,
  alertHistory,
  alertStyle,
  configType,
  pageType,
  tidyDescription,
  severityOf,
  SEVERITY_LABEL,
  noTransmissionAlert,
  statusById,
  type Position,
} from './demo';
import {
  AlertFilters,
  DEFAULT_FILTER,
  SearchBox,
  windowOf,
  type AlertFilter,
  type VehicleGroup,
} from './filters';
import {
  AlertCard,
  SeverityPill,
  VehicleInfo,
  alertKey,
  type AlertRow,
  type AlertZone,
  type VehicleRow,
} from './side';
import { localStamp, today, formatStamp } from './time';
import { executiveSummary } from '../dash/demo';
import {
  alertSeverity,
  defaultSeverity,
  partnerSetSeverity,
  usePartnerSeverities,
} from '../manage/alerts/severity';
import { configCode } from '../manage/alerts/colors';
import { zoneAtRaise } from '../shared/alertZones';
import { ALERT_DATA } from '../manage/alerts/alertData';
import { FUEL_ALERTS } from '../manage/alerts/fuelAlerts';
import { vehicleImage } from './vehicle-image';
import { PAGE_ICONS } from './icons';
import { fuelSeverity, useFuelAlerts, FUEL_VALUED, type FuelDemoAlert } from './fuel';
import { FuelCard, fuelLevels, fuelLitres } from './FuelCard';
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
import { alertLook, descShown } from './side';

/** Alerts page types that Manage › Alert Configuration sets up (its generated types and the fuel alerts). */
const CONFIGURABLE = new Set(
  [
    ...(ALERT_DATA.types as unknown as { code: string }[]).map((t) => {
      const look = (ALERT_DATA.TK as unknown as Record<string, { name?: string }>)[t.code];
      return configType(look?.name ?? t.code) ?? configType(t.code);
    }),
    ...FUEL_ALERTS.map((f) => configType(f.name) ?? configType(f.code)),
  ].filter((x): x is string => !!x),
);

registerIcons(PAGE_ICONS);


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
          name: a.plate_serial?.trim() || '—', // P-0045: the plate (sorting), never the call sign
          groupId: a.group_id,
          plate: a.plate_serial?.trim() || '—', // P-0045: no call-sign fallback
          model: [d.make, d.model].filter(Boolean).join(' ') || null,
          type: d.vehicle_type ?? null,
          odometer: km(d.odometer_km),
          image: vehicleImage({ category: d.category, make: d.make, model: d.model }),
          limit: d.speed_limit_kmh ?? null,
          tracked: tracked.has(a.id),
          operator: op
            ? {
                id: String(op.id),
                name: op.name,
                tagId: op.tag_id ?? null,
                contact: op.contact_no ?? null,
              }
            : null,
        };
      })
      .sort((x, y) => x.name.localeCompare(y.name, undefined, { numeric: true }));
  }, [assets.data, details.data, devices.data, operators.data, groups.data, assetGroup]);

  // Bug #58 (Jameel, 12 Dec 2026): the same live demo data as Grid View, Map View and the Dashboard
  // (map/useFleetLive, built on each vehicle's Grid View record), so a vehicle shown No transmit there is
  // No transmit here too and its No Transmission alert follows the same company threshold (Partner Portal).
  // Before, this page had its own random positions (startPosition / step).
  const live = useFleetLive(companyId, assetGroup);
  const now = live.now;
  const livePos = useMemo(() => new Map(live.positions.map((p) => [p.assetId, p] as const)), [live.positions]);
  const positions = useMemo(
    () =>
      new Map<string, Position>(
        live.positions.map((p) => [
          p.assetId,
          { assetId: p.assetId, ts: p.ts, lat: p.lat, lng: p.lng, speed: p.speed ?? 0, heading: p.heading ?? 0, ignition: p.ignition },
        ]),
      ),
    [live.positions],
  );

  const rows: (VehicleRow & { tracked: boolean; groupId: string | null })[] = useMemo(
    () =>
      base.map((v) => {
        const p = livePos.get(v.id);
        return { ...v, status: p ? statusById(liveStatusOf(p, now, v.limit).id) : NEVER };
      }),
    [base, livePos, now],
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

export default function AlertsScreen({ companyId, assetGroup }: ScreenContext) {
  const t = useT(NS);
  const fleet = useVehicles(companyId, assetGroup);
  const configs = useAlertConfigs({ company_id: Number(companyId) });
  const fences = useGeofences({ company_id: Number(companyId) });
  const [filter, setFilter] = useState<AlertFilter>(DEFAULT_FILTER);
  // A search handed over by another page (Grid View's Fuel Details › Alerts › View all, 14 Dec 2026)
  const [query, setQuery] = useState(peekAlertsSearch);
  useEffect(() => clearAlertsSearch(), []);
  const [picked, setPicked] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // 9 Dec 2026 (Heeba): the list is paged with the Manage table's pager; a new search, filter or
  // page size goes back to page 1.
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(PAGE_SIZES[1]!);
  // Bug #68 (Jameel, 12 Dec 2026): Manage's grid tools on the alert list: a search box per column,
  // the column menu (sort, filter conditions) and sorting by a click on the column name.
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [colConds, setColConds] = useState<Record<string, ColumnFilter>>({});
  const [sort, setSort] = useState<Sort | null>(null);
  const [menu, setMenu] = useState<{
    key: string;
    anchor: HTMLElement;
    rect: DOMRect;
    view: 'main' | 'filter' | 'pin';
  } | null>(null);
  useEffect(() => setPage(0), [filter, query, size, colFilters, colConds, sort]);

  // The demo alert history, made once per day for the vehicles with a tracker.
  const day = today();
  const trackedIds = fleet.rows
    .filter((v) => v.tracked)
    .map((v) => v.id)
    .join(',');
  // UMAR sheet 09-12-26, #12: the zones each vehicle is associated with (Manage › Geo Association), so a
  // geofence entry / exit alert names its zone and the zone's type (Preferred / Restricted / General).
  const zoneLinks = useVehicleGeofences(
    { asset_id: trackedIds ? trackedIds.split(',').map(Number) : [] },
    { enabled: !!trackedIds },
  );
  const fenceZones = useMemo(() => {
    const byId = new Map<string, AlertZone>();
    const byName = new Map<string, AlertZone>();
    for (const f of fences.data ?? []) {
      const z: AlertZone = { name: f.name, type: f.zone_type ?? 'General' };
      if (f.active !== false) byId.set(String(f.id), z);
      byName.set(f.name, z);
    }
    const ofVehicle = new Map<string, AlertZone[]>();
    for (const l of zoneLinks.data ?? []) {
      const z = byId.get(String(l.geofence_id));
      const id = String(l.asset_id);
      if (z) ofVehicle.set(id, [...(ofVehicle.get(id) ?? []), z]);
    }
    return { byName, ofVehicle };
  }, [fences.data, zoneLinks.data]);
  /**
   * #12: the zone of a geofence alert, by the Dashboard's Geofence Monitoring rule (sheet #9): one of the
   * active zones the vehicle is associated with, the same alert always getting the same zone. A vehicle
   * with no associated zone keeps the zone named in the alert text (its type when that zone exists).
   */
  const zoneNow = (a: { assetId: string; ts: string; message: string | null }) => {
    const mine = fenceZones.ofVehicle.get(a.assetId);
    if (mine?.length) return mine[Math.floor(Date.parse(a.ts) / 60_000) % mine.length]!;
    const name = a.message?.replace(/^(Entered|Left) /, '');
    return (name && fenceZones.byName.get(name)) || null;
  };
  /**
   * P-0065: the zone (name and type) the alert was raised with, not the zone as it is now. The demo
   * alerts are made here, so the zone is kept the first time an alert is made (`shared/alertZones.ts`)
   * and read back afterwards. Nothing is kept until the zones and links are loaded.
   */
  const zonesReady = !fences.isPending && !zoneLinks.isPending;
  const zoneOfAlert = (a: { assetId: string; ts: string; message: string | null }) =>
    zonesReady ? zoneAtRaise('alerts', a.assetId, a.ts, () => zoneNow(a)) : null;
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
      ]
        .map((a) => (pageType(a.type) === a.type ? a : { ...a, type: pageType(a.type) }))
        .sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts)),
    [trackedIds, fenceNames, midnight, fuel.alerts, noTransmission],
  );
  /** The fuel vehicles, for the fuel price pop-up's Vehicles column. */
  const priceVehicles = useMemo(() => {
    const m = new Map<string, { id: string; plate: string; fuelType: string; ownRate: number | null }>();
    for (const a of fuel.alerts) m.set(a.assetId, { ...a.fuel.vehicle, fuelType: a.fuel.record.fuelType });
    return [...m.values()];
  }, [fuel.alerts]);
  const rates = useFuelRates();

  /**
   * Bug #59 (Jameel, 12 Dec 2026, his rule): an alert type that Manage › Alert Configuration sets up fires for a
   * vehicle only while the vehicle has that rule and it is On (the form's On / Off switch). Off counts as not
   * configured, so its alerts are not raised (not listed); no rule at all is the same. New vehicles get their rules
   * from the Partner Portal's default alerts (Setup › Default alerts). Types Alert Configuration does not set up
   * (geofence entry / exit: Manage › Geo Association; harsh cornering, panel alarm, temperature) are not affected.
   */
  const onRule = useMemo(() => {
    const s = new Set<string>();
    for (const c of configs.data ?? []) {
      const type = configType(c.alert_type);
      if (type && c.enabled !== false) s.add(`${c.asset_id}|${type}`);
    }
    return s;
  }, [configs.data]);
  const fires = (assetId: string, type: string) =>
    !CONFIGURABLE.has(type) || onRule.has(`${assetId}|${type}`);

  /**
   * Jameel's bug sheet #77 (17 Dec 2026): the severity set in the Partner Portal for the alert type, else
   * Alert Configuration's default for it. A rule's own stored severity is no longer used (Alert
   * Configuration shows and saves the same value, view-only). Replaces IT-0085's own-rule-first order.
   */
  const partnerSev = usePartnerSeverities();
  const severityFor = (type: string) => {
    const code = configCode(type);
    if (partnerSetSeverity(code)) return { severity: alertSeverity(code), severityDefault: false };
    const d = defaultSeverity(code) ?? defaultSeverity(type);
    return { severity: d, severityDefault: d != null };
  };

  const vehicles = useMemo(() => new Map(fleet.rows.map((v) => [v.id, v])), [fleet.rows]);
  const names = useMemo(() => new Map(ALERT_NAMES.map((t) => [t.id, t.label])), []);
  const loaded = !fleet.isPending && !configs.isPending && !fences.isPending;
  const error = fleet.error ?? configs.error ?? fences.error;

  const { rows: all, more } = useMemo(() => {
    if (!loaded) return { rows: [] as AlertRow[], more: false };
    const w = windowOf(filter);
    const inRange = history.filter((a) => {
      const t = Date.parse(a.ts);
      return (
        t >= w.from.getTime() &&
        t < w.to.getTime() &&
        fires(a.assetId, a.type) &&
        (!filter.vins || filter.vins.has(a.assetId)) &&
        (!filter.types || filter.types.has(a.type)) &&
        // Bug #70: the Operator filter was counted as applied but never filtered.
        (!filter.operator || vehicles.get(a.assetId)?.operator?.id === filter.operator)
      );
    });
    // Bug #70 (Jameel, 12 Dec 2026): every alert of the period is listed and searched (the pager
    // pages them); before, only the newest 200 were kept, so search and filters missed older ones.
    const rows = inRange.map((a): AlertRow => {
      const style = alertStyle(a.type);
      const v = vehicles.get(a.assetId);
      const f = 'fuel' in a ? (a as FuelDemoAlert).fuel : undefined;
      const fuelSev = f && !partnerSetSeverity(configCode(a.type)) ? fuelSeverity(a.type, f) : null;
      const zone =
        a.type === 'GEOFENCE_ENTER' || a.type === 'GEOFENCE_EXIT' ? zoneOfAlert(a) : null;
      const message = zone
        ? `${a.type === 'GEOFENCE_ENTER' ? 'Entered' : 'Left'} ${zone.name} (${zone.type} zone)`
        : a.message;
      return {
        id: a.id,
        at: localStamp(new Date(a.ts)),
        type: a.type,
        label: names.get(a.type) ?? style.label,
        description: tidyDescription(message) || style.about,
        zone,
        plateNo: v?.plate ?? t('page.vehicleFallback', { id: a.assetId.slice(0, 8) }),
        assetId: a.assetId,
        location: f?.at ?? null,
        lat: a.lat,
        lng: a.lng,
        speed: a.speed,
        dayKm: kmUntil(a.assetId, a.ts),
        isToday: new Date(a.ts).toDateString() === new Date().toDateString(),
        // The Partner Portal's severity (bug #77); else, for fuel alerts, the fuel design's severity;
        // else Alert Configuration's default for the type
        ...(fuelSev ? { severity: fuelSev, severityDefault: false } : severityFor(a.type)),
        fuel: f,
      };
    });
    return { rows, more: false };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, filter, history, vehicles, names, partnerSev.key, onRule, fenceZones]);

  const q = query.trim().toLowerCase();
  const searched = q
    ? all.filter((a) => {
        const s = severityOf(a.severity);
        // English values plus the texts shown, so a search in the language on screen finds them too
        return `${a.plateNo} ${a.label} ${a.description || ''} ${s ? SEVERITY_LABEL[s] : ''} ${a.fuel?.status ?? ''} ${typeText(a.type, a.label)} ${descText(a.description || '')} ${s ? t(`severity.${s}`) : ''} ${a.fuel ? t(`fuel.${a.fuel.status}`) : ''}`
          .toLowerCase()
          .includes(q);
      })
    : all;
  /** Newest first is the list's own order; the Time column sorts on it. */
  const order = new Map(all.map((a, i) => [alertKey(a)!, i]));
  const SEV_RANK: Record<string, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
  const columns: GridColumn<AlertRow>[] = [
    { key: 'plate', label: t('table.plate'), width: 0, value: (a) => a.plateNo },
    { key: 'name', label: t('table.name'), width: 0, value: (a) => typeText(a.type, a.label) },
    {
      key: 'severity',
      label: t('table.severity'),
      width: 0,
      filter: 'text',
      value: (a) => {
        const s = severityOf(a.severity);
        return s ? t(`severity.${s}`) : '';
      },
      sortValue: (a) => SEV_RANK[severityOf(a.severity) ?? ''] ?? 0,
    },
    { key: 'description', label: t('table.description'), width: 0, value: (a) => descShown(a) },
    {
      key: 'time',
      label: t('table.time'),
      width: 0,
      filter: 'text',
      value: (a) => formatStamp(a.at),
      sortValue: (a) => -(order.get(alertKey(a)!) ?? 0),
    },
  ];
  const rows = applyView(searched, columns, {
    query: '',
    filters: colFilters,
    columnFilters: colConds,
    sort,
    groupBy: [],
  });
  const colActive =
    Object.values(colFilters).some((v) => v.trim()) ||
    Object.values(colConds).some((c) => filterActive(c));
  const setCond = (key: string, f?: ColumnFilter) =>
    setColConds((c) => {
      const n = { ...c };
      if (f) n[key] = f;
      else delete n[key];
      return n;
    });
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(page, pages - 1);
  const pageRows = rows.slice(at * size, at * size + size);
  const selected = rows.find((a) => alertKey(a) === picked) || pageRows[0] || null;
  const active = [
    filter.range !== DEFAULT_FILTER.range,
    !!filter.operator,
    filter.vins,
    filter.types,
  ].filter(Boolean).length;
  const empty = loaded
    ? q || active || colActive
      ? t('page.noMatch')
      : t('page.noAlerts')
    : error
      ? ''
      : t('page.loading');

  /** Bug #70: the Operator filter's choices, the operators assigned to the company's vehicles. */
  const filterOperators = useMemo(() => {
    const m = new Map<string, string>();
    for (const v of fleet.rows)
      if (v.operator?.id)
        m.set(v.operator.id, v.operator.tagId ? `${v.operator.name} (${v.operator.tagId})` : v.operator.name);
    return [...m]
      .map(([id, label]) => ({ id, label }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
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
                    alertNames={alertNames}
                    operators={filterOperators}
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
              head={{
                columns,
                filters: colFilters,
                onFilter: (key, v) => setColFilters((f) => ({ ...f, [key]: v })),
                conds: colConds,
                sort,
                onSort: (key) =>
                  setSort((s) =>
                    s?.key !== key
                      ? { key, dir: 'asc' }
                      : s.dir === 'asc'
                        ? { key, dir: 'desc' }
                        : null,
                  ),
                menuKey: menu?.key ?? null,
                onMenu: (key, el) =>
                  setMenu((m) =>
                    m?.key === key
                      ? null
                      : { key, anchor: el, rect: el.getBoundingClientRect(), view: 'main' },
                  ),
                onClear: colActive
                  ? () => {
                      setColFilters({});
                      setColConds({});
                    }
                  : undefined,
              }}
              selected={selected}
              onSelect={(a) => setPicked(alertKey(a))}
              empty={empty}
              rates={rates}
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
            {menu && columns.some((c) => c.key === menu.key) && (
              <ScopeAs scope="st-manage">
                <ColumnMenu
                  anchor={menu.anchor}
                  anchorRect={menu.rect}
                  view={menu.view}
                  onView={(v) => setMenu({ ...menu, view: v })}
                  onClose={(focus) => {
                    if (focus) menu.anchor.focus();
                    setMenu(null);
                  }}
                  sort={sort?.key === menu.key ? sort.dir : null}
                  onSort={(d) => setSort(d ? { key: menu.key, dir: d } : null)}
                  filter={{
                    value: colConds[menu.key],
                    numeric: false,
                    onChange: (f) => setCond(menu.key, f),
                  }}
                  onReset={() => {
                    setColFilters({});
                    setColConds({});
                    setSort(null);
                  }}
                />
              </ScopeAs>
            )}
          </div>
        </section>
        <aside className="td-alerts__side">
          {selected ? (
            <>
              <VehicleInfo alert={selected} vehicle={vehicles.get(selected.assetId)} />
              {selected.fuel && (
                <FuelCard
                  key={`fuel:${alertKey(selected)}`}
                  alert={{ ...selected, fuel: selected.fuel }}
                  vehicles={priceVehicles}
                  onSaveOwn={fuel.saveOwnRate}
                />
              )}
              <AlertCard key={alertKey(selected)} alert={selected} />
            </>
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

/** Bug #68: a column name (click sorts: A→Z, Z→A, off) and its three-dot menu, as in Manage. */
function HeadCell({ c, head }: { c: GridColumn<AlertRow>; head: TableHead }) {
  const sorted = head.sort?.key === c.key ? head.sort.dir : null;
  const filtered = filterActive(head.conds[c.key]);
  return (
    <th aria-sort={sorted ? (sorted === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <span className="td-alerts__th">
        <button
          type="button"
          className="td-alerts__th-sort"
          onClick={() => head.onSort(c.key)}
          title={mt('grid.sortBy', { label: c.label })}
        >
          <span>{c.label}</span>
          {sorted && <Icon name={sorted === 'asc' ? 'ArrowUp' : 'ArrowDown'} size={12} />}
          {filtered && <Icon name="Funnel" size={11} />}
        </button>
        <button
          type="button"
          className="td-alerts__th-menu"
          title={mt('grid.columnMenu')}
          aria-haspopup="menu"
          aria-expanded={head.menuKey === c.key}
          aria-label={mt(filtered ? 'grid.columnMenuOfFiltered' : 'grid.columnMenuOf', {
            label: c.label,
          })}
          onClick={(e) => head.onMenu(c.key, e.currentTarget)}
        >
          <Icon name="EllipsisVertical" size={14} />
        </button>
      </span>
    </th>
  );
}

/** Bug #68: the column's own search box (Manage's filter row); the last one has "Clear". */
function FilterCell({ c, head, last }: { c: GridColumn<AlertRow>; head: TableHead; last?: boolean }) {
  return (
    <th>
      <span className="td-alerts__fcell">
        <input
          type="search"
          value={head.filters[c.key] ?? ''}
          aria-label={mt('grid.filterColumn', { label: c.label })}
          onChange={(e) => head.onFilter(c.key, e.target.value)}
        />
        {last && head.onClear && (
          <button
            type="button"
            className="td-alerts__fclear"
            onClick={head.onClear}
            title={mt('grid.clear')}
            aria-label={mt('grid.clear')}
          >
            <Icon name="RotateCcw" size={12} />
          </button>
        )}
      </span>
    </th>
  );
}

/** Bug #68: the list's header tools (Manage's grid parts). */
interface TableHead {
  columns: GridColumn<AlertRow>[];
  filters: Record<string, string>;
  onFilter: (key: string, value: string) => void;
  conds: Record<string, ColumnFilter>;
  sort: Sort | null;
  onSort: (key: string) => void;
  menuKey: string | null;
  onMenu: (key: string, el: HTMLElement) => void;
  onClear?: () => void;
}

function AlertTable({
  rows,
  head,
  selected,
  onSelect,
  empty,
  rates,
}: {
  rows: AlertRow[];
  head: TableHead;
  selected: AlertRow | null;
  onSelect: (a: AlertRow) => void;
  empty: string;
  rates: ReturnType<typeof useFuelRates>;
}) {
  const t = useT(NS);
  // The fuel design's fuel columns, shown when every listed alert is a fuel alert.
  const fuelCols = rows.length > 0 && rows.every((a) => a.fuel);
  const choose = (e: MouseEvent | KeyboardEvent, a: AlertRow) => {
    if (e.type === 'click' || ('key' in e && (e.key === 'Enter' || e.key === ' '))) {
      e.preventDefault();
      onSelect(a);
    }
  };
  return (
    <div className="td-alerts__table">
      <table className={`td-alerts__grid ${fuelCols ? 'is-fuel' : ''}`}>
        <thead>
          <tr className="td-alerts__head">
            {head.columns.slice(0, 4).map((c) => (
              <HeadCell key={c.key} c={c} head={head} />
            ))}
            {fuelCols && (
              <>
                <th>{t('table.litres')}</th>
                <th>{t('table.value')}</th>
                <th>{t('table.levels')}</th>
              </>
            )}
            {head.columns.slice(4).map((c) => (
              <HeadCell key={c.key} c={c} head={head} />
            ))}
          </tr>
          <tr className="td-alerts__filters">
            {head.columns.slice(0, 4).map((c) => (
              <FilterCell key={c.key} c={c} head={head} />
            ))}
            {fuelCols && (
              <>
                <th />
                <th />
                <th />
              </>
            )}
            {head.columns.slice(4).map((c) => (
              <FilterCell key={c.key} c={c} head={head} last />
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => {
            const style = alertStyle(a.type);
            const on = alertKey(selected) === alertKey(a);
            const look = alertLook(a.type);
            return (
              <tr
                key={alertKey(a)}
                className={`tone-${style.tone} ${look.className} ${on ? 'is-active' : ''}`}
                style={look.style}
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
                    {typeText(a.type, a.label)}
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
                <td className="td-alerts__desc" title={descShown(a)}>
                  {descShown(a) || '—'}
                </td>
                {fuelCols && a.fuel && <FuelCells a={a as AlertRow & { fuel: NonNullable<AlertRow['fuel']> }} rates={rates} />}
                <td className="td-alerts__time">{formatStamp(a.at)}</td>
              </tr>
            );
          })}
          {!rows.length && empty && (
            <tr>
              <td colSpan={5} className="td-empty">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Litres, Fuel Value and Level Before → After of a fuel alert (the fuel design's columns). */
function FuelCells({
  a,
  rates,
}: {
  a: AlertRow & { fuel: NonNullable<AlertRow['fuel']> };
  rates: ReturnType<typeof useFuelRates>;
}) {
  const t = useT(NS);
  const f = a.fuel;
  const litres = fuelLitres(a.type, f);
  const cost = fuelCost(f.vehicle, f.record.fuelType, rates);
  const value =
    cost.rate && f.litres != null && FUEL_VALUED.has(a.type) ? SAR(f.litres * cost.rate) : '—';
  return (
    <>
      <td className="td-alerts__litres" style={{ color: litres.color }}>
        {litres.text}
      </td>
      <td
        className="td-alerts__value"
        title={cost.rate ? t('table.priceTitle', { price: SAR(cost.rate), basis: cost.basis }) : t('table.noPrice')}
      >
        {value}
      </td>
      <td className="td-alerts__levels">{fuelLevels(f)}</td>
    </>
  );
}

/** The original's demo history starts from the browser's own midnight (not the company's). */
/**
 * Bug #67 (Jameel, 12 Dec 2026): the distance the vehicle had driven on the alert's day up to the
 * alert's time (demo): that day's distance from the Dashboard / Reports executive summary, spread
 * over the demo driving hours (06:00–21:00, when the demo alerts happen too).
 */
function kmUntil(assetId: string, ts: string): number {
  const t = new Date(ts);
  const m = new Date(t);
  m.setHours(0, 0, 0, 0);
  const day = executiveSummary([assetId], m.getTime(), m.getTime() + 86_400_000, t.getTime() + 1)[0];
  if (!day) return 0;
  const h = (t.getTime() - m.getTime()) / 3_600_000;
  const part = Math.min(1, Math.max(0, (h - 6) / 15));
  return Math.round(day.distanceKm * part * 10) / 10;
}

function localMidnight() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
