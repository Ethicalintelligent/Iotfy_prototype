// Fuel Details popup › Mileage vs Target (18 Dec 2026, dev/irfan, the developer's request "add the recommended
// widgets": Dashboard widgets that suit one vehicle). The Dashboard Fuel tab's Vehicle Performance Based on Fuel
// (dash/fuel/view.tsx `vPerf`: "Assigned N KMPL · Actual N KMPL", the % of the target with ▲ / ▼) for this one
// vehicle over time: two figure boxes (assigned and actual mileage of the period) in the popup's one box look
// (`.odtt`, CP-42), then a bar per day of the vehicle's KMPL with a dashed line at its mileage target. Days at or
// above the target are deep teal, days below it mint (the popup's theme shades, CP-8); the Dashboard's dark hover
// box. Data: the vehicle's fuel history (`history90`, shared/fuel.ts) and its Mileage target; demo, as the popup.
import { useEffect, useState, type ReactNode } from 'react';
import { type FuelHistoryDay, type FuelRecord } from '../../shared/fuel';
import { CTip, type TipAt } from '../../dash/fuel/parts';
import { fmt, gr, r1 } from '../../dash/fuel/model';
import { DAY_OPTS, PeriodPicker, historyDays } from './FuelTrends';
import { I, SectionHead } from './kit';
import { pt } from './locales';
import '../fuel.css';
import '../../dash/fuel.css';

const ICON = '<path d="M12 14l4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>';
const ON = { top: '#1FA97A', bottom: '#005965' };
const BELOW = { top: '#9BE3C3', bottom: '#3FBF8C' };
const TARGET = 'var(--stx-fg-0b1b2b, #0B1B2B)';
const muted = 'var(--stx-fg-4b5563, #4B5563)';

const barPath = (x: number, w: number, base: number, h: number, r: number) => {
  const y = base - h;
  return `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${base}Z`;
};
const niceTop = (max: number) => {
  if (max <= 0) return 4;
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag * 4;
};
const axisNum = (n: number) => (n % 1 ? +n.toFixed(1) : n).toLocaleString('en-US');
const noYear = (d: string) => d.replace(/ \d{4}$/, '').replace(/^0/, '');

