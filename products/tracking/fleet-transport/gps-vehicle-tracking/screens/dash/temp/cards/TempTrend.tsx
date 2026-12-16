// Temperature tab › Temperature Trend (11 Dec 2026, the developer's request: a "temperature-wise vehicle
// chart" beside Temperature Activity Overview): one vehicle's cargo temperature today or yesterday
// against its profile's allowed range, with KPIs and the chart, built like Humidity Trend. Demo data.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEW_COLOR, DEW_GAP, STATES, ZONE_HIGH, ZONE_LOW, fmtT, hhmm, tempChart, type TempRecord } from '../../../shared/temp';
import { AxisFrame, ChartTip, useChartHover, xOf, type TipLine } from './chartHover';
import { DayTabs } from './PeriodDd';
import type { TempData } from '../data';
import { CARD, Ic, durText, useLang } from '../kit';
import { register, tt } from '../locales';
import { tempTrend } from '../locales/tempTrend';

register('tempTrend', tempTrend);

const ICON = '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"></path>';
const iso = (x: string) => String.fromCharCode(0x2066) + x + String.fromCharCode(0x2069);

const leg = (mark: ReactNode, text: string) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10, color: '#4B5563', whiteSpace: 'nowrap' }}>
    {mark}
    {text}
  </span>
);

