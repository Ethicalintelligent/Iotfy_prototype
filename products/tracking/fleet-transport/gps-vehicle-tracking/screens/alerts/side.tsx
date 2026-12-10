// Right column of the Alerts page: Vehicle Info + Operator Info card, and the selected alert with
// its map. Same markup as the original.
import { useEffect, useRef, useState, type ReactNode } from 'react';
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
import { formatStamp } from './time';
import operatorIcon from './operator-icon.png';

export interface AlertRow {
  id: string;
  at: string;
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
  operator: { name: string; tagId: string | null; contact: string | null } | null;
}

/** The alert name as the alert card's heading (Title Case; tables and filters use sentence case). */
const SMALL = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 'by', 'with', 'at', 'per']);
const headingCase = (s: string) =>
  s.replace(/[A-Za-z]+/g, (w, i: number) =>
    i > 0 && SMALL.has(w.toLowerCase()) ? w : w.charAt(0).toUpperCase() + w.slice(1),
  );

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
      {SEVERITY_LABEL[s]}
    </span>
  ) : null;
}

function Field({
  label,
  strong,
  children,
}: {
  label: string;
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <dt>{label}:</dt>
      <dd className={strong ? 'is-strong' : ''}>{children ?? '—'}</dd>
    </div>
  );
}

/** The vehicle picture, or the truck outline when there is none or it fails to load. */
function VehiclePicture({ src }: { src?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src)
    return (
      <span className="td-vthumb" style={{ width: 58 * 1.4, height: 58 }}>
        <Icon name="Truck" size={58 * 0.62} strokeWidth={1.6} />
      </span>
    );
  return (
    <img
      className="td-img td-entity-media"
      src={src}
      alt=""
      width={101}
      height={72}
      decoding="async"
      onError={() => setFailed(src)}
    />
  );
}

export function VehicleInfo({ alert, vehicle }: { alert: AlertRow; vehicle?: VehicleRow }) {
  return (
    <section className="td-card td-avd">
      <div className="td-avd__sec">
        <header className="td-avd__head">
          <span className="td-badge td-badge--sm tone-brand">
            <Icon name="Truck" size={13} />
          </span>
          <h2>Vehicle Info</h2>
          {vehicle && (
            <span className="td-avd__now" title="Current status (not recorded at alert time)">
              <span className={`td-pill tone-${vehicle.status.tone} td-pill--solid`}>
                <i className="td-dot" />
                {vehicle.status.label}
              </span>
            </span>
          )}
        </header>
        <div className="td-avd__vehicle">
          <span className="td-avd__media">{vehicle && <VehiclePicture src={vehicle.image} />}</span>
          <dl className="td-avd__fields">
            <Field label="Plate number" strong>
              {alert.plateNo}
            </Field>
            <Field label="Vehicle model">{vehicle?.model}</Field>
            <Field label="Vehicle type">{vehicle?.type}</Field>
            <Field label="Total odometer">{vehicle?.odometer}</Field>
          </dl>
          <dl
            className={`td-avd__speed tone-${vehicle?.status.tone || 'gray'}`}
            title={`At alert time · ${formatStamp(alert.at)}`}
          >
            <div>
              <dt>Speed</dt>
              <dd>{alert.speed != null ? `${Math.round(alert.speed)} km/h` : '—'}</dd>
            </div>
            <div>
              <dt>Today's distance</dt>
              <dd>—</dd>
            </div>
          </dl>
        </div>
      </div>
      <div className="td-avd__sec">
        <header className="td-avd__head">
          <span className="td-badge td-badge--sm tone-brand">
            <span
              className="td-mask-icon"
              aria-hidden="true"
              style={{ ['--mask' as string]: `url(${operatorIcon})` }}
            />
          </span>
          <h2>Operator Info</h2>
        </header>
        <dl className="td-avd__fields td-avd__fields--operator">
          <Field label="Operator name">{vehicle?.operator?.name}</Field>
          <Field label="ID">{vehicle?.operator?.tagId}</Field>
          <Field label="Contact number">{vehicle?.operator?.contact}</Field>
        </dl>
      </div>
    </section>
  );
}

const ALERT_ZOOM = 16;

function AlertMap({
  point,
  style,
  children,
}: {
  point: AlertRow;
  style: AlertStyle;
  children: ReactNode;
}) {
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
        <button type="button" aria-label="Zoom in" onClick={() => map.current?.zoomIn()}>
          <Icon name="Plus" size={15} />
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => map.current?.zoomOut()}>
          <Icon name="Minus" size={15} />
        </button>
        <button
          type="button"
          aria-label="Recenter on the alert"
          disabled={!has}
          onClick={() => has && map.current?.setView([lat!, lng!], ALERT_ZOOM)}
        >
          <Icon name="LocateFixed" size={15} />
        </button>
        <LayersButton map={map} />
        {has && (
          <button
            type="button"
            aria-label="Open in Google Maps"
            title="Open in Google Maps"
            onClick={() =>
              window.open(`https://www.google.com/maps?q=${lat},${lng}`, '_blank', 'noopener')
            }
          >
            <Icon name="Maximize2" size={15} />
          </button>
        )}
      </div>
      {!has && <p className="td-avd__nomap">No position was reported for this alert.</p>}
    </div>
  );
}

export function AlertCard({ alert }: { alert: AlertRow }) {
  const style = alertStyle(alert.type);
  const where = alert.location || coords(alert);
  return (
    <section className={`td-card td-avd td-avd--alert tone-${style.tone}`}>
      <header className="td-avd__alert-head">
        <span className="td-badge td-badge--solid">
          <Icon name={style.icon} size={16} />
        </span>
        <div>
          <strong>{headingCase(alert.label)}</strong>
          <p>{style.about || alert.description || formatStamp(alert.at)}</p>
        </div>
        <SeverityPill value={alert.severity} />
      </header>
      <AlertMap point={alert} style={style}>
        <strong>{alert.plateNo}</strong>
        {alert.label}
        {' · '}
        {formatStamp(alert.at)}
        {alert.speed != null ? ` · ${Math.round(alert.speed)} km/h` : ''}
      </AlertMap>
      <p className="td-avd__addr">
        <Icon name="MapPin" size={15} />
        {where || 'Location not reported'}
      </p>
    </section>
  );
}