export function FuelMileage({ fu }: { fu: FuelRecord }) {
  const [per, setPer] = useState('yesterday');
  const [tip, setTip] = useState<TipAt>(null);
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    document.addEventListener('scroll', hide, true);
    return () => document.removeEventListener('scroll', hide, true);
  }, [tip]);

  const h90: FuelHistoryDay[] = fu.history90 ?? fu.history30 ?? fu.history ?? [];
  const src = historyDays(h90, per) ?? [];
  const target = fu.mileageTarget;
  if (!src.length || !target) return null;

  /** P-0199: a day's mileage = distance ÷ the engine's fuel (driving + idle + high consumption; theft left out). */
  const kOf = (d: FuelHistoryDay) => d.kmpl || 0;
  // The period's mileage as the Dashboard works it out: distance driven ÷ fuel used.
  const dist = src.reduce((s, d) => s + (d.distance || 0), 0);
  const used = src.reduce((s, d) => s + (d.consumed || 0), 0); // P-0199: engine fuel (theft left out)
  const actual = used > 0 ? r1(dist / used) : 0;
  const ach = Math.round((actual / target) * 100);

  // The chart, in Fuel vs Odometer's drawing size.
  const W = 588;
  const H = 188;
  const L = 54;
  const R = 16;
  const T = 14;
  const B = 28;
  const iw = W - L - R;
  const ih = H - T - B;
  const base = T + ih;
  const top = niceTop(Math.max(target * 1.15, ...src.map((d) => kOf(d))));
  const n = src.length;
  const slot = iw / n;
  const bw = Math.max(4, Math.min(26, slot * 0.5));
  const yOf = (v: number) => base - (v / top) * ih;
  const step = n > 20 ? 5 : n > 10 ? 3 : 1;
  const kmpl = (v: number) => pt('fuel.mvtKmpl', { v: fmt(v) });

  const tipBody = (d: FuelHistoryDay): ReactNode => {
    const p = Math.round(((kOf(d)) / target) * 100);
    const row = (label: string, value: string, share: number, color: string) => (
      <div className="ctt">
        <span>{label}</span>
        <span className="ctb">
          <i style={{ width: `${share > 0 ? Math.max(3, Math.min(100, share * 100)) : 0}%`, background: gr(color, 0) }} />
        </span>
        <b>{value}</b>
      </div>
    );
    return (
      <>
        <div className="ct1">
          <span>{d.date.replace(/^0/, '')}</span>
        </div>
        <div className="ct2">
          {row(pt('fuel.mvtActual'), kmpl(kOf(d)) + ' (' + p + '%)', (kOf(d)) / top, kOf(d) >= target ? ON.bottom : BELOW.bottom)}
          {row(pt('fuel.mvtAssigned'), kmpl(target), target / top, '#0B1B2B')}
        </div>
      </>
    );
  };
  const swatch = (bg: string) => <span style={{ width: 10, height: 10, borderRadius: 3, background: bg }} />;

  return (
    <section aria-label={pt('fuel.mvtTitle')} className="pp-card fd-card fd-mvt" data-dft="">
      <SectionHead
        icon={<I d={ICON} size={16} />}
        tone="green"
        title={pt('fuel.mvtTitle')}
        // A plain description, no '2 of 7 days on target' count (18 Dec 2026, the developer's request; P-0036).
        sub={pt('fuel.mvtSub')}
        extra={
          <span style={{ marginInlineStart: 'auto' }}>
            <PeriodPicker value={per} onChange={setPer} opts={DAY_OPTS} />
          </span>
        }
      />
      {/* the popup's one figure-box look (CP-42) */}
      <div className="odtt" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
        <div>
          <span>{pt('fuel.mvtAssigned')}</span>
          <b>
            <bdi>{kmpl(target)}</bdi>
          </b>
        </div>
        <div>
          <span>{pt('fuel.mvtActual')}</span>
          <b>
            <bdi>{kmpl(actual)}</bdi>
            {/* as the Dashboard: ▲ green above the target, ▼ red below it, none at exactly 100% */}
            <small>
              {' '}
              {ach + '%'}
              {ach !== 100 && <span className={'xtc ' + (ach > 100 ? 'good' : 'bad')}> {ach > 100 ? '▲' : '▼'}</span>}
            </small>
          </b>
        </div>
      </div>
      <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', direction: 'ltr' }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', height: 'auto' }} role="img" aria-label={pt('fuel.mvtTitle')}>
          <defs>
            <linearGradient id="gvmo" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={ON.top} />
              <stop offset="1" stopColor={ON.bottom} />
            </linearGradient>
            <linearGradient id="gvmb" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={BELOW.top} />
              <stop offset="1" stopColor={BELOW.bottom} />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((i) => {
            const y = base - (ih * i) / 4;
            return (
              <g key={'g' + i}>
                <line x1={L} x2={W - R} y1={y} y2={y} style={{ stroke: 'var(--stx-ln-e3e7ec, #E3E7EC)' }} strokeWidth={1} strokeDasharray={i ? '3 3' : undefined} />
                <text x={L - 7} y={y + 4} textAnchor="end" style={{ fill: 'var(--stx-fg-0b6e58, #0B6E58)', fontSize: 10, fontWeight: 600 }}>
                  {axisNum((top * i) / 4)}
                </text>
              </g>
            );
          })}
          {/* Y axis title written upwards, as Fuel vs Odometer */}
          <text
            transform={`translate(14 ${T + ih / 2}) rotate(-90)`}
            textAnchor="middle"
            style={{ fill: 'var(--stx-fg-6b7685, #6B7685)', fontSize: 11, fontWeight: 600 }}
          >
            {pt('fuel.mvtAxis')}
          </text>
          {src.map((d, i) => {
            const cx = L + slot * i + slot / 2;
            const h = Math.max(0, base - yOf(kOf(d)));
            return (
              <g key={d.date}>
                {h > 0 && (
                  <path d={barPath(cx - bw / 2, bw, base, h, Math.min(4, bw / 2, h))} fill={kOf(d) >= target ? 'url(#gvmo)' : 'url(#gvmb)'} />
                )}
                {(n - 1 - i) % step === 0 && (
                  <text x={cx} y={H - 10} textAnchor="middle" style={{ fill: muted, fontSize: 11, fontWeight: 500 }}>
                    {i === n - 1 && per !== 'month' ? pt('fuel.yesterday') : noYear(d.date)}
                  </text>
                )}
                <rect
                  x={L + slot * i}
                  y={T}
                  width={slot}
                  height={ih}
                  fill="transparent"
                  onMouseEnter={(e) => setTip({ el: e.currentTarget as unknown as HTMLElement, html: tipBody(d) })}
                  onMouseLeave={() => setTip(null)}
                />
              </g>
            );
          })}
          {/* the mileage target, dashed, over the bars */}
          <line x1={L} x2={W - R} y1={yOf(target)} y2={yOf(target)} style={{ stroke: TARGET, pointerEvents: 'none' }} strokeWidth={1.5} strokeDasharray="6 4" />
        </svg>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 14, fontSize: 12, fontWeight: 500, color: muted }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {swatch(ON.bottom)}
          {pt('fuel.mvtLegOn')}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {swatch(BELOW.bottom)}
          {pt('fuel.mvtLegBelow')}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 16, borderTop: '2px dashed var(--stx-fg-0b1b2b, #0B1B2B)' }} />
          {pt('fuel.mvtLegTarget')}
        </span>
      </div>
      <CTip at={tip} className="ftr-ctip" />
    </section>
  );
}
