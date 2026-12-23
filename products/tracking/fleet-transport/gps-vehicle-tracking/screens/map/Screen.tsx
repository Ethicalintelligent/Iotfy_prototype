// IT-0036. Tracking › Map View, rebuilt in React from the owner's page
// (Map-View.html, removed in IT-0037 (git history), the reference): status tiles, the vehicle list with search and
// the "Vehicle Filters" panel, and the live Leaflet map (clusters, geofences, layer picker,
// share, Nearby Vehicles). Vehicles, operators, people, groups and geofences come from Neon;
// positions, speeds and sensor states are the original's demo generator applied to those
// vehicles, labelled "Demo data" (root CLAUDE.md §8).
// IT-0053 (Heeba's approved prototype IT-0046 / IT-0051): status pills in the header instead of the
// status tiles, map left and vehicle list right, the list's heading row replaced by a search row
// with the filter button, Tracking-style AC / Belt tags on the cards, and Grid View's extra filter
// options in the filter panel.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HeaderSlot, type ScreenContext } from '@iotify/app-kit';
import { ErrorState, Icon, Loading, SmartTrackPage, stTheme } from '../smart-track/kit';
import './map.css';
import './map.fix.css';
import '../shared/header-26.css';
import './icons';
import {
  FilterButton,
  FilterPanel,
  NO_FILTER,
  STATUS_FIELD,
  VEHICLES_FIELD,
  passes,
  type Applied,
  type FilterField,
  type FilterSection,
  type PanelBox,
} from './FilterPanel';
import { StatusPills, type PillKey } from '../shared/StatusPills';
import {
  NO_EXTRAS,
  extrasCount,
  passesExtras,
  useGridRecords,
  type Extras,
} from '../shared/gridExtras';
import { extrasWords } from './FilterExtras';
import { LiveMap, type MapMarker } from './LiveMap';
import { NearbyChip, driverText, type NearbyKind, type Row } from './Nearby';
import type { ShareInfo } from './leaflet';
import {
  MARKER_STATUS,
  PROFILE_ORDER,
  STATUSES,
  ago,
  categoryOf,
  clock,
  clock12,
  fmt,
  guessCategory,
  sensorAttrs,
  statusOf,
  type StatusId,
  type Vehicle,
} from './model';
import { useFleetLive } from './useFleetLive';
import { indicatorsOf } from '../grid/cardLook';
import { useThemedTooltips } from '../grid/useThemedTooltips';
import type { DemoRecord } from '../grid/model';
import { PickedCard, type PickedInfo } from './PickedCard';
import { fuelBadge, fuelTag, fuelTile, fuelWords, isLowFuel, lowFuelChip, useFuelRecords } from './fuel';
import type { Fuel } from '../shared/fuel';
import { useFuelMonitoring } from '../shared/fuelAccess';
import { hasTempSensor, isTempAlert, tempBadge, tempChip, tempLine, tempTag, tempWords, useTempRecords } from './temp';
import type { TempRec } from '../shared/temp';
import { useTempSetupSync } from '../shared/tempSetup';
import { tr, useT } from '@iotify/ui';
import { SHARED_NS, statusLabel } from '../shared/status';
import { NS, word } from './locales';

/* ------------------------------------------------------------------ pictures */

