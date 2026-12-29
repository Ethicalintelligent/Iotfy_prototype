// IT-0055. Vehicle Details popup (prototype openDetails, final state): Vehicle Info | Live Location |
// Alerts (302px | rest | 302px, as tall as Vehicle Info with Trip Summary open), Device & Health
// (masked IMEI / SIM number, nine equal tiles) + Sensors (installed only), then the charts (Activity
// Timeline | Odometer overview, Speedometer Summary | Alert Summary, Operator Performance half width).
// Name, plate, status, operator, odometer, location and picture are the vehicle's; the rest is seeded
// demo data (labelled).
import L from 'leaflet';
import { Fragment, useContext, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AlertFencesContext, ViewAlertsContext } from './viewAlerts';
import { alertHistory, alertStyle } from '../../alerts/demo';
import { descText, typeText } from '../../alerts/locales';
import { ZONE } from '../../alerts/time';
const FUEL_TYPE_OF: Record<string, string> = { refuel: 'FUEL_FILLING', theft: 'FUEL_THEFT', drain: 'FUEL_DRAIN' };
import { Indicator, type IndicatorIcon } from '../icons';
import { ActivityTimeline, DriversCard, OdoOverview, dashAlerts, dashSpeed, vtKm } from './dash';
import { Frame, type PopupKind } from './Frame';
import { NOT_ASSIGNED, operatorText } from '../model';
import { sensorText, unitText, valueText } from '../locales';
import { pt } from './locales';
import {
  I,
  IC,
  IcoDetails,
  Pic,
  PopupMap,
  SectionHead,
  TintChip,
  clock12,
  contactOf,
  hasDriver,
  home,
  lastUpdateShown,
  modelOf,
  opId,
  pad,
  rng,
  st,
  trimmed,
  typeOf,
  type PV,
} from './kit';
import { fuelAlerts } from '../fuel';
import { FUEL_ICON } from './FuelSection';
import { useFuelMonitoring } from '../../shared/fuelAccess';
import { PUMP_PATHS, fuelBadge } from '../../central/fuel';
import './popups-details.css';
import { stTheme } from '../../smart-track/kit';

// The vehicle's alerts today are the Alerts page's own (29 Dec 2026, Heeba: a click must select the same alert
// there): its demo generator for this vehicle, the same day (the page's local midnight) and geofence names, so ids,
// types, times and texts match. No Transmission alerts follow the live positions there and are not repeated here.
const TONE_HEX: Record<string, string> = {
  red: '#F90507',
  orange: '#FF5A1F',
  amber: '#E8A100',
  blue: '#0363FF',
  teal: '#0E9F9A',
  purple: '#7C4DFF',
  green: '#0B9467',
  gray: '#6B7280',
  dark: '#1F2328',
  pink: '#E0457B',
};
const TYPE_ICON: Record<string, string> = {
  OVERSPEED: IC.gauge,
  HARSH_BRAKING: IC.warn,
  HARSH_ACCELERATION: IC.warn,
  IDLE: IC.clock,
  GEOFENCE_ENTER: IC.pin,
  GEOFENCE_EXIT: IC.pin,
  POWER_CUT: IC.offline,
  TOWED: IC.truck,
  SOS: IC.bell,
};
function todayAlerts(v: PV, fences: string[]) {
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const clock = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hour12: true });
  const mins = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return alertHistory([v.id], fences, midnight)
    .filter((a) => Date.parse(a.ts) >= midnight.getTime())
    .map((a) => {
      const st = alertStyle(a.type);
      const p = mins.formatToParts(new Date(a.ts));
      return {
        id: a.id,
        type: a.type,
        title: typeText(a.type, st.label),
        desc: a.message ? descText(a.message) : '',
        bg: TONE_HEX[st.tone] ?? '#3D4A5C',
        icon: TYPE_ICON[a.type] ?? IC.bell,
        time: clock.format(new Date(a.ts)),
        minutes: Number(p.find((x) => x.type === 'hour')?.value) * 60 + Number(p.find((x) => x.type === 'minute')?.value),
      };
    });
}

/* ================================================================ Device & Health */
type Tone = 'ok' | 'bad' | 'warn' | 'off' | 'na';
/** no data / not configured = Not available; engine Off = Off; door Open and GSM Weak = Warning;
 *  seat belt Unfastened, GSM No signal, battery low, disconnected = Issue. */
