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
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { TempData } from '../data';
import { CARD, Ic, useLang } from '../kit';
import { register, tt } from '../locales';
import { coolingExpense } from '../locales/coolingExpense';
import { hsh, SLOT, type TempRecord } from '../../../shared/temp';
import { fmtLocalDate, monthShort } from '../../../shared/time';
import { CostHeatChart, type HeatPoint } from './CostHeatChart';
import { AxisFrame } from './chartHover';
import { PeriodDd, type Period } from './PeriodDd';
import './CoolingExpense.css';

register('coolingExpense', coolingExpense);

const SLOT_H = SLOT / 60;
const T = (k: string, o?: Record<string, unknown>) => tt('coolingExpense.' + k, o);
const en = (v: number) => v.toLocaleString('en-US');
const hrs = (v: number) => T('hrs', { v: v >= 100 ? en(Math.round(v)) : Math.round(v * 10) / 10 });
const kms = (v: number) => T('km', { v: en(Math.round(v)) });
const sar = (v: number) => T('sar', { v: en(Math.round(v)) });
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

function computeRows(data: TempData, per: Period): Row[] {
  const out: Row[] = [];
  for (const v of data.temp.inputs) {
    const t0 = data.temp.get(v.id, 0);
    if (!t0.hasSensor) continue;
    const rate = data.rateOf(v.id);
    const cs = data.temp.cool(v.id, rate);
    const use = cs.use;
    // 22 Dec 2026: with both mileages set (Temperature Setup) the reefer fuel is the extra fuel for the km driven
    const perKm = cs.mileageOwn ? 1 / cs.mOn - 1 / cs.mOff : 0;
    const row: Row = { id: v.id, plate: v.plate, model: '', onH: 0, km: 0, days: 0, use, rate, L: 0, cost: 0, from: null, to: null };
    for (const n of PER[per]) {
      const t = data.temp.get(v.id, n);
      if (!t.hasSensor) continue;
      const d = dayCalc(t, n);
      row.onH += d.onH;
      row.km += d.km;
      row.L += cs.mileageOwn ? d.km * perKm : d.onH * use;
      if (d.onH > 0) row.days++;
      if (PER[per].length === 1) {
        row.from = d.from;
        row.to = d.to;
      }
    }
    row.cost = row.L * rate;
    const fv = data.byId.get(v.id);
    row.model = fv?.name || ''; // P-0079: the operator's tag ID, never the call sign
    out.push(row);
  }
  return out;
}

/** The fleet's cooling cost along the period (14 Dec 2026): one point per hour for one day, one per day
 *  (oldest first) for 7 / 30 days. Same rule as the tiles: each 5-minute reading while the vehicle is on
 *  costs SLOT_H × Cooling Fuel Use (L/h) × fuel price. Today stops at the current hour. */
function costSeries(data: TempData, per: Period): { points: HeatPoint[]; slots: number; every: number } {
  const days = PER[per];
  const one = days.length === 1;
  const nowH = Math.floor((data.temp.now * SLOT) / 60);
  const count = one ? (days[0] === 0 ? nowH + 1 : 24) : days.length;
  const acc = Array.from({ length: count }, () => ({ v: 0, h: 0, km: 0, vs: new Set<string>() }));
  for (const v of data.temp.inputs) {
    if (!data.temp.get(v.id, 0).hasSensor) continue;
    const rate = data.rateOf(v.id);
    const cs = data.temp.cool(v.id, rate);
    const use = cs.use;
    const perKm = cs.mileageOwn ? 1 / cs.mOn - 1 / cs.mOff : 0;
    days.forEach((n, di) => {
      const t = data.temp.get(v.id, n);
      if (!t.hasSensor) return;
      const w = onWindow(t.plate, n);
      const end = Math.min(w.s + w.len - 1, t.last);
      // the day's km (the tile's figure) spread evenly over its readings while on
      const d = dayCalc(t, n);
      const kmPer = d.onH > 0 ? d.km / (d.onH / SLOT_H) : 0;
      for (let i = w.s; i <= end; i++) {
        if (t.series[i] == null) continue;
        const b = acc[one ? Math.floor((i * SLOT) / 60) : days.length - 1 - di];
        if (!b) continue;
        b.v += (cs.mileageOwn ? kmPer * perKm : SLOT_H * use) * rate;
        b.h += SLOT_H;
        b.km += kmPer;
        b.vs.add(v.id);
      }
    });
  }
  const pad = (x: number) => String(x).padStart(2, '0');
  const points: HeatPoint[] = acc.map((b, i) => {
    let label: string;
    let title: string;
    if (one) {
      label = pad(i) + ':00';
      title = `${pad(i)}:00 – ${pad((i + 1) % 24)}:00`;
    } else {
      const d = new Date(Date.now() - (days.length - 1 - i) * 864e5);
      label = `${d.getDate()} ${monthShort(d.getMonth() + 1)}`;
      title = fmtLocalDate(d);
    }
    return { label, title, v: b.v, h: b.h, km: b.km, n: b.vs.size };
  });
  return { points, slots: one ? 24 : days.length, every: one ? 3 : days.length > 10 ? 5 : 1 };
}

const INFO_D = '<circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4M12 8h.01"></path>';

/** 16 Dec 2026 (the developer's request): the cost rule behind an "i" button in the header; a click
 *  shows it (another click, a click outside or Esc hides it). */
