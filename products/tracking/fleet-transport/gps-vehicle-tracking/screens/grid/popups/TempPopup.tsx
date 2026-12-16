// Temperature Details popup (11 Dec 2026, the developer's request: "for grid view add the temperature
// icon like fuel details in every vehicle card, when clicking bring the needed information for a single
// vehicle"). Its own tab right after Fuel Details, built like Fuel Details: Vehicle Details' top row
// (Vehicle Info with temperature sections | Live Location | today's temperature alerts), then widget
// cards: Temperature Today (chart) | Today's Statistics, Humidity Today (chart) | Temperature Events
// Today. Figures are the shared temperature demo data (screens/shared/temp.ts), the same generator as
// the Dashboard's Temperature tab; labelled demo.
import type { ReactNode } from 'react';
import { useLanguage } from '@iotify/ui';
import {
  ALERT_META,
  STATES,
  dewPoint,
  fmtDur,
  fmtT,
  hhmm,
  tempChart,
  type Run,
  type TempAlert,
  type TempEvent,
  type TempRecord,
} from '../../shared/temp';
import { tt } from '../../dash/temp/locales';
import { TopRow, ViAddr, ViRow, type InfoSection, type TopAlert } from './Details';
import { Frame, type PopupKind } from './Frame';
import { I, SectionHead, TintChip, type PV } from './kit';
import { pt } from './locales';
import { TempAlertSummary } from './TempAlertSummary';

/** The design's small icons. */
const P = {
  therm: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
  drop: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
  sensor: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/>',
  stats: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M8 17v-4"/><path d="M12.5 17V8"/><path d="M17 17v-6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
};

/** Minutes as "1 h 05 m" / "25 min" in the language shown. */
const durText = (m: number) => {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return h ? tt('common.hm', { h, m: String(mm).padStart(2, '0') }) : tt('common.min', { n: mm });
};

/** An alert's one-line description (as the Dashboard's Temperature Alerts card). */
function alertDesc(a: TempAlert): string {
  const ev = a.ev;
  const dur = durText(ev.min) + (ev.ongoing ? ' · ' + pt('temp.ongoing') : '');
  switch (a.type) {
    case 'High Temperature':
    case 'Low Temperature':
      return (ev.peak != null ? pt('temp.peak', { v: fmtT(ev.peak) }) + ' · ' : '') + dur;
    case 'High Humidity':
    case 'Low Humidity':
      return (ev.peak != null ? pt('temp.peak', { v: Math.round(ev.peak) + '%' }) + ' · ' : '') + dur;
    case 'Cooling Off':
      return pt('temp.coolFor', { d: dur });
    default:
      return pt('temp.offSince', { t: a.time });
  }
}
const alertRows = (v: PV): TopAlert[] =>
  (v.tempAlerts ?? [])
    .slice()
    .sort((a, b) => b.i - a.i)
    .map((a) => ({
      title: tt('common.alert.' + a.type),
      desc: alertDesc(a),
      bg: ALERT_META[a.type].color,
      icon: ALERT_META[a.type].icon,
      time: a.time,
    }));

function Pill({ bg, fg, text }: { bg: string; fg: string; text: string }) {
  return (
    <span
      style={{
        marginInlineStart: 'auto',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        height: 24,
        padding: '0 10px',
        borderRadius: 999,
        background: bg,
        color: fg,
        fontSize: 12.5,
        fontWeight: 700,
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: fg }} />
      {text}
    </span>
  );
}

/** A label / value line of a widget card. */
function Line({ l, v, fg }: { l: string; v: ReactNode; fg?: string }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 0',
        borderBottom: '1px solid var(--stx-ln-f1f3f5, #F1F3F5)',
        fontSize: 13,
      }}
    >
      <span style={{ flex: 1, color: 'var(--stx-fg-4b5563, #4B5563)', fontWeight: 500 }}>{l}</span>
      <span style={{ fontWeight: 700, color: fg ?? 'var(--stx-fg-0b1b2b, #0B1B2B)', textAlign: 'end' }}>
        <bdi>{v}</bdi>
      </span>
    </div>
  );
}