function Img({
  src,
  alt,
  width,
  height,
  className,
  fallback,
}: {
  src?: string;
  alt: string;
  width: number;
  height: number;
  className: string;
  fallback: ReactNode;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return !src || failed === src ? (
    <>{fallback}</>
  ) : (
    <img
      className={`td-img ${className}`}
      src={src}
      alt={alt}
      width={width}
      height={height}
      decoding="async"
      onError={() => setFailed(src)}
    />
  );
}

/** The guessed vehicle picture, or a truck outline when there is none. */
function EntityMedia({ v, size }: { v: Vehicle | undefined; size: number }) {
  const thumb = (
    <span
      className="td-vthumb"
      style={{ width: Math.round(size * 0.8) * 1.4, height: Math.round(size * 0.8) }}
    >
      <Icon name="Truck" size={Math.round(size * 0.8) * 0.62} strokeWidth={1.6} />
    </span>
  );
  return (
    <Img
      src={guessCategory(v).image}
      alt=""
      width={Math.round(size * 1.4)}
      height={size}
      className="td-entity-media"
      fallback={thumb}
    />
  );
}

/**
 * The original makes the page exactly one window high (map down to the bottom edge). IT-0053: the
 * content starts 8px under (10px, then 11px, before 16 Dec 2026) the visible header controls (26px pills and search). The page frame
 * clips above its own top edge, so the frame itself moves up (map.fix.css `[data-vt-lift]`, with
 * the frame's margin and height as variables) and still ends at the window's bottom; then the
 * content is stretched down to the usual 8px bottom spacing.
 */
function useMapFit() {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [liveTop, setLiveTop] = useState<number | null>(null);
  useLayoutEffect(() => {
    const st = el?.closest<HTMLElement>('.st-map');
    const frame = st?.parentElement;
    if (!el || !st || !frame) return;
    const fit = () => {
      const header = document.querySelector('.ui-ph');
      const tpage = el.querySelector('.td-tpage');
      const ctl = [
        // the header pills' group (its label is in the language shown)
        header?.querySelector(`[aria-label="${tr(SHARED_NS, 'pill.group')}"]`),
        header?.querySelector('.ui-hsearch'),
      ]
        .filter((x): x is Element => !!x)
        .map((x) => x.getBoundingClientRect().bottom);
      if (!tpage || !ctl.length) return;
      const delta = Math.max(...ctl) + 8 - tpage.getBoundingClientRect().top;
      const mt = parseFloat(getComputedStyle(frame).marginTop) || 0;
      if (Math.abs(delta) >= 0.5 || frame.dataset.vtLift === undefined) {
        const top = frame.getBoundingClientRect().top + delta;
        frame.style.setProperty('--vt-mt', `${mt + delta}px`);
        frame.style.setProperty('--vt-h', `${window.innerHeight - top}px`);
        frame.dataset.vtLift = '';
      }
      const t = Math.round(el.getBoundingClientRect().top + window.scrollY);
      setLiveTop((p) => (p === t ? p : t));
    };
    let raf = 0;
    const later = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fit);
    };
    fit();
    const header = document.querySelector('.ui-ph');
    const ro = new ResizeObserver(later);
    ro.observe(st);
    if (header) ro.observe(header);
    window.addEventListener('resize', later);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', later);
      delete frame.dataset.vtLift;
      frame.style.removeProperty('--vt-mt');
      frame.style.removeProperty('--vt-h');
    };
  }, [el]);
  return { ref: setEl, top: liveTop };
}

/* ------------------------------------------------------------------ header status pills */

/** Pill → the page's status filter (the one the former status tiles set). */
const PILL_STATUS: Partial<Record<PillKey, StatusId>> = {
  running: 'moving',
  stopped: 'stopped',
  idle: 'idle',
  notrans: 'offline',
  over: 'overspeed',
  towed: 'towed',
  ytt: 'never',
};

/** The header controls carry the page scope; its page rules must not apply to them. */
const HEADER_BOX = {
  lineHeight: 'normal',
  fontSize: 16,
  fontWeight: 400,
  fontVariantNumeric: 'normal',
  position: 'relative',
  height: 'auto',
  overflow: 'visible',
  background: 'transparent',
  alignItems: 'center',
  zIndex: 20,
  display: 'flex',
} as const;

/* ------------------------------------------------------------------ AC / belt tags */

/** Tracking's card tags (same colours, icons and words), built from the Grid View record. */
/* dark-vars: bg, fg (tools/design-import/dark-vars.cjs) */
const TAG_LOOK = {
  blue: ['var(--stx-bg-e8f1ff, #E8F1FF)', 'var(--stx-fg-0363ff, #0363FF)'],
  gray: ['var(--stx-bg-eef0f2, #EEF0F2)', 'var(--stx-fg-4b5563, #4B5563)'],
  green: ['var(--stx-bg-e9f7f0, #E9F7F0)', 'var(--stx-fg-009863, #009863)'],
  red: ['var(--stx-bg-fdecec, #FDECEC)', 'var(--stx-fg-f90507, #F90507)'],
} as const;
function cardTags(r: DemoRecord | undefined) {
  if (!r) return [];
  const tags: { key: string; icon: string; text: string; tone: keyof typeof TAG_LOOK; title: string }[] = [];
  const tx = (k: string) => tr(NS, `tag.${k}`);
  if (r.ac === 'On') tags.push({ key: 'ac', icon: 'Snowflake', text: tx('acOn'), tone: 'blue', title: tx('acOnTitle') });
  else if (r.ac === 'Off')
    tags.push({ key: 'ac', icon: 'Snowflake', text: tx('acOff'), tone: 'gray', title: tx('acOffTitle') });
  if (r.seatbelt === 'Fastened')
    tags.push({ key: 'belt', icon: 'Armchair', text: tx('beltOn'), tone: 'green', title: tx('beltOnTitle') });
  else if (r.seatbelt === 'Unfastened')
    tags.push({ key: 'belt', icon: 'Armchair', text: tx('beltOff'), tone: 'red', title: tx('beltOffTitle') });
  return tags;
}

/* ------------------------------------------------------------------ filters */

const NONE_YET = 'None assigned yet';
const ON_OFF_LABELS = new Set(['On', 'Off', 'Open', 'Closed', 'Not reported']);
const SECTIONS: FilterSection[] = [
  { title: 'People', fields: ['manager', 'supervisor', 'operator'] },
  { title: 'Vehicle', fields: ['type', STATUS_FIELD] },
  { title: 'Sensors', fields: ['ac', 'ignition', 'seatbelt', 'door'], toggles: true },
];

