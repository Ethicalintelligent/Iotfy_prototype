// Vehicle Details › Fuel (8 Dec 2026, dev/irfan; the developer's EIT Fuel monitoring prototype › Grid View ›
// Vehicle Details, its "Fuel" section): current level with the low-fuel threshold, today's figures (incl. fuel
// cost from the vehicle's own or its region's price), today's level chart, last 6 days, today's fuel events and
// the sensor (9 Dec 17:03 design layout: level card + six figure cards, chart | events, history | sensor). Figures are the shared fuel demo data (screens/shared/fuel.ts), labelled demo below the popup.
// The heading uses the popup's own section heading (IT-0055 "one heading style"); the body is the design's.
import type { CSSProperties } from 'react';
import { SAR, fuelCost, fuelStatusLabel, fuelTypeLabel, hhmm, regionLabel, type FuelRate } from '../../shared/fuel';
import { unitText } from '../locales';
import { pt } from './locales';
import { FEV, FuelChart, TONE, fevDesc, fevName } from '../fuel';
import { FuelTrends } from './FuelTrends';
import { I, SectionHead, type PV } from './kit';

export const FUEL_ICON =
  '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/>';
const PILL: Record<string, [string, string]> = {
  red: ['#FDECEC', '#E1181B'],
  amber: ['#FFF0E8', '#E8590C'],
  green: ['#E6F5EF', '#0B9467'],
  grey: ['#EEF0F3', '#4B5563'],
};
/** The design's small icons (Grid View `P`). */
const SM = {
  gauge: '<path d="M12 14l4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  tag: '<path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.41 0l8.59-8.59a1 1 0 0 0 0-1.41z"/><circle cx="7" cy="7" r="1.5"/>',
  odo: '<path d="M3 12h4l3 8 4-16 3 8h4"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
};
/** 9 Dec 17:03 design: white inner cards, two-column rows, card headings. */
const CARD: CSSProperties = {
  background: '#fff',
  borderRadius: 12,
  boxShadow: 'inset 0 0 0 1px #E9ECEF',
  padding: 14,
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  minWidth: 0,
};
const ROW: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)',
  gap: 10,
  alignItems: 'stretch',
};
const HEAD: CSSProperties = { fontSize: 15, fontWeight: 700, color: '#0B1B2B' };
const TILE: CSSProperties = { borderRadius: 8, background: '#fff', display: 'grid', placeItems: 'center' };
const TRUNC: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
/** Litres, km and km/L in the language shown. */
const U = unitText;
const calText = (c: string) =>
  c === 'Calibrated' ? pt('fuel.cal.ok') : c === 'Not Calibrated' ? pt('fuel.cal.no') : c;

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
        fontSize: 13,
        fontWeight: 700,
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: fg }} />
      {text}
    </span>
  );
}

