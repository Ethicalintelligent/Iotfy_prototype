// Temperature tab › Temperature Graph and Humidity Graph for the whole fleet (15 Dec 2026, Azeem's request:
// "single vehicle data can't show in the dashboard, it is overall data only, so show the overall average for
// past days"). One point per day: the average of every vehicle with a sensor that day, for Last 7 days
// (default) or Last 30 days (today counts as a day, as everywhere on this tab), with the period's KPIs.
// Azeem chose one fleet line for all cargo types (not one line per cargo type), knowing it mixes frozen and
// ambient cargo; so the chart has no allowed band (each cargo type has its own). Grid View's Temperature
// Details pop-up keeps the one-vehicle cards (TempTrend / HumidityTrend). Demo data (labelled in the tab row).
import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtT, tempChart } from '../../../shared/temp';
import { fmtLocalDate, monthShort } from '../../../shared/time';
import { AxisFrame, ChartTip, useChartHover, xOf, type TipLine } from './chartHover';
import { PeriodDd, type Period } from './PeriodDd';
import type { TempData } from '../data';
import { CARD, Ic, durText, useLang } from '../kit';
import { register, tt } from '../locales';
import { fleetTrend } from '../locales/fleetTrend';

register('fleetTrend', fleetTrend);

type Kind = 'temp' | 'hum';
const ICONS: Record<Kind, string> = {
  temp: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"></path>',
  hum: '<path d="M3 3v18h18"></path><path d="m7 14 4-4 3 3 5-6"></path>',
};
const LINE: Record<Kind, string> = { temp: '#005965', hum: '#0E7C86' };
const iso = (x: string) => String.fromCharCode(0x2066) + x + String.fromCharCode(0x2069);
const r1 = (v: number) => Math.round(v * 10) / 10;

interface DayPoint {
  /** Days back from today (0 = today). */
  n: number;
  axis: string;
  full: string;
  avg: number | null;
  min: number | null;
  max: number | null;
  vehicles: number;
  outMin: number;
}

/** The fleet's daily figures, oldest day first. Temperature: readings-weighted average of each vehicle's
 *  day average; humidity: the mean of each vehicle's day average (the humidity stats carry no count). */
function fleetDays(data: TempData, kind: Kind, days: number): { points: DayPoint[]; sensors: number } {
  const ids = data.temp.inputs.map((v) => v.id);
  const seen = new Set<string>();
  const points: DayPoint[] = [];
  for (let n = days - 1; n >= 0; n--) {
    const d = new Date();
    d.setDate(d.getDate() - n);
    let sum = 0;
    let w = 0;
    let min: number | null = null;
    let max: number | null = null;
    let vehicles = 0;
    let outMin = 0;
    for (const id of ids) {
      const r = data.temp.get(id, n);
      if (!r.hasSensor) continue;
      const s = kind === 'temp' ? r.stats : r.humStats;
      if (s.avg == null) continue;
      const weight = kind === 'temp' ? Math.max(1, r.stats.readings) : 1;
      sum += s.avg * weight;
      w += weight;
      if (s.min != null) min = min == null ? s.min : Math.min(min, s.min);
      if (s.max != null) max = max == null ? s.max : Math.max(max, s.max);
      outMin += s.outMin || 0;
      vehicles++;
      seen.add(id);
    }
    points.push({
      n,
      axis: `${d.getDate()} ${monthShort(d.getMonth() + 1)}`,
      full: fmtLocalDate(d),
      avg: w ? r1(sum / w) : null,
      min,
      max,
      vehicles,
      outMin,
    });
  }
  return { points, sensors: seen.size };
}

