// Right column of the Alerts page: Vehicle Info + Operator Info card, and the selected alert with
// its map. Same markup as the original.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import { Icon } from '../smart-track/kit';
import {
  alertStyle,
  severityOf,
  SEVERITY_LABEL,
  SEVERITY_TONE,
  type AlertStyle,
  type Status,
} from './demo';
import { LayersButton, useLeaflet } from './map';
import type { FuelAlert } from './fuel';
import { ZONE, dayOf, formatStamp, startOfDay } from './time';
import { demoOperatorLog } from '../tracking/demo';
import { activeLanguage, tr, useT } from '@iotify/ui';
import { vehicleTypeLabel } from '../shared/status';
// Vehicle Info = Grid View's Vehicle Details card (23 Dec 2026, Heeba); its stylesheets have their own class names
import { VehInfoCard } from '../grid/popups/Details';
import { rng, type PV } from '../grid/popups/kit';
import { NOT_ASSIGNED, type Status as GridStatus } from '../grid/model';
import '../grid/popups/popups.css';
import '../grid/popups/popups-details.css';
import { NS, aboutText, descText, placeText, typeText } from './locales';

export interface AlertRow {
  id: string;
  at: string;
  /** The alert time (ISO), for alert handling (17 Dec 2026). */
  ts: string;
  type: string;
  label: string;
  description: string;
  plateNo: string;
  assetId: string;
  location?: string | null;
  lat: number | null;
  lng: number | null;
  speed: number | null;
  severity: string | null;
  /** IT-0085: the severity is Alert Configuration's default for the type (the vehicle has no rule). */
  severityDefault?: boolean;
  /** Fuel alerts only: the fuel facts for the fuel columns and the "Fuel at this alert" card. */
  fuel?: FuelAlert;
}

export interface VehicleRow {
  id: string;
  plate: string;
  model: string | null;
  type: string | null;
  odometer: string | null;
  image?: string;
  status: Status;
  /** the assigned operator's id (the filter's Operator, 23 Dec 2026); null when none is assigned */
  operatorId: string | null;
  operator: { name: string; tagId: string | null; contact: string | null } | null;
}

/** The alert name as the alert card's heading (Title Case; tables and filters use sentence case). */
const SMALL = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 'by', 'with', 'at', 'per']);
const headingCase = (s: string) =>
  s.replace(/[A-Za-z]+/g, (w, i: number) =>
    i > 0 && SMALL.has(w.toLowerCase()) ? w : w.charAt(0).toUpperCase() + w.slice(1),
  );

/** An alert's description as shown: the type's meaning (when it is that) or the demo text, in the language shown. */
/** This alert's own description for the Details line in Alert Status (29 Dec 2026, Heeba): the header shows
 *  what the type means; this is the table's description (e.g. "Entered Dammam Depot"). Empty for fuel alerts
 *  (Fuel at This Alert shows their figures) and when it only repeats the type's meaning. */
export function ownDetail(a: AlertRow): string {
  if (a.fuel) return '';
  const own = descShown(a);
  return own && own !== aboutText(a.type, alertStyle(a.type).about) ? own : '';
}

export function descShown(a: Pick<AlertRow, 'type' | 'description'>): string {
  const d = a.description || '';
  return d && d === alertStyle(a.type).about ? aboutText(a.type, d) : descText(d);
}
/** "12,345 km" with its unit in the language shown. */
const kmText = (s: string | null | undefined) =>
  s && activeLanguage() === 'ar' ? s.replace(/(\d) km\b/g, '$1 كم') : s;

export const alertKey = (a: AlertRow | null) => (a ? `${a.id}@${a.at}` : null);
export const coords = (a: { lat: number | null; lng: number | null }) =>
  a.lat != null && a.lng != null ? `${a.lat.toFixed(5)}, ${a.lng.toFixed(5)}` : null;

export function SeverityPill({ value }: { value: string | null }) {
  const s = severityOf(value);
  // 9 Dec 2026 (Heeba): the reference's priority look (Design System › Alert Types & Priority):
  // tint fill, dot and text in the priority colour (alerts.fix.css, `.td-sev`).
  return s ? (
    <span className={`td-pill tone-${SEVERITY_TONE[s]} td-sev td-sev--${s.toLowerCase()}`}>
      <span className="td-sev__dot" aria-hidden="true" />
      {activeLanguage() === 'ar' ? tr(NS, `severity.${s}`) : SEVERITY_LABEL[s]}
    </span>
  ) : null;
}

/** Alerts' vehicle statuses → Grid View's (the Vehicle Info card reads Grid View's names). */
const GRID_STATUS: Record<string, GridStatus> = {
  moving: 'Running',
  stopped: 'Stopped',
  idle: 'Idle',
  overspeed: 'Overspeed',
  towed: 'Towed',
  offline: 'No Transmit',
  never: 'Yet to Transmit',
};
/** "Last report 3 min ago" (Grid View's wording, which the card shows as "Updated 3 min ago"). */
function lastReport(ms: number | null): string {
  if (ms == null) return '—';
  const min = Math.round((Date.now() - ms) / 6e4);
  if (min < 1) return 'Last report just now';
  if (min < 60) return `Last report ${min} min ago`;
  const h = Math.round(min / 60);
  return h < 48 ? `Last report ${h} h ago` : `Last report ${Math.round(h / 24)} d ago`;
}

