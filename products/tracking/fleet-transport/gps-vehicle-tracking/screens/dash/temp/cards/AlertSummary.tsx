// Temperature tab › Temperature Alert Summary (design: "Temp Alert Summary Card.dc.html"; 440px to match
// Cooling Expense Monitor beside it, plus a Caution required row, 11 Dec 2026;
// rows ordered High, Low, Caution required, Reefer off, Humidity out of range, Sensor offline, 14 Dec 2026).
// Alerts per category for Today, Yesterday, Last 7 days and Last 30 days across the fleet (demo readings).
import { useMemo } from 'react';
import { fmtNum } from '@iotify/ui';
import type { TempData } from '../data';
import { Ic, useLang } from '../kit';
import { register, tt } from '../locales';
import { alertSummary } from '../locales/alertSummary';
import './AlertSummary.css';

register('alertSummary', alertSummary);

const PERIODS = ['today', 'yesterday', 'last7', 'last30'] as const;
type Rgb = [number, number, number];
const C: Record<'green' | 'blue' | 'teal' | 'red' | 'amber' | 'violet' | 'orange', Rgb> = {
  green: [20, 165, 100],
  blue: [43, 123, 255],
  teal: [43, 152, 165],
  red: [255, 36, 36],
  amber: [224, 123, 0],
  violet: [109, 40, 217],
  orange: [217, 119, 6],
};
const THERMO = '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>';
type Cat = 'high' | 'low' | 'caution' | 'reefer' | 'hum' | 'dew' | 'offline';
const TEMP_CATS: { key: Cat; c: keyof typeof C; hue: string; d: string }[] = [
  { key: 'high', c: 'green', hue: '#C3161A', d: THERMO + '<path d="M19 10V4M16 7l3-3 3 3"/>' },
  { key: 'low', c: 'blue', hue: '#025EFE', d: THERMO + '<path d="M19 4v6M16 7l3 3 3-3"/>' },
  // 11 Dec 2026 (the developer's request): Caution required, the Status Summary tile's rule per day.
  { key: 'caution', c: 'amber', hue: '#E07B00', d: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>' },
  // 14 Dec 2026 (the developer's request): humidity excursions (too humid or too dry) per day.
  { key: 'hum', c: 'violet', hue: '#6D28D9', d: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>' },
  // 15 Dec 2026: condensation-risk stretches (cargo within 2 °C of its dew point for 30 min or more).
  { key: 'dew', c: 'orange', hue: '#D97706', d: '<path d="M12 3S6 9.5 6 14a6 6 0 0 0 12 0c0-4.5-6-11-6-11Z"/><path d="M9.5 15.5a2.5 2.5 0 0 0 2.5 2"/>' },
  { key: 'reefer', c: 'red', hue: '#7C4DFF', d: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>' },
  { key: 'offline', c: 'teal', hue: '#5B6572', d: '<path d="M12 20h.01"/><path d="M8.5 16.4a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.7"/><path d="M19 12.9a10 10 0 0 0-2-1.5"/><path d="M2 8.8a15 15 0 0 1 4.2-2.6"/><path d="M22 8.8a15 15 0 0 0-11.3-3.8"/><path d="m2 2 20 20"/>' },
];
const ALPHA = [0.13, 0.18, 0.25, 0.34];
const TOTAL_COLORS = ['#0E7F5E', '#025EFE', '#2B98A5', '#C3161A'];
const GRID = '150px repeat(4,minmax(0,1fr))';
type Counts = Record<Cat, number>;

/** Alert counts per period (Today, Yesterday, Last 7 days, Last 30 days), as the design's periodCounts. */
function periodCounts(data: TempData): Counts[] {
  const dayCounts = (day: number): Counts => {
    const n: Counts = { high: 0, low: 0, caution: 0, reefer: 0, hum: 0, dew: 0, offline: 0 };
    for (const v of data.temp.inputs) {
      const t = data.temp.get(v.id, day);
      if (!t.hasSensor) continue;
      for (const x of t.exc) n[x.type === 'high' ? 'high' : 'low']++;
      n.reefer += t.reeferOff.length;
      n.hum += t.hExc.length;
      n.dew += t.dewRisk.length;
      // Caution required (14 Dec 2026): each stretch more than CAUTION_MARGIN °C outside the range.
      n.caution += t.caution.length;
      if (day === 0) n.offline += t.events.filter((x) => x.kind === 'offline').length;
    }
    return n;
  };
  const days = Array.from({ length: 30 }, (_, d) => dayCounts(d));
  const sum = (from: number, to: number): Counts => {
    const o: Counts = { high: 0, low: 0, caution: 0, reefer: 0, hum: 0, dew: 0, offline: 0 };
    for (const c of TEMP_CATS) for (let d = from; d <= to; d++) o[c.key] += days[d]?.[c.key] ?? 0;
    return o;
  };
  const empty: Counts = { high: 0, low: 0, caution: 0, reefer: 0, hum: 0, dew: 0, offline: 0 };
  return [days[0] ?? empty, days[1] ?? empty, sum(0, 6), sum(0, 29)];
}

export function AlertSummary({ data }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const per = useMemo(() => periodCounts(data), [data]);
  const rows = TEMP_CATS.map((cat) => per.map((p) => p[cat.key]));
  const totals = PERIODS.map((_, pi) => rows.reduce((a, row) => a + (row[pi] ?? 0), 0));

  return (
    <div
      data-screen-label="Temp Alert Summary Card"
      style={{
        width: '100%',
        height: data.single ? '100%' : 440, // in Grid View's popup the row's height (its rows scroll)
        boxSizing: 'border-box',
        flexShrink: 0,
        background: '#fff',
        borderRadius: 14,
        boxShadow: '0 2px 10px rgba(1,29,50,.06),inset 0 0 0 1px #E9ECEF',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: "'Instrument Sans','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
        color: '#0B1B2B',
        minWidth: 0,
      }}
    >
      <div style={{ height: 62, flexShrink: 0, boxSizing: 'border-box', padding: '0 16px', display: 'flex', alignItems: 'center', gap: 11, boxShadow: 'inset 0 -1px 0 #EEF0F2' }}>
        <span
          style={{
            width: 30,
            height: 30,
            borderRadius: 8,
            background: 'linear-gradient(135deg,#FF1F1F 0%,#FF6B6B 100%)',
            boxShadow: 'inset 0 0 0 1.5px #FF8A8A',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            textShadow: '0 1px 2px rgba(1,29,50,.35)',
          }}
        >
          <Ic
            s={15}
            d='<path d="M10.27 21a2 2 0 0 0 3.46 0"/><path d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33"/>'
          />
        </span>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0 }}>
          <span style={{ fontSize: 13, lineHeight: '17px', fontWeight: 700, whiteSpace: 'nowrap' }}>{tt('alertSummary.title')}</span>
          <span style={{ fontSize: 11, lineHeight: '15px', fontWeight: 400, color: '#94A0AF', whiteSpace: 'nowrap' }}>{tt('alertSummary.sub')}</span>
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0, boxSizing: 'border-box', padding: '6px 10px 10px', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ height: 28, flexShrink: 0, display: 'grid', gridTemplateColumns: GRID, gap: 5, alignItems: 'center' }}>
          <span style={{ paddingInlineStart: 8, fontSize: 10, fontWeight: 600, color: '#0B1B2B' }}>{tt('alertSummary.category')}</span>
          {PERIODS.map((p) => (
            <span key={p} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, fontSize: 10, fontWeight: 600, color: '#0B1B2B', whiteSpace: 'nowrap' }}>
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="#0E7F5E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0 }}>
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              {tt('common.period.' + p)}
            </span>
          ))}
        </div>
        <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateRows: `repeat(${TEMP_CATS.length},${data.single ? '38px' : 'minmax(0,1fr)'})`, gap: 4, overflowY: data.single ? 'auto' : undefined }}>
          {TEMP_CATS.map((cat, ci) => {
            const [r, g, b] = C[cat.c];
            const name = tt('alertSummary.cat.' + cat.key);
            return (
              <div key={cat.key} style={{ display: 'grid', gridTemplateColumns: GRID, gap: 5, minHeight: 0 }}>
                <div
                  title={cat.key === 'hum' || cat.key === 'dew' ? tt('alertSummary.catTip.' + cat.key) : undefined}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', minWidth: 0 }}
                >
                  <span style={{ color: cat.hue, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                    <Ic d={cat.d} s={15} sw={2.2} />
                  </span>
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0B1B2B', whiteSpace: 'nowrap' }}>{name}</span>
                </div>
                {PERIODS.map((p, pi) => {
                  const n = rows[ci]?.[pi] ?? 0;
                  const tot = totals[pi] ?? 0;
                  const a = ALPHA[pi] ?? 0.13;
                  return (
                    <div
                      key={p}
                      className="tas-cell"
                      title={tt('alertSummary.tip', {
                        cat: name,
                        period: tt('common.period.' + p),
                        n: fmtNum(n),
                        p: fmtNum(tot ? Math.round((n / tot) * 1000) / 10 : 0),
                      })}
                      style={{
                        borderRadius: 8,
                        background: `linear-gradient(180deg, rgba(255,255,255,.6) 0%, rgba(255,255,255,.12) 48%, rgba(255,255,255,0) 52%), linear-gradient(135deg, rgba(${r},${g},${b},${a * 0.7}) 0%, rgba(${r},${g},${b},${a * 1.5}) 100%)`,
                        boxShadow: `inset 0 1px 0 rgba(255,255,255,.95), inset 0 -1px 0 rgba(${r},${g},${b},.18), inset 0 0 0 1px rgba(${r},${g},${b},.24), 0 2px 6px rgba(${r},${g},${b},.14)`,
                        backdropFilter: 'blur(6px)',
                        WebkitBackdropFilter: 'blur(6px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 11,
                        fontWeight: 600,
                        color: '#0B1B2B',
                        cursor: 'default',
                        transition: 'transform .12s ease',
                      }}
                    >
                      {fmtNum(n)}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <div
          style={{
            height: 38,
            flexShrink: 0,
            marginTop: 2,
            borderRadius: 8,
            background: '#F7F8FA',
            boxShadow: 'inset 0 0 0 1px #EEF0F2',
            display: 'grid',
            gridTemplateColumns: GRID,
            gap: 5,
            alignItems: 'center',
          }}
        >
          <span style={{ paddingInlineStart: 10, fontSize: 11, fontWeight: 700, color: '#0B1B2B', whiteSpace: 'nowrap' }}>{tt('alertSummary.total')}</span>
          {totals.map((t, i) => (
            <span key={i} style={{ textAlign: 'center', fontSize: 13, fontWeight: 800, color: TOTAL_COLORS[i] }}>
              {fmtNum(t)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
