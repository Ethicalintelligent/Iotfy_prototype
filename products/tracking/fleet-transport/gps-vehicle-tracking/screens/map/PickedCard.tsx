// Bug sheet 4 Dec 2026, #19 (Map View: clicking a vehicle showed no details; the developer chose a small card on the
// map, 5 Dec 2026): under the selected vehicle's chip, its address, ignition, odometer, last update and driver with a
// phone button. Its Track History, Live Track and Details buttons (Grid View's popups) were removed on 11 Dec 2026, the
// developer's request. Built only from the page's own classes (td-pill, td-icon-btn) and its design variables
// (map.fix.css).
import type { ReactNode } from 'react';
import { Icon } from '../smart-track/kit';
import { updatedText } from '../central/analysis';
import { CallButton, type Driver, type Row } from './Nearby';
import type { fuelTile } from './fuel';
import type { tempLine } from './temp';
import { useT } from '@iotify/ui';
import { statusLabel } from '../shared/status';
import { NS, word } from './locales';

type FuelTile = ReturnType<typeof fuelTile>;

/** What the card shows for the selected vehicle. */
export interface PickedInfo {
  plate?: string;
  /** P-0079: the Tag ID of the operator assigned to the vehicle (shown after the plate) */
  tag?: string;
  address: string;
  /** shown on hover over the address (the coordinates) */
  addressTitle?: string;
  ignition: string;
  odometer: string;
  driver: Driver;
  /** Fuel design (8 Dec 2026): the Vehicle Telemetry Card's Fuel tile (map/fuel.ts fuelTile; demo). */
  fuel?: FuelTile;
  /** Temperature Monitoring (16 Dec 2026): reading, state, profile range, humidity and reefer (map/temp.ts; demo). */
  temp?: ReturnType<typeof tempLine>;
}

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
  onClose,
}: {
  row: Row;
  info: PickedInfo;
  /** IT-0083: the × in the header hides the card; the vehicle stays picked (its chip keeps its own × to unpick). */
  onClose?: () => void;
}) {
  const t = useT(NS);
  const p = row.position;
  const at = p ? Date.parse(p.ts) : NaN;
  // P-0079: "plate · Tag ID", only the plate without a Tag ID; never the call sign
  const plate = info.plate || row.name;
  const name = info.tag ? `${plate} · ${info.tag}` : plate;
  return (
    <section className="vh-mapview__picked" aria-label={t('picked.region', { name })}>
      <div className="vh-mapview__pickedhead">
        <b title={name}>
          {info.tag ? (
            <>
              {plate} <span>· {info.tag}</span>
            </>
          ) : (
            plate
          )}
        </b>
        <span className={`td-pill tone-${row.status.tone}`}>
          <i className="td-dot" />
          {statusLabel(row.status.label)}
        </span>
        {onClose && (
          <button
            type="button"
            className="td-trk__chipbtn"
            onClick={onClose}
            aria-label={t('picked.closeLabel', { name })}
            title={t('picked.close')}
          >
            <Icon name="X" size={13} />
          </button>
        )}
      </div>
      <div className="vh-mapview__pickedbody">
        <Line icon="MapPin" label={t('picked.address')} value={info.address} title={info.addressTitle} />
        <Line icon="KeyRound" label={t('picked.ignition')} value={word(info.ignition)} />
        <Line icon="Gauge" label={t('picked.odometer')} value={info.odometer} />
        {info.fuel && (
          <div className="vh-mapview__pickedfuel" title={info.fuel.title}>
            <div className="vh-mapview__pickedline">
              <Icon name="FuelPump" size={14} />
              <span>{t('picked.fuel')}</span>
              <b style={{ color: info.fuel.color }}>{info.fuel.text}</b>
              {info.fuel.used && <small>{info.fuel.used}</small>}
            </div>
            <i className="vh-mapview__fuelbar" aria-hidden="true">
              <i style={{ width: `${info.fuel.w}%`, background: info.fuel.color }} />
            </i>
          </div>
        )}
        {info.temp && (
          <div className="vh-mapview__pickedtemp" title={info.temp.title}>
            <div className="vh-mapview__pickedline">
              <Icon name="Thermometer" size={14} />
              <span>{t('picked.temp')}</span>
              <b style={{ color: info.temp.color }}>{info.temp.text}</b>
              <small style={{ color: info.temp.color }}>{info.temp.state}</small>
            </div>
            <small className="vh-mapview__pickedsub">{info.temp.sub}</small>
          </div>
        )}
        <Line
          icon="Clock"
          label={t('picked.lastUpdate')}
          value={Number.isFinite(at) ? updatedText(at) : t('picked.noReport')}
        />
        <Line
          icon="UserRound"
          label={t('picked.driver')}
          value={info.driver.name ?? t('picked.notAssigned')}
          title={info.driver.phone ? `${info.driver.name} · ${info.driver.phone}` : undefined}
          extra={<CallButton {...info.driver} />}
        />
      </div>
    </section>
  );
}
