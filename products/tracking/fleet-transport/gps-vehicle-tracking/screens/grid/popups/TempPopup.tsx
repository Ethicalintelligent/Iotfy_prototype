// Temperature Details popup (11 Dec 2026, the developer's request: "for grid view add the temperature
// icon like fuel details in every vehicle card, when clicking bring the needed information for a single
// vehicle"). Its own tab right after Fuel Details, built like Fuel Details: Vehicle Details' top row
// (Vehicle Info with temperature sections | Live Location | today's temperature alerts), then widget
// the Dashboard's Temperature cards for this vehicle (TempDashCards.tsx, 15 Dec 2026; the Temperature
// Events Today card was removed on 16 Dec 2026: it repeated the Alerts list). Figures are the shared temperature demo data (screens/shared/temp.ts), the same generator as
// the Dashboard's Temperature tab; labelled demo.
import type { ReactNode } from 'react';
import { useLanguage } from '@iotify/ui';
import {
  ALERT_META,
  STATES,
  dewPoint,
  fmtT,
  type TempRecord,
} from '../../shared/temp';
import { tt } from '../../dash/temp/locales';
import { TopRow, ViAddr, ViRow, type InfoSection, type TopAlert } from './Details';
import { Frame, type PopupKind } from './Frame';
import { I, TintChip, type PV } from './kit';
import { pt } from './locales';
import { TempDashCards } from './TempDashCards';
import { alertTime, alertView } from '../../dash/temp/cards/alertText';

/** The design's small icons. */
const P = {
  therm: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
  drop: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
  sensor: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/>',
};

/** Today's alerts, newest first, worded and timed as the Dashboard's Temperature Alerts card
 *  (17 Dec 2026, the developer's request): reading in the heading, one sentence under it. */
const alertRows = (v: PV): TopAlert[] => {
  const rec = v.temp && v.temp.hasSensor ? v.temp : null;
  return (v.tempAlerts ?? [])
    .slice()
    .sort((a, b) => b.i - a.i)
    .map((a) => {
      const prof = rec ? rec.profile : a.profile;
      const { head, line } = alertView(a, prof, rec ? rec.humRange : { min: prof.hMin, max: prof.hMax });
      return { title: head, desc: line, bg: ALERT_META[a.type].color, icon: ALERT_META[a.type].icon, time: alertTime(a.time) };
    });
};

const stateText = (r: TempRecord) =>
  r.noData ? pt('temp.noData') : tt('common.state.' + r.state);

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
          {/* 30 Dec 2026 (P-0153): with 2–4 probes, each probe's reading and own range right in the summary */}
          {rec.probeList.length > 1 && (
            <div className="vi-probes">
              {rec.probeList.map((pr) => (
                <div key={pr.n} className="vi-probe" title={tt('common.state.' + pr.state)}>
                  <small>
                    <span>
                      {pt('temp.probeN', { n: pr.n })}
                      {pr.name ? ' · ' + pr.name : ''}
                    </span>
                    {pr.main && <em>{pt('temp.main')}</em>}
                  </small>
                  <b style={{ color: STATES[pr.state].fg }}>
                    <bdi>{pr.now != null ? fmtT(pr.now) : '—'}</bdi>
                  </b>
                  <span>
                    <bdi>
                      {fmtT(pr.profile.min)} – {fmtT(pr.profile.max)}
                    </bdi>
                  </span>
                </div>
              ))}
            </div>
          )}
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
    // 29 Dec 2026 (P-0152): every probe of a 2–4 probe vehicle: its reading, its own range and its state
    ...(rec.probeList.length > 1
      ? [
          {
            key: 'tprobes',
            icon: P.therm,
            title: pt('temp.probesSec'),
            body: (
              <>
                {rec.probeList.map((pr) => (
                  <div key={pr.n} className="vi-row">
                    <span>
                      {pt('temp.probeN', { n: pr.n })}
                      {pr.name ? ' · ' + pr.name : ''}
                      {pr.main ? ' · ' + pt('temp.main') : ''}
                    </span>
                    <b
                      style={{ color: STATES[pr.state].fg }}
                      title={tt('common.state.' + pr.state)}
                    >
                      <bdi>
                        {pr.now != null ? fmtT(pr.now) : '—'} ({fmtT(pr.profile.min)} – {fmtT(pr.profile.max)})
                      </bdi>
                    </b>
                  </div>
                ))}
              </>
            ),
          } satisfies InfoSection,
        ]
      : []),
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

  return frame(
    <>
      {/* 15 Dec 2026 (the developer's request): the cards in the Dashboard's (priority) order, see TempDashCards;
          16 Dec 2026: the Temperature Events Today card removed (it repeated the Alerts list in the top row) */}
      <TempDashCards v={v} />
    </>,
    sections,
  );
}
