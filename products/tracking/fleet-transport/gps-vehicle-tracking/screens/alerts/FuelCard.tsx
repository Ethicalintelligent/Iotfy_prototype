// "Fuel at this alert": the fuel design's card in the Alerts page's right column, shown for a fuel
// alert between Vehicle Info and the alert's map. Figures come from the shared demo fuel data
// (labelled on the page); the price is the vehicle's own Cost/Liter or its region's demo price.
import { useState } from 'react';
import { Icon } from '../smart-track/kit';
import { FuelPriceDialog, type PriceVehicle } from '../shared/FuelPriceDialog';
import { fuelCost, SAR, useFuelRates } from '../shared/fuel';
import { FUEL_LOSS, FUEL_VALUED, type FuelAlert } from './fuel';
import type { AlertRow } from './side';

/** The design's colour per fuel alert (ALERT_META), for the chart's alert line and fill. */
export const FUEL_HUE: Record<string, string> = {
  FUEL_FILLING: '#0B9467',
  FUEL_THEFT: '#9F1239',
  FUEL_LEAKAGE: '#BE185D',
  FUEL_DRAIN: '#B45309',
  FUEL_MIN_THRESHOLD: '#E8590C',
  FUEL_MAX_THRESHOLD: '#0E7490',
  FUEL_SENSOR_OFFLINE: '#6B7280',
};
const RED = '#C21416';

/** "−38 L", "+135 L" or "—", and its colour (the design's Litres column). */
export function fuelLitres(type: string, f: FuelAlert) {
  if (f.litres == null) return { text: '—', color: '#0B1B2B' };
  const loss = FUEL_LOSS.has(type);
  const gain = type === 'FUEL_FILLING';
  return {
    text: `${loss ? '−' : gain ? '+' : ''}${f.litres} L`,
    color: loss ? RED : gain ? '#0B7A55' : '#0B1B2B',
  };
}
/** "44% → 22%", "9%" or "—" (the design's Level Before → After). */
export const fuelLevels = (f: FuelAlert) =>
  f.before == null ? '—' : f.before === f.after ? `${f.after}%` : `${f.before}% → ${f.after}%`;