function healthTone(k: string, val: string): Tone {
  val = val || '—';
  if (/not configured|no data|^—$/i.test(val)) return 'na';
  if (k === 'engine') return /^on/i.test(val) ? 'ok' : /^off/i.test(val) ? 'off' : 'na';
  if (k === 'door' && /^open/i.test(val)) return 'warn';
  if (k === 'gsm' && /weak/i.test(val)) return 'warn';
  if (/not available|no signal|disconnected|low|unfastened/i.test(val)) return 'bad';
  if (/off/i.test(val)) return 'off';
  return 'ok';
}
/** The Grid card's indicator icon for each health row (key = the card's indicator title, lower case). */
const DH_ICON: Record<string, [string, IndicatorIcon]> = {
  GPS: ['gps', { line: 'gps' }],
  GSM: ['gsm', { filled: 'gsm' }],
  'Internal battery': ['internal battery', { filled: 'battery' }],
  'External battery': ['external power', { filled: 'power' }],
  Engine: ['ignition', { line: 'key' }],
  AC: ['ac', { line: 'ac' }],
  Seatbelt: ['seat belt', { line: 'belt' }],
  'Front door': ['front door', { filled: 'front' }],
  'Back door': ['back door', { filled: 'back' }],
};
/** The health tiles, left to right (Connectivity, Power, then Cabin & Doors; no group boxes or headings). */
const DH_ORDER = ['GPS', 'GSM', 'Internal battery', 'External battery', 'Engine', 'AC', 'Seatbelt', 'Front door', 'Back door'];
const DEV_CHIP = '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/>';
const BARCODE = '<path d="M3 5v14M7 5v14M11 5v14M15 5v14M19 5v14"/>';
const PHONE = '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>';
const EYE =
  '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>';
const EYE_OFF =
  '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>';
const cap = (t: string) => t.replace(/^./, (c) => c.toUpperCase());
/** Demo IMEI and SIM number (seeded per plate; the SIM in the Saudi mobile format). */
const imeiOf = (v: PV) => '3584' + String(Math.floor(rng(v.plate + 'imei')() * 1e11)).padStart(11, '0');
function simOf(v: PV) {
  const d = String(Math.floor(rng(v.plate + 'sim')() * 1e8)).padStart(8, '0');
  return '+966 5' + d.slice(0, 1) + ' ' + d.slice(1, 4) + ' ' + d.slice(4);
}
/** "Available · 6 satellites" → "Available" + "6 satellites"; "No signal (0/5)" → "No signal" + "0/5". */
function dhSplit(val: string): [string, string] {
  const m = /^(.*?)\s*·\s*(.+)$/.exec(val) || /^(.*?)\s*\((.+)\)$/.exec(val);
  return m ? [m[1]!, m[2]!] : [val, ''];
}

/** A fully masked number (every non-space character is •) with its own eye button at the end of its
 *  section: crossed-out eye while hidden, open eye while shown. The value box is as wide as the full
 *  number, so showing it moves nothing. Every popup opens hidden. */
function Secret({ icon, label, value }: { icon: string; label: string; value: string }) {
  const [shown, setShown] = useState(false);
  const say = pt(shown ? 'details.hide' : 'details.show', { l: label });
  return (
    <div className="dh-i dh-i--secret">
      <I d={icon} size={15} />
      <span>
        <small>{label}</small>
        <b style={{ minWidth: value.length + 'ch' }}><bdi>{shown ? value : value.replace(/\S/g, '•')}</bdi></b>
      </span>
      <button
        type="button"
        className="dh-eye"
        aria-label={say}
        aria-pressed={shown}
        title={say}
        onClick={() => setShown((s) => !s)}
      >
        <I d={shown ? EYE : EYE_OFF} size={15} />
      </button>
    </div>
  );
}

