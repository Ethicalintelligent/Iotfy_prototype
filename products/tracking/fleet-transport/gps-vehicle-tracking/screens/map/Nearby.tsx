// IT-0036. The selected vehicle's chip on the map and its "Nearby Vehicles" dialog (original
// markup and texts).
import { useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon, Modal, usePortalRoot } from '../smart-track/kit';
import { PinMap, type Pin } from './LiveMap';
import { VehicleMarkerView } from './leaflet';
import { NEARBY_START, NEARBY_STEPS, nearbyDistance } from '../shared/nearby';
import { MARKER_STATUS, ago, coords, distance, type Status, type Position } from './model';
import { tr, useT } from '@iotify/ui';
import { statusLabel } from '../shared/status';
import { NS } from './locales';

/** A vehicle on the page: its position (if any) and current status. */
export interface Row {
  id: string;
  name: string;
  position: Position | null;
  status: Status;
}

export interface Driver {
  name?: string;
  id?: string;
  phone?: string;
}

/** What the dialog needs to know about vehicles. */
export interface NearbyKind {
  /** P-0045: the assigned operator's Tag ID (the row name is the plate); undefined when none */
  code: (r: Row) => string | undefined;
  driverOf: (id: string) => Driver;
  marker: (id: string) => { plate: string; img?: string };
  /** List picture: the vehicle's own category image, else the guessed one (`fallback`). */
  media: (id: string, size: number) => ReactNode;
}


// Radius steps, start and distance text shared with Grid View's Nearby popup (bug sheet 4 Dec 2026, #45).
const kmText = nearbyDistance;
const LAST_STEP = NEARBY_STEPS.length - 1;

export const driverText = (d: Driver) =>
  d.name ? tr(NS, 'nearby.driverId', { name: d.name, id: d.id || '—' }) : tr(NS, 'nearby.notAssigned');
/** A speed with its unit ("42 km/h"). */
const kmh = (n: number) => tr(NS, 'unit.kmh', { n });

function Pill({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className={`td-pill tone-${tone}`}>
      <i className="td-dot" />
      {children}
    </span>
  );
}

/** The line under a vehicle's name (plate · speed · last update): wraps (map.fix.css) and shows in full on hover. */
function SubLine({ parts }: { parts: (string | null | false | undefined)[] }) {
  const text = parts.filter(Boolean).join(' · ');
  return <small title={text}>{text}</small>;
}

export function CallButton({ name, phone }: Driver) {
  return phone ? (
    <a
      className="td-icon-btn td-icon-btn--sm td-nb__call"
      href={`tel:${phone.replace(/[^\d+]/g, '')}`}
      title={tr(NS, 'nearby.callTitle', { name: name ?? tr(NS, 'nearby.operator'), phone })}
      aria-label={tr(NS, 'nearby.callLabel', { name: name ?? tr(NS, 'nearby.operator') })}
    >
      <Icon name="Phone" size={14} />
    </a>
  ) : (
    <button
      type="button"
      className="td-icon-btn td-icon-btn--sm td-nb__call"
      disabled
      title={name ? tr(NS, 'nearby.noNumber', { name }) : tr(NS, 'nearby.noOperator')}
      aria-label={tr(NS, 'nearby.callOff')}
    >
      <Icon name="Phone" size={14} />
    </button>
  );
}

/** The chip top right of the map for the selected vehicle, with its Nearby button and × (unselect). */
export function NearbyChip({
  kind,
  row,
  rows,
  now,
  onClear,
}: {
  kind: NearbyKind;
  row: Row;
  rows: Row[];
  now: number;
  onClear?: () => void;
}) {
  const t = useT(NS);
  const [open, setOpen] = useState(false);
  const portal = usePortalRoot();
  const name = row.name; // P-0045: the plate
  const status = statusLabel(row.status.label);
  return (
    <>
      <div
        className="td-trk__chip vh-mapview__nearby"
        title={t('nearby.selectedTitle', { name, status })}
      >
        <span>{name}</span>
        {/* IT-0041 (bug sheet 23-11-2026, Map View #1): the selected vehicle's current status. */}
        <span className={`td-pill tone-${row.status.tone}`}>
          <i className="td-dot" />
          {status}
        </span>
        <button
          type="button"
          className="td-link"
          onClick={() => setOpen(true)}
          title={t('nearby.nearTitle', { name })}
        >
          <Icon name="Radar" size={14} />
          {t('nearby.nearby')}
        </button>
        {onClear && (
          <button
            type="button"
            className="td-trk__chipbtn"
            onClick={onClear}
            aria-label={t('nearby.unselectLabel', { name })}
            title={t('nearby.unselectTitle')}
          >
            <Icon name="X" size={13} />
          </button>
        )}
      </div>
      {open &&
        portal &&
        createPortal(
          <NearbyDialog
            kind={kind}
            row={row}
            rows={rows}
            now={now}
            onClose={() => setOpen(false)}
          />,
          portal,
        )}
    </>
  );
}