const sortedUnique = (values: string[]) =>
  [...new Set(values.filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  );

/** The applied filters in words, for the "Filtered:" line. */
function filterWords(fields: FilterField[], f: Applied, status: string) {
  const byId = new Map(fields.map((x) => [x.id, x]));
  const order = [
    ...SECTIONS.flatMap((s) => s.fields),
    ...fields.map((x) => x.id).filter((id) => !SECTIONS.some((s) => s.fields.includes(id))),
  ];
  const picked = f.picked
    ? [f.picked.length === 1 ? tr(NS, 'page.pickedOne', { n: 1 }) : tr(NS, 'page.pickedMany', { n: f.picked.length })]
    : [];
  return [
    ...order.flatMap((k) => {
      if (k === STATUS_FIELD)
        return (status !== 'all' ? [status] : (f.statuses ?? [])).map(
          (s) => statusLabel(STATUSES[s as StatusId].label),
        );
      if (k === VEHICLES_FIELD) return picked;
      const field = byId.get(k);
      return field
        ? (f.fields[field.id] ?? []).map((v) =>
            ON_OFF_LABELS.has(v) ? tr(NS, 'page.fieldValue', { field: word(field.label), value: word(v) }) : word(v),
          )
        : [];
    }),
    ...picked,
  ];
}

/* ------------------------------------------------------------------ page */

export default function MapViewScreen({ companyId, assetGroup }: ScreenContext) {
  const t = useT(NS);
  const live = useFleetLive(companyId, assetGroup);
  // IT-0044: the indicator icons (marker tooltips) show Grid View's dark tooltip.
  useThemedTooltips('.st-map .vh-mapview__ind');
  const { vehicles, positions, telemetry, now } = live;
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState<Applied>(NO_FILTER);
  const [status, setStatus] = useState<string>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const filterAnchor = useRef<HTMLSpanElement>(null);
  const liveTop = useMapFit();
  // IT-0053: Grid View's added filter options, matched on each vehicle's Grid View record.
  const [extras, setExtras] = useState<Extras>(NO_EXTRAS);
  const grid = useGridRecords(companyId, assetGroup);
  const gridByName = useMemo(
    () => new Map([...grid.byId.values()].map((r) => [r.name, r])),
    [grid.byId],
  );
  // Fuel design (8 Dec 2026): the Grid View records with today's fuel (Grid View's own withFuel, same numbers), also
  // given to the Grid View popups the details card opens.
  const fuelRecs = useFuelRecords(companyId, assetGroup, grid.byId);
  // Fuel Monitoring (N005) only: a Vehicle Solution company gets no fuel tag, chip, badge or card line
  const fuelOn = useFuelMonitoring(companyId);
  const gridRecord = (id: string, name: string) => {
    const rec = grid.byId.get(id) ?? gridByName.get(name);
    return rec ? ((fuelOn ? fuelRecs.get(String(rec.id)) : undefined) ?? rec) : undefined;
  };
  const fuelOf = (r: Row): Fuel | undefined => (fuelOn ? gridRecord(r.id, r.name)?.fuel : undefined);
  // The design's "Low fuel" chip in the Vehicle List: only vehicles with low fuel or a fuel drain.
  const [lowFuel, setLowFuel] = useState(false);
  // Temperature Monitoring (16 Dec 2026): today's temperature of each vehicle (Grid View's withTemp, same readings)
  // and the "Out of range" chip (high, low or reefer off now). Vehicles without a temperature sensor show nothing.
  useTempSetupSync(companyId);
  const tempRecs = useTempRecords(grid.byId);
  const tempOf = (r: Row): TempRec | undefined => {
    const rec = grid.byId.get(r.id) ?? gridByName.get(r.name);
    return rec ? tempRecs.get(String(rec.id)) : undefined;
  };
  const [tempOnly, setTempOnly] = useState(false);

  const byId = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles]);
  // Every vehicle is a row, also one that has not sent a position yet: Yet to Transmit, listed without a map pin
  // (bug sheet 4 Dec 2026, #18, #34, #35: such vehicles were only counted, so search, the YTT pill and the filter
  // never listed them).
  const rows = useMemo<Row[]>(() => {
    const posById = new Map(positions.map((p) => [p.assetId, p]));
    const out: Row[] = vehicles.map((v) => {
      const p = posById.get(v.id);
      return {
        id: v.id,
        name: v.name,
        position: p ?? null,
        status: p ? statusOf(p, now, v.speedLimitKmh) : STATUSES.never,
      };
    });
    for (const p of positions)
      if (!byId.has(p.assetId))
        out.push({
          id: p.assetId,
          name: tr(NS, 'page.vehicleFallback', { id: p.assetId.slice(0, 8) }),
          position: p,
          status: statusOf(p, now, undefined),
        });
    return out;
  }, [vehicles, positions, byId, now]);
  const rowById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  const plate = (id: string) => byId.get(id)?.plateNo ?? undefined;
  const driverOf = (id: string) => {
    const op = byId.get(id)?.operator;
    return {
      name: op?.name || undefined,
      id: op?.tagId || undefined,
      phone: op?.phone || undefined,
    };
  };

  /* ---- filter fields and each vehicle's values */
  const fields = useMemo<FilterField[]>(() => {
    const person = (
      id: string,
      label: string,
      icon: string,
      values: string[],
      placeholder: string,
    ): FilterField => ({
      id,
      label,
      icon,
      options: values,
      placeholder: values.length ? placeholder : NONE_YET,
    });
    return [
      person(
        'manager',
        'Fleet manager',
        'Network',
        sortedUnique(vehicles.map((v) => v.fleetManager)),
        'Select fleet manager',
      ),
      person(
        'supervisor',
        'Supervisor',
        'Users',
        sortedUnique(vehicles.map((v) => v.supervisor)),
        'Select supervisor',
      ),
      person(
        'operator',
        'Vehicle operator',
        'UserRound',
        sortedUnique(vehicles.map((v) => v.operator?.name.trim() ?? '')),
        'Select vehicle operator',
      ),
      {
        id: 'type',
        label: 'Vehicle type',
        icon: 'Box',
        options: [...new Set(vehicles.map((v) => guessCategory(v).label))].sort(),
      },
      { id: 'ac', label: 'AC', icon: 'Snowflake', options: ['On', 'Off'] },
      { id: 'seatbelt', label: 'Seat belt', icon: 'Armchair', options: ['Fastened', 'Unfastened'] },
      { id: 'door', label: 'Door', icon: 'DoorOpen', options: ['Open', 'Closed'] },
      {
        id: 'ignition',
        label: 'Ignition',
        icon: 'KeyRound',
        options: ['On', 'Off', 'Not reported'],
      },
    ];
  }, [vehicles]);

  const attrs = (r: Row): Record<string, string> => {
    const v = byId.get(r.id);
    const ign = r.position?.ignition;
    return {
      ignition: ign == null ? 'Not reported' : ign ? 'On' : 'Off',
      manager: v?.fleetManager ?? '',
      supervisor: v?.supervisor ?? '',
      operator: v?.operator?.name.trim() ?? '',
      type: v ? guessCategory(v).label : '',
      ...sensorAttrs(telemetry.get(r.id)),
    };
  };
  const groupOf = (id: string) => (live.hasGroups ? byId.get(id)?.group || t('page.ungrouped') : undefined);

  const q = search.trim().toLowerCase();
  const keep = (r: Row) =>
    (!q ||
      `${r.name} ${byId.get(r.id)?.tag ?? ''} ${driverText(driverOf(r.id))}`.toLowerCase().includes(q)) &&
    passes({ id: r.id, name: r.name, attrs: attrs(r), status: r.status.id }, applied) &&
    passesExtras(gridRecord(r.id, r.name), extras, {
      at: r.position ? [r.position.lat, r.position.lng] : null,
      shapes: grid.shapes,
    });

  const matching = rows.filter(keep);
  const statusFilter = status === 'all' ? null : status;
  const shown = matching
    .filter((r) => !statusFilter || r.status.id === statusFilter)
    .filter((r) => !fuelOn || !lowFuel || isLowFuel(fuelOf(r)))
    .filter((r) => !tempOnly || isTempAlert(tempOf(r)))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  // The picked vehicle (bug sheet 4 Dec 2026, #38): clicking it again, × on its chip, a click on the map or Escape
  // unselect it, and it is unselected when the search, a filter or a status pill takes it out of the list, so the chip
  // and Share never keep a vehicle that is no longer shown.
  const pickedShown = !!selected && shown.some((r) => r.id === selected);
  useEffect(() => {
    if (selected && !pickedShown && !live.loading) setSelected(null);
  }, [selected, pickedShown, live.loading]);
  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      // A dialog (Nearby) or the filter panel on top closes first.
      if (e.key !== 'Escape' || e.defaultPrevented || filterOpen) return;
      if (document.querySelector('.td-modal, .pp-scrim')) return;
      setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, filterOpen]);
  const toggleSelected = (id: string) => setSelected((s) => (s === id ? null : id));
  // IT-0083 (the developer's request): the details card opens only from a click on the vehicle's icon on the map, not
  // when it is picked in the list; its × hides only the card (the vehicle stays picked, its chip and pin stay).
  // cardFor = the vehicle whose card is open; it closes as soon as the pick changes any other way (list, chip ×, map
  // click, Escape, the vehicle leaving the list).
  const [cardFor, setCardFor] = useState<string | null>(null);
  if (cardFor !== null && cardFor !== selected) setCardFor(null);
  const cardOpen = cardFor !== null && cardFor === selected;
  // A click on a vehicle's icon: picks it and opens its card; on the picked vehicle with its card open it unpicks it
  // (as before, bug sheet 4 Dec 2026, #38); on the picked vehicle without its card it opens the card.
  const pickFromMap = (id: string) => {
    if (selected === id && cardOpen) {
      setSelected(null);
      return;
    }
    setSelected(id);
    setCardFor(id);
  };

  const counts = { moving: 0, stopped: 0, idle: 0, overspeed: 0, towed: 0, offline: 0, never: 0 } as Record<
    string,
    number
  >;
  matching.forEach((r) => (counts[r.status.id] = (counts[r.status.id] ?? 0) + 1));

  const filterCount =
    (status !== 'all' || applied.statuses?.length ? 1 : 0) +
    Object.values(applied.fields).filter((v) => v.length > 0).length +
    (applied.picked !== null ? 1 : 0) +
    extrasCount(extras);
  const filtered = filterCount > 0;
  const words = [...filterWords(fields, applied, status), ...extrasWords(extras, grid.geofences)];
  // Bug sheet 5 Dec 2026: no geofence is drawn by default; only the one picked in the applied Geofence filter.
  const pickedFence = extras.geofence;
  const shownZones = useMemo(
    () => (pickedFence === NO_EXTRAS.geofence ? [] : live.zones.filter((z) => String(z.id) === pickedFence)),
    [live.zones, pickedFence],
  );
  const statusOptions = PROFILE_ORDER.map((id) => ({
    id,
    label: `${statusLabel(STATUSES[id].label)} (${fmt(rows.filter((r) => r.status.id === id).length)})`,
  }));

  if (live.loading)
    return (
      <SmartTrackPage scope="st-map">
        <Loading label={t('page.loading')} />
      </SmartTrackPage>
    );
  if (live.error)
    return (
      <SmartTrackPage scope="st-map">
        <ErrorState message={live.error.message} onRetry={live.refetch} />
      </SmartTrackPage>
    );

  // Header pills: the former tiles' counts (vehicles passing search and filters, before status).
  const pillCounts: Partial<Record<PillKey, number>> = { all: matching.length };
  (Object.keys(PILL_STATUS) as PillKey[]).forEach(
    (k) => (pillCounts[k] = counts[PILL_STATUS[k]!] ?? 0),
  );
  const activePill =
    (Object.keys(PILL_STATUS) as PillKey[]).find((k) => PILL_STATUS[k] === statusFilter) ?? 'all';
  // All clears the status, a picked status toggles (Yet to Transmit too, since #34).
  const pickPill = (k: PillKey) => {
    const id = PILL_STATUS[k];
    setStatus(!id || status === id ? 'all' : id);
  };
  // IT-0055 (Heeba's approved prototype): the panel opens to the left of the filter button, its
  // top level with the button's, 8px from it, and ends 12px above the window's bottom.
  const placePanel = (): PanelBox | null => {
    const a = filterAnchor.current;
    const b = a?.querySelector('button') ?? a;
    if (!b) return null;
    const r = b.getBoundingClientRect();
    const top = Math.round(r.top);
    return {
      right: Math.round(r.left - 8),
      // Arabic (right to left): the list is on the left, so the panel opens to the right of the button
      ...(document.documentElement.dir === 'rtl' ? { left: Math.round(r.right + 8) } : {}),
      top,
      height: Math.round(document.documentElement.clientHeight - top - 12),
    };
  };

  const kind: NearbyKind = {
    code: (r) => byId.get(r.id)?.tag || undefined, // P-0079: the Tag ID (the row name is the plate)
    driverOf,
    marker: (id) => ({
      plate: plate(id) ?? byId.get(id)?.name ?? '',
      img: categoryOf(byId.get(id))?.image,
    }),
    media: (id, size) => {
      const v = byId.get(id);
      const cat = categoryOf(v);
      const fallback = <EntityMedia v={v} size={size} />;
      return cat ? (
        <Img
          src={cat.image}
          alt={word(cat.label)}
          width={33}
          height={33}
          className="vh-nearby__img"
          fallback={fallback}
        />
      ) : (
        fallback
      );
    },
  };

  // Yet to Transmit vehicles have no pin.
  const markers: MapMarker[] = shown.filter((r) => r.position).map((r) => {
    const p = r.position!;
    const speed = Math.round(p.speed ?? 0);
    return {
      id: r.id,
      lat: p.lat,
      lng: p.lng,
      tone: r.status.tone,
      title: r.name,
      sub: `${statusLabel(r.status.label)} · ${t('unit.kmh', { n: fmt(speed) })} · ${ago(p.ts, now)}${fuelWords(fuelOf(r))}${tempWords(tempOf(r))}`,
      indicators: deviceIndicators(live.records.get(r.id)),
      vehicle: {
        plate: plate(r.id) ?? byId.get(r.id)?.name ?? '',
        img: categoryOf(byId.get(r.id))?.image,
        status: MARKER_STATUS[r.status.id],
        speed,
        label: true,
        selected: selected === r.id,
        statusLabel: statusLabel(r.status.label),
        plain: true,
        fuel: fuelBadge(fuelOf(r)),
        temp: tempBadge(tempOf(r)),
      },
    };
  });

  const picked = selected && pickedShown ? rowById.get(selected) : undefined;
  let share: ShareInfo | null = null;
  if (picked?.position) {
    const p = picked.position;
    const speed = Math.round(p.speed ?? 0);
    const at = Date.parse(p.ts);
    const s = picked.status;
    const statusLine =
      s.id === 'moving' || s.id === 'overspeed' || s.id === 'towed'
        ? t('share.moving', { status: statusLabel(s.label), speed, time: clock12(at) })
        : s.id === 'offline'
          ? t('share.lastSeen', { time: clock12(at) })
          : t('share.at', { status: statusLabel(s.label), time: clock12(at) });
    share = {
      plate: plate(picked.id) ?? byId.get(picked.id)?.name ?? '',
      lat: p.lat,
      lng: p.lng,
      statusLine,
    };
  }
  const updated = live.updatedAt ? clock(live.updatedAt) : '—';

  // The selected vehicle's details card (bug sheet 4 Dec 2026, #19). The address is the location text of its Grid View
  // record (demo; the prototype has no address lookup), else its coordinates; the odometer is the vehicle's stored
  // reading (a live one needs the backend).
  let pickedInfo: PickedInfo | null = null;
  if (picked) {
    const p = picked.position;
    const coords = p ? `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` : undefined;
    const loc = p ? gridRecord(picked.id, picked.name)?.location : undefined;
    const km = byId.get(picked.id)?.odometerKm;
    pickedInfo = {
      plate: plate(picked.id),
      tag: byId.get(picked.id)?.tag || undefined,
      address: loc && loc !== '—' ? loc : (coords ?? t('page.noLocation')),
      addressTitle: coords,
      ignition: attrs(picked).ignition ?? 'Not reported',
      // UMAR sheet 09-12-26, #17: the vehicle's total odometer (the stored reading Grid View and Alerts show);
      // a vehicle without one says so instead of a bare dash
      odometer:
        km != null && km > 0 ? t('unit.km', { n: fmt(Math.round(km)) }) : t('picked.noOdometer'),
      driver: driverOf(picked.id),
      fuel: fuelOn ? fuelTile(fuelOf(picked)) : undefined,
      temp: tempLine(tempOf(picked)),
    };
  }

  return (
    <SmartTrackPage scope="st-map">
      <HeaderSlot side="left">
        <section aria-label={t('page.statusFilter')} className="st-map" data-st="" data-theme={stTheme()} style={HEADER_BOX}>
          <StatusPills page="map" active={activePill} counts={pillCounts} onPick={pickPill} />
        </section>
      </HeaderSlot>
      <div className="vh-mapview">
        <div
          className="gp-live"
          ref={liveTop.ref}
          // window px → page px: the page frame may be zoomed (--st-unzoom = 1 / zoom)
          style={
            liveTop.top == null
              ? undefined
              : {
                  minHeight: `calc((100dvh - ${liveTop.top}px) * var(--st-unzoom, 1) - var(--vh-space-section))`,
                }
          }
        >
          <div className="td-tpage">
            <section className="td-card  td-tpage__list has-cfilter ">
              <div className="td-card__body ">
                {/* IT-0053: no heading row; search (with the demo label, §8) and the filter button */}
                <div className="vt-map-searchrow">
                  <label className="td-gv__search">
                    <Icon name="Search" size={15} />
                    <input
                      id="gp-live-VEHICLE-q"
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={t('page.search')}
                      title={t('page.searchVehicles')}
                      aria-label={t('page.searchVehicles')}
                    />
                    <span
                      className="vt-map-demo"
                      title={t('page.demoTitle')}
                    >
                      {t('page.demo')}
                    </span>
                  </label>
                  <span ref={filterAnchor} className="vt-map-filter">
                    <FilterButton
                      count={filterCount}
                      open={filterOpen}
                      onClick={() => setFilterOpen((o) => !o)}
                      title="Vehicle filters"
                      height={30}
                      iconSize={14}
                    />
                  </span>
                  {filterOpen && (
                    <FilterPanel
                      id="gp-live-VEHICLE"
                      title="Vehicle Filters"
                      entity="Vehicle"
                      fields={fields}
                      statuses={statusOptions}
                      markers={rows.map((r) => ({
                        id: r.id,
                        name: r.name,
                        code: byId.get(r.id)?.tag || undefined, // P-0079: name = plate, code = Tag ID
                        group: groupOf(r.id),
                      }))}
                      applied={applied}
                      status={status}
                      sections={SECTIONS}
                      anchor={filterAnchor}
                      section={() => filterAnchor.current?.closest('.td-tpage__list')}
                      placeAt={placePanel}
                      extras={{ applied: extras, geofences: grid.geofences }}
                      onApply={(f, s, x) => {
                        setApplied(f);
                        setStatus(s);
                        setExtras(x);
                        setFilterOpen(false);
                      }}
                      onReset={() => {
                        setApplied(NO_FILTER);
                        setStatus('all');
                        setExtras(NO_EXTRAS);
                        setFilterOpen(false);
                      }}
                      onClose={() => setFilterOpen(false)}
                    />
                  )}
                </div>
                {(fuelOn || rows.some((r) => hasTempSensor(tempOf(r)))) && (
                  <div className="vt-map-fuelrow">
                    {fuelOn && (
                      <LowFuelChip
                        on={lowFuel}
                        count={rows.filter((r) => isLowFuel(fuelOf(r))).length}
                        onToggle={() => setLowFuel((x) => !x)}
                      />
                    )}
                    {rows.some((r) => hasTempSensor(tempOf(r))) && (
                      <TempChip
                        on={tempOnly}
                        count={rows.filter((r) => isTempAlert(tempOf(r))).length}
                        onToggle={() => setTempOnly((x) => !x)}
                      />
                    )}
                  </div>
                )}
                {filtered && (
                  <p
                    className="td-tpage__filtered"
                    title={t('page.filteredTitle', { words: words.join(t('page.listSep')), n: fmt(shown.length) })}
                  >
                    <span>{t('page.filtered')}</span>
                    <b>{words.join(t('page.listSep'))}</b>
                    <span>{t('page.shown', { n: fmt(shown.length) })}</span>
                  </p>
                )}
                <ul className="td-tpage__items">
                  {shown.map((r) => (
                    <li key={r.id}>
                      <VehicleItem
                        row={r}
                        vehicle={byId.get(r.id)}
                        driver={driverText(driverOf(r.id))}
                        record={live.records.get(r.id)}
                        fuel={fuelOf(r)}
                        fuelOn={fuelOn}
                        temp={tempOf(r)}
                        active={selected === r.id}
                        onSelect={() => toggleSelected(r.id)}
                        now={now}
                      />
                    </li>
                  ))}
                  {!shown.length && (
                    <li className="td-trk__none">
                      {!rows.length
                        ? t('page.noVehicles')
                        : lowFuel
                          ? t('page.noLowFuel')
                          : tempOnly
                            ? t('page.noTempAlert')
                            : t('page.noMatch')}
                    </li>
                  )}
                </ul>
              </div>
            </section>
            <section className="td-card gp-mapcard">
              <LiveMap
                markers={markers}
                // UMAR sheet 09-12-26, #16: re-focus when the search, filters, status pill or low-fuel chip change
                fitKey={JSON.stringify([q, status, applied, extras, lowFuel])}
                selectedId={selected}
                onSelect={pickFromMap}
                onMapClick={() => setSelected(null)}
                height="calc(100dvh - 300px)"
                label={t('page.mapLabel')}
                share={share}
                zones={shownZones}
                clusterTitle={(n) => t('page.clusterTitle', { n: fmt(n) })}
                overlay={
                  <>
                    <div className="td-live__top">
                      {picked && (
                        <NearbyChip
                          key={picked.id}
                          kind={kind}
                          row={picked}
                          rows={rows}
                          now={now}
                          onClear={() => setSelected(null)}
                        />
                      )}
                      <div
                        className="td-trk__chip"
                        title={t('page.liveTitle')}
                      >
                        <i className="td-live-dot" />
                        <span>{t('page.liveUpdated', { t: updated })}</span>
                        <button
                          type="button"
                          className="td-trk__chipbtn"
                          onClick={live.flush}
                          aria-label={t('page.refresh')}
                          title={t('page.refreshTitle')}
                        >
                          <Icon name="RotateCcw" size={13} />
                        </button>
                      </div>
                    </div>
                    {picked && pickedInfo && cardOpen && (
                      <PickedCard
                        key={picked.id}
                        row={picked}
                        info={pickedInfo}
                        onClose={() => setCardFor(null)}
                      />
                    )}
                  </>
                }
              />
            </section>
          </div>
        </div>
      </div>
    </SmartTrackPage>
  );
}

