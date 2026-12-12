// Temperature tab › Humidity Trend (design: "Temp Humidity Trend Card"): one vehicle's humidity today
// or yesterday against its allowed range, with KPIs and the chart. Demo data.
import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtT, tempChart, type TempRecord } from '../../../shared/temp';
import type { TempData } from '../data';
import { CARD, Ic, durText, useLang } from '../kit';
import { register, tt } from '../locales';
import { humidityTrend } from '../locales/humidityTrend';

register('humidityTrend', humidityTrend);

const GREEN = 'linear-gradient(90deg, #009863 0%, #005965 100%)';
const ICON = '<path d="M3 3v18h18"></path><path d="m7 14 4-4 3 3 5-6"></path>';

export function HumidityTrend({ data }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const [day, setDay] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const fleet = data.temp.inputs.filter((v) => data.temp.get(v.id, 0).hasSensor);
  let id: string | undefined;
  if (picked && fleet.some((v) => v.id === picked)) id = picked;
  else {
    // default: the vehicle with a humidity problem right now, else the first
    const bad = fleet.find((v) => {
      const r = data.temp.get(v.id, 0);
      return r.hasSensor && (r.hState === 'high' || r.hState === 'low');
    });
    id = (bad ?? fleet[0])?.id;
  }
  const rec = id ? data.temp.get(id, day) : null;
  const t: TempRecord | null = rec && rec.hasSensor ? rec : null;
  const r = t?.humRange ?? { min: 0, max: 100 };
  const hs = t?.humStats;

  // 11 Dec 2026: the chart is drawn at the size it is shown at (the card changed width twice that day)
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<[number, number]>([760, 218]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = Math.max(320, Math.round(el.clientWidth));
      const h = Math.max(160, Math.round(el.clientHeight));
      setSize((o) => (o[0] === w && o[1] === h ? o : [w, h]));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const chart = useMemo(() => {
    if (!t) return '';
    return tempChart({ maxLabel: tt('common.chartMax'), minLabel: tt('common.chartMin'),
      w: size[0],
      h: size[1],
      unit: '%',
      color: '#0E7C86',
      data: t.hum || [],
      from: 0,
      to: Math.max(1, t.last),
      band: t.humRange ? { min: t.humRange.min, max: t.humRange.max } : null,
      shade: (t.hExc || []).map((x) => ({ s: x.s, e: x.e, color: x.type === 'hhigh' ? '#0E7C86' : '#E3940E' })),
    });
  }, [t, size]);

  const lastVal = t ? (t.hum.filter((x): x is number => x != null).slice(-1)[0] ?? null) : null;
  const nowNum = day === 0 ? (t?.humNow ?? null) : lastVal;
  const nowVal = nowNum != null ? nowNum + '%' : '—';
  const fg = (v: number | null | undefined) =>
    v == null || Number.isNaN(v) ? '#94A0AF' : v > r.max ? '#0E7C86' : v < r.min ? '#C27803' : '#0B1B2B';
  const excN = (t?.hExc || []).length;

  const kpis = [
    {
      key: 'now',
      label: tt(day === 0 ? 'humidityTrend.kpi.now' : 'humidityTrend.kpi.last'),
      value: nowVal,
      fg: fg(nowNum),
      tip: day === 0 && t && t.dewNow != null ? tt('humidityTrend.tip.dewNow', { t: fmtT(t.dewNow) }) : tt('humidityTrend.tip.latest'),
    },
    { key: 'min', label: tt('humidityTrend.kpi.min'), value: hs?.min != null ? hs.min + '%' : '—', fg: fg(hs?.min), tip: tt('humidityTrend.tip.min', { v: r.min }) },
    { key: 'max', label: tt('humidityTrend.kpi.max'), value: hs?.max != null ? hs.max + '%' : '—', fg: fg(hs?.max), tip: tt('humidityTrend.tip.max', { v: r.max }) },
    { key: 'avg', label: tt('humidityTrend.kpi.avg'), value: hs?.avg != null ? hs.avg + '%' : '—', fg: '#0B1B2B', tip: tt('humidityTrend.tip.avg') },
    {
      key: 'out',
      label: tt('humidityTrend.kpi.out'),
      value: hs?.outMin ? durText(hs.outMin) : durText(0),
      fg: hs?.outMin ? '#C21416' : '#05703A',
      tip: tt('humidityTrend.tip.out', {
        n: excN,
        rest: hs?.inRangePct != null ? tt('humidityTrend.tip.inRange', { pct: hs.inRangePct }) : tt('humidityTrend.tip.noReadings'),
      }),
    },
  ];

  const subtitle = t
    ? tt('humidityTrend.sub', { profile: tt('common.profile.' + t.profile.name), min: r.min, max: r.max })
    : tt('humidityTrend.demo');

  return (
    <div data-screen-label="Temp Humidity Trend Card" style={{ ...CARD, height: 428, flexShrink: 0 }}>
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
        }}
      >
        <span
          style={{
            width: 30,
            height: 30,
            borderRadius: 8,
            background: 'linear-gradient(90deg,#2B98A5 0%,#4FB3BE 55%,#86D0D6 100%)',
            boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,.35)',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          <Ic d={ICON} s={15} />
        </span>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 13, lineHeight: '17px', fontWeight: 700, whiteSpace: 'nowrap' }}>{tt('humidityTrend.title')}</span>
          <span style={{ fontSize: 11, lineHeight: '15px', color: '#94A0AF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {subtitle}
          </span>
        </div>
        <div
          role="group"
          aria-label={tt('humidityTrend.day')}
          style={{
            height: 31,
            boxSizing: 'border-box',
            padding: 3,
            borderRadius: 8,
            background: '#fff',
            boxShadow: 'inset 0 0 0 1px #E3E6EA',
            display: 'flex',
            gap: 2,
            flexShrink: 0,
          }}
        >
          {([
            ['today', 0],
            ['yesterday', 1],
          ] as const).map(([k, d]) => {
            const on = day === d;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setDay(d)}
                aria-pressed={on}
                style={{
                  height: 25,
                  minWidth: 48,
                  boxSizing: 'border-box',
                  padding: '0 10px',
                  border: 'none',
                  borderRadius: 6,
                  background: on ? GREEN : 'transparent',
                  color: on ? '#fff' : '#0B1B2B',
                  boxShadow: on ? 'inset 0 0 0 1.5px #03AD86' : 'none',
                  fontFamily: 'inherit',
                  fontSize: 10.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {tt('common.period.' + k)}
              </button>
            );
          })}
        </div>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <select
            value={id ?? ''}
            onChange={(e) => setPicked(e.target.value)}
            aria-label={tt('humidityTrend.selectVehicle')}
            style={{
              height: 31,
              width: 138,
              boxSizing: 'border-box',
              paddingBlock: 0,
              paddingInlineStart: 10,
              paddingInlineEnd: 26,
              border: 'none',
              borderRadius: 8,
              background: '#fff',
              boxShadow: 'inset 0 0 0 1px #E3E6EA',
              fontFamily: 'inherit',
              fontSize: 10.5,
              fontWeight: 600,
              color: '#0B1B2B',
              cursor: 'pointer',
              outline: 'none',
              appearance: 'none',
              WebkitAppearance: 'none',
            }}
          >
            {fleet.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate}
              </option>
            ))}
          </select>
          <svg
            viewBox="0 0 24 24"
            width="12"
            height="12"
            fill="none"
            stroke="#0E7F5E"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ position: 'absolute', insetInlineEnd: 9, top: 10, pointerEvents: 'none' }}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>
      </div>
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
              <span style={{ fontSize: 10, fontWeight: 600, color: '#4B5563', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {k.label}
              </span>
              <span style={{ fontSize: 16, lineHeight: '18px', fontWeight: 700, color: k.fg, whiteSpace: 'nowrap' }}>{k.value}</span>
            </div>
          ))}
        </div>
        <div
          style={{
            flex: 1,
            minHeight: 0,
            borderRadius: 10,
            boxShadow: 'inset 0 0 0 1px #E9ECEF',
            padding: '8px 10px 4px',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
            <span style={{ flex: 1, fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap' }}>
              {tt(day === 0 ? 'humidityTrend.chartToday' : 'humidityTrend.chartYesterday')}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10, color: '#4B5563', whiteSpace: 'nowrap' }}>
              <span style={{ width: 14, height: 2, background: '#0E7C86' }} />
              {tt('humidityTrend.legendHum')}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10, color: '#4B5563', whiteSpace: 'nowrap' }}>
              <span style={{ width: 12, height: 8, borderRadius: 2, background: '#E3F5F6', boxShadow: 'inset 0 0 0 1px #8FD3D8' }} />
              {tt('humidityTrend.legendOut')}
            </span>
          </div>
          <div ref={box} dir="ltr" style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', overflow: 'hidden' }} dangerouslySetInnerHTML={{ __html: chart }} />
        </div>
      </div>
    </div>
  );
}