/** An SVG chart string from tempChart, stretched to its card. */
function Chart({ svg }: { svg: string }) {
  return (
    <div
      className="tdp-chart"
      style={{ flex: 1, minHeight: 200, direction: 'ltr' }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

const stateText = (r: TempRecord) =>
  r.noData ? pt('temp.noData') : tt('common.state.' + r.state);
const humText = (r: TempRecord) => tt('common.hum.' + r.hState);

type EvKind = TempEvent['kind'] | 'hhigh' | 'hlow';
interface Ev extends Run {
  kind: EvKind;
  hum?: boolean;
}
const evName = (e: Ev) => pt('temp.ev.' + e.kind);
const EV_COLOR: Record<EvKind, string> = {
  high: STATES.high.color,
  low: STATES.low.color,
  reefer: ALERT_META['Cooling Off'].color,
  offline: STATES.off.color,
  hhigh: ALERT_META['High Humidity'].color,
  hlow: ALERT_META['Low Humidity'].color,
};

/** Today's temperature and humidity events (excursions, cooling off, offline): newest first. */
function eventsOf(r: TempRecord): Ev[] {
  const temp: Ev[] = r.events?.length
    ? r.events.map((e) => ({ ...e }))
    : [
        ...r.exc.map((x: Run) => ({ ...x, kind: (x.type === 'low' ? 'low' : 'high') as EvKind })),
        ...r.reeferOff.map((x: Run) => ({ ...x, kind: 'reefer' as const })),
      ];
  const hum: Ev[] = r.hExc.map((x: Run) => {
    const seg = r.hum.slice(x.s, x.e + 1).filter((h): h is number => h != null);
    const high = x.type === 'hhigh' || (seg.length > 0 && seg[0]! > r.humRange.max);
    return {
      ...x,
      kind: high ? 'hhigh' : 'hlow',
      hum: true,
      peak: seg.length ? (high ? Math.max(...seg) : Math.min(...seg)) : undefined,
      start: x.start ?? hhmm(x.s),
      end: x.end ?? hhmm(x.e + 1),
    };
  });
  return [...temp, ...hum].sort((a, b) => b.s - a.s);
}

export function TempDetailsPopup({
  v,
  onNav,
  onClose,
}: {
  v: PV;
  onNav: (k: PopupKind, v: PV) => void;
  onClose: () => void;
}) {
  useLanguage();
  const rec = v.temp && v.temp.hasSensor ? v.temp : null;
  const icon = <I d={P.therm} size={16} />;

  const frame = (body: ReactNode, sections?: InfoSection[]) => (
    <Frame
      kind="temp"
      head={v}
      icon={icon}
      title={pt('temp.title')}
      extra={<TintChip s={v.status} />}
      onNav={onNav}
      onClose={onClose}
    >
      <TopRow
        v={v}
        sections={sections}
        alerts={alertRows(v)}
        alertsSub={pt('temp.alertsSub')}
        emptyText={pt('temp.noAlerts')}
      />
      {body}
      <div className="dt-demo">{pt('temp.demo')}</div>
    </Frame>
  );

  if (!rec)
    return frame(
      <div className="pp-card" style={{ color: 'var(--stx-fg-4b5563, #4B5563)', fontSize: 14 }}>
        {v.temp ? pt('temp.noSensor') : pt('temp.noTempData')}
      </div>,
      v.temp
        ? [
            {
              key: 'tsum',
              icon: P.therm,
              title: pt('temp.summary'),
              body: <ViAddr t={pt('temp.noSensor')} />,
            },
          ]
        : undefined,
    );

  const p = rec.profile;
  const st = STATES[rec.state];
  const coolingOn = rec.reeferNow == null ? null : rec.reeferNow > 0;
  const sensor = rec.noData
    ? pt('temp.noData')
    : rec.offline
      ? pt('temp.offline')
      : pt('temp.online');
  const sensorPill = rec.noData || rec.offline ? STATES.off : STATES.ok;
  const dew = dewPoint(rec.t1, rec.humNow);
  const s = rec.stats;
  const hr = rec.humRange;
  const tempColor = rec.t1 == null ? undefined : st.fg;
  const humColor =
    rec.hState === 'high' ? '#0E7C86' : rec.hState === 'low' ? '#C27803' : undefined;

  const sections: InfoSection[] = [
    {
      key: 'tsum',
      icon: P.therm,
      title: pt('temp.summary'),
      body: (
        <>
          <div className="vi-stats">
            <div className="vi-stat">
              <span className="vi-sic vi-sic--g">
                <I d={P.therm} size={15} />
              </span>
              <span>
                <small>{pt('temp.cargoTemp')}</small>
                <b style={tempColor ? { color: tempColor } : undefined}>
                  <bdi>{rec.t1 != null ? fmtT(rec.t1) : '—'}</bdi>
                </b>
              </span>
            </div>
            <i />
            <div className="vi-stat">
              <span className="vi-sic vi-sic--o">
                <I d={P.drop} size={15} />
              </span>
              <span>
                <small>{pt('temp.humidity')}</small>
                <b style={humColor ? { color: humColor } : undefined}>
                  <bdi>{rec.humNow != null ? rec.humNow + '%' : '—'}</bdi>
                </b>
              </span>
            </div>
          </div>
          <div className="vi-trip">
            <div>
              <span className="vi-chip">
                <b>{pt('temp.status')}</b> <span style={{ color: st.fg, fontWeight: 700 }}>{stateText(rec)}</span>
              </span>
              <ViAddr t={pt('temp.allowed', { min: p.min, max: p.max })} />
            </div>
            <i />
            <div>
              <span className="vi-chip">
                <b>{pt('temp.cooling')}</b>{' '}
                <span
                  style={{
                    color: coolingOn === false ? ALERT_META['Cooling Off'].color : STATES.ok.fg,
                    fontWeight: 700,
                  }}
                >
                  {coolingOn == null ? '—' : coolingOn ? pt('temp.on') : pt('temp.off')}
                </span>
              </span>
              <ViAddr t={rec.lastAt ? pt('temp.lastReading', { t: rec.lastAt }) : pt('temp.noReading')} />
            </div>
          </div>
        </>
      ),
    },
    {
      key: 'tprof',
      icon: P.box,
      title: pt('temp.profileSec'),
      body: (
        <>
          <ViRow l={pt('temp.profile')} val={`${tt('common.profile.' + p.name)} · ${p.id}`} />
          <ViRow l={pt('temp.cargo')} val={p.cargo} />
          <ViRow l={pt('temp.range')} val={`${fmtT(p.min)} – ${fmtT(p.max)}`} />
          <ViRow l={pt('temp.setpoint')} val={fmtT(p.set)} />
          <ViRow l={pt('temp.delay')} val={tt('common.min', { n: p.delay })} />
          <ViRow l={pt('temp.humRange')} val={`${hr.min}–${hr.max}%`} />
          <ViRow l={pt('temp.dewPoint')} val={dew != null ? fmtT(dew) : '—'} />
        </>
      ),
    },
    {
      key: 'tsens',
      icon: P.sensor,
      title: pt('temp.sensorSec'),
      body: (
        <>
          <ViRow l={pt('temp.sensorStatus')} val={sensor} />
          <ViRow l={pt('temp.model')} val={rec.sensorModel || '—'} />
          <ViRow l={pt('temp.sensorId')} val={rec.sensorId || '—'} />
          <ViRow l={pt('temp.probes')} val={rec.probes} />
          <ViRow l={pt('temp.battery')} val={rec.battery + '%'} />
          <ViRow
            l={pt('temp.calibration')}
            val={rec.calibration === 'Due' ? pt('temp.calDue') : pt('temp.calOk')}
          />
          <ViRow l={pt('temp.unit')} val={rec.reeferUnit || '—'} />
        </>
      ),
    },
  ];

  const tChart = tempChart({
    maxLabel: tt('common.chartMax'),
    minLabel: tt('common.chartMin'),
    w: 760,
    h: 230,
    data: rec.series,
    data2: rec.probes > 1 ? rec.series2 : undefined,
    from: 0,
    to: Math.max(1, rec.last),
    band: { min: p.min, max: p.max },
    shade: [
      ...rec.exc.map((x) => ({ s: x.s, e: x.e, color: x.type === 'low' ? STATES.low.color : STATES.high.color })),
      ...rec.reeferOff.map((x) => ({ s: x.s, e: x.e, color: ALERT_META['Cooling Off'].color })),
    ],
    empty: pt('temp.noReading'),
  });
  const hChart = tempChart({
    maxLabel: tt('common.chartMax'),
    minLabel: tt('common.chartMin'),
    w: 1180,
    h: 200,
    unit: '%',
    color: '#0E7C86',
    data: rec.hum,
    from: 0,
    to: Math.max(1, rec.last),
    band: { min: hr.min, max: hr.max },
    shade: eventsOf(rec)
      .filter((x) => x.hum)
      .map((x) => ({ s: x.s, e: x.e, color: x.kind === 'hhigh' ? '#0E7C86' : '#E3940E' })),
    empty: pt('temp.noReading'),
  });
  const events = eventsOf(rec);
  const humPill = rec.hState === 'off' ? STATES.off : rec.hState === 'ok' ? STATES.ok : { tint: '#FFF4E0', fg: humColor ?? '#C27803' };

  return frame(
    <>
      {/* 11 Dec 2026 (the developer's request): Temperature Alert Summary, as Fuel Details' Fuel Alert Summary */}
      <div className="fd-row fd-row--two">
        {v.tempDay && <TempAlertSummary day={v.tempDay} />}
        <section aria-label={pt('temp.eventsTitle')} className="pp-card fd-card">
          <SectionHead
            icon={<I d={P.list} size={16} />}
            tone="red"
            title={pt('temp.eventsTitle')}
            sub={pt('temp.eventsSub')}
            extra={events.length ? <span className="pp-badge" style={{ marginInlineStart: 'auto' }}>{events.length}</span> : undefined}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, overflow: 'auto', maxHeight: 220 }}>
            {events.length ? (
              events.map((e, i) => (
                <div
                  key={e.kind + e.s + ':' + i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'var(--stx-bg-f7f9fa, #F7F9FA)',
                    boxShadow: 'inset 0 0 0 1px var(--stx-ln-eef0f2, #EEF0F2)',
                  }}
                >
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: EV_COLOR[e.kind], flexShrink: 0 }} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <b style={{ display: 'block', fontSize: 13, color: EV_COLOR[e.kind] }}>{evName(e)}</b>
                    <small style={{ fontSize: 12, color: 'var(--stx-fg-6b7685, #6B7685)' }}>
                      <bdi>
                        {pt('temp.evLine', {
                          s: e.start ?? '',
                          e: e.ongoing ? pt('temp.ongoing') : (e.end ?? ''),
                          d: durText(e.min),
                        })}
                      </bdi>
                    </small>
                  </span>
                  {e.peak != null && e.kind !== 'offline' && (
                    <b style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
                      <bdi>{pt('temp.peak', { v: e.hum ? Math.round(e.peak) + '%' : fmtT(e.peak) })}</bdi>
                    </b>
                  )}
                </div>
              ))
            ) : (
              <div style={{ color: 'var(--stx-fg-6b7685, #6B7685)', fontSize: 13, padding: '12px 0' }}>
                {pt('temp.noEvents')}
              </div>
            )}
          </div>
        </section>
      </div>
      <div className="fd-row fd-row--wide">
        <section aria-label={pt('temp.chartTitle')} className="pp-card fd-card">
          <SectionHead
            icon={<I d={P.chart} size={16} />}
            tone="blue"
            title={pt('temp.chartTitle')}
            sub={pt('temp.chartSub', { p2: rec.probes > 1 ? pt('temp.probe2') : '' })}
            extra={<Pill bg={st.tint} fg={st.fg} text={stateText(rec)} />}
          />
          <Chart svg={tChart} />
        </section>
        <section aria-label={pt('temp.statsTitle')} className="pp-card fd-card">
          <SectionHead
            icon={<I d={P.stats} size={16} />}
            tone="teal"
            title={pt('temp.statsTitle')}
            sub={pt('temp.statsSub')}
            extra={<Pill bg={sensorPill.tint} fg={sensorPill.fg} text={sensor} />}
          />
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
            <Line l={pt('temp.min')} v={s.min != null ? fmtT(s.min) : '—'} fg={s.min != null && s.min < p.min ? STATES.low.fg : undefined} />
            <Line l={pt('temp.max')} v={s.max != null ? fmtT(s.max) : '—'} fg={s.max != null && s.max > p.max ? STATES.high.fg : undefined} />
            <Line l={pt('temp.avg')} v={s.avg != null ? fmtT(s.avg) : '—'} />
            <Line l={pt('temp.inRange')} v={s.inRangePct != null ? s.inRangePct + '%' : '—'} fg={STATES.ok.fg} />
            <Line l={pt('temp.outOfRange')} v={s.outMin ? fmtDur(s.outMin) : '—'} fg={s.outMin ? STATES.high.fg : undefined} />
            <Line l={pt('temp.coolingOff')} v={s.reeferOffMin ? fmtDur(s.reeferOffMin) : '—'} fg={s.reeferOffMin ? ALERT_META['Cooling Off'].color : undefined} />
            <Line l={pt('temp.mkt')} v={s.mkt != null ? fmtT(s.mkt) : '—'} />
          </div>
        </section>
      </div>
        <section style={{ minHeight: 280 }} aria-label={pt('temp.humTitle')} className="pp-card fd-card">
          <SectionHead
            icon={<I d={P.drop} size={16} />}
            tone="teal"
            title={pt('temp.humTitle')}
            sub={pt('temp.humSub', { min: hr.min, max: hr.max })}
            extra={<Pill bg={humPill.tint} fg={humPill.fg} text={humText(rec)} />}
          />
          <Chart svg={hChart} />
        </section>
    </>,
    sections,
  );
}