export function TempTrend({ data }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const [day, setDay] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const fleet = data.temp.inputs.filter((v) => data.temp.get(v.id, 0).hasSensor);
  let id: string | undefined;
  if (picked && fleet.some((v) => v.id === picked)) id = picked;
  else {
    // default: the vehicle with a temperature problem right now, else the first
    const bad = fleet.find((v) => {
      const r = data.temp.get(v.id, 0);
      return r.hasSensor && (r.state === 'high' || r.state === 'low');
    });
    id = (bad ?? fleet[0])?.id;
  }
  const rec = id ? data.temp.get(id, day) : null;
  const t: TempRecord | null = rec && rec.hasSensor ? rec : null;
  const r = t ? { min: t.profile.min, max: t.profile.max } : { min: 0, max: 0 };
  const st = t?.stats;

  // The chart is drawn at the size it is shown at (as Humidity Trend).
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<[number, number]>([560, 218]);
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
  const hv = useChartHover(t?.last ?? 1);
  const cur = t && hv.cur != null && hv.cur <= t.last ? hv.cur : null;
  // Dew point per reading (15 Dec 2026, the developer's request): from probe 1 and the humidity reading
  // of the same moment; null where either is missing. No humidity sensor → no dew line.
  const dew = useMemo(() => t?.dew ?? [], [t]);
  const hasDew = dew.some((x) => x != null);
  const chart = useMemo(() => {
    if (!t) return '';
    return tempChart({
      cursor: cur,
      maxLabel: tt('common.chartMax'),
      minLabel: tt('common.chartMin'),
      w: size[0],
      h: size[1],
      data: t.series,
      data2: t.probes > 1 ? t.series2 : undefined,
      from: 0,
      to: Math.max(1, t.last),
      band: { min: t.profile.min, max: t.profile.max },
      // Line red above max, blue below min (15 Dec 2026, the developer's request).
      zones: true,
      dew: hasDew ? dew : undefined,
      // No shaded areas (14 Dec 2026, the developer's request: the line against Max / Min shows it).
    });
  }, [t, size, cur, dew, hasDew]);

  const tv = (v: number | null | undefined) => (v == null || Number.isNaN(v) ? '—' : iso(fmtT(v)));
  // Hover card: the reading under the mouse (14 Dec 2026).
  let tip: { title: string; lines: TipLine[] } | null = null;
  if (t && cur != null) {
    const v = t.series[cur] ?? null;
    const v2 = t.probes > 1 ? (t.series2[cur] ?? null) : null;
    const state = v == null ? 'none' : v > r.max ? 'high' : v < r.min ? 'low' : 'ok';
    const lines: TipLine[] = [
      { label: tt(t.probes > 1 ? 'tempTrend.hover.probe1' : 'tempTrend.hover.temp'), value: tv(v), color: v == null ? '#AEB7C4' : state === 'high' ? '#FF6B6E' : state === 'low' ? '#6EA8FF' : '#fff' },
    ];
    if (t.probes > 1) lines.push({ label: tt('tempTrend.hover.probe2'), value: tv(v2) });
    lines.push({
      label: tt('tempTrend.hover.status'),
      value: tt('tempTrend.hover.' + (state === 'none' ? 'noReading' : state === 'high' ? 'above' : state === 'low' ? 'below' : 'inRange'), {
        v: v == null ? '' : iso(fmtT(Math.round((state === 'high' ? v - r.max : r.min - v) * 10) / 10)),
      }),
      color: state === 'high' ? '#FF6B6E' : state === 'low' ? '#6EA8FF' : state === 'ok' ? '#4ADE9B' : '#AEB7C4',
    });
    if (t.reefer[cur] === 0) lines.push({ label: tt('tempTrend.hover.cooling'), value: tt('tempTrend.hover.off'), color: '#B79CFF' });
    // Dew point and the gap to it: Safe (DEW_GAP or more), Risk (under DEW_GAP), Condensation (0 or less).
    const dp = dew[cur] ?? null;
    if (dp != null && v != null) {
      const gap = Math.round((v - dp) * 10) / 10;
      const k = gap <= 0 ? 'dewWet' : gap < DEW_GAP ? 'dewRisk' : 'dewSafe';
      lines.push({ label: tt('tempTrend.hover.dew'), value: tv(dp), color: '#7DD3FC' });
      lines.push({
        label: tt('tempTrend.hover.dewGap'),
        value: `${iso(fmtT(gap))} · ${tt('tempTrend.hover.' + k)}`,
        color: k === 'dewSafe' ? '#4ADE9B' : k === 'dewRisk' ? '#FBBF24' : '#FF6B6E',
      });
    } else if (!hasDew) {
      lines.push({ label: tt('tempTrend.hover.dew'), value: tt('tempTrend.hover.noHum'), color: '#AEB7C4' });
    }
    tip = { title: iso(hhmm(cur)), lines };
  }

  const lastVal = t ? (t.series.filter((x): x is number => x != null).slice(-1)[0] ?? null) : null;
  const nowNum = day === 0 ? (t?.t1 ?? null) : lastVal;
  const fg = (v: number | null | undefined) =>
    v == null || Number.isNaN(v) ? '#94A0AF' : v > r.max ? STATES.high.color : v < r.min ? STATES.low.color : '#0B1B2B';
  const excN = (t?.exc || []).length;

  const kpis = [
    {
      key: 'now',
      label: tt(day === 0 ? 'tempTrend.kpi.now' : 'tempTrend.kpi.last'),
      value: tv(nowNum),
      fg: fg(nowNum),
      tip: tt('tempTrend.tip.latest'),
    },
    { key: 'min', label: tt('tempTrend.kpi.min'), value: tv(st?.min), fg: fg(st?.min), tip: tt('tempTrend.tip.min', { v: fmtT(r.min) }) },
    { key: 'max', label: tt('tempTrend.kpi.max'), value: tv(st?.max), fg: fg(st?.max), tip: tt('tempTrend.tip.max', { v: fmtT(r.max) }) },
    { key: 'avg', label: tt('tempTrend.kpi.avg'), value: tv(st?.avg), fg: '#0B1B2B', tip: tt('tempTrend.tip.avg') },
    // Dew point at the latest reading and its gap status (15 Dec 2026, the developer's request).
    (() => {
      let i = -1;
      if (t) for (let k = t.series.length - 1; k >= 0; k--) if (t.series[k] != null && dew[k] != null) { i = k; break; }
      const dp = i >= 0 ? (dew[i] ?? null) : null;
      const v = i >= 0 && t ? (t.series[i] ?? null) : null;
      const gap = dp != null && v != null ? Math.round((v - dp) * 10) / 10 : null;
      const k = gap == null ? null : gap <= 0 ? 'dewWet' : gap < DEW_GAP ? 'dewRisk' : 'dewSafe';
      return {
        key: 'dew',
        label: tt('tempTrend.kpi.dew'),
        value: dp == null ? '—' : tv(dp),
        note: k ? tt('tempTrend.hover.' + k) : '',
        fg: k === 'dewWet' ? '#C21416' : k === 'dewRisk' ? '#B45309' : k === 'dewSafe' ? '#05703A' : '#94A0AF',
        tip: !hasDew
          ? tt('tempTrend.hover.noHum')
          : tt('tempTrend.tip.dew', { gap: gap == null ? '—' : fmtT(gap), g: DEW_GAP }),
      };
    })(),
    {
      key: 'out',
      label: tt('tempTrend.kpi.out'),
      value: durText(st?.outMin ?? 0),
      fg: st?.outMin ? '#C21416' : '#05703A',
      tip: tt('tempTrend.tip.out', {
        n: excN,
        rest: st?.inRangePct != null ? tt('tempTrend.tip.inRange', { pct: st.inRangePct }) : tt('tempTrend.tip.noReadings'),
      }),
    },
  ];

  const subtitle = t
    ? tt('tempTrend.sub', { profile: tt('common.profile.' + t.profile.name, { defaultValue: t.profile.name }), min: iso(fmtT(r.min)), max: iso(fmtT(r.max)) })
    : tt('tempTrend.demo');

  return (
    <div data-screen-label="Temp Temperature Trend Card" style={{ ...CARD, height: 428, flexShrink: 0, minWidth: 0 }}>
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
            background: 'linear-gradient(90deg,#005965 0%,#009863 100%)',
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
          <span style={{ fontSize: 13, lineHeight: '17px', fontWeight: 700, whiteSpace: 'nowrap' }}>{tt('tempTrend.title')}</span>
          <span
            title={subtitle}
            style={{ fontSize: 11, lineHeight: '15px', color: '#94A0AF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
          >
            {subtitle}
          </span>
        </div>
        {/* 15 Dec 2026 (Azeem): the day as tabs with arrows, as the Activity Overview (Today, Yesterday, then dates of the last 7 days); in
            Grid View's popup (one vehicle) no vehicle box. */}
        <DayTabs value={day} onChange={setDay} />
        {!data.single && (
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <select
            value={id ?? ''}
            onChange={(e) => setPicked(e.target.value)}
            aria-label={tt('tempTrend.selectVehicle')}
            style={{
              height: 31,
              width: 120,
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
        )}
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 16px 14px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,minmax(0,1fr))', gap: 8, flexShrink: 0 }}>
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
              <span style={{ fontSize: 15, lineHeight: '18px', fontWeight: 700, color: k.fg, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {k.value}
                {'note' in k && k.note ? <small style={{ fontSize: 10, fontWeight: 700, marginInlineStart: 5 }}>{k.note}</small> : null}
              </span>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, minWidth: 0 }}>
            <span style={{ flex: 1, minWidth: 0, fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {tt(day === 0 ? 'tempTrend.chartToday' : 'tempTrend.chartYesterday')}
            </span>
            {leg(<span style={{ width: 14, height: 2, background: '#005965' }} />, tt('tempTrend.legendTemp'))}
            {t && t.probes > 1 && leg(<span style={{ width: 14, height: 0, borderTop: '1.5px dashed #03AD86' }} />, tt('tempTrend.legendProbe2'))}
            {leg(<span style={{ width: 14, height: 2, background: ZONE_HIGH }} />, tt('tempTrend.legendHigh'))}
            {leg(<span style={{ width: 14, height: 2, background: ZONE_LOW }} />, tt('tempTrend.legendLow'))}
            {t && (
              <span title={hasDew ? tt('tempTrend.legendDewTip', { g: DEW_GAP }) : tt('tempTrend.hover.noHum')} style={{ display: 'inline-flex' }}>
                {leg(
                  <span style={{ width: 14, height: 0, borderTop: `2px dotted ${hasDew ? DEW_COLOR : '#C4CBD4'}` }} />,
                  hasDew ? tt('tempTrend.legendDew') : tt('tempTrend.legendNoDew'),
                )}
              </span>
            )}
          </div>
          <AxisFrame x={tt('common.axis.timeOfDay')} y={tt('common.axis.temp')}>
            <div
              ref={box}
              dir="ltr"
              onMouseMove={hv.onMove}
              onMouseLeave={hv.onLeave}
              style={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden', cursor: t ? 'crosshair' : undefined }}
            >
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center' }} dangerouslySetInnerHTML={{ __html: chart }} />
              {tip && cur != null && t && <ChartTip x={xOf(cur, size[0], t.last)} w={size[0]} title={tip.title} lines={tip.lines} />}
            </div>
          </AxisFrame>
        </div>
      </div>
    </div>
  );
}
