// Temperature tab › Cooling Expense Monitor. Since 11 Dec 2026 (the developer's request: "hours only,
// no budget; the bar is hours: when the vehicle is on the cooling device is on; and the km run") the
// card shows, per vehicle, the hours the cooling device ran and the km the vehicle ran, with no cost,
// fuel or budget:
// - Device on hours = the time the vehicle is on. The cooling device and the temperature sensor are
//   powered by the vehicle, so the hours it sends readings are the hours the device is on.
// - Km run = the distance the vehicle drove in the same period (GPS).
// - Cooling cost (same day, the developer's request "price also needed") = device on hours × the
//   vehicle's Cooling Fuel Use (L/h, Manage, default 2.0) × its fuel price per litre. No budget.
// The vehicle-on window of each day and the km driven are the design's demo schedule (kept here);
// readings are the shared demo temperature data. Demo data (labelled).
import { useMemo, useState, type CSSProperties } from 'react';
import type { TempData } from '../data';
import { CARD, Ic, useLang } from '../kit';
import { register, tt } from '../locales';
import { coolingExpense } from '../locales/coolingExpense';
import { hhmm, hsh, SLOT, type TempRecord } from '../../../shared/temp';
import { PeriodDd, type Period } from './PeriodDd';
import './CoolingExpense.css';

register('coolingExpense', coolingExpense);

const SLOT_H = SLOT / 60;
const T = (k: string, o?: Record<string, unknown>) => tt('coolingExpense.' + k, o);
const en = (v: number) => v.toLocaleString('en-US');
const hrs = (v: number) => T('hrs', { v: v >= 100 ? en(Math.round(v)) : Math.round(v * 10) / 10 });
const kms = (v: number) => T('km', { v: en(Math.round(v)) });
const sar = (v: number) => T('sar', { v: en(Math.round(v)) });
const sar2 = (v: number) => T('sar', { v: (Math.round(v * 100) / 100).toFixed(2) });
const lit = (v: number) => T('lit', { v: en(Math.round(v)) });
const PURPLE = 'linear-gradient(90deg, #7C4DFF 0%, #B96CE0 100%)';

/* demo: the hours the vehicle (and so the cooling device and sensor) is switched on each day:
   starts 05:00-08:00, runs 9-14 h */
const onWindow = (plate: string, n: number) => {
  const h = hsh(plate + '|on|' + n);
  return { s: 60 + (h % 37), len: 108 + ((h >>> 3) % 61) };
};
/* demo: km driven that day (GPS): 150-260 km a day */
const dayKm = (plate: string, n: number) => 150 + (hsh(plate + '|km|' + n) % 111);

interface Day {
  onH: number;
  km: number;
  /** first and last slot with readings in the on window (one-day periods show them) */
  from: number | null;
  to: number | null;
}

function dayCalc(t: TempRecord, n: number): Day {
  const w = onWindow(t.plate, n);
  const end = Math.min(w.s + w.len - 1, t.last);
  let on = 0;
  let from: number | null = null;
  let to: number | null = null;
  for (let i = w.s; i <= end; i++) {
    if (t.series[i] == null) continue;
    on++;
    if (from == null) from = i;
    to = i;
  }
  const frac = n === 0 ? Math.max(0, Math.min(1, (end - w.s + 1) / w.len)) : 1;
  return { onH: on * SLOT_H, km: on ? dayKm(t.plate, n) * frac : 0, from, to };
}

const PER: Record<Period, number[]> = {
  today: [0],
  yesterday: [1],
  last7: Array.from({ length: 7 }, (_, i) => i),
  last30: Array.from({ length: 30 }, (_, i) => i),
};

interface Row {
  id: string;
  plate: string;
  model: string;
  onH: number;
  km: number;
  days: number;
  /** Cooling Fuel Use (L/h) and fuel price per litre */
  use: number;
  rate: number;
  L: number;
  cost: number;
  from: number | null;
  to: number | null;
}

interface Col extends Row {
  sub: string;
  none: boolean;
}

