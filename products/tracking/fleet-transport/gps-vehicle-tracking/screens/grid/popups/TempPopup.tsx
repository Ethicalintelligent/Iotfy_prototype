// Temperature Details popup (11 Dec 2026, the developer's request: "for grid view add the temperature
// icon like fuel details in every vehicle card, when clicking bring the needed information for a single
// vehicle"). Its own tab right after Fuel Details, built like Fuel Details: Vehicle Details' top row
// (Vehicle Info with temperature sections | Live Location | today's temperature alerts), then widget
// cards: Temperature Events Today | Today's Statistics, then the Dashboard's Temperature cards for this
// vehicle (TempDashCards.tsx, 15 Dec 2026). Figures are the shared temperature demo data (screens/shared/temp.ts), the same generator as
// the Dashboard's Temperature tab; labelled demo.
import type { ReactNode } from 'react';
import { useLanguage } from '@iotify/ui';
import {
  ALERT_META,
  STATES,
  dewPoint,
  fmtT,
  hhmm,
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
import { TempDashCards } from './TempDashCards';

/** The design's small icons. */
const P = {
  therm: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
  drop: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
  sensor: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/>',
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
    case 'Condensation Risk':
      return pt('temp.dewGap', { g: ev.peak != null ? fmtT(ev.peak) : '—' }) + ' · ' + dur;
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

const stateText = (r: TempRecord) =>
  r.noData ? pt('temp.noData') : tt('common.state.' + r.state);

type EvKind = TempEvent['kind'] | 'hhigh' | 'hlow' | 'caution' | 'dew';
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
  caution: '#E07B00',
  dew: ALERT_META['Condensation Risk'].color,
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
  // 15 Dec 2026: Caution required (more than CAUTION_MARGIN °C outside the range) and Dew risk stretches,
  // as on the Dashboard
  const extra: Ev[] = [
    ...(r.caution ?? []).map((x: Run) => ({ ...x, kind: 'caution' as const, start: x.start ?? hhmm(x.s), end: x.end ?? hhmm(x.e + 1) })),
    ...(r.dewRisk ?? []).map((x: Run) => ({ ...x, kind: 'dew' as const, start: x.start ?? hhmm(x.s), end: x.end ?? hhmm(x.e + 1) })),
  ];
  return [...temp, ...hum, ...extra].sort((a, b) => b.s - a.s);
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
  const dew = dewPoint(rec.t1, rec.humNow);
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
          <ViRow l={pt('temp.profile')} val={`${tt('common.profile.' + p.name, { defaultValue: p.name })} · ${p.id}`} />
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

  const events = eventsOf(rec);

  const eventsCard = (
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
                  <bdi>
                    {e.kind === 'dew'
                      ? pt('temp.dewGap', { g: fmtT(e.peak) })
                      : pt('temp.peak', { v: e.hum ? Math.round(e.peak) + '%' : fmtT(e.peak) })}
                  </bdi>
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
  );
  return frame(
    <>
      {/* 15 Dec 2026 (the developer's request): the cards in the Dashboard's (priority) order, see TempDashCards */}
      <TempDashCards v={v} events={eventsCard} />
    </>,
    sections,
  );
}
