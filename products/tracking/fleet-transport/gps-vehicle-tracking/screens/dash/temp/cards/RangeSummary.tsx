// Temperature tab › Time in Range Summary. Rebuilt 15 Dec 2026 from the management's drawing (the old
// card's Avg / Lowest / Highest tiles and its bars did not relate to each other): a column bar chart, one
// column per fixed time-in-range band (since 18 Dec 2026 ten 10-point bands 100–90 … 10–0 % of the period in range, plus
// "No readings"), its height = the share of the vehicles with a sensor, labelled with the % and the vehicle
// count. The worst band below 90 % that has vehicles is marked. A click on a column lists its vehicles. Demo data.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TempData } from '../data';
import { CARD, Ic, useLang } from '../kit';
import { register, tt } from '../locales';
import { AxisFrame } from './chartHover';
import { rangeSummary } from '../locales/rangeSummary';
import './RangeSummary.css';

register('rangeSummary', rangeSummary);

const THERMO = '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>';
const WARN = '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>';

/** Fixed 10-point bands, best first (18 Dec 2026, the developer's request: "100–90, 90–80, 80–70 …").
 *  `lo` inclusive; 100–90 includes 100. Green for the good bands to red for the worst. */
const BAND_COLORS = ['#0E7F5E', '#3BAA6E', '#7CC36B', '#C4C536', '#F5C20A', '#F5A70A', '#F98B16', '#F26B1D', '#E8431E', '#E5191C'];
const BANDS = BAND_COLORS.map((color, i) => {
  const hi = 100 - i * 10;
  return { key: 'b' + (hi - 10), lo: hi - 10, hi: i === 0 ? 101 : hi, label: hi + '–' + (hi - 10), color };
});
const NONE = { key: 'none', label: '', color: '#C4CBD4' } as const;
type BandKey = string;

type Period = 'today' | 'yesterday' | 'last7' | 'last30';
const PERIODS: Period[] = ['today', 'yesterday', 'last7', 'last30'];
const DAYS: Record<Period, number[]> = {
  today: [0],
  yesterday: [1],
  last7: [1, 2, 3, 4, 5, 6, 7],
  last30: Array.from({ length: 30 }, (_, i) => i + 1),
};
const r1 = (n: number) => Math.round(n * 10) / 10;
const bandOf = (p: number | null): BandKey => (p == null ? 'none' : (BANDS.find((b) => p >= b.lo && p < b.hi)?.key ?? 'b0'));
/** Bands under 80 % (the "Below 80%" tile and the "Needs attention" mark). */
const isLow = (k: BandKey) => k !== 'none' && Number(k.slice(1)) < 80;
/** No readings stands apart from the bands: a dashed line and room before it. */
/** The dashed line before No readings: drawn in the gap, so every column (and bar) keeps the same width. */
const SEP_LINE = { position: 'absolute', insetBlock: 0, insetInlineStart: -4, borderInlineStart: '1px dashed #C4CBD4', pointerEvents: 'none' } as const;
/** 10 bands and No readings in one grid, shared by the bars and their labels so they line up. */
const COLS = { display: 'grid', gridTemplateColumns: 'repeat(11, minmax(0,1fr))', columnGap: 8, padding: '0 4px' } as const;
const isoNum = (s: string) => String.fromCharCode(0x2066) + s + String.fromCharCode(0x2069);

interface Veh {
  id: string;
  plate: string;
  name: string;
  pct: number | null;
  band: BandKey;
}

