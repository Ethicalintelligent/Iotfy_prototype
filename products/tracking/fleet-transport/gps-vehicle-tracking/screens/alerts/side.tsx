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
import { activeLanguage, tr, useT } from '@iotify/ui';
import { statusKey, statusLabel, vehicleTypeLabel } from '../shared/status';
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
  operator: { name: string; tagId: string | null; contact: string | null } | null;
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

export function VehicleInfo({ alert, vehicle, children }: { alert: AlertRow; vehicle?: VehicleRow; children?: ReactNode }) {
  const t = useT(NS);
  return (
    <section className="td-card td-avd" aria-label={t('info.vehicleInfo')}>
      <div className="td-avd__sec">
        {/* no "Vehicle Info" heading; the status sits under the picture (18 Dec 2026, Heeba) */}
        <div className="td-avd__vehicle">
          <span className="td-avd__media td-avd__media--status">
            {vehicle && <VehiclePicture src={vehicle.image} />}
            {vehicle && (
              <span className="td-avd__now" title={`${statusLabel(vehicle.status.label)} · ${t('info.currentStatus')}`}>
                <span className={`td-pill tone-${vehicle.status.tone} td-pill--solid`}>
                  <i className="td-dot" />
                  {/* short form so it fits under the picture (18 Dec 2026, Heeba); full name in the tooltip */}
                  {statusKey(vehicle.status.label) === 'yetToTransmit' ? t('info.yttShort') : statusLabel(vehicle.status.label)}
                </span>
              </span>
            )}
          </span>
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
              <dt>{t('info.todayDistance')}</dt>
              <dd>—</dd>
            </div>
          </dl>
        </div>
        {/* Operator on one line inside Vehicle Info (17 Dec 2026, Heeba: lower card); only the values it has */}
        {/* operator in two lines with their keys; a missing value stays empty (18 Dec 2026, Heeba) */}
        <div className="td-avd__opline td-avd__opline--two" title={t('info.operatorInfo')}>
          <span
            className="td-mask-icon"
            aria-hidden="true"
            style={{ ['--mask' as string]: `url(${operatorIcon})` }}
          />
          <dl className="td-avd__opgrid">
            <div className="td-avd__opwide">
              <dt>{t('info.operatorName')}:</dt>
              <dd className="is-strong">{vehicle?.operator?.name ?? ''}</dd>
            </div>
            <div>
              <dt>{t('info.id')}:</dt>
              <dd>{vehicle?.operator?.tagId ?? ''}</dd>
            </div>
            <div>
              <dt>{t('info.contact')}:</dt>
              <dd dir="ltr">{vehicle?.operator?.contact ?? ''}</dd>
            </div>
          </dl>
        </div>
        {children}
      </div>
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
        <strong>{activeLanguage() === 'ar' ? name : headingCase(alert.label)}</strong>
        <p>{aboutText(alert.type, style.about) || descText(alert.description) || formatStamp(alert.at)}</p>
      </div>
      {/* 22 Dec 2026, Heeba ("use the space near the alert name"): only the ticket link, filled by AlertHandling
          through the slot; severity, status and level are not repeated here (the table row shows them) */}
      <span id="ah-head-ticket" className="ah-head__slot ah-head__side" />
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
