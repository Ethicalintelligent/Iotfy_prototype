// "Fuel at this alert": a data-only tile in the alert panel's Alert Status block. One rule for every fuel alert
// (28 Dec 2026, Heeba): the set limit, the change (level before -> after, or hours flat for a drain) and the level
// now; nothing repeated. Figures come from the shared demo fuel data (labelled on the page).
import { Icon } from '../smart-track/kit';
import type { PriceVehicle } from '../shared/FuelPriceDialog';
import type { Plan } from './handling';
import { FUEL_LOSS, type FuelAlert } from './fuel';
import type { AlertRow } from './side';
import { tr, useT } from '@iotify/ui';
import { NS, litresText } from './locales';
import { alertStyle } from './demo';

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
  const loss = FUEL_LOSS.has(type);
  if (f.litres == null) return { text: '—', color: 'var(--stx-fg-0b1b2b, #0B1B2B)' };
  const gain = type === 'FUEL_FILLING';
  return {
    text: `${loss ? '−' : gain ? '+' : ''}${tr(NS, 'fuel.litres', { n: f.litres })}`,
    color: loss ? RED : gain ? 'var(--stx-fg-0b7a55, #0B7A55)' : 'var(--stx-fg-0b1b2b, #0B1B2B)',
  };
}
/** "44% → 22%", "9%" or "—" (the design's Level Before → After). */
export const fuelLevels = (f: FuelAlert) =>
  f.before == null ? '—' : f.before === f.after ? `${f.after}%` : `${f.before}% → ${f.after}%`;

/** The limit an alert is measured against: the vehicle's own rule in Alert Configuration (its threshold) when it
 *  has one, else Alert Configuration's suggested default (fill 10 % / theft 8 % of the tank, drain 60 min flat,
 *  low level the fuel data's threshold, high level 95 %). */
function limitOf(type: string, alert: AlertRow & { fuel: FuelAlert }, plan?: Plan) {
  const f = alert.fuel.record;
  const own = plan?.rule && plan.threshold != null ? plan.threshold : null;
  const unitPct = !!plan?.thresholdUnit && /%/.test(plan.thresholdUnit);
  switch (type) {
    case 'FUEL_FILLING':
    case 'FUEL_THEFT': {
      const def = Math.max(1, Math.round((f.capacity * (type === 'FUEL_FILLING' ? 10 : 8)) / 100));
      const set = own != null ? (unitPct ? Math.round((f.capacity * own) / 100) : own) : def;
      return { kind: 'L' as const, set, own: own != null, reached: alert.fuel.litres, below: false };
    }
    case 'FUEL_DRAIN':
      return { kind: 'h' as const, set: own != null ? own / 60 : 1, own: own != null, reached: alert.fuel.hours, below: false };
    case 'FUEL_MIN_THRESHOLD':
      return { kind: '%' as const, set: own ?? f.threshold, own: own != null, reached: alert.fuel.after, below: true };
    case 'FUEL_MAX_THRESHOLD':
      return { kind: '%' as const, set: own ?? 95, own: own != null, reached: alert.fuel.after, below: false };
    default:
      return null;
  }
}

export function FuelCard({
  alert,
  plan,
}: {
  alert: AlertRow & { fuel: FuelAlert };
  /** The vehicle's rule for this alert type (its threshold is the set limit). */
  plan?: Plan;
  /** No longer used here (the price is edited in Grid View › Fuel Details and Fuel Pricing); kept for callers. */
  vehicles?: PriceVehicle[];
  onSaveOwn?: (vehicleId: string, rate: number | null) => Promise<void>;
}) {
  const t = useT(NS);
  const fu = alert.fuel;
  const f = fu.record;
  const type = alert.type;
  const lim = limitOf(type, alert, plan);
  const fmt = (n: number | null | undefined, k: 'L' | 'h' | '%') =>
    n == null
      ? '—'
      : k === 'L'
        ? t('fuel.litres', { n: Math.round(n * 10) / 10 })
        : k === 'h'
          ? t('fuel.hours', { n: Math.round(n * 10) / 10 })
          : `${Math.round(n)}%`;
  const diff = lim && lim.reached != null ? (lim.below ? lim.set - lim.reached : lim.reached - lim.set) : null;
  const excess = diff != null && diff > 0 ? diff : null;
  const tone = `tone-${alertStyle(type).tone}`;
  // One rule for every fuel alert (28 Dec 2026, Heeba): the limit, the change, the level now; nothing repeated.
  const rows: { label: string; value: string; cls?: string; title?: string }[] = [];
  if (lim) {
    rows.push({
      label: t(`fuel.set.${type}`),
      value: fmt(lim.set, lim.kind),
      title: t(lim.own ? 'fuel.setOwn' : 'fuel.setDefault'),
      cls: 'is-set',
    });
  }
  if (lim?.kind === 'h') rows.push({ label: t('fuel.reached'), value: fmt(lim.reached, 'h'), cls: 'is-excess' });
  else if (fu.before != null)
    rows.push({ label: t(fu.before === fu.after ? 'fuel.levelAt' : 'fuel.beforeAfter'), value: fuelLevels(fu), cls: 'is-excess' });
  rows.push({
    label: t('fuel.levelNow'),
    value: litresText(f.levelText),
    cls: f.tone === 'red' ? 'is-red' : f.tone === 'amber' ? 'is-amber' : undefined,
  });
  return (
    <div className={`ah-fuel3 ${tone}`}>
      <h3 className="ah-h ah-fuel3__head">
        <Icon name="AlertFuelLow" size={15} />
        {t('fuel.title')}
        <em className={`ah-fuel3__status${fu.status === 'Active' ? ' is-active' : ''}`} title={t('fuel.statusTitle')}>
          {t(`fuel.${fu.status}`)}
        </em>
        {lim && excess != null && (
          <span className="ah-fuel3__pill">
            {type === 'FUEL_FILLING'
              ? `+${fmt(excess, lim.kind)}`
              : t(lim.below ? 'fuel.underPill' : 'fuel.overPill', { v: fmt(excess, lim.kind) })}
          </span>
        )}
      </h3>
      <dl className="ah-fuel3__grid">
        {rows.map((r) => (
          <div key={r.label} className={r.cls} title={r.title}>
            <dt>{r.label}</dt>
            <dd>{r.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
