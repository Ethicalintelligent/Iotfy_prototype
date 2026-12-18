// Time in Range for ONE vehicle (15 Dec 2026, the developer's request: "every Dashboard temperature feature
// in Grid View for a single vehicle"). The Dashboard's Time in Range Summary sorts the fleet's vehicles
// into bands; for one vehicle the same idea is its days: one column per day (Last 7 / Last 30 days, oldest
// first), the column's height = that day's time in range, coloured by the same fixed bands (95–100,
// 90–95, 80–90, 50–80, < 50 %). Tiles: mean, best day, worst day, days below 80 %, days with no readings.
// Used by Grid View's Temperature Details popup. Demo data (shared/temp.ts).
import { useMemo, useState } from 'react';
import type { TempData } from '../data';
import { CARD, CardHead, useLang } from '../kit';
import { register, tt } from '../locales';
import { vehicleRange } from '../locales/vehicleRange';
import { AxisFrame } from './chartHover';
import { fmtLocalDate, monthShort } from '../../../shared/time';
import { TEMP_RULES } from '../../../shared/temp';

register('vehicleRange', vehicleRange);

const THERMO = '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>';
const BANDS = [
  { lo: 95, color: '#0E7F5E' },
  { lo: 90, color: '#5FC28D' },
  { lo: 80, color: '#F5A70A' },
  { lo: 50, color: '#F97316' },
  { lo: -1, color: '#E5191C' },
];
const colorOf = (p: number | null) => (p == null ? '#C4CBD4' : BANDS.find((b) => p >= b.lo)!.color);
const r1 = (n: number) => Math.round(n * 10) / 10;

interface Day {
  n: number;
  label: string;
  title: string;
  pct: number | null;
}