/**
 * Vehicle Info on the Alerts page (23 Dec 2026, Heeba): Grid View's Vehicle Details popup card, the
 * same markup and look (`VehInfoCard`), every section (Trip summary, Operator info, Vehicle details)
 * closed at first. The vehicle's own picture, plate, model, type, odometer, operator (ID, contact),
 * live position and last report come from the page; the trip summary figures are the card's seeded
 * demo, as in Grid View (the page's "Demo data" label). Replaces the earlier picture + fields + speed
 * box layout (git history).
 */
export function VehicleInfo({
  alert,
  vehicle,
  position,
}: {
  alert: AlertRow;
  vehicle?: VehicleRow;
  position?: { lat: number; lng: number; ts: string } | null;
}) {
  const t = useT(NS);
  const at = position ? Date.parse(position.ts) : null;
  // 29 Dec 2026 (Heeba): the driver at the alert, not today's assigned operator. No sign-ins are recorded yet
  // (change request 036), so this reads Track History's demo sign-in log (the same rows Tracking shows for that
  // vehicle and day): the operator signed in when the alert was triggered, or nobody.
  const driverAt = useMemo(() => {
    const op = vehicle?.operator?.name?.trim();
    const t = Date.parse(alert.at);
    if (!vehicle || !op || !Number.isFinite(t)) return { name: null };
    const from = startOfDay(dayOf(new Date(t))).getTime();
    const s = demoOperatorLog(String(vehicle.id), op, from, from + 864e5).find(
      (r) => Date.parse(r.signIn) <= t && t < Date.parse(r.signOut),
    );
    if (!s) return { name: null, off: true };
    const hm = (iso: string) =>
      new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(iso));
    return { name: op, signedIn: `${hm(s.signIn)} – ${hm(s.signOut)}` };
  }, [vehicle, alert.at]);
  const v: PV = {
    id: vehicle?.id ?? alert.assetId,
    name: alert.plateNo,
    plate: vehicle?.plate ?? alert.plateNo,
    status: GRID_STATUS[vehicle?.status.id ?? 'never'] ?? 'Yet to Transmit',
    operator: vehicle?.operator?.name ?? NOT_ASSIGNED,
    speed: '—',
    odometer: kmText(vehicle?.odometer) ?? '—',
    location: '—',
    last: lastReport(at),
    alerts: 0,
    img: vehicle?.image ?? '',
    immob: false,
    ind: {},
    indColor: {},
    updatedAt: at,
    home: position ? [position.lat, position.lng] : undefined,
  };
  // the colour Grid View's Vehicle Details draws for the plate (Vehicle details › Colour, demo)
  const colour = ['White', 'Silver', 'Blue'][Math.floor(rng(v.plate + 'col')() * 3)]!;
  return (
    // 28 Dec 2026 (Heeba): the card takes the selected alert's colour (its tone), on the Alerts page only
    <section className={`ah-vi tone-${alertStyle(alert.type).tone}`} aria-label={t('info.vehicleInfo')}>
      <VehInfoCard
        key={v.id}
        v={v}
        c={v.home ?? null}
        colour={colour}
        defaultOpen={null}
        noLocation
        odoRight
        statusPill
        facts={{
          model: vehicle?.model,
          type: vehicleTypeLabel(vehicle?.type),
          operatorId: vehicle?.operator?.tagId,
          contact: vehicle?.operator?.contact,
          driverAt,
        }}
      />
    </section>
  );
}

const ALERT_ZOOM = 16;