/**
 * IT-0044 (was GPS / GSM / battery only, IT-0041): the Grid View card's indicator icons for a
 * vehicle (GPS, battery, external power, GSM, ignition, AC, seat belt, front and back door), with
 * its colour rules and texts, from the same demo record as its Grid View card. The card's alert
 * bell is left out, as the developer asked.
 */
function deviceIndicators(r: DemoRecord | undefined) {
  return r ? indicatorsOf(r).filter((i) => i.key !== 'alert') : [];
}

/** The vehicle's name after its plate, lighter (as Grid View's cards). */
const NAME_LOOK: CSSProperties = { fontWeight: 500, color: 'var(--stx-fg-6b7685, #6B7685)' };

/** One vehicle in the list: picture, plate and name, operator, state and the AC / belt tags. */
function VehicleItem({
  row,
  vehicle,
  driver,
  record,
  fuel,
  fuelOn,
  temp,
  active,
  onSelect,
  now,
}: {
  row: Row;
  vehicle: Vehicle | undefined;
  driver: string;
  record: DemoRecord | undefined;
  fuel: Fuel | undefined;
  /** the company has Fuel Monitoring (N005): show the fuel tag */
  fuelOn: boolean;
  /** Temperature Monitoring (16 Dec 2026): today's temperature record (tag only with a sensor) */
  temp: TempRec | undefined;
  active: boolean;
  onSelect: () => void;
  now: number;
}) {
  const t = useT(NS);
  const p = row.position;
  const tag = vehicle?.tag;
  const last =
    p &&
    `${t('page.lastUpdate', { ago: ago(p.ts, now) })}${row.status.id === 'offline' ? '' : ` · ${t('unit.kmh', { n: fmt(Math.round(p.speed ?? 0)) })}`}`;
  const cat = categoryOf(vehicle);
  const fallback = <EntityMedia v={vehicle} size={30} />;
  const s = Math.round(30 * 0.8);
  const tags = cardTags(record);
  const ft = fuelTag(fuel);
  const tg = tempTag(temp);
  return (
    <button
      type="button"
      className={`td-tpage__item tone-${row.status.tone} ${active ? 'is-active' : ''}`}
      aria-pressed={active}
      onClick={onSelect}
    >
      {cat ? (
        <Img
          src={cat.image}
          alt={word(cat.label)}
          width={s * 1.4}
          height={s}
          className="vh-tracking__img"
          fallback={fallback}
        />
      ) : (
        fallback
      )}
      <span className="td-gv-card__who">
        {/* P-0079: the plate (row name) first, then the operator's Tag ID, as Grid View's cards; never the call sign. */}
        <strong title={tag ? `${row.name} · ${tag}` : row.name}>
          {tag ? (
            <>
              {row.name} <span style={NAME_LOOK}>· {tag}</span>
            </>
          ) : (
            row.name
          )}
        </strong>
        <small title={driver}>{driver}</small>
      </span>
      <span className="td-tpage__state" title={last || (p ? undefined : t('page.noLocation'))}>
        <i className="td-dot" />
        {statusLabel(row.status.label)}
      </span>
      {/* IT-0053 (owner's request, reverses IT-0044's icon row): Tracking's AC / Belt tags, after the fuel design's
          fuel tag (8 Dec 2026: level, "No sensor" or "No data", in the fuel colour; demo) */}
      <span className="td-tpage__extra">
        {fuelOn && (
          <span className="vt-mini vt-map-fueltag" title={ft.tip} style={{ background: ft.bg, color: ft.fg }}>
            <Icon name="FuelPump" size={11} />
            {ft.text}
          </span>
        )}
        {tg && (
          <span className="vt-mini vt-map-fueltag vt-map-temptag" title={tg.tip} style={{ background: tg.bg, color: tg.fg }}>
            <Icon name="Thermometer" size={11} />
            {tg.text}
          </span>
        )}
        {tags.map((t) => (
          <span
            key={t.key}
            className="vt-mini"
            title={t.title}
            style={{ background: TAG_LOOK[t.tone][0], color: TAG_LOOK[t.tone][1] }}
          >
            <Icon name={t.icon} size={11} />
            {t.text}
          </span>
        ))}
      </span>
    </button>
  );
}

