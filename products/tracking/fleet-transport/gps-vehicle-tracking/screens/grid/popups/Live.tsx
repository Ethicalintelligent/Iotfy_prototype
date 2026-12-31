// IT-0055. Live Tracking and Track History popups (prototype openLive): two separate header tabs of
// the same popup (no Live / History switch and no vehicle dropdown in the popup any more). Live: the
// map with Tracking's controls, summary chips, Live / Last known position chip, today's route with
// its stops and the vehicle info card. Track History: playback (back, play, current / end time,
// slider, 1x-8x) in the popup header; on the map the summary chips, the day's route, start / end and
// stop markers, the History Filter (button top right, panel to its left: operator, date presets or a
// custom range in a compact calendar, stop limit, vehicle status) and the "Selected History Dates"
// column in the card when 2+ dates are chosen. Routes, stops and figures are the prototype's seeded
// demo activity (labelled).
import L from 'leaflet';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Dropdown, Icon } from '../../smart-track/kit';
import { MS_PER_EVENT } from '../../shared/playback';
import { FilterCount } from '../../shared/FilterCount';
import { ampmText, dateRangeText, fmtLocalDate } from '../../shared/time';
import { Frame, type PopupKind, type PopupStep } from './Frame';
import { isUnassigned, statusText } from '../model';
import { intlLocale } from '@iotify/ui';
import { isArabic, pt } from './locales';
import { VehPanel, type DateItem } from './VehPanel';
import { HistoryDrawer, dayEvents, type HistoryDrawerKind, type PopupEvent } from './HistoryDrawers';
// 15 Dec 2026: Tracking's fuel parts in both tabs (Fuel Monitoring companies only)
import {
  fuelBadgeHtml,
  fuelPinPoints,
  fuelPinSvg,
  cardFuel,
  fuelSensor,
  fuelTile,
  useTrackFuelOn,
  withFuelChips,
  fuelOfDay,
} from '../../tracking/fuel';
import {
  I,
  IC,
  PopupMap,
  TintChip,
  addDays,
  clock12,
  fmtDay,
  WORLD,
  WORLD_ZOOM,
  demoBase,
  home,
  mapsLink,
  iso,
  pad,
  pinMarker,
  pinIcon,
  rng,
  stopMap,
  updateStamp,
  useToast,
  type PV,
} from './kit';
/** One fuel map chip (Consumed, Idle consumption, Theft; P-0167). */
type FuelChip = { label: string; value: string };

export type LiveMode = 'live' | 'history';
let MINI_CARD = false;
/** 11 Dec 2026: the side panel open when the ‹ › arrows switched vehicle (the popup remounts for the new one) */
let CARRY_DRAWER: HistoryDrawerKind | null = null;

const stopIcon = () =>
  L.divIcon({
    className: '',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `<div class="pp-stop"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none">${IC.stops}</svg></div>`,
  });

/* UMAR sheet 09-12-26, S.No 29: Track History pins for every event (Stopped, Idle, Overspeed, plus start and end),
   each opening a small card on click with its times, duration and place. */
const EV_ICON: Record<PopupEvent['kind'], string> = { stopped: IC.stops, idle: IC.clock, overspeed: IC.gauge };
const evIcon = (kind: PopupEvent['kind']) =>
  L.divIcon({
    className: '',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `<div class="pp-ev pp-ev--${kind}"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none">${EV_ICON[kind]}</svg></div>`,
  });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** minutes → "2 min 24 s" / "45 s" */
const durText = (min: number) => {
  const s = Math.max(0, Math.round(min * 60));
  return s < 60 ? pt('live.evSec', { s }) : pt('live.evMinSec', { m: Math.floor(s / 60), s: s % 60 });
};
/** The click card of a pin: title in the event's colour, then label / value rows; the place links to Google Maps. */
function evCard(kind: string, title: string, rows: [string, string][], at: [number, number]): string {
  const place = `<a href="${mapsLink(at)}" target="_blank" rel="noopener noreferrer">${at[0].toFixed(5)}, ${at[1].toFixed(5)}</a>`;
  return (
    `<div class="pp-evc pp-evc--${kind}"><b class="pp-evc__t"><i></i>${esc(title)}</b>` +
    rows.map(([k, val]) => `<span><em>${esc(k)}</em><strong>${esc(val)}</strong></span>`).join('') +
    `<span><em>${esc(pt('live.evLocation'))}</em><strong>${place}</strong></span></div>`
  );
}
const EV_POPUP: L.PopupOptions = { className: 'pp-evpop', offset: [0, -8], autoPanPadding: [40, 40], maxWidth: 260 };

/**
 * The map's figure chips. 10 Dec 2026 (Heeba): opened from a Centralized Tracking mini map (`only` given) there is
 * no Distance chip (it is in the header) and Idle / Stop / Overspeed counts show only for the statuses ticked in the
 * filter; Grid View keeps Distance, Idle count and Stop count. 11 Dec 2026 (Heeba): Overspeed count after Stop count
 * everywhere (Grid View too, Live and Track History). 30 Dec 2026 (prompt P-0156): the fuel used ("Used today" /
 * "Fuel used") is the last chip, moved from the info card's Fuel column (`fuel`, Tracking's tile).
 */
function MapStats({
  d,
  idle,
  stops,
  over,
  only,
  dist = !only,
  fuel,
}: {
  d: string | number;
  idle: number;
  stops: number;
  over?: number;
  only?: string[];
  /** the Distance chip (default: when no `only`); Grid View's Track History keeps it with `only` */
  dist?: boolean;
  /** Tracking's fuel chips (Consumed, Idle consumption, Theft; P-0167), last (none without a sensor) */
  fuel?: { label: string; value: string }[];
}) {
  const show = (s: string) => !only || only.includes(s);
  const fuelChips = fuel ?? [];
  if (!dist && !fuelChips.length && only && !['Idle', 'Stopped', 'Overspeed'].some((s) => only.includes(s) && (s !== 'Overspeed' || over != null)))
    return null;
  return (
    <div className="pp-mstats" ref={stopMap}>
      {dist && (
        <span>
          <em>{pt('live.distance')}</em> <b>{pt('live.km', { n: d })}</b>
        </span>
      )}
      {show('Idle') && (
        <span>
          <em>{pt('live.idleCount')}</em> <b>{idle}</b>
        </span>
      )}
      {show('Stopped') && (
        <span>
          <em>{pt('live.stopCount')}</em> <b>{stops}</b>
        </span>
      )}
      {over != null && show('Overspeed') && (
        <span>
          <em>{pt('live.overCount')}</em> <b>{over}</b>
        </span>
      )}
      {fuelChips.map((c) => (
        <span key={c.label}>
          <em>{c.label}:</em> <b>{c.value}</b>
        </span>
      ))}
      {/* 10 Dec 2026 (Heeba): no Max speed chip on the map */}
    </div>
  );
}