function DeviceHealth({ v }: { v: PV }) {
  const ind = v.ind;
  const sat = ((ind.gps || '').match(/(\d+)\s*satellite/) || [0, '—'])[1];
  const find = (re: RegExp) => {
    const k = Object.keys(ind).find((x) => re.test(x));
    return k ? ind[k]! : '—';
  };
  const items: [string, string, string, string][] = [
    ['GPS', IC.gps, find(/^gps/), 'gps'],
    ['GSM', IC.gsm, find(/^gsm/), 'gsm'],
    ['Internal battery', IC.batt, find(/internal battery/), 'int'],
    ['External battery', IC.power, find(/external/), 'ext'],
    ['AC', IC.snow, find(/^ac$/), 'ac'],
    ['Seatbelt', IC.seat, find(/seat/), 'seatbelt'],
    ['Front door', IC.door, find(/front door/), 'door'],
    ['Back door', IC.door, find(/back door/), 'door'],
    ['Engine', IC.key, find(/ignition/), 'engine'],
  ];
  const by = Object.fromEntries(items.map((x) => [x[0], x]));
  const cnt: Record<Tone, number> = { ok: 0, bad: 0, warn: 0, off: 0, na: 0 };
  items.forEach((x) => cnt[healthTone(x[3], x[2])]++);
  const info: [string, string, string][] = [
    [DEV_CHIP, pt('details.modelProtocol'), 'FMB920 · TELTONIKA_FMB'],
    [IC.radar, pt('details.satellites'), String(sat ?? '—')],
  ];
  return (
    <div className="pp-card dt-dev">
      <SectionHead
        icon={<I d={IC.chip} size={16} />}
        tone="teal"
        title={pt('details.deviceHealth')}
        sub={pt('details.reported', { t: v.last && v.last !== '—' ? lastUpdateShown(v) : pt('details.justNow') })}
        extra={
          <span className="pp-gchip" style={{ marginInlineStart: 'auto' }}>
            <i />
            {pt('details.notSetPlatform')}
          </span>
        }
      />
      <div className="dh-top">
        <div className="dh-info" aria-label={pt('details.deviceInfo')}>
          <Secret icon={BARCODE} label={pt('details.imei')} value={imeiOf(v)} />
          <i className="dh-sep" aria-hidden="true" />
          <Secret icon={PHONE} label={pt('details.simNumber')} value={simOf(v)} />
          {info.map((p) => (
            <FragmentSep key={p[1]} sep>
              <div className="dh-i" title={p[1] + ': ' + p[2]}>
                <I d={p[0]} size={15} />
                <span>
                  <small>{p[1]}</small>
                  <b><bdi>{p[2]}</bdi></b>
                </span>
              </div>
            </FragmentSep>
          ))}
        </div>
        <div className="dh-sum" aria-label={pt('details.healthSummary')}>
          {(
            [
              ['ok', 'ok'],
              ['bad', 'issue'],
              ['warn', 'warning'],
              ['off', 'off'],
              ['na', 'na'],
            ] as [Tone, string][]
          )
            .filter((k) => cnt[k[0]])
            .map((k) => (
              <span key={k[0]} className={'dh-c dh-c--' + k[0]}>
                <i />
                <b>{cnt[k[0]]}</b>
                {pt('details.' + k[1] + ((k[0] === 'bad' || k[0] === 'warn') && cnt[k[0]] > 1 ? 's' : ''))}
              </span>
            ))}
        </div>
      </div>
      <div className="dh-groups" aria-label={pt('details.healthAria')}>
        {DH_ORDER.map((n) => {
          const x = by[n];
          if (!x) return null;
          const t = healthTone(x[3], x[2]);
          const card = DH_ICON[x[0]];
          const colour = card ? v.indColor[card[0]] : undefined;
          const [main, detail] = dhSplit(cap(x[2]));
          const label = pt('details.dh.' + x[0], { defaultValue: x[0] });
          return (
            <div key={n} className={'dh-r dh-r--' + t} title={label + ': ' + valueText(x[2])}>
              {card && colour ? (
                <span className="ic ic--card">
                  <span style={{ color: colour, display: 'grid', placeItems: 'center' }}>
                    <Indicator icon={card[1]} />
                  </span>
                </span>
              ) : (
                <span className="ic">
                  <I d={x[1]} size={14} />
                </span>
              )}
              <span className="lb">{label}</span>
              <span className="vl">
                <i />
                {valueText(main)}
              </span>
              {detail && <span className="vd">{valueText(detail)}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
function FragmentSep({ sep, children }: { sep: boolean; children: ReactNode }) {
  return (
    <>
      {sep && <i className="dh-sep" aria-hidden="true" />}
      {children}
    </>
  );
}

/* ================================================================ Sensors */
const SENS_T: Record<string, [string, string]> = {
  Temperature: ['temp', '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>'],
  'Fuel level': [
    'fuel',
    '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2 2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/>',
  ],
  'Load weight': [
    'load',
    '<circle cx="12" cy="5" r="3"/><path d="M6.5 8a2 2 0 0 0-1.9 1.46L2.1 18.5A2 2 0 0 0 4 21h16a2 2 0 0 0 1.93-2.54L19.4 9.5A2 2 0 0 0 17.48 8Z"/>',
  ],
  Humidity: [
    'hum',
    '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  ],
  'Cargo door': [
    'door',
    '<path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h3"/><path d="M13 20h9"/><path d="M10 12v.01"/><path d="M13 4.56v16.16a1 1 0 0 1-1.24.97L5 20V5.56a2 2 0 0 1 1.52-1.94l4-1A2 2 0 0 1 13 4.56Z"/>',
  ],
  'Tyre pressure': ['press', '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>'],
};
/** Filled sensor icons (constant markup from the prototype). */
const SENS_IC: Record<string, string> = {
  temp: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" style="display:block"><path d="M7 5.5a3.5 3.5 0 0 1 7 0v7.6a5 5 0 1 1-7 0Z" fill="currentColor"/><path d="M10.5 7.5v8" stroke="#fff" stroke-opacity=".92" stroke-width="2.2" stroke-linecap="round"/><circle cx="10.5" cy="17" r="2.4" fill="#fff" fill-opacity=".92"/><path d="M16.8 5.5h2.7M16.8 9h2.7M16.8 12.5h2.7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  fuel: '<svg viewBox="0 0 12 12" width="15" height="15" aria-hidden="true" style="display:block"><path d="M1 5V2a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3ZM0 10h8v1H0Z" fill="currentColor"/><rect x="1" y="5" width="6" height="5" fill="currentColor"/><rect x="2" y="2" width="4" height="2" fill="#fff" fill-opacity=".85"/><path d="M7 7.5h2.5a1 1 0 0 0 1-1V3.5L9 2" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  door: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:block"><path d="M2 22V10.2c0-.5.2-1 .5-1.3L8.4 2.6c.4-.4.9-.6 1.4-.6H20a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2Z" fill="currentColor"/><path d="M6 9.5 9.6 5.5H19v4Z" fill="#fff" fill-opacity=".85"/></svg>',
  load: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:block"><path d="M6.5 8h11a2 2 0 0 1 1.94 1.5l2.4 9A2 2 0 0 1 19.9 21H4.1a2 2 0 0 1-1.94-2.5l2.4-9A2 2 0 0 1 6.5 8Z" fill="currentColor"/><circle cx="12" cy="5" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 15h6" stroke="#fff" stroke-opacity=".85" stroke-width="2" stroke-linecap="round"/></svg>',
  hum: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:block"><path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5S12.5 5.5 12 3c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7Z" fill="currentColor"/><path d="M9 15a3 3 0 0 0 3 3" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2" stroke-linecap="round"/></svg>',
  press:
    '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:block"><path d="M12 3a10 10 0 0 0-8.66 15h17.32A10 10 0 0 0 12 3Z" fill="currentColor"/><path d="m12 14 4-4" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="14" r="1.6" fill="#fff"/></svg>',
};

/** The sensor type from its name (its colour and icon). */
const sensorKind = (n: string) =>
  /temp/i.test(n)
    ? 'Temperature'
    : /humid/i.test(n)
      ? 'Humidity'
      : /load/i.test(n)
        ? 'Load weight'
        : /fuel/i.test(n)
          ? 'Fuel level'
          : /door/i.test(n)
            ? 'Cargo door'
            : /press/i.test(n)
              ? 'Tyre pressure'
              : 'Temperature';
/** Only the sensors installed on this vehicle (its Grid View record, the same values as the back of its
 *  card). The card is as tall as Device & Health beside it; the list scrolls inside when longer. */
function Sensors({ v }: { v: PV }) {
  const list = v.sensors ?? [];
  return (
    <div className="pp-card dt-sens">
      <SectionHead
        icon={<I d='<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>' size={16} />}
        tone="orange"
        title={pt('details.sensors')}
        sub={list.length ? pt('details.installed', { n: list.length }) : pt('details.noneInstalled')}
      />
      {list.length ? (
        <div className="dt-slist">
          {list.map((s, i) => {
            const sk = SENS_T[sensorKind(s.name)] ?? SENS_T.Temperature!;
            const filled = SENS_IC[sk[0]];
            const range = s.range == null ? '' : String(s.range).replace(/^Range\s*/, '');
            return (
              <div key={i} className={'dt-s dt-s--' + sk[0]}>
                {filled ? (
                  <span className="ic" dangerouslySetInnerHTML={{ __html: filled }} />
                ) : (
                  <span className="ic">
                    <I d={sk[1]} size={14} />
                  </span>
                )}
                <div>
                  <small>
                    {sensorText(s.source)} · {sensorText(s.name)}
                  </small>
                  <b><bdi>{s.value || '—'}</bdi></b>
                  {range && <em>{pt('details.range', { r: range })}</em>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="dt-snone">{pt('details.noSensors')}</div>
      )}
    </div>
  );
}

/* ================================================================ Vehicle Info card */
const PLACES = [
  'Olaya St, Al Olaya',
  'King Fahd Rd, Al Muruj',
  'Industrial Area 2',
  'Al Malaz',
  'Exit 18, Eastern Ring Rd',
  'Al Sulay Depot',
  'Takhassusi St',
  'King Abdullah Rd',
  'Al Naseem',
  'Riyadh Dry Port',
];
export const VI = {
  truck:
    '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62L18.3 8.38A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  clip: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
  shield:
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><circle cx="12" cy="10" r="2.5"/><path d="M8 16.5a5 5 0 0 1 8 0"/>',
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
};
const clockS = (min: number, sec: number) => clock12(min).replace(/ (AM|PM|ص|م)$/, ':' + pad(sec) + ' $1');
const inRiyadh = (p: string) => (/riyadh/i.test(p) ? p : p + ', Riyadh');
const yearOf = (v: PV) => 2019 + Math.floor(rng(v.plate + 'yr')() * 6);

export function ViRow({ l, val }: { l: string; val: string | number }) {
  return (
    <div className="vi-row">
      <span>{l}</span>
      <b title={String(val)}><bdi>{val}</bdi></b>
    </div>
  );
}
export function ViAddr({ t }: { t: string }) {
  return (
    <div className="vi-addr">
      <I d={IC.pin} size={14} />
      <span>{t}</span>
    </div>
  );
}
/** One collapsible section of the Vehicle Info card. The first one is open when the card opens and
 *  sets the card's (and so the top row's) height. */
export interface InfoSection {
  key: string;
  icon: string;
  title: string;
  body: ReactNode;
}

/** The vehicle's own facts, used instead of the seeded demo ones (the Alerts page has them from Neon). */
export interface VehInfoFacts {
  model?: string | null;
  type?: string | null;
  operatorId?: string | null;
  contact?: string | null;
  /** Alerts page (29 Dec 2026, Heeba): the driver signed in to the vehicle when the alert was triggered (demo
   *  sign-in log until operator sessions are recorded, change request 036); name null = nobody signed in */
  driverAt?: { name: string | null; signedIn?: string; off?: boolean };
}

/** The Vehicle Info card. Also used on the Alerts page (23 Dec 2026, Heeba) with `defaultOpen={null}`
 *  (every section closed) and the vehicle's own `facts`. */
export function VehInfoCard({
  v,
  c,
  colour,
  sections,
  defaultOpen,
  noLocation = false,
  odoRight = false,
  statusPill = false,
  facts,
}: {
  v: PV;
  c: [number, number] | null;
  colour: string;
  /** replaces Trip summary / Operator info / Vehicle details (the Fuel Details popup's fuel sections) */
  sections?: InfoSection[];
  /** the section open at first; null = all closed (default: the first section) */
  defaultOpen?: string | null;
  facts?: VehInfoFacts;
  /** no location line (the Alerts page shows the place on its own map, 23 Dec 2026, Heeba) */
  noLocation?: boolean;
  /** Total distance (the odometer reading) at the right of the vehicle row, under the Updated tag (Alerts page) */
  odoRight?: boolean;
  /** the vehicle's status pill before the Updated tag (Alerts page, 24 Dec 2026, Heeba) */
  statusPill?: boolean;
}) {
  const moved = ['Running', 'Idle', 'Overspeed', 'Stopped'].includes(v.status);
  const d = useMemo(() => {
    const tr = rng(v.plate + 'trip');
    const quiet = !moved;
    const f0 = 6 * 60 + 40 + Math.floor(tr() * 60);
    const l0 = 16 * 60 + Math.floor(tr() * 90);
    const first = quiet ? null : clockS(f0, Math.floor(tr() * 60));
    const last = quiet || v.status === 'Running' ? null : clockS(l0, Math.floor(tr() * 60));
    const km = quiet ? 0 : (vtKm(v, 0) ?? 0);
    const mx = quiet ? 0 : 55 + Math.floor(tr() * 50);
    const a1 = quiet ? pt('details.noTripYet') : inRiyadh(PLACES[Math.floor(tr() * PLACES.length)]!);
    const a2 = last
      ? inRiyadh(v.location !== '—' ? v.location : PLACES[Math.floor(tr() * PLACES.length)]!)
      : '—';
    return { first, last, km, mx, a1, a2 };
  }, [v, moved]);
  const mk = facts?.model?.trim() || modelOf(v);
  const odo = (
    <div className="vi-odo">
      <span className="vi-odo-pill">
        {pt('details.totalOdo')} <b><bdi>{unitText(String(v.odometer).replace(/,/g, ''))}</bdi></b>
      </span>
    </div>
  );
  const kind = facts ? facts.type?.trim() || '—' : typeOf(v.name);
  const firstKey = sections?.[0]?.key ?? 'trip';
  const [open, setOpen] = useState<string | null>(defaultOpen === undefined ? firstKey : defaultOpen);
  const card = useRef<HTMLDivElement>(null);
  // The card (and so the whole top row: Live Location and Alerts take its height) is fixed at its
  // height with only Trip Summary open, so opening another section never grows or shrinks the row.
  // Measured with Trip Summary forced open (whatever the user has open), again once fonts and the
  // picture have loaded. The height goes to --vi-h (popups-details.css).
  useLayoutEffect(() => {
    const vc = card.current;
    if (!vc) return;
    const fix = () => {
      if (!vc.isConnected) return;
      const accs = [...vc.querySelectorAll<HTMLElement>('.vi-acc')];
      const keep = accs.map((a) => a.classList.contains('open'));
      vc.style.removeProperty('--vi-h');
      accs.forEach((a) => a.classList.toggle('open', a.dataset.k === firstKey));
      const h = vc.scrollHeight;
      accs.forEach((a, i) => a.classList.toggle('open', keep[i]!));
      vc.style.setProperty('--vi-h', Math.ceil(h) + 'px');
    };
    fix();
    const raf = requestAnimationFrame(fix);
    void document.fonts?.ready.then(fix);
    const imgs = [...vc.querySelectorAll('img')].filter((im) => !im.complete);
    imgs.forEach((im) => im.addEventListener('load', fix, { once: true }));
    return () => {
      cancelAnimationFrame(raf);
      imgs.forEach((im) => im.removeEventListener('load', fix));
    };
  }, [v, firstKey]);
  const acc = (key: string, icon: string, title: string, body: ReactNode) => {
    const isOpen = open === key;
    return (
      <section className={'vi-acc' + (isOpen ? ' open' : '')} data-k={key}>
        <button
          type="button"
          className="vi-ah"
          aria-expanded={isOpen}
          onClick={() => setOpen(isOpen ? null : key)}
        >
          <span className="vi-tile">
            <I d={icon} size={16} />
          </span>
          <b>{title}</b>
          <span className="vi-chev">
            <I d={VI.chev} size={16} />
          </span>
        </button>
        <div className="vi-ab">{body}</div>
      </section>
    );
  };
  return (
    <div ref={card} className="pp-card vi-card">
      <div className="vi-head">
        <span className="vi-tile">
          <I d={VI.truck} size={16} />
        </span>
        <b>{pt('details.vehicleInfo')}</b>
        {statusPill && (
          <span className="vi-hstat">
            <TintChip s={v.status} />
          </span>
        )}
        <span className="vi-upd" title={pt('details.lastUpdate')}>
          <I d={IC.clock} size={13} />
          <span>{pt('details.updated', { t: lastUpdateShown(v) })}</span>
        </span>
      </div>
      <div className="vi-veh">
        {v.img && <Pic src={v.img} />}
        <div className="vi-id">
          <b><bdi>{v.plate}</bdi></b>
          <span>
            {mk}
            <small><span className="vi-dot"> · </span>{kind}</small>
          </span>
        </div>
        {/* Alerts page (23 Dec 2026, Heeba): Total distance on the right, under the Updated tag */}
        {odoRight && odo}
      </div>
      {!noLocation && (
        <div className="vi-loc">
          <I d={IC.pin} size={15} />
          <bdi>{v.location !== '—' ? v.location : c ? c[0].toFixed(5) + ', ' + c[1].toFixed(5) : '—'}</bdi>
        </div>
      )}
      {!odoRight && odo}
      {sections ? (
        sections.map((x) => <Fragment key={x.key}>{acc(x.key, x.icon, x.title, x.body)}</Fragment>)
      ) : (
        <>
      {acc(
        'trip',
        VI.clip,
        pt('details.tripSummary'),
        <>
          <div className="vi-stats">
            <div className="vi-stat">
              <span className="vi-sic vi-sic--g">
                <I d={VI.route} size={15} />
              </span>
              <span>
                <small>{pt('details.todaysDistance')}</small>
                <b>{pt('details.km', { n: Math.round(d.km * 10) / 10 })}</b>
              </span>
            </div>
            <i />
            <div className="vi-stat">
              <span className="vi-sic vi-sic--o">
                <I d={VI.gauge} size={15} />
              </span>
              <span>
                <small>{pt('details.maxSpeed')}</small>
                <b>{pt('details.kmh', { n: d.mx })}</b>
              </span>
            </div>
          </div>
          <div className="vi-trip">
            <div>
              <span className="vi-chip">
                <b>{pt('details.firstStart')}</b> <bdi>{d.first || '—'}</bdi>
              </span>
              <ViAddr t={d.a1} />
            </div>
            <i />
            <div>
              <span className="vi-chip">
                <b>{pt('details.lastStop')}</b> <bdi>{d.last || '—'}</bdi>
              </span>
              <ViAddr t={d.a2} />
            </div>
          </div>
        </>,
      )}
      {acc(
        'op',
        VI.shield,
        pt('details.operatorInfo'),
        <>
          {facts?.driverAt ? (
            <>
              <ViRow l={pt('details.driverAtAlert')} val={facts.driverAt.name ?? (facts.driverAt.off ? pt('details.noDriver') : operatorText(NOT_ASSIGNED))} />
              {facts.driverAt.name && (
                <>
                  <ViRow l={pt('details.signedIn')} val={facts.driverAt.signedIn ?? '—'} />
                  <ViRow l={pt('details.operatorId')} val={facts.operatorId || '—'} />
                  <ViRow l={pt('details.contact')} val={facts.contact || '—'} />
                </>
              )}
            </>
          ) : (
            <>
              <ViRow l={pt('details.operator')} val={operatorText(hasDriver(v) ? v.operator : NOT_ASSIGNED)} />
              <ViRow l={pt('details.operatorId')} val={facts ? facts.operatorId || '—' : opId(v)} />
              <ViRow l={pt('details.contact')} val={facts ? facts.contact || '—' : contactOf(v)} />
            </>
          )}
        </>,
      )}
      {acc(
        'veh',
        VI.truck,
        pt('details.vehicleDetails'),
        <>
          <ViRow l={pt('details.colour')} val={pt('details.colours.' + colour, { defaultValue: colour })} />
          <ViRow l={pt('details.make')} val={mk.split(' ')[0]!} />
          <ViRow l={pt('details.model')} val={mk.split(' ').slice(1).join(' ') || '—'} />
          <ViRow l={pt('details.year')} val={yearOf(v)} />
          {/* Fuel type, region and fuel cost per litre are in the Fuel Details tab (design of 10 Dec 2026) */}
        </>,
      )}
        </>
      )}
    </div>
  );
}

/** Device & Health + Sensors, then the charts. One seeded source (plate + 'dx') drawn in the
 *  prototype's order: the device line, Speedometer, Alert Summary. */
function Extras({ v }: { v: PV }) {
  const x = useMemo(() => {
    const r = rng(v.plate + 'dx');
    r(); // the prototype's draw for the device line
    const speed = dashSpeed(v, r);
    const alerts = dashAlerts(v, r);
    return { speed, alerts };
  }, [v]);
  return (
    <>
      <div className="dt-row2">
        <DeviceHealth v={v} />
        <Sensors v={v} />
      </div>
      <div className="st-dash pp-dash" data-st="" data-theme={stTheme()}>
        <div className="pp-dash-grid">
          <ActivityTimeline v={v} />
          <OdoOverview v={v} />
          {x.speed}
          {x.alerts}
          <div className="pp-dash-wide">
            <DriversCard v={v} />
          </div>
        </div>
      </div>
    </>
  );
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Fuel Details (11 Dec 2026, the developer's request): the live label above the pin, as the
 *  Centralized Tracking map's Live Vehicle Marker: status dot, plate, speed and the tank level badge
 *  (none without a fuel sensor or a reading). */
function pinLabel(v: PV, col: string) {
  const b = fuelBadge(v.fuel);
  const fuel = b
    ? `<span class="pp-vlabel__fuel" style="background:${b.bg};color:${b.fg}"><svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PUMP_PATHS}</svg><bdi>${esc(b.pct)}</bdi></span>`
    : '';
  return (
    `<span class="pp-vlabel"><i style="background:${col}"></i><bdi>${esc(v.plate)}</bdi>` +
    `<span class="pp-vlabel__speed"><bdi>${esc(unitText(v.speed || '0 km/h'))}</bdi></span>${fuel}</span>`
  );
}

/** The Tracking pin (34px white, 2.5px status ring inside, picture 26x20), as in the prototype's tkPin;
 *  `label` adds the live plate / speed / fuel label above it (Fuel Details). */
function tkPin(v: PV, img = v.img, label = false) {
  const col = st(v.status).dot;
  return L.divIcon({
    className: '',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html:
      (label ? pinLabel(v, col) : '') +
      `<div class="nb-pin nb-pin--tk" style="--ring:${col};--rp:${col}">` +
      '<span class="rp"></span><span class="rp"></span><span class="rp"></span>' +
      `<div class="core">${img ? `<img src="${img}" alt="">` : ''}</div></div>`,
  });
}

export function DetailsPopup({
  v,
  onNav,
  onClose,
}: {
  v: PV;
  onNav: (k: PopupKind, v: PV) => void;
  onClose: () => void;
}) {
  const colour = useMemo(() => {
    // the prototype's draws from plate + 'd' (first start, last stop) before the colour
    const r = rng(v.plate + 'd');
    const moved = ['Running', 'Idle', 'Overspeed', 'Stopped'].includes(v.status);
    if (moved) r();
    if (moved && v.status !== 'Running') r();
    return ['White', 'Silver', 'Blue'][Math.floor(r() * 3)]!;
  }, [v.plate, v.status]);
  // fuel design: today's fuel events first in the alerts list, then the other alerts
  // (only for companies with Fuel Monitoring, N005)
  const fuelOn = useFuelMonitoring();
  const fences = useContext(AlertFencesContext);
  const alerts: TopAlert[] = [
    ...(fuelOn ? fuelAlertRows(v) : []),
    ...todayAlerts(v, fences),
  ];
  return (
    <Frame
      kind="details"
      head={v}
      icon={<IcoDetails size={16} tone="white" />}
      title={pt('details.title')}
      extra={<TintChip s={v.status} />}
      onNav={onNav}
      onClose={onClose}
    >
      <TopRow v={v} colour={colour} alerts={alerts} />
      {/* the Fuel section moved to the Fuel Details tab (design of 10 Dec 2026) */}
      <Extras v={v} key={v.plate} />
      <div className="dt-demo">{pt('details.demo')}</div>
      {/* the prototype's (empty) chart tooltip box: it adds the same space at the end of the body */}
      <div className="dt-tip" role="tooltip" />
    </Frame>
  );
}

/** A row of the top row's Alerts card. */
export interface TopAlert {
  title: string;
  desc: string;
  bg: string;
  icon: string;
  time: string;
  /** the Alerts page's type and the time of day (minutes), for the click that opens it there (29 Dec 2026) */
  type?: string;
  minutes?: number;
  /** the Alerts page's own alert id (selects exactly that alert) */
  id?: string;
}
/** Today's fuel events as Alerts rows (newest first). */
export const fuelAlertRows = (v: PV): TopAlert[] =>
  fuelAlerts(v.fuel).map((a) => ({
    title: a.title,
    desc: a.desc,
    bg: a.hue,
    icon: FUEL_ICON,
    time: a.time,
    type: FUEL_TYPE_OF[a.kind],
    minutes: a.minutes,
  }));

/** Vehicle Info | Live Location | Alerts (Vehicle Details; the Fuel Details popup with its own fuel
 *  sections in Vehicle Info and fuel alerts only). */
/** The Alerts card icon's gradient tone, from its solid colour (Heeba, 26 Dec 2026: every alert icon
 *  uses the header tiles' gradient look). Unknown colours keep their solid fill. */
const AIC_TONE: Record<string, string> = {
  '#1f2328': 'dark', '#f90507': 'red', '#e1181b': 'red', '#ff5a1f': 'orange', '#e8590c': 'orange',
  '#0363ff': 'blue', '#0b9467': 'green', '#00849e': 'teal',
};
const aicTone = (bg: string) => AIC_TONE[bg.toLowerCase()] ?? 'own';

export function TopRow({
  v,
  colour = '—',
  sections,
  alerts,
  alertsSub = pt('details.today'),
  emptyText = pt('details.noAlerts'),
  label = false,
  alertTypes,
}: {
  v: PV;
  colour?: string;
  sections?: InfoSection[];
  alerts: TopAlert[];
  alertsSub?: string;
  emptyText?: string;
  /** the live plate / speed / fuel label above the pin (Fuel Details) */
  label?: boolean;
  /** "View all" limits the Alerts page to these types (Fuel Details: the fuel alerts) */
  alertTypes?: string[];
}) {
  const c = home(v);
  const viewAlerts = useContext(ViewAlertsContext);
  return (
      <div className="dt-top">
        <VehInfoCard v={v} c={c} colour={colour} sections={sections} />
        <div className="pp-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="pp-ch">
            <span className="pp-ctile green">
              <I d={IC.pin} size={16} />
            </span>
            <div>
              <b>{pt('details.liveLocation')}</b>
              <small>{pt('details.updated', { t: lastUpdateShown(v) })}</small>
            </div>
            <span style={{ marginInlineStart: 'auto', fontWeight: 700, color: 'var(--st-text-soft, #4E5A6B)', fontSize: 13 }}>
              <bdi>{c ? `${c[0].toFixed(5)}, ${c[1].toFixed(5)}` : '—'}</bdi>
            </span>
          </div>
          <PopupMap
            center={c}
            zoom={17}
            style={{ flex: 1, minHeight: 300 }}
            onMap={(m) => {
              if (!m || !c) return; // no position: the map shows the world with its note, no pin
              const mk = L.marker(c, { icon: tkPin(v, v.img, label) }).addTo(m);
              // the picture with its blank border cut away, as every popup pin
              if (v.img) trimmed(v.img, (u) => mk.setIcon(tkPin(v, u, label)));
            }}
          />
        </div>
        <div className="pp-card" style={{ overflow: 'auto' }}>
          <div className="pp-ch">
            <span className="pp-ctile red">
              <I d={IC.bell} size={16} />
            </span>
            <div>
              <b>{pt('details.alerts')}</b>
              <small>{alertsSub}</small>
            </div>
            {alerts.length > 0 && <span className="pp-badge">{alerts.length}</span>}
            {viewAlerts && (
              <button type="button" className="pp-viewall" onClick={() => viewAlerts({ vehicleId: v.id, types: alertTypes })}>
                {pt('details.viewAll')}
              </button>
            )}
          </div>
          {alerts.length ? (
            alerts.map((a, i) => (
              <div
                key={i}
                className={`pp-alert${viewAlerts ? ' is-link' : ''}`}
                style={{ ['--ac' as string]: a.bg }}
                {...(viewAlerts && {
                  role: 'button',
                  tabIndex: 0,
                  title: pt('details.openAlert'),
                  onClick: () =>
                    viewAlerts({
                      vehicleId: v.id,
                      types: alertTypes,
                      pick: a.type && a.minutes != null ? { type: a.type, minutes: a.minutes, id: a.id } : undefined,
                    }),
                  onKeyDown: (e: KeyboardEvent) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      (e.currentTarget as HTMLElement).click();
                    }
                  },
                })}
              >
                <span className={`pp-aic pp-aic--${aicTone(a.bg)}`} style={{ background: a.bg }}>
                  <I d={a.icon} size={17} />
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <b>{a.title}</b>
                  <small title={a.desc}>{a.desc}</small>
                </div>
                <em>
                  <I d={IC.clock} size={13} />
                  <bdi>{a.time}</bdi>
                </em>
              </div>
            ))
          ) : (
            <div style={{ textAlign: 'center', color: 'var(--st-text-muted, #6B7685)', padding: '40px 10px' }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  background: '#EAF7F1',
                  color: '#0E7F5E',
                  display: 'grid',
                  placeItems: 'center',
                  margin: '0 auto 8px',
                }}
              >
                <I d={IC.bell} size={20} />
              </div>
              {emptyText}
            </div>
          )}
        </div>
      </div>
  );
}
