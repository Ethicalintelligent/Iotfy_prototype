// Bug sheet 4 Dec 2026, #19 (Map View: clicking a vehicle showed no details; the developer chose a small card on the
// map, 5 Dec 2026): under the selected vehicle's chip, its address, ignition, odometer, last update and driver with a
// phone button, and buttons that open Grid View's own popups (Track History, Live Monitor, Vehicle details) on this
// page. Built only from the page's own classes (td-pill, td-btn, td-icon-btn) and its design variables (map.fix.css).
import type { ReactNode } from 'react';
import { Icon } from '../smart-track/kit';
import type { GridVehicle, Status as GridStatus } from '../grid/model';
import type { PopupKind } from '../grid/popups/Frame';
import { zoned } from '../shared/time';
import { updatedText } from '../central/analysis';
import { CallButton, type Driver, type Row } from './Nearby';
import type { StatusId } from './model';
import type { fuelTile } from './fuel';

type FuelTile = ReturnType<typeof fuelTile>;

/** What the card shows for the selected vehicle. */
export interface PickedInfo {
  plate?: string;
  address: string;
  /** shown on hover over the address (the coordinates) */
  addressTitle?: string;
  ignition: string;
  odometer: string;
  driver: Driver;
  /** Fuel design (8 Dec 2026): the Vehicle Telemetry Card's Fuel tile (map/fuel.ts fuelTile; demo). */
  fuel?: FuelTile;
}

const ACTIONS: { kind: PopupKind; label: string; icon: string }[] = [
  { kind: 'history', label: 'Track History', icon: 'Route' },
  { kind: 'live', label: 'Live Track', icon: 'Navigation' },
  { kind: 'details', label: 'Details', icon: 'Info' },
];

function Line({
  icon,
  label,
  value,
  title,
  extra,
}: {
  icon: string;
  label: string;
  value: string;
  title?: string;
  extra?: ReactNode;
}) {
  return (
    <div className="vh-mapview__pickedline">
      <Icon name={icon} size={14} />
      <span>{label}</span>
      <b title={title ?? value}>{value}</b>
      {extra}
    </div>
  );
}

export function PickedCard({
  row,
  info,
  onOpen,
  onClose,
}: {
  row: Row;
  info: PickedInfo;
  onOpen: (kind: PopupKind) => void;
  /** IT-0083: the × in the header hides the card; the vehicle stays picked (its chip keeps its own × to unpick). */
  onClose?: () => void;
}) {
  const p = row.position;
  const at = p ? Date.parse(p.ts) : NaN;
  const name = info.plate ? `${info.plate} · ${row.name}` : row.name;
  return (
    <section className="vh-mapview__picked" aria-label={`Details of ${name}`}>
      <div className="vh-mapview__pickedhead">
        <b title={name}>
          {info.plate ? (
            <>
              {info.plate} <span>· {row.name}</span>
            </>
          ) : (
            row.name
          )}
        </b>
        <span className={`td-pill tone-${row.status.tone}`}>
          <i className="td-dot" />
          {row.status.label}
        </span>
        {onClose && (
          <button
            type="button"
            className="td-trk__chipbtn"
            onClick={onClose}
            aria-label={`Close the details of ${name}`}
            title="Close"
          >
            <Icon name="X" size={13} />
          </button>
        )}
      </div>
      <div className="vh-mapview__pickedbody">
        <Line icon="MapPin" label="Address" value={info.address} title={info.addressTitle} />
        <Line icon="KeyRound" label="Ignition" value={info.ignition} />
        <Line icon="Gauge" label="Odometer" value={info.odometer} />
        {info.fuel && (
          <div className="vh-mapview__pickedfuel" title={info.fuel.title}>
            <div className="vh-mapview__pickedline">
              <Icon name="FuelPump" size={14} />
              <span>Fuel</span>
              <b style={{ color: info.fuel.color }}>{info.fuel.text}</b>
              {info.fuel.used && <small>{info.fuel.used}</small>}
            </div>
            <i className="vh-mapview__fuelbar" aria-hidden="true">
              <i style={{ width: `${info.fuel.w}%`, background: info.fuel.color }} />
            </i>
          </div>
        )}
        <Line
          icon="Clock"
          label="Last update"
          value={Number.isFinite(at) ? updatedText(at) : 'No report yet'}
        />
        <Line
          icon="UserRound"
          label="Driver"
          value={info.driver.name ?? 'Not Assigned'}
          title={info.driver.phone ? `${info.driver.name} · ${info.driver.phone}` : undefined}
          extra={<CallButton {...info.driver} />}
        />
      </div>
      <div className="vh-mapview__pickedbtns">
        {ACTIONS.map((a) => (
          <button
            key={a.kind}
            type="button"
            className="td-btn td-btn--ghost"
            title={`${a.label} of ${name}`}
            onClick={() => onOpen(a.kind)}
          >
            <Icon name={a.icon} size={14} />
            {a.label}
          </button>
        ))}
      </div>
    </section>
  );
}

const GRID_STATUS: Record<StatusId, GridStatus> = {
  moving: 'Running',
  stopped: 'Stopped',
  idle: 'Idle',
  overspeed: 'Overspeed',
  towed: 'Towed',
  offline: 'No Transmit',
  never: 'Yet to Transmit',
};
// Grid View's own date text for a record (grid/demo.ts DATE_FORMAT), in company time.
const GRID_DATE = zoned('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

function ago(ms: number) {
  const min = Math.round((Date.now() - ms) / 6e4);
  if (min < 1) return 'Last report just now';
  if (min < 60) return `Last report ${min} min ago`;
  const h = Math.round(min / 60);
  return h < 48 ? `Last report ${h} h ago` : `Last report ${Math.round(h / 24)} days ago`;
}

/**
 * Grid View's record of a Map View vehicle with Map View's live position, status, speed, ignition and last update, so
 * its popups show the vehicle where Map View's pin is and in the same state (as Centralized Tracking's gridPopup.tsx).
 */
export function withMapLive(rec: GridVehicle, r: Row): GridVehicle {
  const p = r.position;
  const ts = p ? Date.parse(p.ts) : null;
  return {
    ...rec,
    status: GRID_STATUS[r.status.id],
    speed: p ? `${Math.round(p.speed ?? 0)} km/h` : '—',
    engine: p?.ignition == null ? rec.engine : p.ignition ? 'On' : 'Off',
    updated: ts == null ? '—' : GRID_DATE.format(ts),
    lastReport: ts == null ? 'No report yet' : ago(ts),
    updatedAt: ts,
    home: p ? [p.lat, p.lng] : undefined,
  };
}