function dayPlan(v: PV, c: [number, number], day: string) {
  const hr = rng(v.plate + 'hist' + day);
  let p = c.slice() as [number, number];
  let hd = hr() * 6.28;
  const pts: [number, number][] = [c.slice() as [number, number]];
  for (let i = 0; i < 160; i++) {
    hd += (hr() - 0.5) * 0.45;
    p = [p[0] + Math.cos(hd) * 0.0011, p[1] + Math.sin(hd) * 0.0012];
    pts.push(p.slice() as [number, number]);
  }
  const t0 = 4 * 60 + 30 + Math.floor(hr() * 120);
  const t1 = t0 + 360 + Math.floor(hr() * 300);
  return { hr, pts, t0, t1 };
}

/* ================================================================ History Filter (prototype openHF) */
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const hfFmt = fmtLocalDate;
/** The calendar's month caption ("December 2026"; Arabic month name in Arabic). */
const monthCaption = (y: number, mo: number) =>
  isArabic() ? new Date(y, mo, 1).toLocaleDateString(intlLocale(), { month: 'long', year: 'numeric' }) : `${MONL[mo]} ${y}`;
const hf12 = (hm: string) => {
  const h = +hm.slice(0, 2);
  return ampmText(pad(h % 12 || 12) + ':' + hm.slice(3, 5) + ' ' + (h >= 12 ? 'PM' : 'AM'));
};
interface Range {
  from: Date;
  to: Date;
  ft: string;
  tt: string;
}
function hfFieldText(r: Range) {
  const same = iso(r.from) === iso(r.to);
  return (same ? hfFmt(r.from) : dateRangeText(hfFmt(r.from), hfFmt(r.to))) + ' · ' + hf12(r.ft) + ' – ' + hf12(r.tt);
}
type DateMode = 'today' | 'yesterday' | 'last7' | 'custom';
const STATUSES = ['Stopped', 'Idle', 'Running', 'Overspeed', 'Towed'];
/** 10 Dec 2026: the popup's overspeed limit (km/h): playback status, red speed and the Overspeed count */
const OVERSPEED_KMH = 90;
/** #26: the zoom playback starts at when following the vehicle (street level) */
const FOLLOW_ZOOM = 15;
interface HFState extends Range {
  mode: DateMode;
  op: string;
  stop: number;
  st: string[];
}
const today0 = () => {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return t;
};
const hfInit = (): HFState => {
  const t = today0();
  return { mode: 'today', op: '', stop: 0, st: [...STATUSES], from: t, to: t, ft: '00:00', tt: '23:59' };
};
/** IT-0077: the filter for a given day (Today / Yesterday, else Custom on that day). */
function hfFor(day?: string, st?: string[]): HFState {
  const f = st ? { ...hfInit(), st: STATUSES.filter((s) => st.includes(s)) } : hfInit();
  if (!day || day === iso(f.from)) return f;
  const d = new Date(day + 'T00:00');
  const y = addDays(f.from, -1);
  return { ...f, mode: day === iso(y) ? 'yesterday' : 'custom', from: d, to: d };
}
/** Filter choices that differ from the start (date, operator, stop limit, statuses), for the button's count. */
function hfChanged(a: HFState, b: HFState): number {
  const date =
    a.mode !== b.mode ||
    (a.mode === 'custom' &&
      (iso(a.from) !== iso(b.from) || iso(a.to) !== iso(b.to) || a.ft !== b.ft || a.tt !== b.tt));
  const st = a.st.length !== b.st.length || a.st.some((s) => !b.st.includes(s));
  return (date ? 1 : 0) + (a.op ? 1 : 0) + (a.stop !== b.stop ? 1 : 0) + (st ? 1 : 0);
}
function rangeOf(F: HFState, m: DateMode): Range {
  const today = today0();
  const now = new Date();
  const nowHm = pad(now.getHours()) + ':' + pad(now.getMinutes());
  if (m === 'today') return { from: today, to: today, ft: '00:00', tt: nowHm };
  if (m === 'yesterday') {
    const y = addDays(today, -1);
    return { from: y, to: y, ft: '00:00', tt: '23:59' };
  }
  if (m === 'last7') return { from: addDays(today, -6), to: today, ft: '00:00', tt: nowHm };
  return { from: F.from, to: F.to, ft: F.ft, tt: F.tt };
}

function TimeSelect({ value, onChange, cls }: { value: string; onChange: (v: string) => void; cls: string }) {
  const opts: string[] = [];
  for (let h = 0; h < 24; h++) for (let mi = 0; mi < 60; mi += 15) opts.push(pad(h) + ':' + pad(mi));
  if (!/:(00|15|30|45)$/.test(value)) opts.push(value);
  return (
    <div className="hf-sel">
      <I d={IC.clock} size={14} />
      <span className="hf-tv">{hf12(value)}</span>
      {/* The styled list over the box, not the browser's own (bug sheet 4 Dec 2026, #10). */}
      <Dropdown
        className={'td-ddl--ghost ' + cls}
        aria-label={pt(cls === 'hf-tt' ? 'live.toTime' : 'live.fromTime')}
        value={value}
        onChange={onChange}
        options={opts.map((o) => ({ value: o, label: hf12(o) }))}
      />
      <I d={IC.chev} size={13} />
    </div>
  );
}