function AlertMap({
  point,
  style,
  children,
  chip,
}: {
  point: AlertRow;
  style: AlertStyle;
  children: ReactNode;
  chip?: ReactNode;
}) {
  const t = useT(NS);
  const el = useRef<HTMLDivElement>(null);
  const { map, ready } = useLeaflet(el, 5);
  const marker = useRef<L.Marker | null>(null);
  const [pinBox, setPinBox] = useState<HTMLElement | null>(null);
  const { lat, lng } = point;
  useEffect(() => {
    const m = map.current;
    if (!ready || !m || lat == null || lng == null) return;
    if (marker.current) marker.current.setLatLng([lat, lng]);
    else {
      marker.current = L.marker([lat, lng], {
        icon: L.divIcon({ className: 'td-avd__pin-box', html: '', iconSize: [38, 38] }),
        keyboard: false,
      }).addTo(m);
      setPinBox(marker.current.getElement() ?? null);
    }
    m.setView([lat, lng], ALERT_ZOOM);
  }, [lat, lng, ready, map]);
  useEffect(
    () => () => {
      marker.current = null;
    },
    [],
  );
  const has = lat != null && lng != null;
  return (
    <div className="td-map td-avd__map">
      <div ref={el} className="td-avd__leaflet" />
      {pinBox &&
        createPortal(
          <span className={`td-marker td-avd__pin tone-${style.tone}`} tabIndex={0}>
            <Icon name={style.icon} size={15} />
            <span className="td-marker__tip">{children}</span>
          </span>,
          pinBox,
        )}
      <div className="td-map__zoom">
        <button type="button" aria-label={t('card.zoomIn')} onClick={() => map.current?.zoomIn()}>
          <Icon name="Plus" size={15} />
        </button>
        <button type="button" aria-label={t('card.zoomOut')} onClick={() => map.current?.zoomOut()}>
          <Icon name="Minus" size={15} />
        </button>
        <button
          type="button"
          aria-label={t('card.recenter')}
          disabled={!has}
          onClick={() => has && map.current?.setView([lat!, lng!], ALERT_ZOOM)}
        >
          <Icon name="LocateFixed" size={15} />
        </button>
        <LayersButton map={map} />
      </div>
      {/* the expand (open in Google Maps) button on the map's bottom-right, out of the left column, so the map can be
          shorter (24 Dec 2026, Heeba) */}
      {has && (
        <div className="td-map__zoom td-avd__expand">
          <button
            type="button"
            aria-label={t('card.google')}
            title={t('card.google')}
            onClick={() =>
              window.open(`https://www.google.com/maps?q=${lat},${lng}`, '_blank', 'noopener')
            }
          >
            <Icon name="Maximize2" size={15} />
          </button>
        </div>
      )}
      {chip}
      {!has && <p className="td-avd__nomap">{t('card.noPosition')}</p>}
    </div>
  );
}

/** The selected alert's icon, name, description and severity: the header of the right-hand panel that holds
 *  Vehicle Info and the alert handling (17 Dec 2026, Heeba). */
export function AlertHead({ alert }: { alert: AlertRow }) {
  const style = alertStyle(alert.type);
  const name = typeText(alert.type, alert.label);
  return (
    <header className={`td-avd__alert-head ah-panel__head tone-${style.tone}`}>
      <span className="td-badge td-badge--solid">
        <Icon name={style.icon} size={16} />
      </span>
      <div>
        {/* 23 Dec 2026, Heeba: the ticket link sits on the title's line, so the description gets the full width */}
        <div className="ah-head__title">
          <strong>{activeLanguage() === 'ar' ? name : headingCase(alert.label)}</strong>
          {/* 22 Dec 2026, Heeba ("use the space near the alert name"): only the ticket link, filled by
              AlertHandling through the slot; severity, status and level are not repeated here (the table row
              shows them) */}
          <span id="ah-head-ticket" className="ah-head__slot ah-head__side" />
        </div>
        <p>{aboutText(alert.type, style.about) || descText(alert.description) || formatStamp(alert.at)}</p>
      </div>
    </header>
  );
}

/** The selected alert's map. `inInfo`: only the map, placed inside Vehicle Info (17 Dec 2026, Heeba: no alert
 *  header, the map in the first section); otherwise the original card with its header. */
export function AlertCard({ alert, inInfo = false }: { alert: AlertRow; inInfo?: boolean }) {
  const t = useT(NS);
  const style = alertStyle(alert.type);
  const where = (alert.location && placeText(alert.location)) || coords(alert);
  const name = typeText(alert.type, alert.label);
  const map = (
    <AlertMap
      point={alert}
      style={style}
      chip={
        /* the place as a chip on the map (17 Dec 2026, Heeba: lower card); was a line under the map */
        <p className="td-avd__addr td-avd__addr--chip" title={where || undefined}>
          <Icon name="MapPin" size={14} />
          <span className="td-avd__chiptext">
            <b>{t('card.alertLocation')}</b>
            <span>{where || t('card.noLocation')}</span>
          </span>
        </p>
      }
    >
      <strong>{alert.plateNo}</strong>
      {name}
      {' · '}
      {formatStamp(alert.at)}
      {alert.speed != null ? ` · ${t('unit.kmh', { n: Math.round(alert.speed) })}` : ''}
    </AlertMap>
  );
  if (inInfo) return <div className={`td-avd__inmap tone-${style.tone}`}>{map}</div>;

  return (
    <section className={`td-card td-avd td-avd--alert tone-${style.tone}`}>
      <header className="td-avd__alert-head">
        <span className="td-badge td-badge--solid">
          <Icon name={style.icon} size={16} />
        </span>
        <div>
          <strong>{activeLanguage() === 'ar' ? name : headingCase(alert.label)}</strong>
          <p>{aboutText(alert.type, style.about) || descText(alert.description) || formatStamp(alert.at)}</p>
        </div>
        <SeverityPill value={alert.severity} />
      </header>
      {map}
    </section>
  );
}