/** The tank level today with the threshold band and a line at the alert (the design's fuelEventSvg). */
function FuelChart({ alert }: { alert: AlertRow & { fuel: FuelAlert } }) {
  const f = alert.fuel.record;
  const s = f.series;
  const n = s.length;
  const W = 400;
  const H = 120;
  const X = (t: number) => 6 + (t / (n - 1)) * (W - 12);
  const Y = (p: number) => 6 + ((100 - p) / 100) * (H - 12);
  const pts = s.map((p, t) => `${X(t).toFixed(1)},${Y(p).toFixed(1)}`).join(' ');
  const hue = FUEL_HUE[alert.type] ?? '#0B9467';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" preserveAspectRatio="none">
      {[25, 50, 75].map((p) => (
        <line key={p} x1="0" x2={W} y1={Y(p)} y2={Y(p)} stroke="#EEF0F3" vectorEffect="non-scaling-stroke" />
      ))}
      <rect x="0" y={Y(f.threshold)} width={W} height={H - Y(f.threshold)} fill="#FDECEC" opacity=".6" />
      <line
        x1="0"
        x2={W}
        y1={Y(f.threshold)}
        y2={Y(f.threshold)}
        stroke="#E1181B"
        strokeDasharray="5 4"
        vectorEffect="non-scaling-stroke"
      />
      <polygon points={`${X(0)},${H} ${pts} ${X(n - 1)},${H}`} fill={hue} opacity=".08" />
      <polyline
        points={pts}
        fill="none"
        stroke="#0B1B2B"
        strokeWidth="2"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1={X(alert.fuel.t)}
        x2={X(alert.fuel.t)}
        y1="0"
        y2={H}
        stroke={hue}
        strokeWidth="2"
        strokeDasharray="4 3"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function FuelCard({
  alert,
  vehicles,
  onSaveOwn,
}: {
  alert: AlertRow & { fuel: FuelAlert };
  /** The fuel vehicles, for the price pop-up's Vehicles column. */
  vehicles: PriceVehicle[];
  onSaveOwn: (vehicleId: string, rate: number | null) => Promise<void>;
}) {
  const rates = useFuelRates();
  const [priceOpen, setPriceOpen] = useState(false);
  const fu = alert.fuel;
  const f = fu.record;
  const type = alert.type;
  const cost = fuelCost(fu.vehicle, f.fuelType, rates);
  const value =
    cost.rate && fu.litres != null && FUEL_VALUED.has(type) ? SAR(fu.litres * cost.rate) : '—';
  const loss = FUEL_LOSS.has(type);
  const stats = [
    type === 'FUEL_DRAIN'
      ? { label: 'Flat for', value: fu.hours != null ? `${fu.hours} h` : '—', color: '#B45309' }
      : {
          label:
            type === 'FUEL_THEFT'
              ? 'Removed'
              : type === 'FUEL_LEAKAGE'
                ? 'Leaked'
                : type === 'FUEL_FILLING'
                  ? 'Filled'
                  : 'Tank',
          value: fu.litres != null ? `${fu.litres} L` : `${f.capacity} L`,
          color: loss ? RED : type === 'FUEL_FILLING' ? '#0B7A55' : '#0B1B2B',
        },
    { label: 'Before → After', value: fuelLevels(fu), color: '#0B1B2B' },
    {
      label: type === 'FUEL_THEFT' || type === 'FUEL_LEAKAGE' ? 'Value lost' : 'Fuel value',
      value,
      color: loss ? RED : '#0B1B2B',
    },
    {
      label: 'Level now',
      value: f.levelText,
      color: f.tone === 'red' ? RED : f.tone === 'amber' ? '#C2410C' : '#0B1B2B',
    },
  ];
  const hue = FUEL_HUE[type] ?? '#0B9467';
  return (
    <section className="td-card td-avd td-avd--fuel">
      <header className="td-avd__head">
        <span className="td-badge td-badge--sm tone-brand">
          <Icon name="AlertFuelLow" size={13} />
        </span>
        <h2>Fuel at this alert</h2>
        <span
          className={`td-avd__fuel-status ${fu.status === 'Active' ? 'is-active' : ''}`}
          title="Alert status"
        >
          {fu.status}
        </span>
        <span className="td-avd__fuel-sensor">{`${f.sensorType} · ${f.sensorId}`}</span>
      </header>
      <div className="td-avd__fuel-stats">
        {stats.map((k) => (
          <div key={k.label}>
            <span>{k.label}</span>
            <strong style={{ color: k.color }}>{k.value}</strong>
          </div>
        ))}
      </div>
      <div className="td-avd__fuel-price">
        <span>
          Fuel price <b>{cost.rate ? `${SAR(cost.rate)} / L` : 'not set'}</b> · {cost.basis}
        </span>
        <button type="button" onClick={() => setPriceOpen(true)}>
          Edit
        </button>
      </div>
      {fu.today && f.series.length > 1 && (
        <div className="td-avd__fuel-chart">
          <div className="td-avd__fuel-legend">
            <span>Tank level today (%)</span>
            <span>
              <i style={{ borderTopColor: hue }} />
              Alert
            </span>
            <span>
              <i style={{ borderTopColor: '#E1181B' }} />
              {`Threshold ${f.threshold}%`}
            </span>
          </div>
          <div className="td-avd__fuel-plot">
            <FuelChart alert={alert} />
          </div>
          <div className="td-avd__fuel-hours">
            <span>00:00</span>
            <span>03:00</span>
            <span>06:00</span>
            <span>09:00</span>
            <span>12:00</span>
          </div>
        </div>
      )}
      <p className="td-avd__fuel-at">
        <Icon name="MapPin" size={14} />
        {fu.at || '—'}
      </p>
      {priceOpen && (
        <FuelPriceDialog
          vehicles={vehicles}
          plate={fu.vehicle.plate}
          onClose={() => setPriceOpen(false)}
          onSaveOwn={onSaveOwn}
        />
      )}
    </section>
  );
}