function RuleInfo() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', down);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      window.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <span ref={box} style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      <button
        type="button"
        aria-label={T('info')}
        aria-expanded={open}
        title={open ? undefined : T('info')}
        onClick={() => setOpen((o) => !o)}
        style={{ width: 20, height: 20, padding: 0, border: 'none', borderRadius: '50%', background: open ? '#F0EAFF' : 'transparent', color: open ? '#6B3FE0' : '#94A0AF', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
      >
        <Ic d={INFO_D} s={14} />
      </button>
      {open && (
        <span
          role="tooltip"
          style={{
            position: 'absolute',
            top: 26,
            insetInlineStart: -10,
            zIndex: 30,
            width: 300,
            boxSizing: 'border-box',
            padding: '8px 10px',
            borderRadius: 8,
            background: '#0B1B2B',
            color: '#fff',
            fontSize: 11,
            lineHeight: '16px',
            fontWeight: 500,
            whiteSpace: 'normal',
            boxShadow: '0 8px 24px rgba(1,29,50,.24)',
          }}
        >
          {T('rule')}
        </span>
      )}
    </span>
  );
}

export function CoolingExpense({ data }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const [period, setPeriod] = useState<Period>('yesterday');
  const rows = useMemo(() => computeRows(data, period), [data, period]);

  const totH = rows.reduce((a, r) => a + r.onH, 0);
  const totKm = rows.reduce((a, r) => a + r.km, 0);
  const totCost = rows.reduce((a, r) => a + r.cost, 0);
  const running = rows.filter((r) => r.onH > 0);
  const n = running.length;

  // 15 Dec 2026 (Azeem): the tiles show only their total (no "GPS distance" or "SAR … per vehicle" line);
  // which vehicles the totals cover is said once, in the note row ("All 10 vehicles").
  const days1 = rows[0]?.days ?? 0;
  // 18 Dec 2026 (the developer's request): all four tiles in one colour (the first tile's grey look).
  const kpis = [
    // 17 Dec 2026 (the developer's request: "12 vehicles, why All 10 vehicles?"): a tile like the others
    // saying how many of the vehicles with a sensor ran their reefer in the period ("10 of 12").
    data.single
      ? { label: T('vehDays'), value: String(days1), fg: '#0B1B2B', bg: '#F7F8FA', ring: '#E9ECEF', title: T('vehDaysTip') }
      : { label: T('vehRan'), value: String.fromCharCode(0x2066) + T('vehOf', { n, total: rows.length }) + String.fromCharCode(0x2069), fg: '#0B1B2B', bg: '#F7F8FA', ring: '#E9ECEF', title: T('vehRanTip', { n, total: rows.length }) },
    {
      label: T('kpiOn'),
      value: hrs(totH),
      fg: '#0B1B2B',
      bg: '#F7F8FA',
      ring: '#E9ECEF',
      title: T('kpiOnTip'),
    },
    {
      label: T('kpiKm'),
      value: kms(totKm),
      fg: '#0B1B2B',
      bg: '#F7F8FA',
      ring: '#E9ECEF',
      title: T('kpiKmTip'),
    },
    // 14 Dec 2026 (the developer's request): no Cooling fuel tile (the litres stay in the cost tooltip).
    {
      label: T('kpiCost'),
      value: sar(totCost),
      fg: '#0B1B2B',
      bg: '#F7F8FA',
      ring: '#E9ECEF',
      title: T('kpiCostTip'),
    },
  ];

  const series = useMemo(() => costSeries(data, period), [data, period]);

  const legend = (swatch: CSSProperties, text: string) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#4B5563', whiteSpace: 'nowrap' }}>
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
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ fontSize: 13, lineHeight: '17px', fontWeight: 700, whiteSpace: 'nowrap' }}>{T('title')}</span>
            <RuleInfo />
          </span>
          <span
            style={{ fontSize: 11, lineHeight: '15px', fontWeight: 400, color: '#94A0AF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
          >
            {T('sub')}
          </span>
        </div>
        <PeriodDd value={period} onChange={setPeriod} />
      </div>

      <div style={{ flex: 1, minHeight: 0, boxSizing: 'border-box', padding: '10px 12px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {/* 17 Dec 2026 (the developer's requests): one row of four tiles (vehicles, hours, km, cost), so the chart is taller. */}
        <div style={{ height: 54, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0, height: 54, display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 8 }}>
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
              <span style={{ fontSize: 16, lineHeight: '21px', fontWeight: 700, color: k.fg, whiteSpace: 'nowrap' }}>{k.value}</span>
            </div>
          ))}
        </div>
        </div>

        {/* 14 Dec 2026 (the developer's request with an example): the fleet's cooling cost over the period as a
            heat line (green low → red high): one point per hour (Today / Yesterday) or per day (7 / 30 days). */}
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
            <span style={{ flex: 1, fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap' }}>{T(data.single ? 'chartTitleOne' : 'chartTitle', { u: T(period === 'today' || period === 'yesterday' ? 'unitHour' : 'unitDay') })}</span>
            {legend(
              { width: 44, height: 8, borderRadius: 99, background: 'linear-gradient(90deg, rgb(16,185,129), rgb(250,204,21), rgb(249,115,22), rgb(239,68,68))' },
              T('legHeat'),
            )}
            {legend({ width: 12, height: 0, borderTop: '2px dashed #EF4444' }, T('legPeak'))}
          </div>
          <AxisFrame x={T(period === 'today' || period === 'yesterday' ? 'axisHour' : 'axisDay')} y={T('axisCost')}>
          <CostHeatChart
            points={series.points}
            slots={series.slots}
            every={series.every}
            money={(v) => sar(v)}
            empty={T('noCost')}
            lines={(p) => [
              { label: T('tipCostL'), value: sar(p.v), color: '#FF9A9C' },
              { label: T('tipDevice'), value: hrs(p.h), color: '#C9B5FF' },
              { label: T('tipKmRun'), value: kms(p.km ?? 0), color: '#8FE0B5' },
              { label: T('tipVehicles'), value: String(p.n) },
            ]}
          />
          </AxisFrame>
        </div>
      </div>
    </div>
  );
}
