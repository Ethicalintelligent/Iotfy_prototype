// Temperature tab › Temperature Status Summary (design: "Temp Status Summary.dc.html", 144px, full width).
// Counts today's temperature state of every vehicle with a sensor; demo readings (shared/temp.ts).
import { useMemo } from 'react';
import { fmtNum } from '@iotify/ui';
import type { TempData } from '../data';
import { Ic, useLang } from '../kit';
import { register, tt } from '../locales';
import { statusSummary } from '../locales/statusSummary';
import { fmtDate } from '../../../shared/time';
import './StatusSummary.css';

register('statusSummary', statusSummary);

const GLOSS = 'inset 0 0 0 1.5px rgba(255,255,255,.35), 0 2px 6px rgba(1,29,50,.12)';
const THERMO = '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>';
type Key = 'sensor' | 'ok' | 'high' | 'low' | 'reefer' | 'caution' | 'off';
const TEMP_STATES: { key: Key; full?: boolean; tile: string; sub: string; d: string }[] = [
  { key: 'sensor', full: true, tile: 'linear-gradient(135deg,#4E5A6B 0%,#94A0AF 100%)', sub: '#748093', d: THERMO + '<path d="M12 9v6"/>' },
  { key: 'ok', tile: 'linear-gradient(135deg,#005965 0%,#009863 100%)', sub: '#009863', d: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>' },
  { key: 'high', tile: 'linear-gradient(135deg,#F90507 0%,#FF8887 100%)', sub: '#F90507', d: THERMO + '<path d="M19 10V4M16 7l3-3 3 3"/>' },
  { key: 'low', tile: 'linear-gradient(135deg,#0363FF 0%,#74AAFF 100%)', sub: '#0363FF', d: THERMO + '<path d="M19 4v6M16 7l3 3 3-3"/>' },
  { key: 'reefer', tile: 'linear-gradient(135deg,#2B98A5 0%,#86D0D6 100%)', sub: '#2B98A5', d: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>' },
  { key: 'caution', full: true, tile: 'linear-gradient(135deg,#E07B00 0%,#FFB547 100%)', sub: '#C76A00', d: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>' },
  { key: 'off', tile: 'linear-gradient(135deg,#1F2328 0%,#6B7280 100%)', sub: '#0B1B2B', d: '<path d="M12 20h.01"/><path d="M8.5 16.4a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.7"/><path d="M19 12.9a10 10 0 0 0-2-1.5"/><path d="M2 8.8a15 15 0 0 1 4.2-2.6"/><path d="M22 8.8a15 15 0 0 0-11.3-3.8"/><path d="m2 2 20 20"/>' },
];

export function StatusSummary({ data }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const { counts, total } = useMemo(() => {
    const c: Record<Key, number> = { sensor: 0, ok: 0, high: 0, low: 0, reefer: 0, off: 0, caution: 0 };
    const inputs = data.temp.inputs;
    for (const v of inputs) {
      const t = data.temp.get(v.id, 0);
      if (!t.hasSensor) continue;
      c.sensor++;
      if (t.state === 'ok' || t.state === 'high' || t.state === 'low' || t.state === 'off') c[t.state]++;
      if (t.reeferNow === 0) c.reefer++;
      if (t.state === 'ok' && t.t1 != null) {
        const p = t.profile;
        const span = p.max - p.min;
        const margin = Math.min(t.t1 - p.min, p.max - t.t1);
        if (margin <= span * 0.3 || t.exc.length) c.caution++;
      }
    }
    return { counts: c, total: inputs.length };
  }, [data.temp]);
  const pctOf = (k: Key) => (total ? Math.round((counts[k] / total) * 1000) / 10 : 0);

  return (
    <div
      data-screen-label="Temp Status Summary"
      style={{
        width: '100%',
        height: 144,
        boxSizing: 'border-box',
        flexShrink: 0,
        background: '#fff',
        borderRadius: 14,
        boxShadow: '0 2px 10px rgba(1,29,50,.06),inset 0 0 0 1px #E9ECEF',
        padding: '12px 18px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        fontFamily: "'Instrument Sans','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
        color: '#0B1B2B',
      }}
    >
      <div style={{ height: 32, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
        <span
          style={{
            width: 26,
            height: 26,
            borderRadius: 8,
            background: 'linear-gradient(90deg, #009863 0%, #005965 100%)',
            boxShadow: 'inset 0 0 0 1.5px #03AD86',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            textShadow: '0 1px 2px rgba(1,29,50,.35)',
          }}
        >
          <Ic d={THERMO} s={14} />
        </span>
        <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 700, color: '#748093', whiteSpace: 'nowrap' }}>
          {tt('statusSummary.title')}
        </span>
        <span style={{ fontSize: 12, fontWeight: 400, color: '#94A0AF', whiteSpace: 'nowrap' }}>
          {tt('statusSummary.today', { date: fmtDate(Date.now()) })}
        </span>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: 10 }}>
        {TEMP_STATES.map((s) => {
          const value = counts[s.key];
          const name = tt('statusSummary.name.' + s.key);
          const sub =
            s.key === 'sensor'
              ? tt('statusSummary.ofVehicles', { n: fmtNum(total) })
              : tt('statusSummary.pctOfTotal', { p: fmtNum(pctOf(s.key)) });
          const title = tt('statusSummary.tip', {
            name: s.full ? tt('statusSummary.full.' + s.key) : name,
            value: fmtNum(value),
            sub,
          });
          return (
            <div
              key={s.key}
              className="tss-tile"
              title={title}
              style={{
                borderRadius: 10,
                background: '#F9F9FB',
                boxShadow: 'inset 0 0 0 1px #F2F4F6',
                padding: '0 8px 0 10px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                minWidth: 0,
                cursor: 'default',
                transition: 'box-shadow .15s',
              }}
            >
              <span
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: s.tile,
                  boxShadow: GLOSS,
                  color: '#fff',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  textShadow: '0 1px 2px rgba(1,29,50,.35)',
                }}
              >
                <Ic d={s.d} s={24} />
              </span>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: 12.5, lineHeight: '15px', fontWeight: 600, color: '#0B1B2B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {name}
                </span>
                <span style={{ fontSize: 27, lineHeight: '30px', fontWeight: 700, color: '#0B1B2B', whiteSpace: 'nowrap' }}>{fmtNum(value)}</span>
                <span style={{ fontSize: 11, lineHeight: '14px', fontWeight: 600, color: s.sub, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {sub}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