export function FuelSection({ v, rates }: { v: PV; rates: FuelRate[] }) {
  const fu = v.fuel;
  if (!fu) return null;
  const icon = <I d={FUEL_ICON} size={16} />;
  if (!fu.hasSensor)
    return (
      <section aria-label={pt('fuel.section')} className="pp-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionHead
          icon={icon}
          tone="green"
          title={pt('fuel.section')}
          sub={pt('fuel.typeSub', { t: fuelTypeLabel(fu.fuelType) })}
          extra={<Pill bg="#EEF0F3" fg="#4B5563" text={pt('fuel.noSensor')} />}
        />
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: 16,
            borderRadius: 10,
            border: '1.5px dashed #D5DAE0',
            color: '#4B5563',
            fontSize: 15,
            fontWeight: 500,
          }}
        >
          <span style={{ display: 'grid', color: '#8A94A6' }}>{icon}</span>
          {pt('fuel.noSensorText')}
        </div>
      </section>
    );

  const nd = fu.noData;
  const pill = PILL[fu.tone] ?? PILL.grey!;
  const c = fuelCost({ id: v.id, plate: v.plate, ownRate: v.fuelOwnRate }, fu.fuelType, rates);
  const effFg = fu.kmpl == null ? '#0B1B2B' : fu.kmpl >= fu.mileageTarget ? '#0B9467' : '#E8590C';
  // 9 Dec 17:03 design: each figure is its own white card with a coloured icon tile.
  const stats: { label: string; value: string; sub: string; bg: string; hue: string; icon: string; fg: string }[] = [
    {
      label: pt('fuel.consumed'),
      value: nd ? '—' : U(fu.consumed + ' L'),
      sub: nd ? '' : pt('fuel.driven', { km: U(fu.distToday + ' km') }),
      bg: '#EAF2FF',
      hue: '#0363FF',
      icon: SM.gauge,
      fg: '#0B1B2B',
    },
    {
      label: pt('fuel.refuelled'),
      value: nd ? '—' : U(fu.refuel ? '+' + fu.refuel + ' L' : '0 L'),
      sub: pt('fuel.last', { t: fu.lastRefuel.time }),
      bg: '#E6F5EF',
      hue: '#0B9467',
      icon: FUEL_ICON,
      fg: '#0B9467',
    },
    {
      label: pt('fuel.idle'),
      value: nd ? '—' : U(fu.idleL + ' L'),
      sub: nd ? '' : pt('fuel.ofUsed', { p: Math.round((fu.idleL / (fu.consumed || 1)) * 100) }),
      bg: '#FFF4E8',
      hue: '#D97706',
      icon: SM.clock,
      fg: '#0B1B2B',
    },
    {
      label: pt('fuel.cost'),
      value: nd || !c.rate ? '—' : SAR(fu.consumed * c.rate),
      sub: c.rate ? pt('fuel.perL', { v: SAR(c.rate), r: regionLabel(c.region) }) : pt('fuel.noPrice'),
      bg: '#E5F6F7',
      hue: '#0E7490',
      icon: SM.tag,
      fg: '#0B1B2B',
    },
    {
      label: pt('fuel.mileage'),
      value: fu.kmpl == null ? '—' : U(fu.kmpl + ' km/L'),
      sub: pt('fuel.target', { v: U(fu.mileageTarget + ' km/L') }),
      bg: '#F3EEFF',
      hue: '#6D3FE0',
      icon: SM.odo,
      fg: effFg,
    },
    {
      label: pt('fuel.theft'),
      value: nd ? '—' : U(fu.theft ? '−' + fu.theft + ' L' : '0 L'),
      sub: fu.theft
        ? pt('fuel.sudden')
        : fu.leak
          ? pt('fuel.leakMoving', { l: U(fu.leak + ' L') })
          : fu.drainFlat
            ? pt('fuel.drainFlat', { p: fu.threshold, h: U(fu.drainFlat.hours + ' h') })
            : pt('fuel.noneDetected'),
      bg: fu.theft ? '#FDECEC' : fu.leak ? '#E0F4F8' : fu.drainFlat ? '#FFF0E8' : '#F1F3F5',
      hue: fu.theft ? '#E1181B' : fu.leak ? '#00849E' : fu.drainFlat ? '#C2410C' : '#4B5563',
      icon: SM.lock,
      fg: fu.theft ? '#E1181B' : '#0B1B2B',
    },
  ];
  // The sensor's state is the badge in the card title (the "Sensor status" row was removed).
  const sensorRows: { label: string; value: string; fg: string }[] = [
    { label: pt('fuel.sensorType'), value: pt('fuel.stype.' + fu.sensorType, { defaultValue: fu.sensorType }), fg: '#0B1B2B' },
    { label: pt('fuel.sensorId'), value: fu.sensorId, fg: '#0B1B2B' },
    { label: pt('fuel.tankShape'), value: pt('fuel.shape.' + fu.tankShape, { defaultValue: fu.tankShape }), fg: '#0B1B2B' },
    { label: pt('fuel.calibration'), value: calText(fu.calibration), fg: fu.calibration === 'Calibrated' ? '#0B9467' : '#E8590C' },
    { label: pt('fuel.interval'), value: pt('fuel.oneMin'), fg: '#0B1B2B' },
  ];
  const sensor: [string, string, string] = fu.offline
    ? [pt('fuel.offline'), '#FDECEC', '#E1181B']
    : nd
      ? [pt('fuel.noDataPill'), '#F1F3F5', '#4B5563']
      : [pt('fuel.online'), '#E6F5EF', '#0B9467'];
  const count = pt(fu.events.length === 1 ? 'fuel.event1' : 'fuel.eventN', { n: fu.events.length });
  const dot = (bg: string) => <span style={{ width: 9, height: 9, borderRadius: '50%', background: bg }} />;
  const legend: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    fontWeight: 500,
    color: '#4B5563',
  };
  const num: CSSProperties = { padding: '8px 12px', textAlign: 'end' };
  return (
    <section aria-label={pt('fuel.section')} className="pp-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionHead
        icon={icon}
        tone="green"
        title={pt('fuel.section')}
        sub={pt('fuel.sub', {
          t: fuelTypeLabel(fu.fuelType),
          c: U(fu.capacity + ' L'),
          s: pt('fuel.stype.' + fu.sensorType, { defaultValue: fu.sensorType }),
        })}
        extra={<Pill bg={pill[0]} fg={pill[1]} text={fuelStatusLabel(fu.status)} />}
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.3fr) repeat(3,minmax(0,1fr))', gap: 10 }}>
        <div
          style={{
            gridRow: 'span 2',
            padding: 16,
            borderRadius: 12,
            background: 'linear-gradient(160deg,#F4F8F7,#EEF2F5)',
            boxShadow: 'inset 0 0 0 1px #E3EAE8',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 10,
            minWidth: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ ...TILE, width: 30, height: 30, color: '#0E7F5E', boxShadow: 'inset 0 0 0 1px #E3EAE8' }}>
              {icon}
            </span>
            <span style={{ fontSize: 14, fontWeight: 700, color: '#2B3644' }}>{pt('fuel.current')}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
            <b style={{ fontSize: 36, lineHeight: 1, fontWeight: 700, color: nd ? '#4B5563' : TONE[fu.tone] }}>
              {nd ? '—' : <bdi>{U(fu.levelL + ' L')}</bdi>}
            </b>
            <span style={{ fontSize: 14, fontWeight: 600, color: '#4B5563' }}>
              {nd ? pt('fuel.noReading') : pt('fuel.pctOf', { p: fu.levelPct, c: U(fu.capacity + ' L') })}
            </span>
          </div>
          <div>
            <div style={{ position: 'relative', height: 14, borderRadius: 999, background: '#DFE5EA', overflow: 'visible' }}>
              <span
                style={{
                  position: 'absolute',
                  insetInlineStart: 0,
                  top: 0,
                  bottom: 0,
                  width: (nd ? 0 : fu.levelPct) + '%',
                  borderRadius: 999,
                  background:
                    fu.tone === 'red'
                      ? 'linear-gradient(90deg,#F90507,#FF6A6A)'
                      : fu.tone === 'amber'
                        ? 'linear-gradient(90deg,#FF5A14,#FF9447)'
                        : 'linear-gradient(90deg,#005965,#009863)',
                }}
              />
              <span
                title={pt('fuel.lowTitle')}
                style={{
                  position: 'absolute',
                  insetInlineStart: fu.threshold + '%',
                  top: -4,
                  bottom: -4,
                  width: 2,
                  background: '#E1181B',
                  borderRadius: 2,
                }}
              />
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 8,
                fontSize: 13,
                color: '#4B5563',
                marginTop: 8,
              }}
            >
              <span>{pt('fuel.lowBelow', { p: fu.threshold })}</span>
              <span>{pt('fuel.capacity', { c: U(fu.capacity + ' L') })}</span>
            </div>
          </div>
        </div>
        {stats.map((s) => (
          <div
            key={s.label}
            title={`${s.label}: ${s.value}${s.sub ? ' · ' + s.sub : ''}`}
            style={{ ...CARD, padding: '12px 14px', gap: 6 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <span style={{ ...TILE, width: 28, height: 28, flexShrink: 0, background: s.bg, color: s.hue }}>
                <I d={s.icon} size={16} />
              </span>
              <span style={{ ...TRUNC, fontSize: 13, fontWeight: 600, color: '#4B5563' }}>{s.label}</span>
            </div>
            <div style={{ ...TRUNC, fontSize: 22, lineHeight: 1.15, fontWeight: 700, color: s.fg }}>{s.value}</div>
            <div style={{ ...TRUNC, fontSize: 12.5, color: '#4B5563' }}>{s.sub}</div>
          </div>
        ))}
      </div>
      <div style={ROW}>
        <div style={CARD}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <span style={{ ...HEAD, flex: 1 }}>{pt('fuel.levelToday')}</span>
            <span style={legend}>
              {dot('#0B9467')}
              {pt('fuel.refuel')}
            </span>
            <span style={legend}>
              {dot('#E1181B')}
              {pt('fuel.theftLeg')}
            </span>
            <span style={legend}>
              <span style={{ width: 14, borderTop: '2px dashed #E1181B' }} />
              {pt('fuel.lowLeg')}
            </span>
          </div>
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'flex-end',
              borderRadius: 10,
              background: '#F7F8FA',
              padding: '8px 8px 4px',
            }}
          >
            {nd ? null : <FuelChart f={fu} />}
          </div>
        </div>
        <div style={CARD}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ ...HEAD, flex: 1 }}>{pt('fuel.eventsToday')}</span>
            <span
              style={{
                height: 24,
                padding: '0 10px',
                borderRadius: 999,
                background: '#F1F3F5',
                fontSize: 12.5,
                fontWeight: 700,
                color: '#2B3644',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              {count}
            </span>
          </div>
          {!fu.events.length && (
            <div
              style={{
                flex: 1,
                display: 'grid',
                placeItems: 'center',
                padding: 16,
                borderRadius: 10,
                background: '#F7F8FA',
                fontSize: 14,
                color: '#4B5563',
                textAlign: 'center',
              }}
            >
              {pt('fuel.noEvents')}
            </div>
          )}
          {fu.events.map((e, i) => {
            const hue = FEV[e.kind][1];
            const title = fevName(e.kind);
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: 12,
                  borderRadius: 10,
                  background: '#F7F8FA',
                  borderInlineStart: `3px solid ${hue}`,
                }}
              >
                <span
                  style={{
                    ...TILE,
                    width: 32,
                    height: 32,
                    flexShrink: 0,
                    borderRadius: 9,
                    color: hue,
                    boxShadow: 'inset 0 0 0 1px #E9ECEF',
                  }}
                >
                  {icon}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#0B1B2B' }}>{title}</div>
                  <div style={{ fontSize: 13, color: '#4B5563', lineHeight: 1.4 }}>{fevDesc(fu, e, true)}</div>
                </div>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#2B3644', whiteSpace: 'nowrap' }}><bdi>{hhmm(e.t)}</bdi></span>
              </div>
            );
          })}
        </div>
      </div>
      <div style={ROW}>
        <div style={CARD}>
          <div style={HEAD}>{pt('fuel.history')}</div>
          <div style={{ overflowX: 'auto', borderRadius: 10, boxShadow: 'inset 0 0 0 1px #E3E7EC' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, color: '#0B1B2B' }}>
              <thead>
                <tr style={{ background: '#BFE8DA', textAlign: 'start' }}>
                  {['Date', 'Distance', 'Consumed', 'Refuelled', 'Mileage'].map((h, i) => (
                    <th key={h} style={{ padding: '9px 12px', textAlign: i ? 'end' : 'start' }}>
                      {pt('fuel.hcol.' + h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fu.history.map((h) => (
                  <tr key={h.date} style={{ borderTop: '1px solid #EEF0F3' }}>
                    <td style={{ padding: '8px 12px', whiteSpace: 'nowrap', fontWeight: 600 }}>
                      {h.date.replace(/ \d{4}$/, '')}
                    </td>
                    <td style={num}>{U(h.distance + ' km')}</td>
                    <td style={num}>{U(h.consumed + ' L')}</td>
                    <td style={{ ...num, color: '#0B9467', fontWeight: 600 }}>
                      {h.refuelled ? U('+' + h.refuelled + ' L') : '—'}
                    </td>
                    <td
                      style={{ ...num, fontWeight: 700, color: h.kmpl >= fu.mileageTarget ? '#0B9467' : '#E8590C' }}
                    >
                      {U(h.kmpl + ' km/L')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div style={CARD}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ ...HEAD, flex: 1 }}>{pt('fuel.sensor')}</span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                height: 24,
                padding: '0 10px',
                borderRadius: 999,
                background: sensor[1],
                color: sensor[2],
                fontSize: 12.5,
                fontWeight: 700,
              }}
            >
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: sensor[2] }} />
              {sensor[0]}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
            {sensorRows.map((r) => (
              <div
                key={r.label}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '9px 0',
                  borderBottom: '1px solid #F1F3F5',
                  fontSize: 14,
                }}
              >
                <span style={{ flex: 1, color: '#4B5563', fontWeight: 500 }}>{r.label}</span>
                <span style={{ fontWeight: 600, color: r.fg, textAlign: 'end' }}>
                  <bdi>{r.value}</bdi>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* 9 Dec 16:01 design: Fuel vs Odometer | Average Fleet Mileage */}
      <FuelTrends fu={fu} odometer={v.odometer} />
    </section>
  );
}