/** 1, 2, 2.5, 5 × 10^k: a round axis step. */
function niceStep(raw: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 0.1))));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}

function computeRows(data: TempData, per: Period): Row[] {
  const out: Row[] = [];
  for (const v of data.temp.inputs) {
    const t0 = data.temp.get(v.id, 0);
    if (!t0.hasSensor) continue;
    const rate = data.rateOf(v.id);
    const use = data.temp.cool(v.id, rate).use;
    const row: Row = { id: v.id, plate: v.plate, model: '', onH: 0, km: 0, days: 0, use, rate, L: 0, cost: 0, from: null, to: null };
    for (const n of PER[per]) {
      const t = data.temp.get(v.id, n);
      if (!t.hasSensor) continue;
      const d = dayCalc(t, n);
      row.onH += d.onH;
      row.km += d.km;
      if (d.onH > 0) row.days++;
      if (PER[per].length === 1) {
        row.from = d.from;
        row.to = d.to;
      }
    }
    row.L = row.onH * use;
    row.cost = row.L * rate;
    const fv = data.byId.get(v.id);
    row.model = fv?.name || ''; // P-0045: the operator's tag ID, never the call sign
    out.push(row);
  }
  return out;
}

export function CoolingExpense({ data }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const [period, setPeriod] = useState<Period>('yesterday');
  const rows = useMemo(() => computeRows(data, period), [data, period]);
  const oneDay = PER[period].length === 1;

  const totH = rows.reduce((a, r) => a + r.onH, 0);
  const totKm = rows.reduce((a, r) => a + r.km, 0);
  const totL = rows.reduce((a, r) => a + r.L, 0);
  const totCost = rows.reduce((a, r) => a + r.cost, 0);
  const running = rows.filter((r) => r.onH > 0);
  const n = running.length;

  const kpis = [
    {
      label: T('kpiOn'),
      value: hrs(totH),
      sub: T('kpiOnSub', { n }),
      fg: '#7C4DFF',
      bg: '#F7F3FF',
      ring: '#E4DAFB',
      title: T('kpiOnTip'),
    },
    {
      label: T('kpiKm'),
      value: kms(totKm),
      sub: T('kpiKmSub'),
      fg: '#05703A',
      bg: '#EEF8F3',
      ring: '#CFEBDD',
      title: T('kpiKmTip'),
    },
    {
      label: T('kpiFuel'),
      value: lit(totL),
      sub: T('kpiFuelSub', { v: (totH ? totL / totH : 0).toFixed(1) }),
      fg: '#0B1B2B',
      bg: '#F9F9FB',
      ring: '#E9ECEF',
      title: T('kpiFuelTip'),
    },
    {
      label: T('kpiCost'),
      value: sar(totCost),
      sub: T('kpiCostSub', { v: sar(n ? totCost / n : 0) }),
      fg: '#B4232A',
      bg: '#FFF5F5',
      ring: '#F8D7D8',
      title: T('kpiCostTip'),
    },
  ];

  const cols: Col[] = [...rows]
    .sort((a, b) => b.onH - a.onH || b.cost - a.cost)
    .map((r) => {
      const none = r.onH === 0;
      const span = oneDay && r.from != null && r.to != null ? `${hhmm(r.from)} – ${hhmm(r.to + 1)}` : '';
      const sub = none ? T('notOn') : oneDay ? span : T('onDays', { n: r.days });
      return { ...r, sub, none };
    });
  const maxH = Math.max(1, ...rows.map((r) => r.onH));
  const step = niceStep(maxH / 4);
  const top = step * Math.ceil(maxH / step);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, k) => k * step);
  const [hover, setHover] = useState<number | null>(null);

  const legend = (swatch: CSSProperties, text: string) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10, color: '#4B5563', whiteSpace: 'nowrap' }}>
      <span style={swatch} />
      {text}
    </span>
  );

  return (
    <div style={{ ...CARD, height: 440, flexShrink: 0 }}>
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
            background: PURPLE,
            boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,.35)',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            textShadow: '0 1px 2px rgba(1,29,50,.35)',
          }}
        >
          <Ic d='<path d="M3 3v18h18"></path><path d="M7 15h3v3H7zM12 11h3v7h-3zM17 7h3v11h-3z"></path>' s={15} />
        </span>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0 }}>
          <span style={{ fontSize: 13, lineHeight: '17px', fontWeight: 700, whiteSpace: 'nowrap' }}>{T('title')}</span>
          <span
            style={{ fontSize: 11, lineHeight: '15px', fontWeight: 400, color: '#94A0AF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
          >
            {T('sub') + ' · ' + tt('common.demoData')}
          </span>
        </div>
        <PeriodDd value={period} onChange={setPeriod} />
      </div>

      <div style={{ flex: 1, minHeight: 0, boxSizing: 'border-box', padding: '10px 12px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div
          title={T('rule')}
          style={{ height: 22, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: 10.5, color: '#748093', whiteSpace: 'nowrap' }}
        >
          <Ic d='<circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4M12 8h.01"></path>' s={13} />
          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{T('rule')}</span>
        </div>
        <div style={{ height: 54, flexShrink: 0, display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 8 }}>
          {kpis.map((k, i) => (
            <div
              key={i}
              title={k.title}
              style={{
                borderRadius: 10,
                background: k.bg,
                boxShadow: `inset 0 0 0 1px ${k.ring}`,
                padding: '7px 10px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minWidth: 0,
              }}
            >
              <span
                style={{ fontSize: 10, lineHeight: '13px', fontWeight: 500, color: '#4B5563', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
              >
                {k.label}
              </span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0 }}>
                <span style={{ fontSize: 16, lineHeight: '21px', fontWeight: 700, color: k.fg, whiteSpace: 'nowrap' }}>{k.value}</span>
                <span style={{ fontSize: 10, color: '#748093', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{k.sub}</span>
              </div>
            </div>
          ))}
        </div>

        {/* 11 Dec 2026 (the developer's request: no km bar, a clearer chart): one column per vehicle,
            height = device on hours (value on top), plate and cooling cost under it, and the vehicle's
            full figures in a card on hover. */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            borderRadius: 10,
            boxShadow: 'inset 0 0 0 1px #E9ECEF',
            padding: '8px 12px 6px',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
            <span style={{ flex: 1, fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap' }}>{T('chartTitle')}</span>
            {legend({ width: 10, height: 10, borderRadius: 3, background: PURPLE }, T('legOn'))}
            {legend({ width: 8, height: 8, borderRadius: 99, background: '#B4232A' }, T('legCost'))}
          </div>
          <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: 6 }}>
            {/* y axis */}
            <div style={{ width: 30, flexShrink: 0, position: 'relative', marginBottom: 34, marginTop: 16 }}>
              {ticks.map((v) => (
                <span
                  key={v}
                  style={{
                    position: 'absolute',
                    insetInlineEnd: 0,
                    bottom: `${(v / top) * 100}%`,
                    transform: 'translateY(50%)',
                    fontSize: 9.5,
                    color: '#94A0AF',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {hrs(v)}
                </span>
              ))}
            </div>
            <div className="tce-list" style={{ flex: 1, minWidth: 0, overflowX: 'auto', overflowY: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  minWidth: cols.length * 46,
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {/* plot */}
                <div style={{ flex: 1, minHeight: 0, position: 'relative', marginTop: 16 }}>
                  {ticks.map((v) => (
                    <div
                      key={v}
                      style={{
                        position: 'absolute',
                        insetInline: 0,
                        bottom: `${(v / top) * 100}%`,
                        borderTop: v === 0 ? '1px solid #D5DAE1' : '1px dashed #EEF0F2',
                      }}
                    />
                  ))}
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', zIndex: 1 }}>
                    {cols.map((c, i) => {
                      const on = hover === i;
                      return (
                        <div
                          key={c.id}
                          onMouseEnter={() => setHover(i)}
                          onMouseLeave={() => setHover((h) => (h === i ? null : h))}
                          style={{
                            flex: 1,
                            minWidth: 0,
                            position: 'relative',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'flex-end',
                            alignItems: 'center',
                            borderRadius: 6,
                            background: on ? 'rgba(124,77,255,.06)' : 'transparent',
                            cursor: 'default',
                          }}
                        >
                          <span
                            style={{
                              fontSize: 10.5,
                              fontWeight: 700,
                              color: c.none ? '#94A0AF' : '#7C4DFF',
                              whiteSpace: 'nowrap',
                              marginBottom: 3,
                            }}
                          >
                            {c.none ? '—' : hrs(c.onH)}
                          </span>
                          <div
                            style={{
                              width: '58%',
                              maxWidth: 30,
                              height: `${(c.onH / top) * 100}%`,
                              minHeight: c.none ? 0 : 3,
                              borderRadius: '6px 6px 2px 2px',
                              background: 'linear-gradient(180deg, #7C4DFF 0%, #B96CE0 100%)',
                              boxShadow: on ? '0 0 0 2px rgba(124,77,255,.25)' : 'none',
                              transition: 'height .4s ease',
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  {hover != null && cols[hover] && (
                    <ColTip c={cols[hover]} i={hover} n={cols.length} />
                  )}
                </div>
                {/* x labels: plate, cost */}
                <div style={{ height: 34, flexShrink: 0, display: 'flex' }}>
                  {cols.map((c, i) => (
                    <div
                      key={c.id}
                      onMouseEnter={() => setHover(i)}
                      onMouseLeave={() => setHover((h) => (h === i ? null : h))}
                      style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 4 }}
                    >
                      <span style={{ fontSize: 10, fontWeight: 600, whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        <bdi>{c.plate}</bdi>
                      </span>
                      <span style={{ fontSize: 10, fontWeight: 700, color: c.none ? '#94A0AF' : '#B4232A', whiteSpace: 'nowrap' }}>
                        {c.none ? '—' : sar(c.cost)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Hover card of one column: the vehicle's figures for the period. */
function ColTip({ c, i, n }: { c: Col; i: number; n: number }) {
  // beside the column, towards the middle of the chart, so it never runs out of the card
  const side: CSSProperties =
    i < n / 2
      ? { insetInlineStart: `calc(${((i + 1) / n) * 100}% + 4px)` }
      : { insetInlineEnd: `calc(${((n - i) / n) * 100}% + 4px)` };
  const line = (l: string, v: string, fg = '#fff') => (
    <div style={{ display: 'flex', gap: 12, justifyContent: 'space-between', fontSize: 11, lineHeight: '17px' }}>
      <span style={{ color: '#AEB7C4' }}>{l}</span>
      <b style={{ color: fg, whiteSpace: 'nowrap' }}>
        <bdi>{v}</bdi>
      </b>
    </div>
  );
  return (
    <div
      style={{
        position: 'absolute',
        ...side,
        top: '50%',
        transform: 'translateY(-50%)',
        zIndex: 6,
        minWidth: 190,
        padding: '8px 10px',
        borderRadius: 10,
        background: '#0B1B2B',
        color: '#fff',
        boxShadow: '0 8px 24px rgba(1,29,50,.28)',
        pointerEvents: 'none',
      }}
    >
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 2 }}>
        <bdi>{c.plate}</bdi>
        {c.model ? <span style={{ fontWeight: 500, color: '#AEB7C4' }}> · {c.model}</span> : null}
      </div>
      {c.none ? (
        <div style={{ fontSize: 11, color: '#AEB7C4' }}>{T('notOnTip')}</div>
      ) : (
        <>
          {line(T('tipOnTime'), c.sub)}
          {line(T('tipDevice'), hrs(c.onH), '#C9B5FF')}
          {line(T('tipKmRun'), kms(c.km), '#7FE0B5')}
          {line(T('tipFuel'), `${lit(c.L)} (${c.use} L/h)`)}
          {line(T('tipPrice'), sar2(c.rate) + '/L')}
          {line(T('tipCostL'), sar(c.cost), '#FF9A9C')}
        </>
      )}
    </div>
  );
}