function circle([lat, lng]: [number, number], km: number, steps = 72): [number, number][] {
  const dLat = km / 110.574;
  const dLng = km / (111.32 * Math.cos((lat * Math.PI) / 180));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * 2 * Math.PI;
    return [lat + dLat * Math.sin(a), lng + dLng * Math.cos(a)];
  });
}

export function NearbyDialog({
  kind,
  row,
  rows,
  now,
  onClose,
}: {
  kind: NearbyKind;
  row: Row;
  rows: Row[];
  now: number;
  onClose: () => void;
}) {
  const t = useT(NS);
  const [step, setStep] = useState(NEARBY_START);
  const range = NEARBY_STEPS[step]!;
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const tag = kind.code(row); // P-0045: plate (row name) first, the operator's Tag ID after it
  const title = t('nearby.title', { name: `${row.name}${tag ? ` (${tag})` : ''}` });
  const p = row.position;
  const at = useMemo<[number, number] | null>(() => (p ? [p.lat, p.lng] : null), [p]);

  const near = useMemo(() => {
    if (!at) return [];
    const out: { row: Row; at: [number, number]; km: number }[] = [];
    for (const r of rows) {
      if (r.id === row.id || !r.position) continue;
      const pos: [number, number] = [r.position.lat, r.position.lng];
      const km = distance(at, pos) / 1000;
      if (km <= range) out.push({ row: r, at: pos, km });
    }
    return out.sort((a, b) => a.km - b.km);
  }, [rows, row.id, at, range]);
  const ring = useMemo(() => (at ? circle(at, range) : []), [at, range]);
  const lines = useMemo(() => [{ id: 'range', className: 'is-faded', points: ring }], [ring]);

  const pins = useMemo<Pin[]>(() => {
    if (!at) return [];
    const marker = (r: Row) => {
      const m = kind.marker(r.id);
      return (
        <VehicleMarkerView
          plate={m.plate}
          status={MARKER_STATUS[r.status.id]}
          speed={Math.round(r.position?.speed ?? 0)}
          img={m.img}
        />
      );
    };
    return [
      ...near.map(({ row: r, at: pos, km }) => ({
        id: r.id,
        at: pos,
        top: hovered === r.id,
        className: `td-marker--vehicle tone-${r.status.tone} ${picked === r.id ? 'is-picked' : ''} ${hovered === r.id ? 'is-hovered' : ''}`,
        onClick: () => setPicked(r.id),
        children: (
          <>
            {marker(r)}
            <span className="td-marker__tip">
              <strong>{r.name}</strong>
              {t('nearby.away', { status: statusLabel(r.status.label), d: kmText(km) })}
            </span>
          </>
        ),
      })),
      {
        id: `self-${row.id}`,
        at,
        top: true,
        className: `td-marker--vehicle tone-${row.status.tone}`,
        children: (
          <>
            {marker(row)}
            <span className="td-marker__tip">
              <strong>{row.name}</strong>
              {statusLabel(row.status.label)} · <bdi>{coords(at[0], at[1])}</bdi>
            </span>
          </>
        ),
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, near, row, picked, hovered, kind]);

  if (!at)
    return (
      <Modal title={title} onClose={onClose}>
        <div className="gp-empty">
          <span className="td-badge td-badge--lg tone-gray">
            <Icon name="MapPinOff" size={20} />
          </span>
          <strong>{t('nearby.noLocation')}</strong>
          <p>{t('nearby.noLocationText', { name: row.name })}</p>
        </div>
      </Modal>
    );

  const self = kind.driverOf(row.id);
  const speed = Math.round(p?.speed ?? 0);
  return (
    <Modal title={title} onClose={onClose} width={1120}>
      <div className="td-nb">
        <PinMap
          className="td-nb__map"
          pins={pins}
          lines={lines}
          fit={ring}
          fitKey={`${row.id}-${range}`}
          maxFitZoom={16}
          overlay={
            <div className="td-nb__range">
              <label htmlFor={`td-nb-${row.id}`} className="td-nb__range-label">
                {t('nearby.range')}
              </label>
              <div className="td-nb__slider">
                <span className="td-nb__value">{t('unit.km', { n: range })}</span>
                {/* Fixed steps, applied at once (no Show button), as Grid View's popup. */}
                <input
                  id={`td-nb-${row.id}`}
                  type="range"
                  className="td-range"
                  min={0}
                  max={LAST_STEP}
                  step={1}
                  value={step}
                  aria-valuetext={t('unit.km', { n: range })}
                  style={{ ['--pct' as string]: `${(step / LAST_STEP) * 100}%` }}
                  onChange={(e) => {
                    setStep(Number(e.target.value));
                    setPicked(null);
                  }}
                />
                <span className="td-nb__ends" aria-hidden="true">
                  {NEARBY_STEPS.map((km) => (
                    <span key={km}>{km}</span>
                  ))}
                </span>
              </div>
            </div>
          }
        />
        <section className="td-nb__list" aria-label={t('nearby.list')}>
          <div
            className={`td-nb__self tone-${row.status.tone}`}
            role="group"
            aria-label={t('nearby.selected')}
          >
            <small className="td-nb__self-label">{t('nearby.selected')}</small>
            <div className="td-nb__self-main">
              {kind.media(row.id, 34)}
              <span className="td-nb__who">
                <strong title={row.name}>{row.name}</strong>
                <SubLine parts={[tag || '—', kmh(speed), p && ago(p.ts, now)]} />
                <small title={driverText(self)}>
                  <Icon name="UserRound" size={11} /> {driverText(self)}
                </small>
              </span>
              <span className="td-nb__meta">
                <Pill tone={row.status.tone}>{statusLabel(row.status.label)}</Pill>
                <CallButton {...self} />
              </span>
            </div>
          </div>
          <header className="td-nb__head">
            <strong>
              {near.length === 1 ? t('nearby.countOne', { n: 1 }) : t('nearby.countMany', { n: near.length })}
            </strong>
            <small>
              {t('nearby.within', { km: range, name: row.name })}
            </small>
          </header>
          {near.length ? (
            <ul className="td-nb__rows">
              {near.map(({ row: r, km }) => (
                <li
                  key={r.id}
                  className="td-nb__item"
                  onMouseEnter={() => setHovered(r.id)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(r.id)}
                  onBlur={() => setHovered(null)}
                >
                  <button
                    type="button"
                    className={`td-nb__row ${picked === r.id ? 'is-picked' : ''}`}
                    onClick={() => setPicked(r.id)}
                    aria-pressed={picked === r.id}
                  >
                    {kind.media(r.id, 28)}
                    <span className="td-nb__who">
                      <strong title={r.name}>{r.name}</strong>
                      <SubLine
                        parts={[
                          kind.code(r) || '—',
                          kmh(r.position ? Math.round(r.position.speed ?? 0) : 0),
                          r.position && ago(r.position.ts, now),
                        ]}
                      />
                    </span>
                    <span className="td-nb__meta">
                      <span className="td-nb__km">{kmText(km)}</span>
                      <Pill tone={r.status.tone}>{statusLabel(r.status.label)}</Pill>
                    </span>
                  </button>
                  <CallButton {...kind.driverOf(r.id)} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="gp-empty">
              <span className="td-badge td-badge--lg tone-gray">
                <Icon name="Radar" size={20} />
              </span>
              <strong>{t('nearby.none')}</strong>
              <p>{t('nearby.noneText', { km: range })}</p>
            </div>
          )}
        </section>
      </div>
    </Modal>
  );
}