function FleetTrend({ data, kind }: { data: TempData; kind: Kind }) {
  useLang();
  const [period, setPeriod] = useState<Period>('last7');
  const days = period === 'last30' ? 30 : 7;
  const { points, sensors } = useMemo(() => fleetDays(data, kind, days), [data, kind, days]);
  const K = (k: string, o?: Record<string, unknown>) => tt(`fleetTrend.${kind}.${k}`, o as never);
  const val = (v: number | null | undefined) =>
    v == null || Number.isNaN(v) ? '—' : kind === 'temp' ? iso(fmtT(v)) : `${Math.round(v)}%`;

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
  const last = points.length - 1;
  const hv = useChartHover(last);
  const cur = hv.cur != null && hv.cur <= last ? hv.cur : null;
  const chart = useMemo(
    () =>
      tempChart({
        cursor: cur,
        w: size[0],
        h: size[1],
        unit: kind === 'hum' ? '%' : '°C',
        color: LINE[kind],
        data: points.map((p) => p.avg),
        from: 0,
        to: Math.max(1, last),
        band: null,
        xLabels: points.map((p) => p.axis),
        smooth: true,
        minSpan: kind === 'temp' ? 4 : 10,
        empty: tt('fleetTrend.empty'),
      }),
    [points, size, cur, kind, last],
  );

  let tip: { title: string; lines: TipLine[] } | null = null;
  const p = cur != null ? points[cur] : undefined;
  if (p) {
    tip = {
      title: p.full,
      lines: p.avg == null
        ? [{ label: tt('fleetTrend.hover.avg'), value: tt('fleetTrend.hover.none'), color: '#AEB7C4' }]
        : [
            { label: tt('fleetTrend.hover.avg'), value: val(p.avg) },
            { label: tt('fleetTrend.hover.min'), value: val(p.min), color: '#6EA8FF' },
            { label: tt('fleetTrend.hover.max'), value: val(p.max), color: '#FF6B6E' },
            { label: tt('fleetTrend.hover.vehicles'), value: String(p.vehicles) },
          ],
    };
  }

  // Period KPIs.
  const withAvg = points.filter((q) => q.avg != null);
  let wSum = 0;
  let wN = 0;
  withAvg.forEach((q) => {
    wSum += q.avg! * q.vehicles;
    wN += q.vehicles;
  });
  const avg = wN ? r1(wSum / wN) : null;
  const mins = points.map((q) => q.min).filter((x): x is number => x != null);
  const maxs = points.map((q) => q.max).filter((x): x is number => x != null);
  const hiDay = withAvg.reduce<DayPoint | null>((b, q) => (!b || q.avg! > b.avg! ? q : b), null);
  const loDay = withAvg.reduce<DayPoint | null>((b, q) => (!b || q.avg! < b.avg! ? q : b), null);
  const outMin = points.reduce((s, q) => s + q.outMin, 0);
  // Warmest / coolest day: the date in the box, its average in the hover text (the box is too narrow for both).
  const kpis: { key: string; value: string; note?: string; fg: string; tip?: Record<string, unknown> }[] = [
    { key: 'avg', value: val(avg), fg: '#0B1B2B' },
    { key: 'min', value: val(mins.length ? Math.min(...mins) : null), fg: '#025EFE' },
    { key: 'max', value: val(maxs.length ? Math.max(...maxs) : null), fg: '#C3161A' },
    { key: 'hiDay', value: hiDay?.axis ?? '—', fg: '#0B1B2B', tip: { v: hiDay ? val(hiDay.avg) : '—' } },
    { key: 'loDay', value: loDay?.axis ?? '—', fg: '#0B1B2B', tip: { v: loDay ? val(loDay.avg) : '—' } },
    { key: 'out', value: durText(outMin), fg: outMin ? '#C21416' : '#05703A' },
  ];
  const subtitle = K('sub', { n: sensors });

  return (
    <div data-screen-label={kind === 'temp' ? 'Temp Fleet Temperature Graph' : 'Temp Fleet Humidity Graph'} style={{ ...CARD, height: 428, flexShrink: 0, minWidth: 0 }}>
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
          <Ic d={ICONS[kind]} s={15} />
        </span>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 13, lineHeight: '17px', fontWeight: 700, whiteSpace: 'nowrap' }}>{K('title')}</span>
          <span title={subtitle} style={{ fontSize: 11, lineHeight: '15px', color: '#94A0AF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {subtitle}
          </span>
        </div>
        <PeriodDd value={period} onChange={setPeriod} options={['last7', 'last30']} />
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 16px 14px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,minmax(0,1fr))', gap: 8, flexShrink: 0 }}>
          {kpis.map((k) => (
            <div
              key={k.key}
              title={K('tip.' + k.key, k.tip)}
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
              <span style={{ fontSize: 10, fontWeight: 600, color: '#4B5563', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{K('kpi.' + k.key)}</span>
              <span style={{ fontSize: 15, lineHeight: '18px', fontWeight: 700, color: k.fg, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {k.value}
                {k.note ? <small style={{ fontSize: 10, fontWeight: 600, color: '#748093', marginInlineStart: 5 }}>{k.note}</small> : null}
              </span>
            </div>
          ))}
        </div>
        <div style={{ flex: 1, minHeight: 0, borderRadius: 10, boxShadow: 'inset 0 0 0 1px #E9ECEF', padding: '8px 10px 4px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, minWidth: 0 }}>
            <span
              title={kind === 'temp' ? K('mixed') : undefined}
              style={{ flex: 1, minWidth: 0, fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
            >
              {K('chart')}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10, color: '#4B5563', whiteSpace: 'nowrap' }}>
              <span style={{ width: 14, height: 2, background: LINE[kind] }} />
              {K('legend')}
            </span>
          </div>
          <AxisFrame x={tt('common.axis.date')} y={tt(kind === 'temp' ? 'common.axis.avgTemp' : 'common.axis.avgHum')}>
            <div
              ref={box}
              dir="ltr"
              onMouseMove={hv.onMove}
              onMouseLeave={hv.onLeave}
              style={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden', cursor: 'crosshair' }}
            >
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center' }} dangerouslySetInnerHTML={{ __html: chart }} />
              {tip && cur != null && <ChartTip x={xOf(cur, size[0], last)} w={size[0]} title={tip.title} lines={tip.lines} />}
            </div>
          </AxisFrame>
        </div>
      </div>
    </div>
  );
}

/** Dashboard › Temperature Graph: the fleet's average cargo temperature per day. */
export const FleetTempTrend = ({ data }: { data: TempData }) => <FleetTrend data={data} kind="temp" />;
/** Dashboard › Humidity Graph: the fleet's average humidity per day. */
export const FleetHumidityTrend = ({ data }: { data: TempData }) => <FleetTrend data={data} kind="hum" />;