/** The fuel design's "Low fuel" chip (Vehicle List, side layout): toggles the list to low fuel and fuel drain vehicles. */
function LowFuelChip({ on, count, onToggle }: { on: boolean; count: number; onToggle: () => void }) {
  const look = lowFuelChip(on);
  return (
    <button
      type="button"
      className="vt-map-lowfuel"
      aria-pressed={on}
      title={look.title}
      onClick={onToggle}
      style={{ background: look.background, color: look.color, boxShadow: look.boxShadow }}
    >
      <Icon name="FuelPump" size={12} />
      {tr(NS, 'page.lowFuel', { n: fmt(count) })}
    </button>
  );
}

/** Temperature Monitoring (16 Dec 2026): the "Out of range" chip, beside "Low fuel": toggles the list to the vehicles
 *  out of the allowed temperature or with the reefer off now. */
function TempChip({ on, count, onToggle }: { on: boolean; count: number; onToggle: () => void }) {
  const look = tempChip(on);
  return (
    <button
      type="button"
      className="vt-map-lowfuel"
      aria-pressed={on}
      title={look.title}
      onClick={onToggle}
      style={{ background: look.background, color: look.color, boxShadow: look.boxShadow }}
    >
      <Icon name="Thermometer" size={12} />
      {tr(NS, 'page.tempAlert', { n: fmt(count) })}
    </button>
  );
}
