// IT-0036. Converted from the original Tracking page (Tracking.html, removed in IT-0037 (git history)): same markup,
// class names, inline styles, texts and behaviour. Component and prop names are readable; short
// local names are kept from the original where they are plain intermediate values.
/* eslint-disable */
import { portalRoot } from '../runtime';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Loading } from '../../smart-track/kit';
import { dateText, fmtIsoDate } from '../../shared/time';
import { km1 } from '../../shared/distance';
import { Icon } from '../icon';
import { QueryError, useCan, useQuery } from '../runtime';
import {
  ALERT_VIEW_PERMISSION,
  MOVING_KMH,
  VEHICLE_PROFILE,
  addDays,
  alertType,
  alertsApi,
  dayKey,
  dayRange,
  distanceMeters,
  formatClock,
  formatLatLng,
  formatLongDay,
  formatMinutes,
  inRange,
  isMissingEndpoint,
  zonedParts,
} from './format';
import {
  FuelBadge,
  PlaybackFuelButton,
  PlaybackFuelPanel,
  fuelPins,
  fuelSensor,
  fuelTile,
  useTrackFuelOn,
  useVehicleFuel,
} from '../fuel';
import {
  analyzeTrack,
  ignitionAt,
  pathUntil,
  positionAt,
  odometerAt,
  timesUntil,
  useHistoryDays,
} from './history-data';
import { ALL_STATUSES, HistoryFilter } from './history-filter';
import { EntityMedia, FilterButton, SeverityPill, SidePanel, identity, usePopover } from './kit';
import { MapChips, MapHeader, MapStats, historyShare } from './live';
import { EmptyState, Kpis, LivePanel } from './live-panel';
import { stepEvents } from '../../shared/playback';
import { MapControlRow, SHARE_POS_RIGHT, TrackMap, VehicleMarker } from './map';
import { MAX_HISTORY_DAYS } from './speedometer';
import { HistoryTimeline } from './timeline';
import { T, ampm, hm, km, kmh } from '../locales';
import { alertAboutText, alertTypeText } from './format';
import '../locales';

/** The demo alerts' messages (tracking/demo.ts) in the active language; other texts as they come. */
export function alertMessage(m?: any) {
  if (!m) return m;
  let r: RegExpExecArray | null;
  if ((r = /^(\d+) km\/h in a (\d+) km\/h limit$/.exec(m))) return T('alertMsg.overspeed', { v: r[1], limit: r[2] });
  if ((r = /^Engine on, not moving for (\d+) min$/.exec(m))) return T('alertMsg.idle', { n: r[1] });
  if ((r = /^Entered (.+)$/.exec(m))) return T('alertMsg.entered', { zone: r[1] });
  if ((r = /^Left (.+)$/.exec(m))) return T('alertMsg.left', { zone: r[1] });
  if (m === 'External power disconnected') return T('alertMsg.powerCut');
  if ((r = /^No report for (\d+) h$/.exec(m))) return T('alertMsg.offline', { n: r[1] });
  return m;
}

export const latLngText = (e?: any) => formatLatLng(e[0], e[1]);

export const SEGMENT_KINDS: any = {
  running: {
    get label() {
      return T('gauge.running');
    },
    tone: 'brand',
  },
  overspeed: {
    get label() {
      return T('gauge.overspeed');
    },
    tone: 'orange',
  },
  stopped: {
    get label() {
      return T('gauge.stopped');
    },
    tone: 'amber',
  },
  // IT-0041 (bug sheet 23-11-2026, Track History #6): idle periods (engine on, not moving).
  idle: {
    get label() {
      return T('gauge.idle');
    },
    tone: 'blue',
  },
};

/**
 * IT-0041 (Track History #6): a stop split into its Stopped (engine off) and Idle (engine on)
 * parts, from the day's status segments; a stop without segment data stays one Stopped part.
 */
export function stopParts(day?: any, stop?: any) {
  const parts: any[] = [];
  for (const seg of day.segments) {
    if (seg.status === 'moving' || seg.end <= stop.start || seg.start >= stop.end) continue;
    const kind = seg.status === 'idle' ? 'idle' : 'stopped',
      start = Math.max(seg.start, stop.start),
      end = Math.min(seg.end, stop.end),
      last = parts[parts.length - 1];
    if (last && last.kind === kind && last.end >= start) last.end = Math.max(last.end, end);
    else if (end > start) parts.push({ kind, start, end });
  }
  return parts.length ? parts : [{ kind: 'stopped', start: stop.start, end: stop.end }];
}

export const segmentKm = (e?: any) => {
  let t = 0;
  for (let n = 1; n < e.length; n++) t += distanceMeters(e[n - 1].at, e[n].at);
  return Math.round(t / 10) / 100;
};

export function overspeedRuns(e?: any, t?: any) {
  if (!t.overspeed) return [];
  const n: any = [];
  let r = -1;
  for (let i = 0; i <= e.length; i++) {
    const s = i < e.length && e[i].speed > t.overspeedKmh;
    if (s && r < 0) r = i;
    else if (!s && r >= 0) {
      const a = e.slice(r, Math.min(i + 1, e.length)),
        l = a[0],
        c = a[a.length - 1];
      if (c.t > l.t) {
        n.push({
          id: `os-${l.t}`,
          kind: 'overspeed',
          start: l.t,
          end: c.t,
          from: l.at,
          to: c.at,
          distanceKm: segmentKm(a),
        });
      }
      r = -1;
    }
  }
  return n;
}

export function timeline(e?: any, t?: any) {
  return [
    ...e.trips.map((n?: any) => ({
      id: n.id,
      kind: 'running',
      start: n.start,
      end: n.end,
      distanceKm: n.distanceKm,
      from: n.points[0].at,
      to: n.points[n.points.length - 1].at,
    })),
    ...overspeedRuns(e.points, t),
    // Stopped / Idle: the stop's place for Start and End; without one, the last known place before each time.
    ...e.stops.flatMap((n?: any) =>
      stopParts(e, n).map((p?: any, i?: any) => ({
        id: `${n.id}:${i}`,
        kind: p.kind,
        start: p.start,
        end: p.end,
        from: n.at ?? positionAt(e, p.start).at,
        to: n.at ?? positionAt(e, p.end).at,
      })),
    ),
  ].sort((n?: any, r?: any) => n.start - r.start);
}

/** IT-0055: durations as "3h 34m" / "0h 39m". */
export const hpDur = (min?: any) => {
  const t = Math.max(0, Math.round(min)),
    h = Math.floor(t / 60),
    m = t % 60;
  return hm(h, String(m).padStart(2, '0'));
};

/** IT-0055: "27 Nov 2026" for a YYYY-MM-DD day. */
const hpDay = (d?: any) => {
  if (!d) return '—';
  return fmtIsoDate(String(d));
};

/** IT-0055: alert card colours by alert type (others by their tone). */
const HP_ALERT: any = {
  'woke up': 'teal',
  'power cut': 'red',
  drift: 'orange',
  overspeed: 'orange',
  sos: 'red',
  towed: 'teal',
};

