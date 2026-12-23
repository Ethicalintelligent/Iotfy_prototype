// Right column of the Alerts page: Vehicle Info + Operator Info card, and the selected alert with
// its map. Same markup as the original.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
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
import { activeLanguage, tr, useT } from '@iotify/ui';
import { statusLabel, vehicleTypeLabel } from '../shared/status';
import { NS, aboutText, descText, placeText, typeText } from './locales';
import { alertColors } from '../manage/alerts/colors';

/**
 * Jameel's bug sheet #76 / #78 (16 Dec 2026): an alert type that Manage › Alert Configuration sets up
 * takes that page's colour here too (name, icon, map pin), so Low Battery is the same orange on both
 * and Seatbelt has its own colour. Types Alert Configuration does not set up keep the page's tone.
 */
export function alertLook(type: string): { className: string; style?: CSSProperties } {
  const c = alertColors(type);
  if (!c) return { className: '' };
  return {
    className: 'has-cfg-tone',
    style: { '--tone': c[0], '--cfg-c1': c[0], '--cfg-c2': c[1] } as CSSProperties,
  };
}

/** UMAR sheet 09-12-26, #12: the geofence of a geofence entry / exit alert and its zone type. */
export interface AlertZone {
  name: string;
  /** Preferred, Restricted or General (gps.geofences.zone_type). */
  type: string;
}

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
  /** Bug #67 (Jameel, 12 Dec 2026): km driven on the alert's day up to the alert (demo). */
  dayKm?: number | null;
  /** The alert happened today (browser calendar), for the distance label. */
  isToday?: boolean;
  severity: string | null;
  /** IT-0085: the severity is Alert Configuration's default for the type (the vehicle has no rule). */
  severityDefault?: boolean;
  /** Geofence entry / exit alerts: the zone and its type (#12). */
  zone?: AlertZone | null;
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
  operator: { id?: string; name: string; tagId: string | null; contact: string | null } | null;
}

/** The alert name as the alert card's heading (Title Case; tables and filters use sentence case). */
const SMALL = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 'by', 'with', 'at', 'per']);
const headingCase = (s: string) =>
  s.replace(/[A-Za-z]+/g, (w, i: number) =>
    i > 0 && SMALL.has(w.toLowerCase()) ? w : w.charAt(0).toUpperCase() + w.slice(1),
  );

/** An alert's description as shown: the type's meaning (when it is that) or the demo text, in the language shown. */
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
      <dt>{tr(NS, 'info.fieldLabel', { label })}</dt>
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
  const t = useT(NS);
  return (
    <section className="td-card td-avd">
      <div className="td-avd__sec">
        <header className="td-avd__head">
          <span className="td-badge td-badge--sm tone-brand">
            <Icon name="Truck" size={13} />
          </span>
          <h2>{t('info.vehicleInfo')}</h2>
          {vehicle && (
            <span className="td-avd__now" title={t('info.currentStatus')}>
              <span className={`td-pill tone-${vehicle.status.tone} td-pill--solid`}>
                <i className="td-dot" />
                {statusLabel(vehicle.status.label)}
              </span>
            </span>
          )}
        </header>
        <div className="td-avd__vehicle">
          <span className="td-avd__media">{vehicle && <VehiclePicture src={vehicle.image} />}</span>
          <dl className="td-avd__fields">
            <Field label={t('info.plate')} strong>
              {alert.plateNo}
            </Field>
            <Field label={t('info.model')}>{vehicle?.model}</Field>
            <Field label={t('info.type')}>{vehicleTypeLabel(vehicle?.type)}</Field>
            <Field label={t('info.odometer')}>{kmText(vehicle?.odometer)}</Field>
          </dl>
          <dl
            className={`td-avd__speed tone-${vehicle?.status.tone || 'gray'}`}
            title={t('info.atAlert', { time: formatStamp(alert.at) })}
          >
            <div>
              <dt>{t('info.speed')}</dt>
              <dd>{alert.speed != null ? t('unit.kmh', { n: Math.round(alert.speed) }) : '—'}</dd>
            </div>
            <div>
              {/* Bug #67: that alert's day, up to the alert ("Today's distance" for today's alerts). */}
              <dt>{t(alert.isToday ? 'info.todayDistance' : 'info.dayDistance')}</dt>
              <dd>{alert.dayKm != null ? t('unit.km', { n: alert.dayKm.toLocaleString() }) : '—'}</dd>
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
          <h2>{t('info.operatorInfo')}</h2>
        </header>
        <dl className="td-avd__fields td-avd__fields--operator">
          <Field label={t('info.operatorName')}>{vehicle?.operator?.name}</Field>
          <Field label={t('info.id')}>{vehicle?.operator?.tagId}</Field>
          <Field label={t('info.contact')}>{vehicle?.operator?.contact}</Field>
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
          <span className={`td-marker td-avd__pin tone-${style.tone} ${alertLook(point.type).className}`} style={alertLook(point.type).style} tabIndex={0}>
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
        {has && (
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
        )}
      </div>
      {!has && <p className="td-avd__nomap">{t('card.noPosition')}</p>}
    </div>
  );
}

/** #12: Restricted red, Preferred green, General blue (the page's own tones). */
const ZONE_TONE: Record<string, string> = { Restricted: 'red', Preferred: 'green', General: 'blue' };

export function AlertCard({ alert }: { alert: AlertRow }) {
  const t = useT(NS);
  const style = alertStyle(alert.type);
  const where = (alert.location && placeText(alert.location)) || coords(alert);
  const name = typeText(alert.type, alert.label);
  return (
    <section className={`td-card td-avd td-avd--alert tone-${style.tone} ${alertLook(alert.type).className}`} style={alertLook(alert.type).style}>
      <header className="td-avd__alert-head">
        <span className="td-badge td-badge--solid">
          <Icon name={style.icon} size={16} />
        </span>
        <div>
          <strong>{activeLanguage() === 'ar' ? name : headingCase(alert.label)}</strong>
          <p>{aboutText(alert.type, style.about) || descText(alert.description) || formatStamp(alert.at)}</p>
          {alert.zone && (
            <p className="td-avd__zone">
              <span className={`td-pill tone-${ZONE_TONE[alert.zone.type] ?? 'blue'}`}>
                {t(`zone.${alert.zone.type}`)}
              </span>
              {alert.zone.name}
            </p>
          )}
        </div>
        <SeverityPill value={alert.severity} />
      </header>
      <AlertMap point={alert} style={style}>
        <strong>{alert.plateNo}</strong>
        {name}
        {' · '}
        {formatStamp(alert.at)}
        {alert.speed != null ? ` · ${t('unit.kmh', { n: Math.round(alert.speed) })}` : ''}
      </AlertMap>
      <p className="td-avd__addr">
        <Icon name="MapPin" size={15} />
        {where || t('card.noLocation')}
      </p>
    </section>
  );
}