export function RangeSummary({ data }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const [period, setPeriod] = useState<Period>('yesterday');
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState<BandKey | null>(null);
  const [pick, setPick] = useState<BandKey | null>(null);
  const ddRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', down);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      window.removeEventListener('keydown', key);
    };
  }, [open]);
  useEffect(() => setPick(null), [period]);

  // Per vehicle with a sensor: time in range % for the period (average of the days with readings).
  const vehicles: Veh[] = useMemo(() => {
    const temp = data.temp;
    return temp.inputs
      .filter((v) => temp.get(v.id, 0).hasSensor)
      .map((v) => {
        const pcts: number[] = [];
        for (const d of DAYS[period]) {
          const r = temp.get(v.id, d);
          const p = r.hasSensor ? r.stats.inRangePct : null;
          if (p != null) pcts.push(p);
        }
        const pct = pcts.length ? r1(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;
        const f = data.byId.get(v.id);
        return { id: v.id, plate: v.plate, name: f?.name || f?.vtype || '', pct, band: bandOf(pct) };
      });
  }, [data, period]);

  const total = vehicles.length;
  const rows = [...BANDS, NONE].map((b) => {
    const list = vehicles.filter((v) => v.band === b.key).sort((a, c) => (a.pct ?? -1) - (c.pct ?? -1));
    return { ...b, n: list.length, share: total ? Math.round((list.length / total) * 100) : 0, list };
  });
  // the share labels must add up to 100: give the rounding difference to the biggest piece
  const diff = 100 - rows.reduce((a, r) => a + r.share, 0);
  if (total && diff) {
    const big = rows.reduce((a, r) => (r.n > a.n ? r : a), rows[0]!);
    big.share += diff;
  }
  const worst = [...rows].reverse().find((r) => r.n > 0 && isLow(r.key));
  const bandName = (k: BandKey) => (k === 'none' ? tt('rangeSummary.noReadings') : tt('rangeSummary.band', { b: isoNum((rows.find((r) => r.key === k)?.label ?? '') + '%') }));
  const vehTxt = (n: number) => tt(n === 1 ? 'rangeSummary.vehOne' : 'rangeSummary.vehMany', { n });
  // every band and No readings always show (No readings as its own column after a divider)
  const shown = rows;
  const picked = pick ? rows.find((r) => r.key === pick) : null;
  const pLabel = (p: Period) => tt('common.period.' + p);
  // y-axis follows the tallest bar: the smallest nice top (4 equal steps) that holds it
  const top = Math.max(0, ...shown.map((r) => r.share));
  const yMax = [8, 12, 16, 20, 40, 60, 80, 100].find((m) => m >= top) ?? 100;
  const ticks = [4, 3, 2, 1, 0].map((k) => (yMax / 4) * k);
  const hPct = (share: number) => (share / yMax) * 100;
  // detail tiles: the same vehicles as the bars
  const withR = vehicles.filter((v) => v.pct != null);
  const mean = withR.length ? r1(withR.reduce((a, v) => a + (v.pct as number), 0) / withR.length) : null;
  const lowest = withR.reduce<Veh | null>((a, v) => (a == null || (v.pct as number) < (a.pct as number) ? v : a), null);
  const colorOf = (p: number | null) => (p == null ? '#94A0AF' : BANDS.find((b) => b.key === bandOf(p))!.color);
  const below = rows.filter((r) => isLow(r.key)).reduce((a, r) => a + r.n, 0);
  const noneN = rows.find((r) => r.key === 'none')?.n ?? 0;
  const kpis: { key: string; label: string; value: string; note?: string; fg: string; tip: string }[] = [
    { key: 'veh', label: tt('rangeSummary.kpi.vehicles'), value: String(total), fg: '#0B1B2B', tip: tt('rangeSummary.tip.vehicles') },
    { key: 'mean', label: tt('rangeSummary.kpi.mean'), value: mean == null ? '—' : mean + '%', fg: colorOf(mean), tip: tt('rangeSummary.tip.mean') },
    { key: 'low', label: tt('rangeSummary.kpi.lowest'), value: lowest ? lowest.pct + '%' : '—', fg: colorOf(lowest?.pct ?? null), tip: tt('rangeSummary.tip.lowest') },
    { key: 'below', label: tt('rangeSummary.kpi.below'), value: String(below), fg: below ? '#E5191C' : '#0B1B2B', tip: tt('rangeSummary.tip.below') },
    { key: 'none', label: tt('rangeSummary.kpi.none'), value: String(noneN), fg: noneN ? '#5B6572' : '#0B1B2B', tip: tt('rangeSummary.tip.none') },
  ];

  return (
    <div data-screen-label="Temp Range Summary Card" style={{ ...CARD, height: 428, flexShrink: 0 }}>
      <div
        style={{
          height: 62,
          flexShrink: 0,
          boxSizing: 'border-box',
          paddingBlock: 0,
          paddingInlineStart: 16,
          paddingInlineEnd: 12,
          display: 'flex',
          alignItems: 'center',
          gap: 11,
          boxShadow: 'inset 0 -1px 0 #EEF0F2',
          position: 'relative',
          zIndex: 5,
        }}
      >
        <span
          style={{
            width: 30,
            height: 30,
            borderRadius: 8,
            background: 'linear-gradient(90deg, #009863 0%, #005965 100%)',
            boxShadow: 'inset 0 0 0 1.5px #03AD86',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          <Ic d={THERMO} s={15} />
        </span>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0 }}>
          <span style={{ fontSize: 13, lineHeight: '17px', fontWeight: 700, whiteSpace: 'nowrap' }}>{tt('rangeSummary.title')}</span>
          <span style={{ fontSize: 11, lineHeight: '15px', fontWeight: 400, color: '#94A0AF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {tt('rangeSummary.sub')}
          </span>
        </div>
        <div ref={ddRef} style={{ position: 'relative', flexShrink: 0 }}>
          <button
            type="button"
            className="rsum-dd"
            onClick={() => setOpen((o) => !o)}
            aria-label={tt('rangeSummary.selectDate')}
            aria-expanded={open}
            style={{
              height: 31,
              width: 124,
              boxSizing: 'border-box',
              padding: '0 10px',
              border: 'none',
              borderRadius: 8,
              background: '#fff',
              boxShadow: 'inset 0 0 0 1px #E3E6EA',
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              cursor: 'pointer',
              fontFamily: 'inherit',
              color: '#0B1B2B',
            }}
          >
            <Ic d='<rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path>' s={13} />
            <span style={{ flex: 1, minWidth: 0, textAlign: 'start', fontSize: 10.5, fontWeight: 600, whiteSpace: 'nowrap' }}>{pLabel(period)}</span>
            <Ic
              d='<path d="m6 9 6 6 6-6"></path>'
              s={12}
              sw={2.5}
              style={{ color: '#0E7F5E', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}
            />
          </button>
          {open && (
            <div
              role="listbox"
              style={{
                position: 'absolute',
                insetInlineEnd: 0,
                top: 36,
                width: 150,
                zIndex: 20,
                background: '#fff',
                borderRadius: 10,
                boxShadow: '0 8px 24px rgba(1,29,50,.14),inset 0 0 0 1px #E9ECEF',
                padding: 5,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              {PERIODS.map((p) => (
                <button
                  key={p}
                  type="button"
                  role="option"
                  aria-selected={p === period}
                  className="rsum-opt"
                  onClick={() => {
                    setPeriod(p);
                    setOpen(false);
                  }}
                  style={{
                    height: 28,
                    border: 'none',
                    borderRadius: 8,
                    background: p === period ? '#E7F8EF' : 'transparent',
                    padding: '0 9px',
                    display: 'flex',
                    alignItems: 'center',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    textAlign: 'start',
                    fontSize: 10.5,
                    fontWeight: 600,
                    color: p === period ? '#0E7F5E' : '#0B1B2B',
                  }}
                >
                  {pLabel(p)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 0, boxSizing: 'border-box', padding: '12px 16px 14px', display: 'flex' }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Detail tiles, all from the same vehicles as the bars (the Humidity Graph's tile look). */}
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
                  <span dir="ltr" style={{ fontSize: 16, lineHeight: '18px', fontWeight: 700, color: k.fg }}>{k.value}</span>
                  {k.note && <bdi style={{ fontSize: 10, fontWeight: 600, color: '#748093', overflow: 'hidden', textOverflow: 'ellipsis' }}>{k.note}</bdi>}
                </span>
              </div>
            ))}
          </div>
          {!picked ? (
            <div style={{ flex: 1, minHeight: 0, borderRadius: 10, boxShadow: 'inset 0 0 0 1px #E9ECEF', padding: '8px 10px 4px', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexShrink: 0 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#0B1B2B' }}>{tt('rangeSummary.rowsTitle')}</span>
                <span style={{ marginInlineStart: 'auto', fontSize: 10, color: '#94A0AF' }}>{tt('rangeSummary.barNote', { n: total })}</span>
              </div>
              {/* Bar chart: one column per band, height = share of the vehicles (0–100 %). */}
              {/* 15 Dec 2026 (Azeem): axis titles: x = time at the allowed temperature (the bands), y = share of the vehicles. */}
              <AxisFrame x={tt('common.axis.inRangeBand')} y={tt('common.axis.vehiclesShare')}>
                <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '34px minmax(0,1fr)', gridTemplateRows: 'minmax(0,1fr) 34px' }}>
                  <div style={{ paddingTop: 34, minHeight: 0 }}>
                    <div style={{ position: 'relative', height: '100%' }}>
                      {ticks.map((t) => (
                        <span key={t} dir="ltr" style={{ position: 'absolute', insetInlineEnd: 6, top: `${100 - hPct(t)}%`, transform: 'translateY(-50%)', fontSize: 9.5, fontWeight: 600, color: '#94A0AF' }}>
                          {t}%
                        </span>
                      ))}
                    </div>
                  </div>
                  <div style={{ paddingTop: 34, minHeight: 0 }}>
                    <div style={{ position: 'relative', height: '100%' }}>
                      {ticks.map((t) => (
                        <span key={t} style={{ position: 'absolute', left: 0, right: 0, top: `${100 - hPct(t)}%`, borderTop: t === 0 ? '1px solid #D5DAE0' : '1px dashed #E9ECEF' }} />
                      ))}
                      <div style={{ position: 'absolute', inset: 0, ...COLS, alignItems: 'end' }}>
                        {shown.map((r) => {
                          const on = hover === r.key;
                          return (
                            <button
                              key={r.key}
                              type="button"
                              disabled={!r.n}
                              title={`${bandName(r.key)} · ${vehTxt(r.n)} · ${r.share}%`}
                              onClick={() => setPick(r.key)}
                              onMouseEnter={() => setHover(r.key)}
                              onMouseLeave={() => setHover(null)}
                              style={{ minWidth: 0, height: '100%', position: 'relative', border: 'none', background: 'none', padding: 0, cursor: r.n ? 'pointer' : 'default', fontFamily: 'inherit' }}
                            >
                              {r.key === 'none' && <span style={SEP_LINE} />}
                              <span
                                style={{
                                  position: 'absolute',
                                  bottom: 0,
                                  insetInlineStart: 4,
                                  insetInlineEnd: 4,
                                  height: `${hPct(r.share)}%`,
                                  minHeight: r.n ? 4 : 0,
                                  borderRadius: '7px 7px 2px 2px',
                                  background: `linear-gradient(180deg, ${r.color} 0%, ${r.color}C0 100%)`,
                                  boxShadow: on ? `0 0 0 2px #fff, 0 0 0 3.5px ${r.color}` : 'none',
                                  transition: 'height .3s',
                                }}
                              />
                              <span style={{ position: 'absolute', left: -14, right: -14, bottom: `calc(${hPct(r.share)}% + 4px)`, display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.2 }}>
                                <b dir="ltr" style={{ fontSize: 13, fontWeight: 800, color: r.n ? r.color : '#94A0AF' }}>{r.share}%</b>
                                {r.n > 0 && <span style={{ fontSize: 9.5, color: '#748093', whiteSpace: 'nowrap' }}>{vehTxt(r.n)}</span>}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <div />
                  <div style={{ ...COLS, alignItems: 'start' }}>
                    {shown.map((r) => {
                      const bad = worst?.key === r.key;
                      return (
                        <span key={r.key} title={bad ? tt('rangeSummary.attention') : undefined} style={{ minWidth: 0, position: 'relative', paddingTop: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, textAlign: 'center' }}>
                          {r.key === 'none' && <span style={SEP_LINE} />}
                          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10.5, fontWeight: 700, lineHeight: 1.2, whiteSpace: r.key === 'none' ? 'normal' : 'nowrap', color: bad ? r.color : '#0B1B2B' }}>
                            {/* 18 Dec 2026: the worst band below 80 % shows a warning sign instead of its dot ("Needs attention" on hover) */}
                            {bad ? <span style={{ display: 'inline-flex', color: r.color, flexShrink: 0 }}><Ic d={WARN} s={11} /></span> : <span style={{ width: 8, height: 8, borderRadius: 2, background: r.color, flexShrink: 0 }} />}
                            {r.key === 'none' ? tt('rangeSummary.noReadings') : isoNum(r.label)}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              </AxisFrame>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                <button
                  type="button"
                  className="rsum-back"
                  onClick={() => setPick(null)}
                  aria-label={tt('rangeSummary.back')}
                  title={tt('rangeSummary.back')}
                  style={{
                    width: 26,
                    height: 26,
                    border: 'none',
                    borderRadius: 8,
                    background: '#fff',
                    boxShadow: 'inset 0 0 0 1px #E3E6EA',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                    color: '#0B1B2B',
                  }}
                >
                  <Ic d='<path d="m15 18-6-6 6-6"/>' s={14} style={{ transform: document.documentElement.dir === 'rtl' ? 'scaleX(-1)' : undefined }} />
                </button>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: picked.color, flexShrink: 0 }} />
                <span style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {bandName(picked.key)} · {vehTxt(picked.n)} · <bdi dir="ltr">{picked.share}%</bdi>
                </span>
              </div>
              <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 5 }}>
                {picked.list.map((v) => (
                  <div
                    key={v.id}
                    style={{
                      flexShrink: 0,
                      height: 42,
                      borderRadius: 10,
                      background: '#F7F8FA',
                      boxShadow: 'inset 0 0 0 1px #EEF0F2',
                      padding: '0 12px',
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0,1fr) 110px 52px',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <b style={{ fontSize: 12 }}>
                        <bdi>{v.plate}</bdi>
                      </b>
                      <span style={{ fontSize: 10, color: '#748093', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v.name}</span>
                    </span>
                    <span style={{ height: 6, borderRadius: 99, background: '#E9ECEF', overflow: 'hidden' }} dir="ltr">
                      <span style={{ display: 'block', height: '100%', width: `${Math.max(0, Math.min(100, v.pct ?? 0))}%`, background: picked.color, borderRadius: 99 }} />
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 800, color: v.pct == null ? '#94A0AF' : picked.color, textAlign: 'end' }} dir="ltr">
                      {v.pct == null ? '—' : v.pct + '%'}
                    </span>
                  </div>
                ))}
              </div>
              <span style={{ fontSize: 10, color: '#94A0AF', flexShrink: 0 }}>{tt('rangeSummary.listNote')}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