export function SegmentEnds({ start, end, from, to: r, tone }: any) {
  return (
    // Every card shows both places, Stopped / Idle too (bug sheet 4 Dec 2026, #14; IT-0055 showed a stop's place once).
    <div className={`td-hp__ends tone-${tone}`}>
      <div>
        <span className="td-hp__chip">
          <b>{T('history.startLabel')}</b> {start}
        </span>
        <small>
          <Icon name="MapPin" size={13} />
          <bdi>{from}</bdi>
        </small>
      </div>
      <div>
        <span className="td-hp__chip">
          <b>{T('history.endLabel')}</b> {end}
        </span>
        <small>
          <Icon name="MapPin" size={13} />
          <bdi>{r}</bdi>
        </small>
      </div>
    </div>
  );
}

/**
 * IT-0055 (2 Dec 2026, Heeba's approved prototype): the ‹ › arrows beside the vehicle move to the
 * previous / next vehicle in the page's visible vehicle list (they used to change the day; the date
 * keeps its own button). Disabled at the ends of the list. `step` comes from the Tracking page.
 */
export function VehicleStepButton({ step, dir }: any) {
  const prev = dir < 0,
    to = prev ? step?.prev : step?.next,
    word = T(prev ? 'history.prevVehicle' : 'history.nextVehicle'),
    label = to ? T('history.stepTo', { word, name: to.name }) : word;
  return (
    <button
      type="button"
      className="td-icon-btn td-icon-btn--sm td-hp__step"
      aria-label={label}
      title={label}
      disabled={!to}
      onClick={() => to && step.go(dir)}
    >
      <Icon name={prev ? 'ChevronLeft' : 'ChevronRight'} size={14} />
    </button>
  );
}

/**
 * 11 Dec 2026 (Heeba): with a History Filter applied, the date is the filter's range: one day = a disabled
 * dropdown showing it; several days = a dropdown listing them one under another (white menu, the shown day
 * ticked and highlighted); picking one shows that day. `dates`: the range's days (YYYY-MM-DD);
 * `onPickDate`: show that day. Without `dates` the native date picker stays.
 */
