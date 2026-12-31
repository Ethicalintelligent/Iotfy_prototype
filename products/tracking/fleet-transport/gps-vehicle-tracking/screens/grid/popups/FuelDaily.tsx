// Fuel Details popup › Daily Consumption & Refuelling (30 Dec 2026, dev/irfan, prompts P-0186 / P-0189).
// P-0189 (the developer: "one line: that day the vehicle starts with e.g. 200 L, while running it slowly goes down,
// then a refill makes the line go up"): ONE day picked in a date dropdown (only the applicable dates: today when the
// sensor reports, and each of the last 7 days with fuel data; 30 days until P-0192), drawn as a single tank-level line in litres:
// - start level = the day's end level + fuel consumed + theft − refuelled (end level: today the level now, earlier
//   days the day's last reading `endPct`), so the line always ends on the real end level;
// - the level goes down with the day's consumption spread over the hours (the Dashboard's driving pattern, as Fuel
//   Consumption & Refuelling), jumps up at each refuel and drops at each theft (times: today the fuel events,
//   earlier days the Fuel Activity Timeline's demo times, so the widgets agree); today stops at now.
// The line never goes above the tank capacity (the start level is lowered when needed). Figures: start level, fuel consumed, fuel refilled (with cost), end level / level now. Demo, as the popup.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { SAR, hsh, litres2, type FuelRecord } from '../../shared/fuel';
import { CTip, Dd, type TipAt } from '../../dash/fuel/parts';
import { I, SectionHead, clock12, fmtDay, rng } from './kit';
import { pt } from './locales';
import { unitText } from '../locales';
import '../fuel.css';
import '../../dash/fuel.css';

const ICON = '<path d="M3 3v18h18"/><path d="m7 9 4 3 3-2 6 6"/><path d="M14 4h6v6"/>';
/** The Dashboard's hourly driving pattern (as FuelFlow.tsx). */
const H24P = [
  0.2, 0.15, 0.1, 0.1, 0.15, 0.4, 0.9, 1.4, 1.6, 1.3, 1.1, 1.0, 1.1, 1.0, 1.0, 1.1, 1.3, 1.6, 1.5, 1.1, 0.8,
  0.6, 0.4, 0.3,
];
const DAYS = 7; // P-0192 (the developer: "show only last 7 days"): yesterday back to 7 days ago, as the popup's Last 7 days
const STEP = 15; // minutes between line points
/** Level line blue; refuel green; theft red. */
const LINE = { a: '#4D8EFF', b: '#0350CC' };
// P-0204: the Day-wise tile colours
const REFUEL = '#009863';
const THEFT = '#F90507';
const muted = 'var(--stx-fg-4b5563, #4B5563)';
const dateOf = (back: number) => {
  const d = new Date();
  d.setDate(d.getDate() - back);
  return d;
};
const niceTop = (max: number) => {
  if (max <= 0) return 4;
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag * 4;
};
const L_ = (n: number) => unitText(litres2(n) + ' L');
interface Ev {
  k: 'refuel' | 'theft';
  m: number; // minute of the day
  l: number;
}

