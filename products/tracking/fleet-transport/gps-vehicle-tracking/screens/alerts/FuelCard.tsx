// "Fuel at this alert": the fuel design's card in the Alerts page's right column, shown for a fuel
// alert between Vehicle Info and the alert's map. Figures come from the shared demo fuel data
// (labelled on the page); the price is the vehicle's own Cost/Liter or its region's demo price.
import { useState } from 'react';
import { Icon } from '../smart-track/kit';
import { FuelPriceDialog, type PriceVehicle } from '../shared/FuelPriceDialog';
import { fuelCost, SAR, useFuelRates } from '../shared/fuel';
import { FUEL_LOSS, FUEL_VALUED, type FuelAlert } from './fuel';
import type { AlertRow } from './side';
import { tr, useT } from '@iotify/ui';
import { NS, litresText, placeText } from './locales';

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
const RED = 'var(--stx-fg-c21416, #C21416)'; // text only (style colour); dark-vars' readable red in dark

/** "−38 L", "+135 L" or "—", and its colour (the design's Litres column). */
export function fuelLitres(type: string, f: FuelAlert) {
  if (f.litres == null) return { text: '—', color: 'var(--stx-fg-0b1b2b, #0B1B2B)' };
  const loss = FUEL_LOSS.has(type);
  const gain = type === 'FUEL_FILLING';
  return {
    text: `${loss ? '−' : gain ? '+' : ''}${tr(NS, 'fuel.litres', { n: f.litres })}`,
    color: loss ? RED : gain ? 'var(--stx-fg-0b7a55, #0B7A55)' : 'var(--stx-fg-0b1b2b, #0B1B2B)',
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
        <line key={p} x1="0" x2={W} y1={Y(p)} y2={Y(p)} style={{ stroke: 'var(--st-app-line, #EEF0F3)' }} vectorEffect="non-scaling-stroke" />
      ))}
      <rect x="0" y={Y(f.threshold)} width={W} height={H - Y(f.threshold)} style={{ fill: 'var(--stx-bg-fdecec, #FDECEC)' }} opacity=".6" />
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
        style={{ stroke: 'var(--st-app-ink, #0B1B2B)' }}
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
  const t = useT(NS);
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
      ? { label: t('fuel.flatFor'), value: fu.hours != null ? t('fuel.hours', { n: fu.hours }) : '—', color: 'var(--stx-fg-b45309, #B45309)' }
      : {
          label: t(
            type === 'FUEL_THEFT'
              ? 'fuel.removed'
              : type === 'FUEL_LEAKAGE'
                ? 'fuel.leaked'
                : type === 'FUEL_FILLING'
                  ? 'fuel.filled'
                  : 'fuel.tank',
          ),
          value: t('fuel.litres', { n: fu.litres != null ? fu.litres : f.capacity }),
          color: loss ? RED : type === 'FUEL_FILLING' ? 'var(--stx-fg-0b7a55, #0B7A55)' : 'var(--stx-fg-0b1b2b, #0B1B2B)',
        },
    { label: t('fuel.beforeAfter'), value: fuelLevels(fu), color: 'var(--stx-fg-0b1b2b, #0B1B2B)' },
    {
      label: t(type === 'FUEL_THEFT' || type === 'FUEL_LEAKAGE' ? 'fuel.valueLost' : 'fuel.value'),
      value,
      color: loss ? RED : 'var(--stx-fg-0b1b2b, #0B1B2B)',
    },
    {
      label: t('fuel.levelNow'),
      value: litresText(f.levelText),
      color: f.tone === 'red' ? RED : f.tone === 'amber' ? 'var(--stx-fg-c2410c, #C2410C)' : 'var(--stx-fg-0b1b2b, #0B1B2B)',
    },
  ];
  const hue = FUEL_HUE[type] ?? '#0B9467';
  const tone = loss ? 'is-loss' : type === 'FUEL_FILLING' ? 'is-gain' : type === 'FUEL_DRAIN' ? 'is-drain' : '';
  const main = stats[0]!;
  const vals = stats.slice(1);
  // 26 Dec 2026, Heeba ("compact like the Overspeed details"): one tile in the Alert Status block, built
  // like the Overspeed tile (8px corners, 6px 10px padding): heading line with the litres (or hours) as a
  // pill; one line of figures; a slim tank chart (today) with the alert line; price with Edit, sensor and
  // place on one small line. Same facts as before, nothing removed.
  return (
    <div className={`ah-fuel2 ${tone}`}>
      <div className="ah-fuel2__head">
        <Icon name="AlertFuelLow" size={12} />
        <span>{t('fuel.title')}</span>
        <em className={`ah-fuel2__status${fu.status === 'Active' ? ' is-active' : ''}`} title={t('fuel.statusTitle')}>
          {t(`fuel.${fu.status}`)}
        </em>
        <span className="ah-fuel2__pill" title={main.label}>
          {main.value}
        </span>
      </div>
      <div className="ah-fuel2__vals">
        {vals.map((k) => (
          <span key={k.label}>
            <small>{k.label}</small>
            <b style={{ color: k.color }}>{k.value}</b>
          </span>
        ))}
      </div>
      {fu.today && f.series.length > 1 && (
        <div className="ah-fuel2__chartbox">
          <div className="ah-fuel2__legend">
            <span>{t('fuel.tankToday')}</span>
            <span>
              <i style={{ borderTopColor: hue }} />
              {t('fuel.alert')}
            </span>
            <span>
              <i style={{ borderTopColor: '#E1181B' }} />
              {t('fuel.threshold', { pct: f.threshold })}
            </span>
          </div>
          <div className="ah-fuel2__chart">
            <FuelChart alert={alert} />
          </div>
          <div className="ah-fuel2__hours">
            <span>00:00</span>
            <span>03:00</span>
            <span>06:00</span>
            <span>09:00</span>
            <span>12:00</span>
          </div>
        </div>
      )}
      <div className="ah-fuel2__meta">
        <span>
          {t('fuel.price')} <b>{cost.rate ? t('fuel.perL', { price: SAR(cost.rate) }) : t('fuel.notSet')}</b> · {cost.basis}
        </span>
        <button type="button" onClick={() => setPriceOpen(true)}>
          {t('fuel.edit')}
        </button>
      </div>
      <div className="ah-fuel2__meta">
        <span className="ah-fuel2__sensor">
          <Icon name="AlertFuelLow" size={11} />
          {`${f.sensorType} · ${f.sensorId}`}
        </span>
        <span className="ah-fuel2__at">
          <Icon name="MapPin" size={11} />
          {(fu.at && placeText(fu.at)) || '—'}
        </span>
      </div>
      {priceOpen && (
        <FuelPriceDialog
          vehicles={vehicles}
          plate={fu.vehicle.plate}
          onClose={() => setPriceOpen(false)}
          onSaveOwn={onSaveOwn}
        />
      )}
    </div>
  );
}