export function VehicleRange({ data, id }: { data: TempData; id: string }) {
  useLang();
  const [len, setLen] = useState<7 | 30>(7);
  const [hover, setHover] = useState<number | null>(null);

  // completed days, oldest first (day 1 = yesterday), like the Dashboard card's Last 7 / 30 days
  const days: Day[] = useMemo(
    () =>
      Array.from({ length: len }, (_, i) => len - i).map((n) => {
        const t = data.temp.get(id, n);
        const d = new Date(Date.now() - n * 864e5);
        return {
          n,
          label: `${d.getDate()} ${monthShort(d.getMonth() + 1)}`,
          title: fmtLocalDate(d),
          pct: t.hasSensor ? t.stats.inRangePct : null,
        };
      }),
    [data, id, len],
  );

  const withR = days.filter((d) => d.pct != null) as (Day & { pct: number })[];
  const mean = withR.length ? r1(withR.reduce((a, d) => a + d.pct, 0) / withR.length) : null;
  const best = withR.reduce<(Day & { pct: number }) | null>((a, d) => (a == null || d.pct > a.pct ? d : a), null);
  const worst = withR.reduce<(Day & { pct: number }) | null>((a, d) => (a == null || d.pct < a.pct ? d : a), null);
  // the company's time in range target (Manage › Temperature Setup › Temperature rules; 80 % by default)
  const target = TEMP_RULES.target;
  const below = withR.filter((d) => d.pct < target).length;
  const none = days.length - withR.length;

  // y-axis follows the values: from a round step under the lowest day up to 100 %
  const low = worst ? worst.pct : 100;
  const yMin = [80, 60, 40, 20, 0].find((m) => m <= Math.min(low - 5, target)) ?? 0;
  const ticks = [0, 1, 2, 3, 4].map((k) => yMin + ((100 - yMin) / 4) * k).reverse();
  const hPct = (p: number) => ((p - yMin) / (100 - yMin)) * 100;
  const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

  const kpis = [
    { key: 'mean', label: tt('vehicleRange.kpi.mean'), value: mean == null ? '—' : mean + '%', fg: colorOf(mean), tip: tt('vehicleRange.tip.mean') },
    { key: 'best', label: tt('vehicleRange.kpi.best'), value: best ? best.pct + '%' : '—', fg: colorOf(best?.pct ?? null), tip: tt('vehicleRange.tip.best') + (best ? ' · ' + best.title : '') },
    { key: 'worst', label: tt('vehicleRange.kpi.worst'), value: worst ? worst.pct + '%' : '—', fg: colorOf(worst?.pct ?? null), tip: tt('vehicleRange.tip.worst') + (worst ? ' · ' + worst.title : '') },
    { key: 'below', label: tt('vehicleRange.kpi.below', { n: target }), value: String(below), fg: below ? '#E5191C' : '#0B1B2B', tip: tt('vehicleRange.tip.below', { n: target }) },
    { key: 'none', label: tt('vehicleRange.kpi.none'), value: String(none), fg: none ? '#5B6572' : '#0B1B2B', tip: tt('vehicleRange.tip.none') },
  ];
  const every = len === 7 ? 1 : 5;

  const seg = (v: 7 | 30, label: string) => (
    <button
      key={v}
      type="button"
      onClick={() => setLen(v)}
      aria-pressed={len === v}
      style={{
        height: 25,
        padding: '0 11px',
        border: 'none',
        borderRadius: 7,
        cursor: 'pointer',
        fontFamily: 'inherit',
        fontSize: 10.5,
        fontWeight: 700,
        whiteSpace: 'nowrap',
        background: len === v ? 'linear-gradient(90deg, #009863 0%, #005965 100%)' : 'transparent',
        color: len === v ? '#fff' : '#0B1B2B',
      }}
    >
      {label}
    </button>
  );

  return (
    <div data-screen-label="Vehicle Time in Range Card" style={{ ...CARD, height: 428, flexShrink: 0 }}>
      <CardHead
        icon={THERMO}
        tile="linear-gradient(90deg, #009863 0%, #005965 100%)"
        ring="#03AD86"
        title={tt('vehicleRange.title')}
        sub={tt('vehicleRange.sub')}
        right={
          <div style={{ display: 'flex', gap: 2, padding: 3, borderRadius: 9, background: '#fff', boxShadow: 'inset 0 0 0 1px #E3E6EA' }}>
            {seg(7, tt('common.period.last7'))}
            {seg(30, tt('common.period.last30'))}
          </div>
        }
      />
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 16px 14px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,minmax(0,1fr))', gap: 8, flexShrink: 0 }}>
          {kpis.map((k) => (
            <div
              key={k.key}
              title={k.tip}
              style={{
                height: 52,
                boxSizing: 'border-box',
                padding: '7px 10px',
                borderRadius: 10,
                background: '#F7F8FA',
                boxShadow: 'inset 0 0 0 1px #EEF0F2',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minWidth: 0,
              }}
            >
              <span style={{ fontSize: 10, fontWeight: 600, color: '#4B5563', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{k.label}</span>
              <span style={{ display: 'flex', alignItems: 'baseline', gap: 5, minWidth: 0, whiteSpace: 'nowrap' }}>
                <span dir="ltr" style={{ fontSize: 16, lineHeight: '18px', fontWeight: 700, color: k.fg }}>
                  {k.value}
                </span>
              </span>
            </div>
          ))}
        </div>
        <div style={{ flex: 1, minHeight: 0, borderRadius: 10, boxShadow: 'inset 0 0 0 1px #E9ECEF', padding: '8px 10px 4px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexShrink: 0 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#0B1B2B' }}>{tt('vehicleRange.chartTitle')}</span>
            <span style={{ marginInlineStart: 'auto', fontSize: 10, color: '#94A0AF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {hover != null && days[hover]
                ? `${days[hover]!.title} · ${days[hover]!.pct == null ? tt('vehicleRange.noReadings') : days[hover]!.pct + '%'}`
                : tt('vehicleRange.hint')}
            </span>
          </div>
          <AxisFrame x={tt('common.axis.date')} y={tt('common.axis.dayInRange')}>
            <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '34px minmax(0,1fr)', gridTemplateRows: 'minmax(0,1fr) 22px' }}>
              <div style={{ paddingTop: len === 7 ? 18 : 8, minHeight: 0 }}>
                <div style={{ position: 'relative', height: '100%' }}>
                  {ticks.map((t) => (
                    <span
                      key={t}
                      dir="ltr"
                      style={{ position: 'absolute', insetInlineEnd: 6, top: `${100 - hPct(t)}%`, transform: 'translateY(-50%)', fontSize: 9.5, fontWeight: 600, color: '#94A0AF' }}
                    >
                      {fmt(t)}%
                    </span>
                  ))}
                </div>
              </div>
              <div style={{ paddingTop: len === 7 ? 18 : 8, minHeight: 0 }}>
                <div style={{ position: 'relative', height: '100%' }}>
                  {ticks.map((t) => (
                    <span key={t} style={{ position: 'absolute', left: 0, right: 0, top: `${100 - hPct(t)}%`, borderTop: t === yMin ? '1px solid #D5DAE0' : '1px dashed #E9ECEF' }} />
                  ))}
                  {/* the 80 % line: under it a day counts as "below 80 %" */}
                  {yMin < target && (
                    <span title={tt('vehicleRange.tip.below', { n: target })} style={{ position: 'absolute', left: 0, right: 0, top: `${100 - hPct(target)}%`, borderTop: '1.5px dashed #F5A70A' }} />
                  )}
                  <div dir="ltr" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', gap: len === 7 ? 14 : 4, padding: '0 6px' }}>
                    {days.map((d, i) => (
                      <div
                        key={d.n}
                        title={`${d.title} · ${d.pct == null ? tt('vehicleRange.noReadings') : d.pct + '%'}`}
                        onMouseEnter={() => setHover(i)}
                        onMouseLeave={() => setHover(null)}
                        style={{ flex: '1 1 0', height: '100%', position: 'relative', cursor: 'default' }}
                      >
                        <span
                          style={{
                            position: 'absolute',
                            bottom: 0,
                            left: 0,
                            right: 0,
                            height: d.pct == null ? '100%' : `${Math.max(0, hPct(d.pct))}%`,
                            minHeight: 3,
                            borderRadius: len === 7 ? '7px 7px 2px 2px' : '3px 3px 1px 1px',
                            background: d.pct == null ? 'repeating-linear-gradient(135deg, #EEF0F2 0 6px, #F7F8FA 6px 12px)' : `linear-gradient(180deg, ${colorOf(d.pct)} 0%, ${colorOf(d.pct)}C0 100%)`,
                            boxShadow: hover === i ? `0 0 0 2px #fff, 0 0 0 3.5px ${colorOf(d.pct)}` : 'none',
                          }}
                        />
                        {len === 7 && d.pct != null && (
                          <b style={{ position: 'absolute', left: -10, right: -10, bottom: `calc(${hPct(d.pct)}% + 3px)`, textAlign: 'center', fontSize: 11, fontWeight: 800, color: colorOf(d.pct) }}>
                            {d.pct}%
                          </b>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div />
              <div dir="ltr" style={{ display: 'flex', gap: len === 7 ? 14 : 4, padding: '0 6px' }}>
                {days.map((d, i) => (
                  <span key={d.n} style={{ flex: '1 1 0', minWidth: 0, position: 'relative', paddingTop: 5, fontSize: 9.5, fontWeight: 600, color: '#748093', textAlign: 'center' }}>
                    {(len - 1 - i) % every === 0 && <span style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', whiteSpace: 'nowrap' }}>{d.label}</span>}
                  </span>
                ))}
              </div>
            </div>
          </AxisFrame>
        </div>
      </div>
    </div>
  );
}