export function FuelDaily({ fu, plate, rate }: { fu: FuelRecord; plate: string; rate: number }) {
  /** the applicable dates: today with a reading, then each earlier day with fuel data */
  const dates = useMemo(() => {
    const out: number[] = [];
    if (!fu.noData) out.push(0);
    for (let b = 1; b <= DAYS; b++) {
      const h = fu.history30[b - 1];
      if (h && ((h.consumed || 0) > 0 || (h.refuelled || 0) > 0)) out.push(b);
    }
    return out;
  }, [fu]);
  const [pick, setPick] = useState<number | null>(null);
  const back = pick ?? (dates.includes(1) ? 1 : (dates[0] ?? 1));
  const [tip, setTip] = useState<TipAt>(null);
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    document.addEventListener('scroll', hide, true);
    return () => document.removeEventListener('scroll', hide, true);
  }, [tip]);

  const day = useMemo(() => {
    const cap = fu.capacity || 0;
    const nowD = new Date();
    const nowM = nowD.getHours() * 60 + nowD.getMinutes();
    const endM = back === 0 ? nowM : 1440;
    const h = back ? fu.history30[back - 1] : undefined;
    const consumed = back ? (h?.consumed ?? 0) : fu.consumed || 0;
    const refuelled = back ? (h?.refuelled ?? 0) : fu.refuel || 0;
    const theft = back ? (h?.theft ?? 0) : fu.theft || 0;
    const endL = back ? (((h?.endPct ?? fu.levelPct) / 100) * cap) : fu.levelL;
    const startRaw = Math.max(0, endL + consumed + theft - refuelled);
    // refuel / theft times
    const evs: Ev[] = [];
    if (!back) {
      fu.events.forEach((e) => {
        if ((e.kind === 'refuel' || e.kind === 'theft') && e.litres) evs.push({ k: e.kind, m: Math.min(endM, Math.round(e.hour * 60)), l: e.litres });
      });
    } else {
      // the Fuel Activity Timeline's demo times (same seed and order), so both widgets agree
      const r = rng(plate + 'fat' + back);
      if (refuelled) evs.push({ k: 'refuel', m: (7 + Math.floor(r() * 11)) * 60 + Math.floor(r() * 60), l: refuelled });
      if (theft) evs.push({ k: 'theft', m: (1 + Math.floor(r() * 3)) * 60 + Math.floor(r() * 60), l: theft });
    }
    evs.sort((a, b) => a.m - b.m);
    // consumption spread over the elapsed hours with the driving pattern
    const w = (hd: number) => H24P[hd]! * (0.75 + ((hsh(plate + ':' + hd) >>> 3) % 50) / 100);
    let wSum = 0;
    for (let hd = 0; hd < 24; hd++) {
      const a = hd * 60;
      wSum += w(hd) * Math.max(0, Math.min(60, endM - a)) / 60;
    }
    const usedTo = (m: number) => {
      if (!wSum) return 0;
      let s = 0;
      for (let hd = 0; hd < 24; hd++) s += (w(hd) * Math.max(0, Math.min(60, Math.min(m, endM) - hd * 60))) / 60;
      return (consumed * s) / wSum;
    };
    const evTo = (m: number, incl: boolean) =>
      evs.reduce((s, e) => s + ((incl ? e.m <= m : e.m < m) ? (e.k === 'refuel' ? e.l : -e.l) : 0), 0);
    const ms = new Set<number>();
    for (let m = 0; m <= endM; m += STEP) ms.add(m);
    ms.add(endM);
    evs.forEach((e) => ms.add(e.m));
    // The tank never holds more than its capacity: when the day's figures would lift the line above it (a refill on
    // a tank that is still too full; the demo history does not check the tank size), the start level is lowered just
    // enough for the highest point to reach the capacity, so the line keeps its shape and the boxes still add up.
    const peak = Math.max(...[...ms].map((m) => startRaw - usedTo(m) + evTo(m, true)));
    const startL = Math.max(0, cap && peak > cap ? startRaw - (peak - cap) : Math.min(startRaw, cap || startRaw));
    const levelAt = (m: number, incl = true) => Math.max(0, startL - usedTo(m) + evTo(m, incl));
    const pts: { m: number; l: number }[] = [];
    [...ms].sort((a, b) => a - b).forEach((m) => {
      if (evs.some((e) => e.m === m)) pts.push({ m, l: levelAt(m, false) });
      pts.push({ m, l: levelAt(m) });
    });
    return { cap, startL, endL: levelAt(endM), consumed, refuelled, theft, evs, pts, endM, levelAt };
  }, [fu, plate, back]);

  if (!dates.length) return null;
  const label = (b: number) => (b === 0 ? pt('fuel.dcrToday') : b === 1 ? `${pt('fuel.yesterday')} · ${fmtDay(dateOf(1))}` : fmtDay(dateOf(b)));

  // chart
  const W = 1180;
  const H = 230;
  const Lp = 54;
  const R = 16;
  const T = 26;
  const B = 30;
  const iw = W - Lp - R;
  const ih = H - T - B;
  const base = T + ih;
  const top = niceTop(Math.max(day.cap, ...day.pts.map((p) => p.l), 1));
  const xOf = (m: number) => Lp + (m / 1440) * iw;
  const yOf = (l: number) => base - (l / top) * ih;
  const line = day.pts.map((p, i) => `${i ? 'L' : 'M'}${xOf(p.m).toFixed(1)},${yOf(p.l).toFixed(1)}`).join('');
  const last = day.pts[day.pts.length - 1]!;
  const area = `${line}L${xOf(last.m).toFixed(1)},${base}L${xOf(0).toFixed(1)},${base}Z`;
  const slots = Math.ceil(day.endM / 30);

  const tipBody = (m: number): ReactNode => {
    const lv = day.levelAt(m);
    const near = day.evs.filter((e) => Math.abs(e.m - m) <= 15);
    return (
      <>
        <div className="ct1">
          <span>{label(back).replace(/^.* · /, '') + ' · ' + clock12(m)}</span>
        </div>
        <div className="ct2">
          <div className="ctt">
            <span>{pt('fuel.dcrLevel')}</span>
            <b>{L_(lv) + (day.cap ? ` (${Math.round((lv / day.cap) * 100)}%)` : '')}</b>
          </div>
          {near.map((e, i) => (
            <div className="ctt" key={i}>
              <span style={{ color: e.k === 'refuel' ? '#6EE7B7' : '#FCA5A5' }}>{pt(e.k === 'refuel' ? 'fuel.dcrRefuel' : 'fuel.dcrTheft') + ' · ' + clock12(e.m)}</span>
              <b>{(e.k === 'refuel' ? '+' : '−') + L_(e.l)}</b>
            </div>
          ))}
        </div>
      </>
    );
  };
  const box = (l: string, v: string, extra?: string) => (
    <div>
      <span>{l}</span>
      <b>
        <bdi>{v}</bdi>
        {extra ? <small> {extra}</small> : null}
      </b>
    </div>
  );
  const dot = (c: string) => <span style={{ width: 10, height: 10, borderRadius: '50%', background: c, boxShadow: '0 0 0 2px #fff inset' }} />;

  return (
    <section aria-label={pt('fuel.dcrTitle')} className="pp-card fd-card fd-dcr" data-dft="">
      <SectionHead
        icon={<I d={ICON} size={16} />}
        tone="green"
        title={pt('fuel.dcrTitle')}
        sub={pt('fuel.dcrSub')}
        extra={
          <span data-dft="" style={{ marginInlineStart: 'auto', display: 'inline-flex' }}>
            <Dd id="fd-dcr-day" cur={String(back)} label={pt('fuel.dcrDate')} opts={dates.map((b) => [String(b), label(b)])} onPick={(v) => setPick(+v)} />
          </span>
        }
      />
      <div className="odtt" style={{ gridTemplateColumns: 'repeat(4,minmax(0,1fr))' }}>
        {box(pt('fuel.dcrStart'), L_(day.startL))}
        {/* P-0197: Fuel consumed = driving + idle + high consumption + theft */}
        {box(pt('fuel.dcrCons'), L_(day.consumed + day.theft), rate ? SAR((day.consumed + day.theft) * rate) : undefined)}
        {box(pt('fuel.dcrFill'), L_(day.refuelled), rate ? SAR(day.refuelled * rate) : undefined)}
        {box(pt(back ? 'fuel.dcrEnd' : 'fuel.dcrNow'), L_(day.endL))}
      </div>
      <div style={{ minWidth: 0, direction: 'ltr' }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', height: 'auto', overflow: 'visible' }} role="img" aria-label={pt('fuel.dcrAria', { s: L_(day.startL), e: L_(day.endL) })}>
          <defs>
            <linearGradient id="fd-dcr-line" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={LINE.a} />
              <stop offset="1" stopColor={LINE.b} />
            </linearGradient>
            <linearGradient id="fd-dcr-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={LINE.b} stopOpacity=".18" />
              <stop offset="1" stopColor={LINE.b} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((i) => {
            const y = base - (ih * i) / 4;
            return (
              <g key={'g' + i}>
                <line x1={Lp} x2={W - R} y1={y} y2={y} style={{ stroke: 'var(--stx-ln-e3e7ec, #E3E7EC)' }} strokeWidth={1} strokeDasharray={i ? '3 3' : undefined} />
                <text x={Lp - 7} y={y + 4} textAnchor="end" style={{ fill: 'var(--stx-fg-6b7685, #6B7685)', fontSize: 11, fontWeight: 600 }}>
                  {((top * i) / 4).toLocaleString('en-US')}
                </text>
              </g>
            );
          })}
          {/* the tank capacity, dashed */}
          {day.cap > 0 && (
            <g>
              <line x1={Lp} x2={W - R} y1={yOf(day.cap)} y2={yOf(day.cap)} style={{ stroke: '#94A3B8' }} strokeWidth={1} strokeDasharray="6 4" />
              <text x={W - R} y={yOf(day.cap) - 5} textAnchor="end" style={{ fill: muted, fontSize: 10.5, fontWeight: 600 }}>
                {pt('fuel.dcrCap', { v: L_(day.cap) })}
              </text>
            </g>
          )}
          <text transform={`translate(14 ${T + ih / 2}) rotate(-90)`} textAnchor="middle" style={{ fill: 'var(--stx-fg-6b7685, #6B7685)', fontSize: 11, fontWeight: 600 }}>
            {pt('fuel.dcrAxis')}
          </text>
          {Array.from({ length: 9 }, (_, i) => (
            <text key={'x' + i} x={xOf(i * 180)} y={H - 10} textAnchor={i === 0 ? 'start' : i === 8 ? 'end' : 'middle'} style={{ fill: muted, fontSize: 11, fontWeight: 500 }}>
              {String((i * 3) % 24).padStart(2, '0') + ':00'}
            </text>
          ))}
          <path d={area} fill="url(#fd-dcr-area)" />
          <path d={line} fill="none" stroke="url(#fd-dcr-line)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
          {/* refuel / theft marks with their litres */}
          {day.evs.map((e, i) => {
            const x = xOf(e.m);
            const y = yOf(day.levelAt(e.m));
            const c = e.k === 'refuel' ? REFUEL : THEFT;
            const t = (e.k === 'refuel' ? '+' : '−') + L_(e.l);
            const tw = t.length * 6.4 + 14;
            return (
              <g key={i} style={{ pointerEvents: 'none' }}>
                <circle cx={x} cy={y} r={5} fill={c} stroke="#fff" strokeWidth={2} />
                <rect x={x - tw / 2} y={y - 27} width={tw} height={18} rx={9} fill="#fff" stroke={c} strokeWidth={1.2} />
                <text x={x} y={y - 14} textAnchor="middle" style={{ fill: c, fontSize: 11, fontWeight: 700 }}>
                  {t}
                </text>
              </g>
            );
          })}
          {/* the end point (today: now) */}
          <circle cx={xOf(last.m)} cy={yOf(last.l)} r={4.5} fill={LINE.b} stroke="#fff" strokeWidth={2} style={{ pointerEvents: 'none' }} />
          {Array.from({ length: slots }, (_, i) => {
            const m = Math.min(day.endM, i * 30 + 15);
            return (
              <rect
                key={'h' + i}
                x={xOf(i * 30)}
                y={T}
                width={(30 / 1440) * iw}
                height={ih}
                fill="transparent"
                onMouseEnter={(ev) => setTip({ el: ev.currentTarget as unknown as HTMLElement, html: tipBody(m) })}
                onMouseLeave={() => setTip(null)}
              />
            );
          })}
        </svg>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 14, fontSize: 12, fontWeight: 500, color: muted }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 16, height: 3, borderRadius: 2, background: `linear-gradient(90deg, ${LINE.a}, ${LINE.b})` }} />
          {pt('fuel.dcrLevel')}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {dot(REFUEL)}
          {pt('fuel.dcrRefuel')}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {dot(THEFT)}
          {pt('fuel.dcrTheft')}
        </span>
      </div>
      <CTip at={tip} className="ftr-ctip" />
    </section>
  );
}