function RangeDates({ date, dates, onPickDate }: any) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const list = [...dates].sort();
  const one = list.length < 2;
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      setOpen(false);
    };
    document.addEventListener('mousedown', out);
    window.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('mousedown', out);
      window.removeEventListener('keydown', esc, true);
    };
  }, [open]);
  return (
    <div className="hp-rd" ref={box}>
      <button
        type="button"
        className="td-dd hp-dd hp-rd__btn"
        disabled={one}
        aria-haspopup={one ? undefined : 'listbox'}
        aria-expanded={one ? undefined : open}
        aria-label={T('common.date')}
        onClick={() => setOpen(!open)}
      >
        <span className="hp-date">{hpDay(date)}</span>
        <Icon name="ChevronDown" size={13} />
      </button>
      {open && !one && (
        <ul className="hp-rd__menu" role="listbox" aria-label={T('common.date')}>
          {list.map((d: string) => (
            <li key={d}>
              <button
                type="button"
                role="option"
                aria-selected={d === date}
                className={d === date ? 'is-on' : undefined}
                onClick={() => {
                  setOpen(false);
                  if (d !== date) onPickDate(d);
                }}
              >
                <span>{hpDay(d)}</span>
                {d === date && <Icon name="Check" size={13} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function HistoryCard({ row, profile, image, date, today, onDate, plate, tag, step, children, dates, onPickDate }: any) {
  return (
    <section className="td-hp__card td-hp__head">
      <header className="td-hp__period">
        <Icon name="CalendarDays" size={18} />
        <h3>{T('history.periodSummary')}</h3>
        {/* IT-0055: the date as a "27 Nov 2026 ⌄" button that opens the date picker */}
        {/* 11 Dec 2026 (Heeba): always the themed date: the shown period's days (no filter = that one day, disabled); never the browser's date picker */}
        <RangeDates date={date} dates={dates?.length ? dates : [date]} onPickDate={onPickDate ?? onDate} />
      </header>
      <div className="td-hp__asset">
        {/* step={false}: a single-vehicle view (Centralized Tracking's Live Monitor) has no ‹ › */}
        {step !== false && <VehicleStepButton step={step} dir={-1} />}
        <span className="td-hp__who" title={row.name}>
          <EntityMedia
            row={{
              name: row.name,
              thumb: profile.thumb,
              image,
            }}
            tone={row.status.tone}
            size={36}
          />
          {/* P-0079: the plate bold, the assigned operator's Tag ID (`tag`, "—" when none) as second text; never the call sign */}
          <strong>{plate ?? row.name}</strong>
          {tag !== undefined && <b className="hp-plate">{tag || '—'}</b>}
        </span>
        {step !== false && <VehicleStepButton step={step} dir={1} />}
      </div>
      {children}
    </section>
  );
}

/** `clock`: how times are written (Centralized Tracking passes its own, so they match its replay row). */
export function DaySummaryPanel({ day, clock = formatClock, ...t }: any) {
  const n = day.summary,
    r = day.trips[0],
    i = day.trips[day.trips.length - 1];
  return (
    <SidePanel
      title={T('history.distanceTitle')}
      subtitle={T('history.distanceSub')}
      icon="Timer"
      footer={null}
      onClose={t.onClose}
    >
      <div className="td-hp">
        <HistoryCard {...t}>
          {/* IT-0055: three boxes only (no Idle); durations as "3h 34m" */}
          <div className="td-hp__kpis">
            <div className="tone-brand">
              <span className="td-badge td-badge--sm">
                <Icon name="Route" size={13} />
              </span>
              <small>{T('history.distanceCovered')}</small>
              <b>{km(km1(n.distanceKm))}</b>
            </div>
            <div className="tone-blue">
              <span className="td-badge td-badge--sm">
                <Icon name="Clock" size={13} />
              </span>
              <small>{T('history.duration')}</small>
              <b>{hpDur(n.runningMin)}</b>
            </div>
            <div className="tone-orange">
              <span className="td-badge td-badge--sm">
                <Icon name="Gauge" size={13} />
              </span>
              <small>{T('history.maxSpeed')}</small>
              <b>{kmh(n.maxSpeed)}</b>
            </div>
          </div>
          {/* A day without trips has no first / last trip (it used to throw and blank the page). */}
          {r && i ? (
            <SegmentEnds
              tone="brand"
              start={clock(r.start)}
              end={i.ongoing ? T('history.now') : clock(i.end)}
              from={latLngText(r.points[0].at)}
              to={latLngText(i.points[i.points.length - 1].at)}
            />
          ) : (
            <SegmentEnds tone="brand" start="—" end="—" from={T('history.noTripsOnDay')} to="—" />
          )}
        </HistoryCard>
        <div className="td-hp__list">
          {timeline(day, t.profile).map((s?: any) => {
            const a = SEGMENT_KINDS[s.kind];
            return (
              <section key={s.id} className={`td-hp__card td-hp__span tone-${a.tone}`}>
                <header className="td-hp__ribbon">
                  <strong>{a.label}</strong>
                  <span>
                    {T('history.durationLine')}
                    {hpDur((s.end - s.start) / 6e4)}
                  </span>
                </header>
                {s.distanceKm != null && (
                  <div className="td-hp__dist">
                    <span className="td-badge td-badge--sm">
                      <Icon name="Route" size={13} />
                    </span>
                    <small>{T('history.distanceCovered')}</small>
                    <b>{km(km1(s.distanceKm))}</b>
                  </div>
                )}
                <SegmentEnds
                  tone={a.tone}
                  start={clock(s.start)}
                  end={clock(s.end)}
                  from={latLngText(s.from)}
                  to={latLngText(s.to)}
                />
              </section>
            );
          })}
        </div>
      </div>
    </SidePanel>
  );
}

/**
 * IT-0055: one alert card: coloured icon tile and title by alert type, the operator row, no speed
 * line, no severity pill, the time in a gradient tab in the bottom-right corner. Exported for
 * Centralized Tracking's Alerts drawer (same card, Central's own demo alerts).
 */
export function HistoryAlertCard({ alert: c, operator, clock = formatClock }: any) {
  const f = alertType(c.type),
    hp = HP_ALERT[String(f.label).trim().toLowerCase()];
  return (
    <article className={`td-hp__card td-hp__alert tone-${f.tone}`} data-hp={hp}>
      <header>
        <span className="td-badge td-badge--solid">
          <Icon name={f.icon} size={16} />
        </span>
        <strong>{alertTypeText(f)}</strong>
      </header>
      <p>{alertMessage(c.message) || alertAboutText(f)}</p>
      <div className="hp-op">
        {/* 11 Dec 2026 (Heeba): a person icon for the driver (was the ID card) */}
        <Icon name="UserRound" size={15} />
        <span>{operator?.name || T('common.notAssigned')}</span>
        <b>
          <i>{T('common.id')}</i> {operator?.id || '—'}
        </b>
      </div>
      <footer>
        {c.lat != null && c.lng != null && (
          <small>
            <Icon name="MapPin" size={13} />
            <bdi>{formatLatLng(c.lat, c.lng)}</bdi>
          </small>
        )}
      </footer>
      <time dateTime={c.ts}>{clock(Date.parse(c.ts))}</time>
    </article>
  );
}

export function AlertsPanel({ assetType, from, to: n, operator, ...r }: any) {
  const i = useQuery({
      queryKey: ['tracking', 'alerts', 'asset', r.row.id, from.toISOString(), n.toISOString()],
      queryFn: () =>
        alertsApi.list({
          assetType,
          from,
          to: n,
          assetIds: [r.row.id],
          size: 200,
        }),
      staleTime: 1 / 0,
      meta: {
        liveAlert: (c?: any) => c.assetId === r.row.id && inRange(c.ts, from, n),
      },
    }),
    s = i.data?.items ?? [];
  let a: any;
  if (i.isPending) {
    a = <Loading label={T('history.loadingAlerts')} />;
  } else {
    if (i.isError) {
      a = isMissingEndpoint(i.error) ? (
        <p className="td-trk__none">{T('history.alertsUnavailable')}</p>
      ) : (
        <QueryError error={i.error} onRetry={() => i.refetch()} />
      );
    } else {
      if (s.length) {
        a = s.map((c?: any) => <HistoryAlertCard key={c.id} alert={c} operator={operator} />);
      } else {
        a = <p className="td-trk__none">{T('history.noAlerts')}</p>;
      }
    }
  }
  return (
    <SidePanel
      title={i.data ? T('history.alertsTitleN', { n: i.data.total ?? s.length }) : T('history.alertsTitle')}
      subtitle={T('history.alertsSub')}
      icon="Bell"
      footer={null}
      onClose={r.onClose}
    >
      <div className="td-hp">
        <HistoryCard {...r} />
        <div className="td-hp__list">{a}</div>
      </div>
    </SidePanel>
  );
}

export const DEFAULT_STOP_LIMIT = 0;

export const DEFAULT_FILTER: any = {
  window: null,
  stopLimit: DEFAULT_STOP_LIMIT,
  statuses: [...ALL_STATUSES],
};

export const minutesOf = (e?: any) => {
  const [t = 0, n = 0] = e.split(':').map(Number);
  return t * 60 + n;
};

export function windowRange(e?: any, t?: any) {
  const n = dayRange(e);
  if (!t) return n;
  const r = (i?: any) => new Date(Math.min(n.to.getTime(), n.from.getTime() + i * 6e4));
  return {
    from: r(minutesOf(t.from)),
    to: r(minutesOf(t.to) + 1),
  };
}

export function rangeDays({ first, last }: any, n?: any) {
  const r: any = [];
  for (let i = first; i <= last; i = addDays(i, 1)) {
    const s = i === first ? (n?.from ?? '00:00') : '00:00',
      a = i === last ? (n?.to ?? '23:59') : '23:59';
    r.push({
      day: i,
      fromTime: s,
      toTime: a,
      ...windowRange(i, {
        from: s,
        to: a,
      }),
    });
  }
  return r;
}

export const DAY_MONTHS: any = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const dayLabel = (e?: any) => {
  const [t = 1970, n = 1, r = 1] = e.split('-').map(Number);
  return dateText(t, n, r);
};

export const clockLabel = (e?: any) => {
  const [t = 0, n = 0] = e.split(':').map(Number);
  return ampm(`${String(t % 12 || 12).padStart(2, '0')}:${String(n).padStart(2, '0')} ${t < 12 ? 'AM' : 'PM'}`);
};

export const rangeChip = (e?: any, t?: any) => ({
  day: dayLabel(e.day),
  range: `${clockLabel(e.fromTime)} – ${clockLabel(e.toTime)}`,
  noData: !t,
});

export const allStatuses = (e?: any) => ALL_STATUSES.every((t?: any) => e.includes(t));

export function stepStatus(e?: any, t?: any, n?: any) {
  const r = Math.max(e.speed, t.speed);
  return r >= MOVING_KMH
    ? r > n
      ? 'Overspeed'
      : e.ignition === false
        ? 'Towed'
        : 'Running'
    : e.ignition === true
      ? 'Idle'
      : 'Stopped';
}

export function statusRuns(e?: any, t?: any, n?: any) {
  const r: any = [];
  let i: any = null;
  for (let s = 1; s < e.length; s++) {
    const a = e[s - 1],
      l = e[s];
    if (t.has(stepStatus(a, l, n))) {
      {
        if (!i) {
          r.push((i = [a.at]));
        }
        i.push(l.at);
      }
    } else {
      i = null;
    }
  }
  return r;
}

export const filterCount = (e?: any) =>
  (e.window ? 1 : 0) +
  (e.stopLimit !== DEFAULT_STOP_LIMIT ? 1 : 0) +
  (allStatuses(e.statuses) ? 0 : 1);

/** The current time as HH:MM. */
export const nowClock = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function filterValue({ first, last }: any, n?: any, r?: any) {
  const i = !r.window && first === last,
    // IT-0041 (bug sheet 23-11-2026, Track History #4): a period that ends today ends now (the
    // current date and time), not at 11:59 PM; `toNow` keeps it "up to now" until changed.
    toNow = !r.window && last === n;
  return {
    // IT-0041 round 4: "Last 7 days" (today and the 6 days before, up to now) is a quick choice too.
    mode:
      i && first === n
        ? 'today'
        : i && first === addDays(n, -1)
          ? 'yesterday'
          : toNow && first === addDays(n, -(MAX_HISTORY_DAYS - 1))
            ? 'last7'
            : 'custom',
    from: `${first}T${r.window?.from ?? '00:00'}`,
    to: `${last}T${r.window?.to ?? (toNow ? nowClock() : '23:59')}`,
    toNow,
    stopLimit: String(r.stopLimit),
    statuses: r.statuses,
    trip: '',
  };
}

export function parseFilter(e?: any) {
  const t = e.from.slice(0, 10),
    n = e.to.slice(0, 10) > t ? e.to.slice(0, 10) : t,
    r = e.from.slice(11, 16) || '00:00',
    i = e.to.slice(11, 16) || '23:59';
  return {
    span: {
      first: t,
      last: n,
    },
    settings: {
      window:
        r === '00:00' && (i === '23:59' || e.toNow)
          ? null
          : {
              from: r,
              to: i,
            },
      stopLimit: Number.isFinite(Number(e.stopLimit)) ? Number(e.stopLimit) : DEFAULT_STOP_LIMIT,
      statuses: e.statuses,
    },
  };
}

export const dayFilter = (e?: any) =>
  filterValue(
    {
      first: e,
      last: e,
    },
    e,
    DEFAULT_FILTER,
  );

export function Popover({ anchor, onClose, children }: any) {
  const r = usePopover({
    open: true,
    anchor,
    onClose,
    // 9 Dec 2026: a pick in a themed dropdown menu (portaled; the calendar's time lists) keeps it open
    keep: '.td-pop__menu--float',
  });
  return createPortal(
    <div ref={r.ref} className="td-hfilter-pop" style={r.style as any}>
      {children}
    </div>,
    portalRoot(),
  );
}

/**
 * IT-0041 round 5 (the developer's choice, 25 Nov 2026): 1x plays in real time (one second of the
 * trip per second) and each step doubles it; up to 128x (about 2 minutes of the trip per second,
 * the old 1x) so long trips can still be watched in a few minutes.
 * IT-0059 (the developer's request, 26 Nov 2026): every step plays faster. 1x now plays 30 seconds
 * of the trip per second, so 4x = 2 minutes and 8x = 4 minutes of the trip per second.
 * 7 Dec 2026 (dev/irfan, the developer's choice; replaces the two notes above): playback goes event by
 * event in every module (`shared/playback.ts`): 1x shows the recorded events one after another at a steady
 * pace, 2x / 4x / 8x exactly 2 / 4 / 8 times that. Speeds 1x 2x 4x 8x (as the header timeline).
 */
export const SPEEDS: any = [1, 2, 4, 8];

/** `times`: the day's event times (ms, sorted); playback steps through them (shared/playback.ts). */
export function usePlayback(e?: any, t?: any, times: readonly number[] = []) {
  const [n, r] = useState<any>(e),
    [i, s] = useState<any>(false),
    [a, l] = useState<any>(SPEEDS[0]),
    c = useRef<any>(e),
    ev = useRef<readonly number[]>(times),
    f = (p?: any) => {
      c.current = p;
      r(p);
    };
  ev.current = times;
  useEffect(() => {
    c.current = e;
    r(e);
    s(false);
  }, [e, t]);
  useEffect(() => {
    if (!i) return;
    let p = performance.now(),
      h = 0;
    const A = (v?: any) => {
      // Event by event: `rate` × EVENTS_PER_SECOND events per second (shared/playback.ts).
      // P-0081 (the Track History crash): the first frame's time can be earlier than the moment Play was pressed, so
      // the step could be negative and the playback time NaN ("Invalid time value" when the clock was drawn). The
      // step is never negative and the time always stays inside the window.
      const nx = stepEvents(ev.current, c.current, Math.max(0, (v - p) / 1e3), a);
      const y = Number.isNaN(nx) ? c.current : Math.max(e, Math.min(t, nx));
      p = v;
      c.current = y;
      r(y);
      if (y >= t) {
        s(false);
      } else {
        h = requestAnimationFrame(A);
      }
    };
    h = requestAnimationFrame(A);
    return () => cancelAnimationFrame(h);
  }, [i, a, t]);
  return {
    t: n,
    playing: i,
    rate: a,
    setRate: l,
    seek: (p?: any) => f(Math.min(t, Math.max(e, p))),
    restart: () => {
      f(e);
      s(false);
    },
    toggle: () => {
      if (!i && c.current >= t) {
        f(e);
      }
      s((p?: any) => !p);
    },
    play: () => {
      if (c.current >= t) {
        f(e);
      }
      s(true);
    },
  };
}

export const pinText = (e?: any) => formatLatLng(e[0], e[1]);

export function EndPin() {
  return (
    <svg className="td-endpin__svg" viewBox="0 0 24 30" width="28" height="35" aria-hidden="true">
      <path d="M12 29s9-9.2 9-16A9 9 0 0 0 3 13c0 6.8 9 16 9 16Z" />
      <circle cx="12" cy="12.5" r="4.6" fill="#fff" />
      <circle className="td-endpin__dot" cx="12" cy="12.5" r="2.2" />
    </svg>
  );
}

/**
 * IT-0041 (bug sheet 23-11-2026, Track History #7/#8): the vehicle's state at the playback moment,
 * in the live map's words and colours. Moving: Overspeed, Towed (ignition off) or Running; parked:
 * Idle (ignition on) or Stopped. (The page's pointStatus knew only running / overspeed / stopped,
 * so an idling vehicle showed as Stopped and a towed one as Running.)
 * IT-0041 round 5: below walking pace (MOVING_KMH, the live map's limit) a trip point counts as
 * parked too, e.g. the first point of a trip at 0 km/h, where the icon was green "Running" while the
 * speedometer showed 0. The map icon, speedometer and time badge all take this status.
 */
export const playbackStatus = (pos?: any, ignition?: any, limit?: any) =>
  pos.moving && pos.speed >= MOVING_KMH
    ? pos.speed > limit
      ? 'overspeed'
      : ignition === false
        ? 'towed'
        : 'running'
    : ignition === true
      ? 'idle'
      : 'stopped';

export const PLAYBACK_WORD: any = Object.defineProperties(
  {},
  Object.fromEntries(
    ['running', 'overspeed', 'towed', 'idle', 'stopped'].map((k) => [
      k,
      { get: () => T('gauge.' + k), enumerable: true },
    ]),
  ),
);

/** IT-0041 (Track History #5): a trip driven mostly with the ignition off was towed. */
export const isTowedTrip = (trip?: any) =>
  trip.points.filter((p?: any) => p.ignition === false).length > trip.points.length / 2;

export function TrackHistory({
  row,
  profile = VEHICLE_PROFILE,
  initialDate,
  assetType = ((p?: any) => row.asset?.assetType)(),
  image,
  marker,
  info,
  head,
  operators,
  operatorLog,
  initialPanel = null,
  vehicleStep,
  onRange,
}: any) {
  var vl: any;
  // Fuel (8 Dec 2026): the vehicle's demo fuel (route fuel pins, info card Fuel figure, Fuel Monitoring panel).
  const fuelNow = useVehicleFuel(row.id);
  // only for companies with Fuel Monitoring (N005)
  const fuelOn = useTrackFuelOn();
  const [fuelOpen, setFuelOpen] = useState(true);
  const h = dayKey(new Date()),
    [A, v] = useState<any>(() => {
      const ve = initialDate && initialDate <= h ? initialDate : h;
      return {
        first: ve,
        last: ve,
      };
    }),
    [y, g] = useState<any>(null),
    [E, b] = useState<any>(false),
    [w, x] = useState<any>(initialPanel),
    [S, W] = useState<any>(DEFAULT_FILTER),
    [O, C] = useState<any>([]),
    [k, z] = useState<any>(false),
    // 11 Dec 2026: a History Filter was submitted: the side panels list its range as their date choice
    [hfOn, setHfOn] = useState<any>(false),
    B = useRef<any>(null),
    J = useCan(ALERT_VIEW_PERMISSION) && !!assetType,
    G = useMemo<any>(
      () =>
        rangeDays(A, S.window).map((ve?: any) =>
          ve.day === h
            ? {
                ...ve,
                to: new Date(
                  Math.max(ve.from.getTime() + 1, Math.min(ve.to.getTime(), Date.now())),
                ),
              }
            : ve,
        ),
      [A, S.window],
    ),
    $ = useHistoryDays(row.id, G),
    Z = useMemo<any>(
      () =>
        G.map((ve?: any, nt?: any) => {
          const vi = $.data[nt];
          return vi
            ? analyzeTrack(vi.points, {
                rangeEnd: ve.to.getTime(),
                profile,
              })
            : null;
        }),
      [G, $.data, profile],
    ),
    Q = G[0].from,
    P = G[G.length - 1].to,
    H = useQuery({
      queryKey: ['tracking', 'operator-log', row.id, Q.toISOString(), P.toISOString()],
      queryFn: () => operatorLog(row.id, Q, P),
      enabled: !!(operatorLog && marker),
      staleTime: 6e4,
    }),
    Y = useMemo<any>(
      () =>
        [
          ...new Set<any>([...(operators ?? []), ...(H.data ?? []).map((ve?: any) => ve.operator)]),
        ].sort((ve?: any, nt?: any) => ve.localeCompare(nt)),
      [operators, H.data],
    ),
    te = useMemo<any>(
      () => (O.length && H.data ? H.data.filter((ve?: any) => O.includes(ve.operator)) : null),
      [O, H.data],
    ),
    j = useCallback(
      (ve?: any, nt?: any) => !te || te.some((vi?: any) => vi.from < nt && (vi.to ?? 1 / 0) > ve),
      [te],
    ),
    fe = useMemo<any>(
      () => Z.map((ve?: any) => (ve ? ve.trips.filter((nt?: any) => j(nt.start, nt.end)) : [])),
      [Z, j],
    ),
    Ee = G.length > 1,
    Ge = fe.map((ve?: any) => ve.length > 0),
    ze = Math.min(G.length - 1, y ?? Math.max(0, Ge.indexOf(true))),
    se = Z[ze] ?? null,
    R = G[ze].day,
    ue = G[ze],
    Ce = !!((vl = $.data[ze]) != null && vl.truncated),
    bt = (ve?: any) => {
      if (ve && ve <= h) {
        {
          v({
            first: ve,
            last: ve,
          });
          g(null);
          W((nt?: any) => ({
            ...nt,
            window: null,
          }));
        }
      }
    },
    q = (ve?: any) => {
      // P-0108: every Submit loads the history again (even with nothing changed), newest request wins, and the
      // playback goes back to the start of the new window
      $.reload();
      F.restart();
      const nt = parseFilter(ve);
      if (nt.span.first <= h) {
        v({
          first: nt.span.first,
          last: nt.span.last <= h ? nt.span.last : h,
        });
      }
      g(null);
      W(nt.settings);
      setHfOn(true);
      C(ve.operators ?? []);
      z(false);
    },
    De = (ve?: any) => {
      if (Ge[ve]) {
        g(ve);
      }
    },
    Ue = (ve?: any) => {
      if (Ge[ve]) {
        {
          g(ve);
          b(true);
        }
      }
    },
    lt = useMemo<any>(() => fe[ze] ?? [], [fe, ze]),
    // IT-0061 (the developer's request, 26 Nov 2026): playback starts at the day's first history
    // event, not at the start of trip 1, so parked time before the first trip plays too. With an
    // operator filter it still starts at that operator's first trip.
    // P-0107: a day with records but no trip (no operator filter) still plays, from its first to its last record.
    recOnly = !te && !lt.length && (se?.points?.length ?? 0) > 0,
    _t = (() => {
      const first = !te ? se?.points?.[0]?.t : null;
      const tripStart = lt[0]?.start;
      if (tripStart == null) return recOnly && first != null ? first : 0;
      return first != null && first < tripStart ? first : tripStart;
    })(),
    // P-0107: the window ends at the day's last record (in the period, so the History Filter's Custom From / To still
    // trims it), not at the last trip's end: parked / idling time after the last trip plays as Stopped / Idle. With an
    // operator filter it still ends at that operator's last trip.
    Qe = (() => {
      const tripEnd = lt[lt.length - 1]?.end ?? 0;
      if (te) return tripEnd;
      const pts = se?.points ?? [];
      const lastRec = pts.length ? pts[pts.length - 1].t : 0;
      return Math.max(tripEnd, lastRec);
    })(),
    // The day's recorded events: playback steps through them (shared/playback.ts).
    evTimes = useMemo<number[]>(() => (se?.points ?? []).map((p?: any) => p.t), [se]),
    F = usePlayback(_t, Qe, evTimes);
  // The history's date range, for the user activity log (bug sheet Report #11, 15 Dec 2026).
  useEffect(() => {
    onRange?.(A.first, A.last);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [A.first, A.last]);
  useEffect(() => {
    if (E) {
      {
        if (Qe > _t) {
          F.play();
        }
        b(false);
      }
    }
  }, [E, _t, Qe]);
  const _ = allStatuses(S.statuses),
    oe = useMemo<any>(() => {
      const ve = new Set<any>(S.statuses);
      return lt.flatMap((nt?: any) =>
        _
          ? [
              {
                id: nt.id,
                className: 'is-route',
                points: nt.points.map((vi?: any) => vi.at),
              },
            ]
          : statusRuns(nt.points, ve, profile.overspeedKmh).map((vi?: any, xf?: any) => ({
              id: `${nt.id}:${xf}`,
              className: 'is-route',
              points: vi,
            })),
      );
    }, [lt, S.statuses, _, profile.overspeedKmh]),
    Ae = useMemo<any>(() => lt.flatMap((ve?: any) => ve.points.map((nt?: any) => nt.at)), [lt]),
    ye = () => z((ve?: any) => !ve),
    re = k && (
      <Popover anchor={B} onClose={() => z(false)}>
        <HistoryFilter
          value={{
            ...filterValue(A, h, S),
            operators: O,
          }}
          today={h}
          maxDays={MAX_HISTORY_DAYS}
          defaultValue={{
            ...dayFilter(h),
            operators: [],
          }}
          showTrips={false}
          operators={marker ? Y : undefined}
          onApply={q}
          onDismiss={() => z(false)}
        />
      </Popover>
    ),
    ce = (
      <span ref={B} className="td-trk__filteraction">
        <button type="button" className="td-btn td-btn--ghost" aria-pressed={k} onClick={ye}>
          <Icon name="Funnel" size={14} />
          {T('history.filterBtn')}
        </button>
      </span>
    ),
    we = se?.summary,
    // The History Filter's Stop limit: only stops at least that long are counted and pinned (bug sheet 4 Dec 2026,
    // #16: the Stops count ignored it).
    be = se ? se.stops.filter((ve?: any) => j(ve.start, ve.end) && ve.durationMin >= S.stopLimit) : [],
    Pe = [
      {
        label: 'Distance',
        value: we
          ? // one decimal, as the Dashboard and Fuel Details (bug sheet row 4): "0.4 km", "12.0 km"
            km(km1(te ? lt.reduce((ve?: any, nt?: any) => ve + nt.distanceKm, 0) : we.distanceKm))
          : '—',
      },
      // 11 Dec 2026 (Heeba): Idle / Stop / Overspeed counts always show (the History Filter only decides the pins)
      {
        label: 'Idle',
        value: se
          ? se.segments.filter((ve?: any) => ve.status === 'idle' && j(ve.start, ve.end)).length
          : '—',
      },
      {
        label: 'Stops',
        value: se ? be.length : '—',
      },
      // 11 Dec 2026 (Heeba): overspeed count (each stretch above the vehicle's limit counts once)
      {
        label: 'Overspeed',
        value: se
          ? lt.reduce(
              (n?: any, tr?: any) =>
                n +
                tr.points.filter(
                  (pt?: any, i?: any) =>
                    pt.speed > profile.overspeedKmh && !(tr.points[i - 1]?.speed > profile.overspeedKmh),
                ).length,
              0,
            )
          : '—',
      },
      // 10 Dec 2026 (Heeba): no Max speed chip on the map
    ],
    // IT-0055: the header timeline (Tracking with header controls) drives the playback.
    // IT-0055 (2 Dec 2026): switching vehicle keeps the open panel and the shown day.
    step = vehicleStep && {
      prev: vehicleStep.prev,
      next: vehicleStep.next,
      go: (dir?: any) => vehicleStep.go(dir, { panel: w, date: R }),
    },
    tlReady = !$.isPending && !$.isError && !!se && (lt.length > 0 || recOnly) && Qe > _t,
    tlEl = head?.bare && (
      <HistoryTimeline
        playing={F.playing}
        t={tlReady ? F.t : 0}
        start={tlReady ? _t : 0}
        end={tlReady ? Qe : 0}
        rate={F.rate}
        now={tlReady ? formatClock(F.t) : '—'}
        endText={tlReady ? formatClock(Qe) : '—'}
        onToggle={F.toggle}
        onRestart={F.restart}
        onSeek={F.seek}
        onRate={F.setRate}
      />
    ),
    ge = (ve?: any, nt?: any) => (
      <div className={`td-trk td-trk--history ${head?.bare ? "is-bare" : ""}`}>
        {tlEl}
        {head ? (
          <>
            {!head.bare && <MapHeader asset={head} />}
            <div className="td-trk__card">{ve}</div>
          </>
        ) : (
          ve
        )}
        {nt}
      </div>
    );
  if ($.isPending)
    return ge(<Loading label={T(Ee ? 'history.loadingDays' : 'history.loadingDay')} />);
  if ($.isError)
    return ge(
      <>
        <QueryError error={$.error} onRetry={() => $.refetch()} />
        <div className="td-trk__filterline">{ce}</div>
        {re}
      </>,
    );
  if (!se || (!lt.length && !recOnly)) {
    const ve = !!te && Z.some((nt?: any) => nt?.trips.length);
    return ge(
      <>
        <EmptyState
          icon="Route"
          lead={
            // IT-0055 (2 Dec 2026): the vehicle and its arrows stay on the "No trips" screen
            step && (
              <div className="td-hp__asset hp-ebar">
                <VehicleStepButton step={step} dir={-1} />
                <span className="td-hp__who" title={row.name}>
                  <strong>{row.name}</strong>
                  {/* P-0079: the plate (row name) bold, the operator's Tag ID as second text */}
                  {marker?.tag && <b className="hp-plate">{marker.tag}</b>}
                </span>
                <VehicleStepButton step={step} dir={1} />
              </div>
            )
          }
          title={
            T(ve ? 'history.noTripsOperators' : Ee ? 'history.noTripsDays' : 'history.noTripsDay')
          }
          text={
            ve
              ? Ee
                ? T('history.opsRange', { ops: O.join(', '), name: row.name, from: formatLongDay(A.first), to: formatLongDay(A.last) })
                : T('history.opsDay', { ops: O.join(', '), name: row.name, day: formatLongDay(R) })
              : Ee
                ? T('history.rangeText', { name: row.name, from: formatLongDay(A.first), to: formatLongDay(A.last) })
                : T('history.dayText', { name: row.name, day: formatLongDay(R) })
          }
        >
          {ce}
        </EmptyState>
        {re}
      </>,
    );
  }
  const Ne = se.summary,
    xe = positionAt(se, F.t),
    ign = ignitionAt(se, F.t),
    st = playbackStatus(xe, ign, profile.overspeedKmh),
    // IT-0060: the operator signed in to the vehicle at the playback time (from the operator log;
    // nobody signed in = Not Assigned), and the odometer at that time.
    opAt = H.data
      ? H.data.find((ve?: any) => ve.from <= F.t && (ve.to ?? 1 / 0) > F.t)?.operator
      : undefined,
    odoAt = odometerAt(se, F.t),
    bn = pathUntil(lt, F.t, xe.at),
    // Fuel (the fuel design): the 12 h fuel series is laid over the playback window, from its start.
    fuelPct = Qe > _t ? Math.min(1, Math.max(0, (F.t - _t) / (Qe - _t))) : 0,
    fuelStart = (() => {
      const z = zonedParts(_t);
      return z.h + z.mi / 60;
    })(),
    // The playback window in clock hours: the fuel chart, route pins and info card read the hourly series
    // at the playback's clock time and show each fuel event at its own start time (fuel bug sheet row 10).
    fuelWin = { start: fuelStart, span: Qe > _t ? (Qe - _t) / 36e5 : 12 },
    lo = lt[0],
    Er = lt[lt.length - 1],
    la = row.status.tone,
    Al = [
      {
        id: 'start',
        at: lo ? lo.points[0].at : se.points[0].at,
        className: 'td-marker--sm tone-green',
        children: (
          <>
            <Icon name="Flag" size={11} />
            <span className="td-marker__tip">
              <strong>{T('history.start', { t: formatClock(lo ? lo.start : se.points[0].t) })}</strong>
              {pinText(lo ? lo.points[0].at : se.points[0].at)}
            </span>
          </>
        ),
      },
      // IT-0041 (bug sheet 23-11-2026, Track History #5): stop pins in the vehicle status colours:
      // red Stopped (engine off), blue Idle (engine on, the longer part decides; with only one of
      // the two picked in the History Filter, that one), teal Towed at the start of a towed trip.
      ...be.flatMap((ve?: any) => {
        const showStop = (_ || S.statuses.includes('Stopped')) && ve.durationMin > ve.idleMin,
          showIdle = (_ || S.statuses.includes('Idle')) && ve.idleMin > 0;
        if (!showStop && !showIdle) return [];
        const idle = showIdle && (!showStop || ve.idleMin >= ve.durationMin / 2);
        return [
          {
            id: ve.id,
            at: ve.at,
            className: `td-marker--sm ${idle ? 'is-idle' : 'is-stop'}`,
            children: (
              <>
                <Icon name={idle ? 'Hourglass' : 'SquareParking'} size={11} />
                <span className="td-marker__tip">
                  <strong>
                    {T(idle ? 'history.idlePin' : 'history.stopPin', {
                      d: formatMinutes(idle ? ve.idleMin : ve.durationMin),
                    })}
                    {ve.ongoing ? T('history.ongoing') : ''}
                  </strong>
                  {formatClock(ve.start)}
                  {' – '}
                  {formatClock(ve.end)}
                  {!idle && ve.idleMin > 0 ? T('history.idleExtra', { d: formatMinutes(ve.idleMin) }) : ''}
                  {' · '}
                  {pinText(ve.at)}
                </span>
              </>
            ),
          },
        ];
      }),
      ...(_ || S.statuses.includes('Towed') ? lt.filter(isTowedTrip) : []).map((tr?: any) => ({
        id: `towed-${tr.id}`,
        at: tr.points[0].at,
        className: 'td-marker--sm is-towed',
        children: (
          <>
            <Icon name="Truck" size={11} />
            <span className="td-marker__tip">
              <strong>{T('history.towedPin', { d: formatMinutes(tr.durationMin) })}</strong>
              {formatClock(tr.start)}
              {' – '}
              {formatClock(tr.end)}
              {' · '}
              {km(km1(tr.distanceKm))}
            </span>
          </>
        ),
      })),
      ...(!Er || Er.ongoing
        ? []
        : [
            {
              id: 'end',
              at: Er.points[Er.points.length - 1].at,
              className: 'td-endpin',
              children: (
                <>
                  <EndPin />
                  <span className="td-marker__tip">
                    <strong>{T('history.end', { t: formatClock(Er.end) })}</strong>
                    {pinText(Er.points[Er.points.length - 1].at)}
                  </span>
                </>
              ),
            },
          ]),
      ...(fuelOn ? fuelPins(fuelNow, fuelPct, (fr: number) => positionAt(se, _t + fr * (Qe - _t)).at, fuelWin) : []),
      {
        id: 'vehicle',
        at: xe.at,
        top: true,
        className: marker
          ? `td-marker--vehicle tone-${la}`
          : `td-vpin tone-${la} ${xe.moving ? 'is-moving' : ''}`,
        children: (
          <>
            {marker ? (
              <VehicleMarker
                plate={marker.plate}
                status={st}
                speed={xe.speed}
                img={marker.img}
                plain={!!head?.bare}
              />
            ) : xe.moving ? (
              <Icon
                name="Navigation2"
                size={16}
                style={
                  {
                    transform: `rotate(${xe.heading ?? 0}deg)`,
                  } as any
                }
              />
            ) : (
              <Icon name="CarFront" size={15} />
            )}
            <span className="td-marker__tip">
              <strong>
                {row.name}
                {' · '}
                {formatClock(F.t)}
              </strong>
              {PLAYBACK_WORD[st]}
              {xe.moving ? ` · ${kmh(xe.speed)}` : ''}
              {fuelOn && <FuelBadge f={fuelNow} />}
            </span>
          </>
        ),
      },
    ];
  return ge(
    <>
      {Ce && (
        <p className="gp-note tone-amber">
          <Icon name="TriangleAlert" size={15} />
          <span>{T('history.truncated')}</span>
        </p>
      )}
      {!head && (
        <Kpis
          items={[
            {
              label: T('history.kpi.distance'),
              value: km(km1(Ne.distanceKm)),
              icon: 'Milestone',
              tone: 'blue',
            },
            {
              label: T('history.kpi.trips'),
              value: Ne.trips,
              icon: 'Route',
              tone: 'purple',
            },
            {
              label: T('history.kpi.running'),
              value: formatMinutes(Ne.runningMin),
              icon: 'Play',
              tone: 'green',
            },
            {
              label: T('history.kpi.idle'),
              value: formatMinutes(Ne.idleMin),
              icon: 'Clock',
              tone: 'blue',
            },
            {
              label: T('history.kpi.stopped'),
              value: formatMinutes(Ne.stopMin),
              icon: 'Square',
              tone: 'red',
            },
            {
              label: T('history.kpi.maxSpeed'),
              value: kmh(Ne.maxSpeed),
              icon: 'Gauge',
              tone: 'orange',
            },
            {
              label: T('history.kpi.avgSpeed'),
              value: kmh(Ne.avgSpeed),
              icon: 'Activity',
              tone: 'teal',
            },
            {
              label: T('history.kpi.overspeed'),
              value: Ne.overspeed,
              icon: 'TriangleAlert',
              tone: Ne.overspeed ? 'red' : 'gray',
            },
          ]}
        />
      )}
      <div className="td-trk__main">
        <TrackMap
          className="td-tmap td-hmap"
          edge
          fitKey={`${row.id}:${R}`}
          fit={Ae}
          maxFitZoom={16}
          lines={oe}
          progress={bn}
          pins={Al}
          share={
            marker && !F.playing
              ? historyShare(marker.plate, xe.at, dayKey(new Date(F.t)), F.t)
              : null
          }
          overlay={
            <>
              <MapControlRow
                className="td-maptools"
                style={SHARE_POS_RIGHT as any}
                hidePlayback={!!head?.bare}
                playing={F.playing}
                onTogglePlay={F.toggle}
                onStop={F.restart}
                speed={F.rate}
                onSpeed={() => F.setRate(SPEEDS[(SPEEDS.indexOf(F.rate) + 1) % SPEEDS.length])}
                distanceOn={w === 'distance'}
                onDistance={() => x((ve?: any) => (ve === 'distance' ? null : 'distance'))}
                alertsOn={w === 'alerts'}
                onAlerts={
                  J ? () => x((ve?: any) => (ve === 'alerts' ? null : 'alerts')) : undefined
                }
                besideAlerts={
                  fuelOn && marker && !fuelOpen ? (
                    <PlaybackFuelButton f={fuelNow} progress={fuelPct} win={fuelWin} onOpen={() => setFuelOpen(true)} />
                  ) : null
                }
                filterButton={
                  <span
                    ref={B}
                    style={
                      {
                        display: 'block',
                      } as any
                    }
                  >
                    <FilterButton
                      size={32}
                      title={T('history.filterBtn')}
                      open={k}
                      count={filterCount(S) + (O.length ? 1 : 0)}
                      onClick={ye}
                    />
                  </span>
                }
              />
              {re}
              {head && !head.bare && <MapStats stats={Pe} />}
              {head?.bare && <MapChips stats={Pe} />}
              {fuelOn && marker && (
                <PlaybackFuelPanel
                  f={fuelNow}
                  plate={marker.plate}
                  progress={fuelPct}
                  startHour={fuelStart}
                  spanHours={fuelWin.span}
                  clock
                  open={fuelOpen}
                  setOpen={setFuelOpen}
                />
              )}
              <LivePanel
                tone={xe.speed > profile.overspeedKmh ? 'red' : xe.moving ? 'green' : 'gray'}
                speed={xe.speed}
                limit={profile.overspeedKmh}
                status={st}
                panel={
                  marker && {
                    plate: marker.plate,
                    img: marker.img,
                    model: info?.model,
                    operator: H.data ? (opAt ?? T('common.notAssigned')) : info?.operator,
                    operatorId: H.data
                      ? opAt && opAt === info?.operator
                        ? info?.operatorId
                        : undefined
                      : info?.operatorId,
                    mode: 'history',
                    date: F.t,
                    status: st,
                    speed: xe.speed,
                    ignition: ign ?? undefined,
                    // IT-0041 (Track History #3): the vehicle's latest odometer, as in Live Track;
                    // IT-0060: the odometer at the playback time when the history has readings.
                    odometerKm: odoAt ?? info?.odometerKm,
                    ...timesUntil(se, F.t),
                    noVehicle: !!head,
                    location: xe.at,
                    fuel: fuelOn ? fuelTile(fuelNow, fuelPct, fuelWin) : undefined,
                    fuelSensor: fuelOn ? fuelSensor(fuelNow) : undefined,
                    ...(Ee
                      ? {
                          historyDates: G.map((ve?: any, nt?: any) =>
                            rangeChip(ve, Ge[nt] ?? false),
                          ),
                          activeDateIndex: ze,
                          onSelectDate: De,
                          onPlayDate: Ue,
                        }
                      : {}),
                  }
                }
              >
                <div className="td-trk__state">
                  <strong>{formatClock(F.t)}</strong>
                  <small>
                    {xe.trip ? T('history.trip', { n: xe.trip.index }) : xe.stop ? PLAYBACK_WORD[st] : '—'}
                  </small>
                  <small>
                    <Icon name="Milestone" size={12} />
                    {km(km1(Ne.distanceKm))}
                    {' · '}
                    {T(Ne.trips === 1 ? 'history.tripN' : 'history.tripsN', { n: Ne.trips })}
                  </small>
                </div>
              </LivePanel>
            </>
          }
        />
        {!head && (
          <div className="td-play">
            <span className="td-play__time">{formatClock(F.t)}</span>
            <input
              className="td-play__bar"
              type="range"
              min={_t}
              max={Qe}
              step={15e3}
              value={F.t}
              aria-label={T('history.position')}
              onChange={(ve?: any) => F.seek(Number(ve.target.value))}
              style={
                identity({
                  '--pct': `${Qe > _t ? ((F.t - _t) / (Qe - _t)) * 100 : 0}%`,
                }) as any
              }
            />
            <span className="td-play__time is-end">{formatClock(Qe)}</span>
          </div>
        )}
      </div>
    </>,
    <>
      {w === 'distance' && (
        <DaySummaryPanel
          day={se}
          row={row}
          plate={marker?.plate}
          tag={marker?.tag}
          profile={profile}
          image={image}
          date={R}
          today={h}
          onDate={bt}
          dates={hfOn ? G.map((g0: any) => g0.day) : undefined}
          onPickDate={(d: string) => g(G.findIndex((g0: any) => g0.day === d))}
          step={step}
          onClose={() => x(null)}
        />
      )}
      {w === 'alerts' && assetType && (
        <AlertsPanel
          assetType={assetType}
          from={ue.from}
          to={ue.to}
          row={row}
          plate={marker?.plate}
          tag={marker?.tag}
          // IT-0055: the operator at the playback time, as on the info card
          operator={{
            name: (H.data ? opAt : info?.operator) || T('common.notAssigned'),
            id:
              (H.data ? (opAt && opAt === info?.operator ? info?.operatorId : undefined) : info?.operatorId) ||
              '—',
          }}
          profile={profile}
          image={image}
          date={R}
          today={h}
          onDate={bt}
          dates={hfOn ? G.map((g0: any) => g0.day) : undefined}
          onPickDate={(d: string) => g(G.findIndex((g0: any) => g0.day === d))}
          step={step}
          onClose={() => x(null)}
        />
      )}
    </>,
  );
}

/**
 * P-0081: if something unexpected still fails in Track History, only the history area shows the error with Retry
 * (a fresh history view); the rest of the application keeps working.
 */
export class HistoryBoundary extends React.Component<
  { children?: React.ReactNode },
  { error: Error | null; n: number }
> {
  state = { error: null as Error | null, n: 0 };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error('Track History failed', error);
  }
  render() {
    if (this.state.error)
      return (
        <div className="td-trk td-trk--history">
          <div className="td-trk__card">
            <QueryError
              error={this.state.error}
              onRetry={() => this.setState((s) => ({ error: null, n: s.n + 1 }))}
            />
          </div>
        </div>
      );
    return <React.Fragment key={this.state.n}>{this.props.children}</React.Fragment>;
  }
}