/** The compact calendar dropdown (Monday first, up to 7 days, Clear / Done). */
function HFCalendar({ F, onDone }: { F: HFState; onDone: (r: Range) => void }) {
  const today = today0();
  const [s, setS] = useState(() => ({
    from: F.from,
    to: F.to,
    ft: F.ft,
    tt: F.tt,
    which: 'from' as 'from' | 'to',
    view: new Date(F.to.getFullYear(), F.to.getMonth(), 1),
    picks: 0,
  }));
  const y = s.view.getFullYear();
  const mo = s.view.getMonth();
  const lead = (new Date(y, mo, 1).getDay() + 6) % 7;
  const n = new Date(y, mo + 1, 0).getDate();
  const maxTo = s.picks === 1 ? addDays(s.from, 6) : null;
  const pick = (dt: Date) =>
    setS((p) => {
      const q = { ...p };
      if (q.which === 'to' && q.picks === 0) {
        if (dt < q.from) {
          q.to = q.from;
          q.from = dt;
        } else q.to = dt;
        if ((+q.to - +q.from) / 864e5 > 6) q.from = addDays(q.to, -6);
      } else if (q.picks === 0) {
        q.from = q.to = dt;
        q.picks = 1;
        q.which = 'to';
      } else {
        if (dt < q.from) {
          q.to = q.from;
          q.from = dt;
        } else q.to = dt;
        q.picks = 0;
      }
      return q;
    });
  const label = (w: 'from' | 'to') => (
    <label
      className={s.which === w ? 'on' : ''}
      data-w={w}
      onClick={() => {
        const b0 = w === 'from' ? s.from : s.to;
        setS({ ...s, which: w, view: new Date(b0.getFullYear(), b0.getMonth(), 1) });
      }}
    >
      <span>{pt(w === 'from' ? 'live.fromDate' : 'live.toDate')}</span>
      <b>
        <I d={IC.cal2} size={14} />
        {hfFmt(w === 'from' ? s.from : s.to)}
      </b>
    </label>
  );
  return (
    <div className="hf-pop ph-cal" role="dialog" aria-label={pt('live.chooseDates')}>
      <div className="hf-row">
        {label('from')}
        {label('to')}
      </div>
      <div className="hf-row">
        <label>
          <span>{pt('live.fromTime')}</span>
          <TimeSelect cls="hf-ft" value={s.ft} onChange={(ft) => setS({ ...s, ft })} />
        </label>
        <label>
          <span>{pt('live.toTime')}</span>
          <TimeSelect cls="hf-tt" value={s.tt} onChange={(tt) => setS({ ...s, tt })} />
        </label>
      </div>
      <div className="hf-cal">
        <div className="hf-mh">
          <button type="button" className="hf-nav" aria-label={pt('live.prevMonth')} onClick={() => setS({ ...s, view: new Date(y, mo - 1, 1) })}>
            <I d={IC.chevL} size={14} />
          </button>
          <b>{monthCaption(y, mo)}</b>
          <button
            type="button"
            className="hf-nav"
            aria-label={pt('live.nextMonth')}
            disabled={new Date(y, mo + 1, 1) > today}
            onClick={() => setS({ ...s, view: new Date(y, mo + 1, 1) })}
          >
            <I d={IC.chevR} size={14} />
          </button>
        </div>
        <div className="hf-wk">
          {['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'].map((w) => (
            <span key={w}>{pt('live.wk.' + w)}</span>
          ))}
        </div>
        <div className="hf-days">
          {Array.from({ length: lead }, (_, i) => (
            <span key={'l' + i} />
          ))}
          {Array.from({ length: n }, (_, i) => {
            const dt = new Date(y, mo, i + 1);
            const id = iso(dt);
            const off = dt > today || (!!maxTo && (dt > maxTo || dt < addDays(s.from, -6)));
            const cls =
              (id === iso(s.from) || id === iso(s.to) ? 'sel ' : '') +
              (dt > s.from && dt < s.to ? 'in ' : '') +
              (id === iso(today) ? 'now ' : '');
            return (
              <button key={id} type="button" data-d={id} className={cls.trim()} disabled={off} onClick={() => pick(dt)}>
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>
      <div className="hf-foot">
        <small>
          {s.picks === 1
            ? pt('live.pickEnd')
            : iso(s.from) === iso(s.to)
              ? pt('live.single')
              : pt('live.daysSelected', { n: Math.round((+s.to - +s.from) / 864e5) + 1 })}
        </small>
        <button
          type="button"
          className="hf-clear"
          onClick={() =>
            setS({ from: today, to: today, ft: '00:00', tt: '23:59', picks: 0, which: 'from', view: new Date(today.getFullYear(), today.getMonth(), 1) })
          }
        >
          {pt('live.clear')}
        </button>
        <button type="button" className="hf-done" onClick={() => onDone({ from: s.from, to: s.to, ft: s.ft, tt: s.tt })}>
          {pt('live.done')}
        </button>
      </div>
    </div>
  );
}

/** Ref callback: clicks and wheel on the filter do not reach the map. */
const noScroll = new WeakSet<HTMLElement>();
const stopEl = (el: HTMLElement | null) => {
  stopMap(el);
  if (el && !noScroll.has(el)) {
    noScroll.add(el);
    L.DomEvent.disableScrollPropagation(el);
  }
};

function PhRow({ icon, label, children }: { icon: string; label: string; children?: ReactNode }) {
  return (
    <div className="ph-row">
      <span className="ph-ic">
        <I d={icon} size={15} />
      </span>
      <span className="ph-lb">{label}</span>
      {children}
    </div>
  );
}

/** The History Filter: button top right of the map, panel to its left (the Track History page's own filter). */
function HistoryFilter({
  v,
  F,
  setF,
  onSubmit,
  count = 0,
}: {
  v: PV;
  count?: number;
  F: HFState;
  setF: (f: HFState) => void;
  onSubmit: (r: Range) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cal, setCal] = useState(false);
  const ops = [v.operator, 'Bilal Rahman', 'Yousef Saleh', 'Shiju V', 'Omar Haddad', 'Murugan S'].filter(
    (x, i, a) => x && x !== '—' && !isUnassigned(x) && a.indexOf(x) === i,
  );
  const r = rangeOf(F, F.mode);
  const close = () => {
    setOpen(false);
    setCal(false);
  };
  return (
    <>
      <button
        ref={stopEl}
        type="button"
        className={`ph-fbtn${count > 0 ? ' is-on' : ''}`}
        title={count > 0 ? pt('live.hfTitleN', { n: count }) : pt('live.hf')}
        aria-label={pt('live.hf')}
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <I d='<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>' size={16} />
        <FilterCount n={count} />
      </button>
      {open && (
        <div className="ph-filter" role="dialog" aria-label={pt('live.hfDialog')} ref={stopEl}>
          <div className="ph-hd">
            <span>{pt('live.hfDialog')}</span>
            <button type="button" className="ph-x" title={pt('live.close')} aria-label={pt('live.closeFilter')} onClick={close}>
              <I d={IC.close} size={14} />
            </button>
          </div>
          <PhRow icon={IC.user} label={pt('live.operator')}>
            <label className="ph-sel">
              <span className={F.op ? '' : 'ph-ph'}>{F.op || pt('live.selectOperator')}</span>
              <I d={IC.chev} size={13} />
              <Dropdown
                className="td-ddl--ghost ph-op"
                aria-label={pt('live.operator')}
                placeholder={pt('live.selectOperator')}
                value={F.op}
                onChange={(op) => setF({ ...F, op })}
                options={ops.map((o) => ({ value: o, label: o }))}
              />
            </label>
          </PhRow>
          <PhRow icon={IC.cal2} label={pt('live.date')} />
          <div className="ph-seg" role="radiogroup" aria-label={pt('live.date')}>
            {(
              [
                ['today', pt('live.today')],
                ['yesterday', pt('live.yesterday')],
                ['last7', pt('live.last7')],
                ['custom', pt('live.custom')],
              ] as const
            ).map(([m, t]) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={F.mode === m}
                data-m={m}
                className={F.mode === m ? 'on' : ''}
                onClick={() => {
                  let nf = { ...F };
                  if (m === 'custom' && F.mode !== 'custom') nf = { ...nf, ...rangeOf(F, F.mode) };
                  if (m !== 'custom') setCal(false);
                  setF({ ...nf, mode: m });
                }}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="ph-fwrap">
            <button
              type="button"
              className={'hf-field ph-field' + (cal ? ' open' : '')}
              disabled={F.mode !== 'custom'}
              title={F.mode === 'custom' ? undefined : pt('live.pickCustom')}
              onClick={() => F.mode === 'custom' && setCal(!cal)}
            >
              <I d={IC.cal2} size={15} />
              <bdi>{hfFieldText(r)}</bdi>
              <I d={IC.chev} size={14} />
            </button>
            {cal && (
              <HFCalendar
                F={F}
                onDone={(nr) => {
                  setF({ ...F, ...nr });
                  setCal(false);
                }}
              />
            )}
          </div>
          <PhRow icon={IC.clock} label={pt('live.stopLimit')}>
            <label className="ph-sel ph-stop">
              <b>{F.stop}</b>
              <em>{pt('live.min')}</em>
              <I d={IC.chev} size={13} />
              <Dropdown
                className="td-ddl--ghost ph-st"
                aria-label={pt('live.stopLimit')}
                searchable={false}
                fit
                value={String(F.stop)}
                onChange={(n) => setF({ ...F, stop: +n })}
                options={[0, 3, 5, 10, 15, 20, 30, 60].map((n) => ({ value: String(n), label: pt('live.nMin', { n }) }))}
              />
            </label>
          </PhRow>
          <PhRow icon={IC.activity} label={pt('live.vehicleStatus')} />
          <div className="ph-chips">
            {STATUSES.map((x) => {
              const on = F.st.includes(x);
              return (
                <button
                  key={x}
                  type="button"
                  aria-pressed={on}
                  className={on ? 'on' : ''}
                  data-s={x}
                  onClick={() => setF({ ...F, st: on ? F.st.filter((y) => y !== x) : [...F.st, x] })}
                >
                  {statusText(x)}
                </button>
              );
            })}
          </div>
          <div className="ph-foot">
            <button
              type="button"
              className="ph-reset"
              onClick={() => {
                setCal(false);
                setF({ ...F, mode: 'today', op: '', stop: 0, st: [...STATUSES] });
              }}
            >
              {pt('live.reset')}
            </button>
            <button
              type="button"
              className="ph-submit"
              onClick={() => {
                close();
                onSubmit(rangeOf(F, F.mode));
              }}
            >
              {pt('live.submit')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/* ================================================================ the popup */
export function LivePopup({
  v,
  mode,
  day: openDay,
  figures,
  statuses,
  step,
  onNav,
  onClose,
}: {
  v: PV;
  /** the tab: Live Tracking or Track History */
  mode: LiveMode;
  /** IT-0077: Track History starts on this day (Centralized Tracking's selected date) */
  day?: string;
  /** 10 Dec 2026: the mini map's header figures (Centralized Tracking expand) */
  figures?: { distance: string; running: string };
  /** 10 Dec 2026: the mini map filter's Vehicle Status choices (Stopped, Idle, Overspeed…) */
  statuses?: string[];
  /** 11 Dec 2026: previous / next vehicle (Centralized Tracking History); also in the side panels */
  step?: PopupStep;
  onNav: (k: PopupKind, v: PV) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  // null: the vehicle has not reported a position (Yet to Transmit): the live map shows the world with its note
  // (bug sheet 4 Dec 2026, #42, #43). Track History keeps its demo route from the seeded point (`base`).
  // P-0084: Centralized Tracking (v.home given) sends every live update of the open vehicle as a new `v`: the live map
  // is set up once from the vehicle as opened (`v0`, the popup's key changes with the vehicle); updates only move the pin
  const [v0] = useState(v);
  const fed = v0.home != null;
  const c = useMemo(() => home(v0), [v0]);
  const base = useMemo(() => demoBase(v0), [v0]);
  const [map, setMap] = useState<L.Map | null>(null);
  const [mini, setMini] = useState(MINI_CARD);
  const running = v.status === 'Running' || v.status === 'Overspeed';
  const noTx = v.status === 'No Transmit' || v.status === 'Yet to Transmit';
  const toggleMini = (m: boolean) => {
    MINI_CARD = m;
    setMini(m);
  };
  // 15 Dec 2026 (the developer's request): Tracking › Live Track / Track History's fuel parts, same look:
  // the info card's Fuel figure and pump sensor, the pin's fuel badge, the route fuel pins and the Playback
  // Fuel Panel / "Fuel ·" button. Today's shared demo fuel of the vehicle (as Tracking), Fuel Monitoring only.
  const fuelOn = useTrackFuelOn();
  const fuelNow = fuelOn ? v.fuel : undefined;
  /** the pin's hover: plate and the fuel badge (Tracking's marker tooltip shows the badge) */
  const fuelTip = (m: L.Marker) => {
    const b = fuelBadgeHtml(fuelNow);
    if (b)
      m.bindTooltip(`<span class="pp-fueltip"><b>${v.plate.replace(/</g, '&lt;')}</b>${b}</span>`, {
        direction: 'top',
        offset: [0, -30],
        className: 'pp-fueltip-box',
      });
    return m;
  };

  /* ---------------- live */
  const live = useMemo(() => {
    const tr = rng(v.plate + 'today');
    const moved = running || v.status === 'Idle' || v.status === 'Stopped' || v.status === 'Overspeed';
    const r0 = rng(v.plate + 'lt');
    const run = running ? 60 + r0() * 200 : 0;
    const tKm = moved ? +(((run / 60) * 36 + 8 + tr() * 30).toFixed(1)) : 0;
    const tTrips = moved ? 1 + Math.floor(tr() * 4) : 0;
    void tTrips;
    const tStops = moved ? 2 + Math.floor(tr() * 8) : 0;
    const tIdle = moved ? 2 + Math.floor(tr() * 30) : 0;
    const tMax = moved ? 60 + Math.floor(tr() * 50) : 0;
    const back: [number, number][] = c ? [c.slice() as [number, number]] : [];
    if (moved && c) {
      let hd = tr() * 6.28;
      for (let i = 0; i < 70; i++) {
        hd += (tr() - 0.5) * 0.5;
        const q = back[0]!;
        back.unshift([q[0] - Math.cos(hd) * 0.0011, q[1] - Math.sin(hd) * 0.0012]);
      }
    }
    // 11 Dec 2026 (Heeba): overspeed count on the map too (own seed, so the other demo figures stay the same)
    const ro = rng(v.plate + 'over');
    const tOver = tMax > OVERSPEED_KMH ? 1 + Math.floor(ro() * 4) : v.status === 'Overspeed' ? 1 : 0;
    return { moved, tKm, tStops, tIdle, tMax, tOver, back };
    // P-0084: worked out once per opened vehicle (v is v0 then), not on every live update
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v0, c]);
  const [liveSpd, setLiveSpd] = useState(() => parseInt(v.speed, 10) || 0);
  const [livePos, setLivePos] = useState<[number, number] | null>(c);
  /** the latest live position, for the map's follow / recenter (P-0080) */
  const livePosRef = useRef<[number, number] | null>(c);
  /** P-0080 / #26: the map follows the vehicle (live) or the playback position (history) until the user drags it */
  const follow = useRef(true);
  /** P-0084: the live pin and the fed trail, moved by the live updates (effect below) */
  const liveMk = useRef<L.Marker | null>(null);
  const fedTrail = useRef<L.Polyline | null>(null);

  useEffect(() => {
    if (!map || mode !== 'live') return;
    if (!c) {
      // no pin and no trail; the previous vehicle's place gives way to the world view (#43)
      map.setView(WORLD, WORLD_ZOOM);
      setLivePos(null);
      setLiveSpd(0);
      return;
    }
    const layers: L.Layer[] = [];
    const timers: number[] = [];
    if (live.moved) {
      layers.push(L.polyline(live.back, { color: '#0363FF', weight: 4, opacity: 0.9 }).addTo(map));
      const n = Math.min(live.tStops, 8);
      for (let k = 0; k < n; k++)
        layers.push(
          L.marker(live.back[Math.floor(((k + 0.5) * (live.back.length - 2)) / n)]!, { icon: stopIcon() })
            .addTo(map)
            .bindTooltip(pt('live.stop', { n: k + 1 })),
        );
    }
    // P-0080: one vehicle tracked live: the map centres on it at street level (zoom 15) and follows every new
    // position (pans, keeps the user's zoom) until the user drags the map; "Centre on vehicle" follows again.
    follow.current = true;
    map.setView(c, FOLLOW_ZOOM, { animate: false });
    timers.push(
      window.setTimeout(() => {
        map.invalidateSize();
        if (follow.current) map.setView(livePosRef.current ?? c, map.getZoom(), { animate: false });
      }, 120),
    );
    // no ripple on this map's pin (only Nearby's selected pin ripples)
    const mk = fuelTip(pinMarker(c, v, false, { zIndexOffset: 1000 })).addTo(map);
    liveMk.current = mk;
    layers.push(mk);
    setLivePos(c);
    livePosRef.current = c;
    setLiveSpd(parseInt(v.speed, 10) || 0);
    // P-0084: a vehicle fed by the page's live data moves with that data, not with the demo walk
    if (running && !fed) {
      // the prototype's random source continues after the duration tiles
      const r = rng(v.plate + 'lt');
      r(); // run
      r(); // stopped
      const trail: [number, number][] = [c];
      let hd2 = r() * 6.28;
      const line = L.polyline(trail, { color: '#0363FF', weight: 4 }).addTo(map);
      layers.push(line);
      let spd = parseInt(v.speed, 10) || 0;
      timers.push(
        window.setInterval(() => {
          hd2 += (r() - 0.5) * 0.5;
          const p = trail[trail.length - 1]!;
          const nx: [number, number] = [p[0] + Math.cos(hd2) * 0.00025, p[1] + Math.sin(hd2) * 0.00028];
          trail.push(nx);
          line.setLatLngs(trail);
          mk.setLatLng(nx);
          spd = Math.max(10, Math.min(130, spd + Math.round((r() - 0.5) * 12)));
          setLiveSpd(spd);
          setLivePos(nx);
          livePosRef.current = nx;
          if (follow.current) map.panTo(nx, { animate: true });
        }, 2500),
      );
    }
    return () => {
      layers.forEach((l) => map.removeLayer(l));
      timers.forEach((t) => {
        window.clearInterval(t);
        window.clearTimeout(t);
      });
    };
    // P-0084: set up once per opened vehicle (and map / tab), not on every live update of `v`;
    // fuelTip reads fuelNow (follows v)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, mode, live, v0, c, fed, fuelOn]);
  // P-0084: each live update of the opened vehicle (Centralized Tracking) moves its pin and trail and the map follows it
  // (P-0080); the zoom, map layer and open cards stay as they are
  const fLat = v.home?.[0];
  const fLng = v.home?.[1];
  useEffect(() => {
    if (!fed || !map || mode !== 'live' || fLat == null || fLng == null) return;
    const nx: [number, number] = [fLat, fLng];
    const prev = livePosRef.current;
    if (prev && prev[0] === nx[0] && prev[1] === nx[1]) return;
    liveMk.current?.setLatLng(nx);
    if (!fedTrail.current)
      fedTrail.current = L.polyline(prev ? [prev] : [], { color: '#0363FF', weight: 4 }).addTo(map);
    fedTrail.current.addLatLng(nx);
    setLivePos(nx);
    livePosRef.current = nx;
    if (follow.current) map.panTo(nx, { animate: true });
  }, [fed, map, mode, fLat, fLng]);
  useEffect(
    () => () => {
      fedTrail.current?.remove();
      fedTrail.current = null;
    },
    [map, mode],
  );
  // the speed and the pin's status colour follow the updates too
  useEffect(() => {
    if (fed) setLiveSpd(parseInt(v.speed, 10) || 0);
  }, [fed, v.speed]);
  useEffect(() => {
    if (fed && v.status !== v0.status) liveMk.current?.setIcon(pinIcon(v, false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fed, v.status]);

  /* ---------------- history */
  const [hFrom, setHFrom] = useState(() => (openDay ?? iso(new Date())) + 'T00:00');
  const [hTo, setHTo] = useState(() => (openDay ?? iso(new Date())) + 'T23:59');
  const [hDay, setHDay] = useState<string | null>(null);
  const [hf, setHf] = useState<HFState>(() => hfFor(openDay, statuses));
  /** How many History Filter choices differ from the start, as of the last Submit (the button's count). */
  const [hfCount, setHfCount] = useState(0);
  /** S.No 29: the Vehicle Status choices and Stop limit as of the last Submit: they decide the event pins */
  const [applied, setApplied] = useState(() => {
    const f = hfFor(openDay, statuses);
    return { st: f.st, stop: f.stop };
  });
  /** 11 Dec 2026: the open Distance & duration / Alerts side panel (Tracking's), or none */
  // read in the initializer (React may run it twice in development), cleared once mounted
  const [drawer, setDrawer] = useState<HistoryDrawerKind | null>(() => CARRY_DRAWER);
  useEffect(() => {
    CARRY_DRAWER = null;
  }, []);
  // the arrows keep the open side panel open on the next vehicle
  const stepKeep: PopupStep | undefined = step && {
    ...step,
    go: (dir) => {
      CARRY_DRAWER = drawer;
      step.go(dir);
    },
  };
  /** a History Filter was submitted: the side panels show its range as their date list */
  const [filtered, setFiltered] = useState(false);
  const days = useMemo(() => {
    const out: string[] = [];
    let d = new Date(hTo.slice(0, 10) + 'T00:00');
    const f = new Date(hFrom.slice(0, 10) + 'T00:00');
    for (let k = 0; d >= f && k < 31; k++) {
      out.push(iso(d));
      d = addDays(d, -1);
    }
    return out;
  }, [hFrom, hTo]);
  const day = hDay && days.includes(hDay) ? hDay : days[0]!;
  // P-0216: Track History reads the played day's fuel record (today / yesterday; none for older days), as Tracking
  const fuelHist = fuelOn ? fuelOfDay({ today: v.fuel, yesterday: v.fuelYesterday }, day, iso(today0())) : undefined;
  const plan = useMemo(() => {
    const p = dayPlan(v, base, day);
    const { hr, pts } = p;
    const hStops = 3 + Math.floor(hr() * 6);
    const hIdle = 2 + Math.floor(hr() * 38);
    const hMax = 78 + Math.floor(hr() * 40);
    const stopAt: Record<number, 1> = {};
    const stopIdx: number[] = [];
    for (let sk = 0; sk < hStops; sk++) {
      const si = Math.floor(((sk + 0.5) * 158) / hStops);
      stopAt[si] = 1;
      stopIdx.push(si);
    }
    const hsp = pts.map((_, i) => (stopAt[i] || i === 0 || i === pts.length - 1 ? 0 : 25 + Math.floor(hr() * 70)));
    // overspeed stretches: runs of points over the limit
    const hOver = hsp.filter((s, i) => s > OVERSPEED_KMH && !(hsp[i - 1]! > OVERSPEED_KMH)).length;
    return { ...p, hStops, hIdle, hMax, stopIdx, hsp, hOver };
  }, [v, base, day]);
  const timeAt = (i: number) => clock12(plan.t0 + ((plan.t1 - plan.t0) * i) / (plan.pts.length - 1));
  const events = useMemo(
    () => dayEvents(v, day, plan, OVERSPEED_KMH, { statuses: applied.st, stopLimit: applied.stop }),
    [v, day, plan, applied],
  );
  const [idx, setIdx] = useState(0);
  const [on, setOn] = useState(false);
  const [sp, setSp] = useState(1);
  const playAfter = useRef(false);
  const hMarker = useRef<L.Marker | null>(null);
  /** P-0104: the played part of the route (edge, line) */
  const hDone = useRef<[L.Polyline, L.Polyline] | null>(null);
  useEffect(() => {
    setIdx(0);
    setOn(playAfter.current);
    playAfter.current = false;
  }, [plan]);
  useEffect(() => {
    if (!map || mode !== 'history') return;
    const { pts } = plan;
    const layers: L.Layer[] = [];
    // P-0104: the route at full strength with a white edge; the played part (navy) is drawn on top as playback runs
    // (colours in popups.css, .pp-route: satellite layers and the dark theme have their own)
    const ro = { lineCap: 'round', lineJoin: 'round', interactive: false } as const;
    const line = L.polyline(pts, { ...ro, color: '#0363FF', weight: 5, opacity: 0.9, className: 'pp-route' });
    layers.push(L.polyline(pts, { ...ro, color: '#FFFFFF', weight: 8, opacity: 0.9, className: 'pp-route-edge' }).addTo(map));
    layers.push(line.addTo(map));
    const doneEdge = L.polyline([], { ...ro, color: '#FFFFFF', weight: 8, opacity: 1, className: 'pp-route-edge is-done' }).addTo(map);
    const done = L.polyline([], { ...ro, color: '#021B3A', weight: 5, opacity: 1, className: 'pp-route is-done' }).addTo(map);
    hDone.current = [doneEdge, done];
    layers.push(doneEdge, done);
    const lastI = pts.length - 1;
    layers.push(
      L.circleMarker(pts[0]!, { radius: 7, color: '#fff', weight: 3, fillColor: '#009863', fillOpacity: 1 })
        .addTo(map)
        .bindTooltip(pt('live.start', { t: timeAt(0) }))
        .bindPopup(evCard('start', pt('live.start', { t: timeAt(0) }), [], pts[0]!), EV_POPUP),
    );
    layers.push(
      L.circleMarker(pts[lastI]!, { radius: 7, color: '#fff', weight: 3, fillColor: '#F90507', fillOpacity: 1 })
        .addTo(map)
        .bindTooltip(pt('live.end', { t: timeAt(lastI) }))
        .bindPopup(evCard('end', pt('live.end', { t: timeAt(lastI) }), [], pts[lastI]!), EV_POPUP),
    );
    const mk = fuelTip(pinMarker(pts[0]!, v, false, { zIndexOffset: 1000 })).addTo(map);
    hMarker.current = mk;
    layers.push(mk);
    const bb = line.getBounds();
    const fo = { paddingTopLeft: [60, 60] as L.PointTuple, paddingBottomRight: [60, 150] as L.PointTuple };
    map.fitBounds(bb, fo);
    const t = window.setTimeout(() => {
      map.invalidateSize();
      map.fitBounds(bb, fo);
    }, 120);
    return () => {
      window.clearTimeout(t);
      hMarker.current = null;
      hDone.current = null;
      layers.forEach((l) => map.removeLayer(l));
    };
    // timeAt follows plan
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, mode, plan, v, fuelOn]);
  // S.No 29: the event pins in their own layer, so a new filter choice redraws them without moving the map
  useEffect(() => {
    if (!map || mode !== 'history') return;
    const layers: L.Layer[] = [];
    // a pin for every event the History Filter's Vehicle Status and Stop limit allow, each with its card
    events.forEach((e) => {
      const title = pt(e.kind === 'stopped' ? 'live.evStopped' : e.kind === 'idle' ? 'live.evIdle' : 'live.evOverspeed');
      const rows: [string, string][] = [
        [pt('live.evStart'), clock12(e.start)],
        [pt('live.evEnd'), clock12(e.end)],
        [pt('live.evDuration'), durText(e.end - e.start)],
      ];
      if (e.kind === 'overspeed')
        rows.push([pt('live.evTopSpeed'), pt('live.evKmh', { n: e.top })], [pt('live.evLimit'), pt('live.evKmh', { n: OVERSPEED_KMH })]);
      else {
        if (e.stopMin) rows.push([pt('live.evStoppedFor'), durText(e.stopMin)]);
        if (e.idleMin) rows.push([pt('live.evIdleFor'), durText(e.idleMin)]);
      }
      layers.push(
        L.marker(e.at, { icon: evIcon(e.kind), zIndexOffset: 500 })
          .addTo(map)
          .bindTooltip(`${title} · ${clock12(e.start)}`)
          .bindPopup(evCard(e.kind, title, rows, e.at), EV_POPUP),
      );
    });
    return () => layers.forEach((l) => map.removeLayer(l));
  }, [map, mode, events]);
  // UMAR sheet 09-12-26, #26: during playback the map follows the vehicle. Play zooms to street level on it (or keeps a
  // closer zoom) and every step pans to it; dragging the map stops following until Play or "Centre on vehicle".
  const idxNow = useRef(idx);
  idxNow.current = idx;
  useEffect(() => {
    if (!map) return;
    const off = () => {
      follow.current = false;
    };
    map.on('dragstart', off);
    return () => {
      map.off('dragstart', off);
    };
  }, [map]);
  useEffect(() => {
    if (!on || !map || mode !== 'history') return;
    follow.current = true;
    map.setView(plan.pts[idxNow.current]!, Math.max(map.getZoom(), FOLLOW_ZOOM), { animate: false });
    // only when playback starts (or the day changes while playing)
  }, [on, map, mode, plan]);
  useEffect(() => {
    const p = plan.pts[idx]!;
    hMarker.current?.setLatLng(p);
    const played = idx > 0 ? plan.pts.slice(0, idx + 1) : [];
    hDone.current?.forEach((l) => l.setLatLngs(played));
    if (on && map && mode === 'history' && follow.current)
      map.panTo(p, { animate: true, duration: Math.min(0.4, MS_PER_EVENT / sp / 1000) });
    // the marker and the pan follow the playback position only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, plan]);
  /* Tracking's route fuel pins: refuel / theft at their share of the day's playback, faded until reached */
  const fuelMarks = useRef<{ fr: number; m: L.Marker }[]>([]);
  useEffect(() => {
    if (!map || mode !== 'history' || !fuelOn) return;
    const n = plan.pts.length - 1;
    const marks = fuelPinPoints(fuelHist).map((p) => ({
      fr: p.fr,
      m: L.marker(plan.pts[Math.round(Math.min(1, Math.max(0, p.fr)) * n)]!, {
        icon: L.divIcon({ className: 'pp-fuelpin', iconSize: [26, 32], iconAnchor: [13, 32], html: fuelPinSvg(p.kind) }),
        zIndexOffset: 500,
        keyboard: false,
      })
        .bindTooltip(p.title, { direction: 'top', offset: [0, -30] })
        .addTo(map),
    }));
    fuelMarks.current = marks;
    return () => {
      fuelMarks.current = [];
      marks.forEach((k) => map.removeLayer(k.m));
    };
  }, [map, mode, plan, fuelOn, fuelHist]);
  /** Moving the slider while paused keeps the vehicle on screen (pans only when it would leave the view). */
  const scrubTo = (i: number) => {
    setIdx(i);
    const p = plan.pts[i];
    if (map && p && !map.getBounds().pad(-0.1).contains(p)) map.panTo(p);
  };
  useEffect(() => {
    if (!on || mode !== 'history') return;
    const t = window.setInterval(() => {
      setIdx((i) => {
        if (i >= plan.pts.length - 1) {
          setOn(false);
          return i;
        }
        return i + 1;
      });
    }, MS_PER_EVENT / sp); // event by event: 1x = EVENTS_PER_SECOND events per second (shared/playback.ts)
    return () => window.clearInterval(t);
  }, [on, sp, plan, mode]);
  const play = () => {
    if (on) return setOn(false);
    if (idx >= plan.pts.length - 1) setIdx(0);
    setOn(true);
  };
  const last = plan.pts.length - 1;
  const fill = (idx / last) * 100;
  // fuel at the playback moment (the 12 h fuel series laid over the day's playback window, as Tracking)
  const fuelPct = last > 0 ? idx / last : 0;
  useEffect(() => {
    fuelMarks.current.forEach((k) => k.m.setOpacity(k.fr <= fuelPct ? 1 : 0.55));
  }, [fuelPct, plan, fuelOn, fuelHist]);
  const hs = plan.hsp[idx]!;
  const hStatus = hs > OVERSPEED_KMH ? 'Overspeed' : hs > 0 ? 'Running' : 'Stopped';
  const dateItems: DateItem[] = days.map((dy) => {
    const pl = dayPlan(v, base, dy);
    return { day: fmtDay(new Date(dy + 'T00:00')), range: clock12(pl.t0) + ' – ' + clock12(pl.t1), active: dy === day };
  });

  const hist = mode === 'history';
  // Track History: the playback sits in the popup header (prototype histHeader)
  const playback = hist && (
    <div className="pp-tl">
      <button
        type="button"
        className="pp-tl-back"
        title={pt('live.backToStart')}
        aria-label={pt('live.backToStart')}
        onClick={() => {
          setOn(false);
          setIdx(0);
        }}
      >
        <I d={IC.back} size={15} />
      </button>
      <button type="button" className="pp-tl-play" title={pt(on ? 'live.pause' : 'live.play')} aria-label={pt(on ? 'live.pause' : 'live.play')} onClick={play}>
        <I d={on ? IC.pauseT : IC.playT} size={17} />
      </button>
      <b className="pp-tl-now">{timeAt(idx)}</b>
      <div className="pp-tl-track">
        <i className="pp-tl-fill" style={{ width: fill + '%' }} />
        <span className="pp-tl-thumb" style={{ left: fill + '%' }} />
        <input type="range" min={0} max={last} value={idx} aria-label={pt('live.position')} onChange={(e) => scrubTo(+e.target.value)} />
      </div>
      <span className="pp-tl-end">{timeAt(last)}</span>
      <div className="pp-tl-spd">
        {[1, 2, 4, 8].map((x) => (
          <button key={x} type="button" data-s={x} className={x === sp ? 'on' : ''} onClick={() => setSp(x)}>
            {x}×
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <Frame
      kind={hist ? 'history' : 'live'}
      head={v}
      step={hist ? stepKeep : undefined}
      icon={<I d={hist ? IC.history : IC.send} size={14} />}
      title={pt(hist ? 'live.trackHistory' : 'live.liveTracking')}
      extra={
        <>
          <span className="pp-hchip">
            <TintChip s={v.status} />
          </span>
          {figures && (
            // 10 Dec 2026 (Heeba): the mini map's three figures in the header, as on the mini map
            <span className="pp-figs" aria-label={pt('live.figures')}>
              <span title={pt('live.figDistance')}>
                <Icon name="Route" size={13} />
                <bdi>{figures.distance}</bdi>
              </span>
              <span title={pt('live.figRunning')}>
                <Icon name="Clock" size={13} />
                <bdi>{figures.running}</bdi>
              </span>
              <span title={pt('live.figSpeed')} className={(hist ? hs : liveSpd) > OVERSPEED_KMH ? 'is-warn' : ''}>
                <Icon name="Gauge" size={13} />
                {pt('live.kmh', { n: hist ? hs : liveSpd })}
              </span>
            </span>
          )}
        </>
      }
      play={playback || undefined}
      headClass={hist ? 'pp-head--hist' : undefined}
      onNav={onNav}
      onClose={onClose}
      bodyStyle={{ background: '#fff', padding: '0 10px 10px', display: 'flex', flexDirection: 'column', gap: 10 }}
    >
      <PopupMap
        center={hist ? base : c}
        zoom={17}
        opts={{
          // #23 / #24: Share copies a Google Maps link: Live = where the vehicle is now, Track History = the playback
          // position, with its day and time
          share: () => {
            const p = hist ? plan.pts[idx] : livePos;
            if (!p) return null;
            const when = hist ? pt('kit.shareHistory', { t: fmtDay(new Date(day + 'T00:00')) + ' ' + timeAt(idx) }) : pt('kit.shareLive');
            return { text: `EIT Track · ${v.plate}\n${when}`, link: mapsLink(p) };
          },
          // Track History: "Centre on vehicle" goes to the playback position and follows it again (#26)
          center: () => {
            follow.current = true;
            if (!hist) return livePosRef.current ?? c;
            return plan.pts[idx] ?? null;
          },
        }}
        style={{ flex: 1, minHeight: 320, borderRadius: 12 }}
        onMap={setMap}
      >
        {!hist ? (
          <>
            <MapStats
              d={live.tKm}
              idle={live.tIdle}
              stops={live.tStops}
              over={live.tOver}
              dist={!figures}
              fuel={fuelOn ? withFuelChips<FuelChip>([], fuelNow) : undefined}
            />
            <span className="pp-lkp">
              {noTx ? (
                <>
                  <I d={IC.wifioff} size={15} />
                  {pt('live.lastKnown')}
                </>
              ) : (
                <>
                  <i className="dot" />
                  {pt('live.live')}
                </>
              )}
            </span>
            <VehPanel
              v={v}
              speed={liveSpd}
              status={v.status}
              // 11 Dec 2026: the vehicle's last update in company time, as the Grid card and the Centralized
              // Tracking mini map's chip (was the moment the popup opened, in the browser's zone)
              stamp={updateStamp(v)}
              loc={livePos}
              mini={mini}
              onMini={toggleMini}
              fuel={fuelOn ? { tile: cardFuel(fuelTile(fuelNow))!, sensor: fuelSensor(fuelNow) } : undefined}
            />
          </>
        ) : (
          <>
            <MapStats
              d={(plan.pts.length * 0.13).toFixed(1)}
              idle={plan.hIdle}
              stops={plan.hStops}
              over={plan.hOver}
              // 11 Dec 2026 (Heeba): the counts always show (the filter only decides the pins); Distance only in Grid View
              dist={!figures}
              fuel={fuelOn ? withFuelChips<FuelChip>([], fuelHist, fuelPct) : undefined}
            />
            <VehPanel
              v={v}
              speed={hs}
              status={hStatus}
              stamp={{ d: fmtDay(new Date(day + 'T00:00')), t: timeAt(idx).replace(/^(\d\d:\d\d)/, '$1:00') }}
              loc={plan.pts[idx]!}
              mini={mini}
              onMini={toggleMini}
              fuel={fuelOn ? { tile: cardFuel(fuelTile(fuelHist, fuelPct))!, sensor: fuelSensor(fuelHist) } : undefined}
              dates={dateItems}
              onPickDate={(i) => setHDay(days[i]!)}
              onPlayDate={(i) => {
                playAfter.current = days[i] !== day;
                setHDay(days[i]!);
                if (days[i] === day) play();
              }}
            />
            {/* 11 Dec 2026 (Heeba): the mini map's Distance & duration and Alerts tools, under the History Filter */}
            {(['distance', 'alerts'] as const).map((k, i) => (
              <button
                key={k}
                type="button"
                className="ph-dbtn"
                style={{ top: 46 + i * 36 }}
                title={pt(k === 'distance' ? 'hd.distanceDuration' : 'hd.alerts')}
                aria-label={pt(k === 'distance' ? 'hd.distanceDuration' : 'hd.alerts')}
                aria-pressed={drawer === k}
                onClick={() => setDrawer(drawer === k ? null : k)}
              >
                <Icon name={k === 'distance' ? 'Timer' : 'Bell'} size={15} />
              </button>
            ))}
            {/* 30 Dec 2026 (the developer's request; prompt P-0165): no Fuel Monitoring panel or "Fuel · …" button
                on Track History (the fuel chip, the pins and the card's Fuel figure stay). */}
            {drawer && (
              <HistoryDrawer
                kind={drawer}
                v={v}
                day={day}
                days={days}
                plan={plan}
                overspeedKmh={OVERSPEED_KMH}
                filtered={filtered}
                step={stepKeep}
                onDate={(x) => {
                  if (days.includes(x)) setHDay(x);
                  else {
                    setHFrom(x + 'T00:00');
                    setHTo(x + 'T23:59');
                    setHDay(null);
                  }
                }}
                onClose={() => setDrawer(null)}
              />
            )}
            <HistoryFilter
              v={v}
              F={hf}
              setF={setHf}
              count={hfCount}
              onSubmit={(r) => {
                setHfCount(hfChanged(hf, hfFor(openDay, statuses)));
                setApplied({ st: hf.st, stop: hf.stop });
                setFiltered(true);
                setHFrom(iso(r.from) + 'T' + r.ft);
                setHTo(iso(r.to) + 'T' + r.tt);
                setHDay(null);
                toast(pt('live.applied'));
              }}
            />
          </>
        )}
      </PopupMap>
    </Frame>
  );
}
