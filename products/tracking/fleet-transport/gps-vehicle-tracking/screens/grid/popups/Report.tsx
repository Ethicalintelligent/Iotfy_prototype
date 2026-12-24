// IT-0055. Vehicle Report popup (prototype openReport): no open filters; a green Filters button at the
// right end of the report heading (a small bar with summary chips while no report is drawn) opens the
// "Report Filters" drawer from the right inside the popup body (Vehicle | Report type: searchable
// dropdown of the 23 reports with icons | Date range: quick ranges, then one field with a calendar
// popover, 7-day limit; the audit note; Reset | Generate report). Esc closes the calendar, then the
// type menu, then the drawer, and only then the popup. The result: report
// head, seven KPI cards, Distance per day + Time split per day, the Dashboard's Activity Timeline card
// (full width, the report's days), then the data grid. Figures are the prototype's seeded demo data
// (labelled). Each report type uses the nearest demo table kind (prototype RLIST).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { dashActivity } from './dash';
import { Dropdown } from '../../smart-track/kit';
import { DataGrid, type GridRow } from './DataGrid';
import { Frame, type PopupKind } from './Frame';
import { I, IC, addDays, clock12, fmtDay, fmtLong, hm, iso, rng, type PV } from './kit';
import './popups-report.css';
import { hmText, isArabic, pt } from './locales';
import { unitText } from '../locales';
import { intlLocale } from '@iotify/ui';
import { FilterCount } from '../../shared/FilterCount';
import { stTheme } from '../../smart-track/kit';
import { useFuelMonitoring } from '../../shared/fuelAccess';

type RKind = 'activity' | 'trips' | 'stops' | 'overspeed' | 'idle';
/** The five demo tables (columns of each kind). */
const KINDS: Record<RKind, string[]> = {
  activity: ['Date', 'Trips', 'Distance', 'Running', 'Idle', 'Stopped', 'Max speed'],
  trips: ['Date', 'Start', 'End', 'From', 'To', 'Distance', 'Duration'],
  stops: ['Date', 'Stopped at', 'Resumed at', 'Duration', 'Location'],
  overspeed: ['Date', 'Time', 'Speed', 'Limit', 'Location'],
  idle: ['Date', 'Idle from', 'Idle to', 'Duration', 'Location'],
};
/** The report type icons (prototype RI). */
const RI = {
  clip: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
  clipok: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  warn: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  xcirc: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
  siren: '<path d="M7 18v-6a5 5 0 1 1 10 0v6"/><path d="M5 21a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1z"/><path d="M21 12h1M18.5 4.5 18 5M2 12h1M12 2v1M4.93 4.93l.71.71M12 12v6"/>',
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  bars: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M8 17v-3M13 17V9M18 17V5"/>',
  wifioff: '<path d="M12 20h.01"/><path d="M8.5 16.43a5 5 0 0 1 7 0"/><path d="M5 12.86a10 10 0 0 1 5.17-2.69"/><path d="M19 12.86a10 10 0 0 0-2-1.39"/><path d="M2 8.82a15 15 0 0 1 4.18-2.65"/><path d="M22 8.82a15 15 0 0 0-11.29-3.76"/><path d="m2 2 20 20"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  timer: '<path d="M10 2h4M12 14l3-3"/><circle cx="12" cy="14" r="8"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  hex: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
  way: '<circle cx="12" cy="4.5" r="2.5"/><path d="m10.2 6.3-3.9 3.9"/><circle cx="4.5" cy="12" r="2.5"/><path d="M7 12h10"/><circle cx="19.5" cy="12" r="2.5"/><path d="m13.8 17.7 3.9-3.9"/><circle cx="12" cy="19.5" r="2.5"/>',
  idcard: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h4M14 14h4"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  pie: '<path d="M21 12c.55 0 1.01-.45.95-1a10 10 0 0 0-8.95-8.95c-.55-.06-1 .4-1 .95v8a1 1 0 0 0 1 1z"/><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/>',
  fuel: '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2 2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/>',
  temp: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
};
/** A report name as a heading (Title Case); the lists show it in sentence case. */
const titleCase = (t: string) =>
  t.replace(/\b([a-z])([a-z]*)/g, (w, c: string, r: string, i: number) =>
    i && /^(a|an|the|and|or|of|for|to|in|on|by|with|at|per)$/.test(w) ? w : c.toUpperCase() + r);
/** The 23 report types in the prototype's order (RLIST): id, name, demo table kind, icon. */
const RLIST: [string, string, RKind, string][] = [
  ['activity', 'Activity summary', 'activity', IC.activity],
  ['executive', 'Executive summary report', 'activity', RI.clip],
  ['status', 'Status summary report', 'activity', RI.clip],
  ['ovsdur', 'Overspeed duration report', 'overspeed', RI.warn],
  ['speed', 'Speed report', 'overspeed', RI.gauge],
  ['stop', 'Stop report', 'stops', RI.xcirc],
  ['alert', 'Alert report', 'stops', RI.siren],
  ['movement', 'Vehicle movement report', 'trips', RI.route],
  ['actcons', 'Vehicle activity consolidate report', 'activity', RI.bars],
  ['notrans', 'No transmission report', 'stops', RI.wifioff],
  ['idlev', 'Idle violation report', 'idle', RI.pause],
  ['fleet', 'Fleet summary report', 'activity', RI.grid],
  ['cons', 'Consolidate summary report', 'activity', RI.clipok],
  ['engine', 'Engine hours summary report', 'activity', RI.timer],
  ['driver', 'Driver behaviour report', 'overspeed', RI.shield],
  ['fence', 'Fence report', 'stops', RI.hex],
  ['daily', 'Daily movement report', 'activity', RI.cal],
  ['trips', 'Trip report', 'trips', RI.way],
  ['operator', 'Operator report', 'trips', RI.idcard],
  ['alertmail', 'Alert mail report', 'stops', RI.mail],
  ['util', 'Utilization report', 'activity', RI.pie],
  ['fuel', 'Fuel report', 'activity', RI.fuel],
  ['tempr', 'Temperature report', 'activity', RI.temp],
];
const RTYPES: Record<string, { n: string; k: RKind; ic: string }> = Object.fromEntries(
  RLIST.map(([id, n, k, ic]) => [id, { n, k, ic }]),
);
/** A report type's name in the language shown (the ids and English names stay as they are). */
const rName = (id: string) => pt('report.type.' + id, { defaultValue: RTYPES[id]?.n ?? id });
/** The report name as a heading: Title Case in English, the name as it is in Arabic. */
const rHead = (id: string) => (isArabic() ? rName(id) : titleCase(RTYPES[id]!.n));
/** A column heading (stored English) shown in the language in use. */
const colText = (c: string) => pt('report.col.' + c, { defaultValue: c });
/** Durations and figures with units in the language shown. */
const hmR = (m: number) => hmText(hm(m));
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
const PRESETS: [string, string][] = [
  ['today', 'Today'],
  ['yest', 'Yesterday'],
  ['l7', 'Last 7 days'],
  ['tw', 'This week'],
  ['lw', 'Last week'],
  ['custom', 'Custom'],
];
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const CHECK = '<path d="M20 6 9 17l-5-5"/>';
const FUNNEL = '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>';
const fd = fmtDay;
const hmShort = (m: number) => {
  m = Math.round(m);
  const h = Math.floor(m / 60);
  const u: [string, string] = isArabic() ? ['س', 'د'] : ['h', 'm'];
  return (h ? h + u[0] + ' ' : '') + (m % 60) + u[1];
};
const dayOnly = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

interface Day {
  d: Date;
  km: number;
  run: number;
  idle: number;
  stop: number;
  trips: number;
  max: number;
}
interface Result {
  v: PV;
  type: string;
  from: Date;
  to: Date;
  body: ReactNode;
  grid: { cols: string[]; rows: GridRow[] };
}

/* Distance per day + Time split per day (prototype rcCharts): Dashboard card look, the report's own day figures */
function rcNice(mx: number) {
  mx = Math.max(mx, 1);
  const p = Math.pow(10, Math.floor(Math.log10(mx / 4)));
  const st = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 10].map((k) => k * p).filter((k) => k * 4 >= mx)[0] ?? 10 * p;
  return { max: st * 4, step: st };
}
const rcFmt = (n: number) => (n === 0 ? '0' : (Math.round(n * 10) / 10).toString());
type Series = [string, (x: Day) => number, string];
function RcPlot({ days, series, unit }: { days: Day[]; series: Series[]; unit: string }) {
  const mx = Math.max(...days.map((x) => Math.max(...series.map((s) => s[1](x)))));
  const ax = rcNice(mx);
  return (
    <div className="rc-plot">
      <div className="rc-grid">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="rc-gl" style={{ bottom: i * 25 + '%' }}>
            <span>{rcFmt(ax.step * i)}</span>
          </div>
        ))}
      </div>
      <div className="rc-cols">
        {days.map((x) => {
          const full = fmtDay(x.d);
          return (
            <div key={iso(x.d)} className="rc-col">
              <div className="rc-bars">
                {series.map(([cls, val, label]) => {
                  const n = val(x);
                  return (
                    <div key={cls} className="rc-bw">
                      <b>{rcFmt(n)}</b>
                      <i
                        className={'rc-' + cls}
                        style={{ height: (n / ax.max) * 100 + '%' }}
                        title={`${full} · ${label}: \u2066${rcFmt(n)} ${unit}\u2069`}
                      />
                    </div>
                  );
                })}
              </div>
              <span className="rc-day">{x.d.toLocaleDateString(isArabic() ? intlLocale() : 'en-US', { weekday: 'short' })}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
function RcCard({
  tone,
  icon,
  title,
  sub,
  legend,
  children,
}: {
  tone: string;
  icon: string;
  title: string;
  sub: string;
  legend: [string, string][];
  children: ReactNode;
}) {
  return (
    <section className="td-card rc-card">
      <header className="td-card__head">
        <span className={`td-badge td-badge--solid tone-${tone} rc-badge rc-badge--${tone}`}>
          <I d={icon} size={16} />
        </span>
        <div className="td-card__titles">
          <h2 className="td-card__title">{title}</h2>
          <p className="td-card__sub">{sub}</p>
        </div>
      </header>
      <div className="rc-body">
        {children}
        <div className="rc-legend">
          {legend.map(([c, l]) => (
            <span key={c}>
              <i className={'rc-' + c} />
              {l}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
function rcCharts(days: Day[]) {
  const h = (m: number) => Math.round(m / 6) / 10;
  return (
    <div className="st-dash pp-dash rc-wrap" data-st="" data-theme={stTheme()}>
      <div className="rc-grid2">
        <RcCard
          tone="blue"
          icon='<path d="M12 13v8M12 3v3"/><path d="M4 6a1 1 0 0 0-.7 1.7l1.3 1.3a1 1 0 0 0 .7.3H18a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1z"/>'
          title={pt('report.distPerDay')}
          sub={pt('report.distPerDaySub')}
          legend={[['dist', pt('report.distKm')]]}
        >
          <RcPlot days={days} series={[['dist', (x) => Math.round(x.km * 10) / 10, pt('report.distance')]]} unit={pt('report.unitKm')} />
        </RcCard>
        <RcCard
          tone="purple"
          icon='<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>'
          title={pt('report.timeSplit')}
          sub={pt('report.timeSplitSub')}
          legend={[
            ['run', pt('report.runH')],
            ['idle', pt('report.idleH')],
            ['stop', pt('report.stopH')],
          ]}
        >
          <RcPlot
            days={days}
            series={[
              ['run', (x) => h(x.run), pt('report.running')],
              ['idle', (x) => h(x.idle), pt('report.idle')],
              ['stop', (x) => h(x.stop), pt('report.stopped')],
            ]}
            unit={pt('report.unitH')}
          />
        </RcCard>
      </div>
    </div>
  );
}

function build(v: PV, typeId: string, from: Date, to: Date): Result {
  const type = RTYPES[typeId]!.k;
  const r = rng(v.plate + type + iso(from) + iso(to));
  const quiet = v.status === 'Yet to Transmit';
  const days: Day[] = [];
  for (let dd = from; dd <= to; dd = addDays(dd, 1)) {
    const run = quiet ? 0 : 60 + r() * 300;
    const idle = quiet ? 0 : 10 + r() * 50;
    days.push({
      d: dd,
      km: (run / 60) * (30 + r() * 15),
      run,
      idle,
      stop: 1440 - run - idle,
      trips: quiet ? 0 : 1 + Math.floor(r() * 6),
      max: quiet ? 0 : 70 + Math.floor(r() * 60),
    });
  }
  const tot = days.reduce(
    (a, x) => ({ km: a.km + x.km, run: a.run + x.run, idle: a.idle + x.idle, trips: a.trips + x.trips, max: Math.max(a.max, x.max) }),
    { km: 0, run: 0, idle: 0, trips: 0, max: 0 },
  );
  let grid: Result['grid'];
  if (type === 'activity') {
    grid = {
      cols: ['Day', 'Distance (km)', 'Trips', 'First start', 'Running', 'Idle', 'Stopped', 'Max speed (km/h)', 'Avg speed (km/h)'].map(colText),
      rows: days.map((x) => {
        const fs0 = x.trips ? 300 + Math.floor(r() * 240) : null;
        const avg = x.run ? x.km / (x.run / 60) : 0;
        const c = [
          fmtLong(x.d),
          x.km.toFixed(1),
          String(x.trips),
          fs0 == null ? '—' : clock12(fs0),
          hmShort(x.run),
          hmShort(x.idle),
          hmShort(x.stop),
          String(x.max),
          String(Math.round(avg)),
        ];
        return { c, t: c, k: [+x.d, x.km, x.trips, fs0 == null ? -1 : fs0, x.run, x.idle, x.stop, x.max, avg] };
      }),
    };
  } else {
    const rows: { c: ReactNode[]; t: string[] }[] = [];
    const n = quiet ? 0 : days.length * (type === 'overspeed' ? 1 : 2);
    for (let i = 0; i < n; i++) {
      const day = days[Math.floor(i / (n / days.length))]!.d;
      const t0 = 6 * 60 + Math.floor(r() * 660);
      const du = 8 + Math.floor(r() * 80);
      const pl = PLACES[Math.floor(r() * 10)]!;
      if (type === 'trips') {
        const t = [fmtDay(day), clock12(t0), clock12(t0 + du), pl, PLACES[Math.floor(r() * 10)]!, unitText((4 + r() * 40).toFixed(1) + ' km'), hmR(du)];
        rows.push({ c: t, t });
      } else if (type === 'overspeed') {
        const sp = 122 + Math.floor(r() * 30);
        const t = [fmtDay(day), clock12(t0), unitText(sp + ' km/h'), unitText('120 km/h'), pl];
        rows.push({ c: [t[0], t[1], <b key="s" style={{ color: 'var(--stx-fg-e0161b, #E0161B)' }}>{t[2]}</b>, t[3], t[4]], t });
      } else {
        const t = [fmtDay(day), clock12(t0), clock12(t0 + du), hmR(du), pl];
        rows.push({ c: t, t });
      }
    }
    grid = {
      cols: KINDS[type].map(colText),
      rows: rows.map((rw) => ({
        ...rw,
        k: rw.t.map((x) => {
          const num = parseFloat(x);
          return isNaN(num) || /[a-z]{3,}/i.test(x.replace(/km\/h|km/g, '')) || /[\u0600-\u06FF]{3,}/.test(x) ? x : num;
        }),
      })),
    };
  }
  const kpi = (l: string, val: string | number) => (
    <div key={l} className="pp-kpi">
      <span>{l}</span>
      <b>
        <bdi>{val}</bdi>
      </b>
    </div>
  );
  const period = fmtLong(from) + (iso(from) === iso(to) ? '' : ' – ' + fmtLong(to));
  const body = (
    <>
      <div className="pp-kpis">
        {kpi(pt('report.kpi.distance'), unitText(tot.km.toFixed(1) + ' km'))}
        {kpi(pt('report.kpi.trips'), tot.trips)}
        {kpi(pt('report.kpi.running'), hmR(tot.run))}
        {kpi(pt('report.kpi.idle'), hmR(tot.idle))}
        {kpi(pt('report.kpi.stopped'), hmR(days.reduce((a, x) => a + x.stop, 0)))}
        {kpi(pt('report.kpi.max'), unitText(tot.max + ' km/h'))}
        {kpi(pt('report.kpi.active'), days.filter((x) => x.trips > 0).length + ' / ' + days.length)}
      </div>
      {rcCharts(days)}
      <div className="st-dash pp-dash rg-tl" data-st="" data-theme={stTheme()}>
        {dashActivity(v, rng(v.plate + 'rtl' + iso(from) + iso(to)), {
          days: days.map((x) => x.d).reverse(),
          title: pt('report.tlTitle'),
          sub: pt('report.tlSub'),
          period,
        })}
      </div>
    </>
  );
  return { v, type: typeId, from, to, body, grid };
}

/** Report type: searchable dropdown with icons (opens under the field, same width; ↑↓ Enter Esc; click outside closes). */
function TypeSelect({ type, onPick }: { type: string; onPick: (k: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [act, setAct] = useState(0);
  const dd = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const inp = useRef<HTMLInputElement>(null);
  const openRef = useRef(open);
  openRef.current = open;
  // the Fuel report only for companies with Fuel Monitoring (N005)
  const fuelOn = useFuelMonitoring();
  const types = fuelOn ? RLIST : RLIST.filter((x) => x[0] !== 'fuel');
  const list = types.filter((x) => !q || rName(x[0]).toLowerCase().includes(q.toLowerCase()) || x[1].toLowerCase().includes(q.toLowerCase()));
  const a = Math.max(0, Math.min(act, list.length - 1));
  const close = () => {
    setOpen(false);
    dd.current?.focus();
  };
  const toggle = () => {
    if (open) return setOpen(false);
    setQ('');
    setAct(types.findIndex((x) => x[0] === type));
    setOpen(true);
  };
  const pick = (k: string) => {
    onPick(k);
    close();
  };
  // Esc closes only the menu: registered before the popup frame's own Esc handler (layout effect, once)
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !openRef.current) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setOpen(false);
      dd.current?.focus();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  useEffect(() => {
    if (!open) return;
    inp.current?.focus();
    menu.current?.querySelector('.pp-rlist .sel')?.scrollIntoView({ block: 'nearest' });
    const off = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !dd.current?.contains(t)) setOpen(false);
    };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [open]);
  useEffect(() => {
    if (open) menu.current?.querySelector('.pp-rlist .act')?.scrollIntoView({ block: 'nearest' });
  }, [a, open]);
  const cur = RTYPES[type]!;
  return (
    <div className="rf-typewrap">
      <div
        ref={dd}
        className={'pp-dd pp-rdd' + (open ? ' is-open' : '')}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        tabIndex={0}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.target !== dd.current) return;
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
            e.preventDefault();
            if (!open) toggle();
          }
        }}
      >
        <span className="pp-tic">
          <I d={cur.ic} size={16} />
        </span>
        <span className="pp-tsel">{rName(type)}</span>
        <span className="ch">
          <I d={IC.chev} size={15} />
        </span>
      </div>
      {open && (
        <div ref={menu} className="pp-rmenu" role="listbox">
          <label className="pp-rsearch">
            <I d={IC.search} size={16} />
            <input
              ref={inp}
              type="text"
              placeholder={pt('report.search')}
              aria-label={pt('report.searchReports')}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setAct(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  if (list.length) setAct((a + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length);
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  if (list[a]) pick(list[a][0]);
                }
              }}
            />
          </label>
          <div className="pp-rlist">
            {list.length ? (
              list.map((x, i) => (
                <button
                  key={x[0]}
                  type="button"
                  role="option"
                  aria-selected={x[0] === type}
                  className={(x[0] === type ? 'sel ' : '') + (i === a ? 'act' : '')}
                  onMouseEnter={() => setAct(i)}
                  onClick={() => pick(x[0])}
                >
                  <I d={x[3]} size={18} />
                  <span>{rName(x[0])}</span>
                  {x[0] === type && <I d={CHECK} size={16} sw={2.4} />}
                </button>
              ))
            ) : (
              <div className="pp-rnone">{pt('report.noMatch')}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Date: the calendar popover (From Date / To Date, Monday-first month, up to 7 days, Clear / Done). */
function RangeCal({
  from,
  to,
  today,
  onDone,
}: {
  from: Date;
  to: Date;
  today: Date;
  onDone: (f: Date, t: Date) => void;
}) {
  const [s, setS] = useState(() => ({ from, to, view: new Date(to.getFullYear(), to.getMonth(), 1), picks: 0 }));
  const y = s.view.getFullYear();
  const mo = s.view.getMonth();
  const lead = (new Date(y, mo, 1).getDay() + 6) % 7;
  const n = new Date(y, mo + 1, 0).getDate();
  const maxTo = s.picks === 1 ? addDays(s.from, 6) : null;
  const cells: ReactNode[] = [];
  for (let i = 0; i < lead; i++) cells.push(<span key={'e' + i} />);
  for (let dd = 1; dd <= n; dd++) {
    const dt = new Date(y, mo, dd);
    const id = iso(dt);
    const off = dt > today || (maxTo != null && (dt > maxTo || dt < addDays(s.from, -6)));
    cells.push(
      <button
        key={id}
        type="button"
        data-d={id}
        disabled={off}
        className={
          (id === iso(s.from) || id === iso(s.to) ? 'sel ' : '') + (dt > s.from && dt < s.to ? 'in ' : '') + (id === iso(today) ? 'now ' : '')
        }
        onClick={() =>
          setS((p) =>
            p.picks === 0
              ? { ...p, from: dt, to: dt, picks: 1 }
              : dt < p.from
                ? { ...p, from: dt, to: p.from, picks: 0 }
                : { ...p, to: dt, picks: 0 },
          )
        }
      >
        {dd}
      </button>,
    );
  }
  const nav = (step: number) => setS((p) => ({ ...p, view: new Date(y, mo + step, 1) }));
  return (
    <div className="hf-pop rf-cal" role="dialog" aria-label={pt('report.chooseDates')}>
      <div className="hf-row">
        <label className="on">
          <span>{pt('report.fromDate')}</span>
          <b>
            <I d={IC.cal2} size={14} />
            {fd(s.from)}
          </b>
        </label>
        <label>
          <span>{pt('report.toDate')}</span>
          <b>
            <I d={IC.cal2} size={14} />
            {fd(s.to)}
          </b>
        </label>
      </div>
      <div className="hf-cal">
        <div className="hf-mh">
          <button type="button" className="hf-nav" aria-label={pt('report.prevMonth')} onClick={() => nav(-1)}>
            <I d={IC.chevL} size={14} />
          </button>
          <b>
            {isArabic() ? s.view.toLocaleDateString(intlLocale(), { month: 'long', year: 'numeric' }) : MONL[mo] + ' ' + y}
          </b>
          <button type="button" className="hf-nav" aria-label={pt('report.nextMonth')} onClick={() => nav(1)}>
            <I d={IC.chevR} size={14} />
          </button>
        </div>
        <div className="hf-wk">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((w) => (
            <span key={w}>{pt('live.wk.' + w.toLowerCase(), { defaultValue: w })}</span>
          ))}
        </div>
        <div className="hf-days">{cells}</div>
      </div>
      <div className="hf-foot">
        <small>
          {s.picks === 1
            ? pt('report.pickEnd')
            : ((n) => (n === 1 ? pt('report.days1') : pt('report.daysN', { n })))(Math.round((+s.to - +s.from) / 864e5) + 1)}
        </small>
        <button
          type="button"
          className="hf-clear"
          onClick={() => setS({ from: today, to: today, picks: 0, view: new Date(today.getFullYear(), today.getMonth(), 1) })}
        >
          {pt('report.clear')}
        </button>
        <button type="button" className="hf-done" onClick={() => onDone(s.from, s.to)}>
          {pt('report.done')}
        </button>
      </div>
    </div>
  );
}

export function ReportPopup({
  v: start,
  all,
  onNav,
  onClose,
}: {
  v: PV;
  all: PV[];
  onNav: (k: PopupKind, v: PV) => void;
  onClose: () => void;
}) {
  const today = dayOnly(new Date());
  const [v, setV] = useState(start);
  const [type, setType] = useState('activity');
  const [from, setFrom] = useState(() => addDays(today, -6));
  const [to, setTo] = useState(today);
  const [preset, setPreset] = useState('l7');
  const [cal, setCal] = useState(false);
  const [out, setOut] = useState<null | 'loading' | Result>(null);
  const [shown, setShown] = useState<Result | null>(null);
  const [drawer, setDrawer] = useState(false);
  const timer = useRef(0);
  const bodyRef = useRef<HTMLDivElement>(null);
  const fbtnRef = useRef<HTMLButtonElement>(null);
  const xRef = useRef<HTMLButtonElement>(null);
  const calRef = useRef(cal);
  calRef.current = cal;

  const openDrawer = (on: boolean) => {
    setDrawer(on);
    setCal(false);
    // the drawer covers the visible body: start at the top, the body does not scroll behind it
    if (on && bodyRef.current) bodyRef.current.scrollTop = 0;
  };
  // focus: the drawer's X when it opens, the Filters button when it closes (not on the first render)
  const drawerSeen = useRef(false);
  useEffect(() => {
    if (drawer) {
      drawerSeen.current = true;
      xRef.current?.focus();
    } else if (drawerSeen.current) fbtnRef.current?.focus();
  }, [drawer]);
  // Esc while the drawer is open: the calendar first, then the report type menu (TypeSelect closes it
  // itself), then the drawer. The frame leaves Esc alone while [data-pp-esc] is on screen.
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('.pp-confirm')) return;
      if (document.querySelector('.rp-drawer .pp-rmenu')) return;
      // the Vehicle picker's themed menu closes itself first (9 Dec 2026)
      if (document.querySelector('.td-pop__menu--float')) return;
      e.preventDefault();
      e.stopPropagation();
      if (calRef.current) setCal(false);
      else setDrawer(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [drawer]);

  // the filters the shown report was generated with: the Filters button counts those that differ from the
  // popup's start (its vehicle, Activity summary, Last 7 days); it changes only on Generate (9 Dec 2026)
  const [applied, setApplied] = useState({ plate: start.plate, type: 'activity', from: iso(addDays(today, -6)), to: iso(today) });
  const generate = (gv = v, gt = type, gf = from, gto = to) => {
    window.clearTimeout(timer.current);
    setApplied({ plate: gv.plate, type: gt, from: iso(gf), to: iso(gto) });
    setShown(build(gv, gt, gf, gto));
    setOut('loading');
    timer.current = window.setTimeout(() => setOut(build(gv, gt, gf, gto)), 1100);
  };
  useEffect(() => {
    generate();
    return () => window.clearTimeout(timer.current);
    // generate once on open, as the prototype
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // a mousedown outside the calendar and its field closes it
  useEffect(() => {
    if (!cal) return;
    const off = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('.rf-cal') && !t.closest('.rf-date')) setCal(false);
    };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [cal]);

  const pick = (p: string) => {
    setPreset(p);
    const d = dayOnly(new Date());
    const dow = (d.getDay() + 6) % 7;
    if (p === 'today') {
      setFrom(d);
      setTo(d);
    } else if (p === 'yest') {
      setFrom(addDays(d, -1));
      setTo(addDays(d, -1));
    } else if (p === 'l7') {
      setFrom(addDays(d, -6));
      setTo(d);
    } else if (p === 'tw') {
      setFrom(addDays(d, -dow));
      setTo(d);
    } else if (p === 'lw') {
      setFrom(addDays(d, -dow - 7));
      setTo(addDays(d, -dow - 1));
    } else if (p === 'custom') setCal((c) => !c);
  };
  const res = out && out !== 'loading' ? out : shown;
  const dateTxt = iso(from) === iso(to) ? fd(from) : fd(from) + ' – ' + fd(to);
  const onCount =
    (applied.plate !== start.plate ? 1 : 0) +
    (applied.type !== 'activity' ? 1 : 0) +
    (applied.from !== iso(addDays(today, -6)) || applied.to !== iso(today) ? 1 : 0);
  const fbtn = (
    <button
      ref={fbtnRef}
      type="button"
      className={'rp-fbtn' + (drawer || onCount > 0 ? ' on' : '')}
      aria-label={onCount ? pt('report.filtersN', { n: onCount }) : pt('report.filters')}
      title={onCount ? pt('report.filtersTitleN', { n: onCount }) : pt('report.filters')}
      aria-expanded={drawer}
      onClick={() => openDrawer(!drawer)}
    >
      <I d={FUNNEL} size={16} />
      <FilterCount n={onCount} />
    </button>
  );
  const head = res && (
    <div className="pp-rhead">
      <span style={{ color: 'var(--st-a-link, var(--stx-fg-0e7f5e, #0E7F5E))' }}>
        <I d={RTYPES[res.type]!.ic} size={28} />
      </span>
      <div>
        <b>{rHead(res.type)}</b>
        <small>
          <bdi>{res.v.plate}</bdi>
        </small>
      </div>
      <span className="pp-dpill">
        <I d={IC.cal2} size={15} />
        {fmtLong(res.from) + (iso(res.from) === iso(res.to) ? '' : ' – ' + fmtLong(res.to))}
      </span>
      {fbtn}
    </div>
  );

  return (
    <Frame
      kind="report"
      head={start}
      navV={v}
      icon={<I d={IC.filechart} size={14} />}
      title={pt('report.title')}
      onNav={onNav}
      onClose={onClose}
      bodyRef={bodyRef}
      bodyClass={drawer ? 'rp-lock' : undefined}
    >
      {!head && (
        <div className="pp-card rp-bar">
          {fbtn}
          <div className="rp-sum" aria-label={pt('report.current')}>
            <span className="rp-chip">
              <I d={IC.truck} size={14} />
              <b>
                <bdi>{v.plate}</bdi>
              </b>
            </span>
            <span className="rp-chip">
              <I d={IC.activity} size={14} />
              <b>{rName(type)}</b>
            </span>
            <span className="rp-chip">
              <I d={IC.cal2} size={14} />
              <b>{dateTxt}</b>
            </span>
          </div>
          <span className="rp-note">{pt('report.audit')}</span>
        </div>
      )}
      <div className="pp-out">
        {out === 'loading' && (
          <>
            {head}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, color: 'var(--stx-fg-4e5a6b, #4E5A6B)', fontSize: 13.5, padding: '46px 0' }}>
              <span style={{ animation: 'ppS 1s linear infinite', color: 'var(--stx-fg-6b7685, #6B7685)' }}>
                <I d={IC.spin} size={20} />
              </span>
              {pt('report.reading')}
            </div>
          </>
        )}
        {out && out !== 'loading' && (
          <>
            {head}
            {out.body}
            <DataGrid
              key={out.type + iso(out.from) + iso(out.to) + out.v.plate}
              title={rName(out.type)}
              cols={out.grid.cols}
              rows={out.grid.rows}
              exportTitle={`${rName(out.type)} · ${out.v.plate} (${fmtLong(out.from)}${iso(out.from) === iso(out.to) ? '' : ` – ${fmtLong(out.to)}`})`}
              exportFile={`${out.type}-${out.v.plate}-${iso(out.from)}-to-${iso(out.to)}`
                .toLowerCase()
                .replace(/[^\p{L}\p{N}]+/gu, '-')}
            />
          </>
        )}
      </div>
      {drawer && (
        <div className="rp-drawer" data-pp-esc="">
          <div className="rp-scrim" onClick={() => openDrawer(false)} />
          <aside className="rp-panel" role="dialog" aria-modal="true" aria-label={pt('report.drawer')}>
            <header className="rp-head">
              <span className="rp-hic">
                <I d={FUNNEL} size={18} />
              </span>
              <div>
                <h2>{pt('report.drawer')}</h2>
                <p>{rName(type)}</p>
              </div>
              <button ref={xRef} type="button" className="rp-x" aria-label={pt('report.close')} onClick={() => openDrawer(false)}>
                <I d={IC.close} size={16} />
              </button>
            </header>
            <div className="rp-pbody">
              {/* 9 Dec 2026 (Heeba: "put them in a single section"): the groups in one card with an icon title */}
              {/* 24 Dec 2026 (Heeba: "the 3 headers look clumsy"): no "Filters" card title (the drawer is
                  already "Report Filters") and no "Quick range" label; each group keeps its one heading */}
              <section className="rp-card">
              <section className="rp-sec">
                <h3>{pt('report.vehicle')}</h3>
                <div className="pp-dd">
                  <I d={IC.truck} />
                  <span className="pp-vsel">
                    <bdi>{v.plate}</bdi>
                  </span>
                  <span className="ch">
                    <I d={IC.chev} size={15} />
                  </span>
                  {/* The styled list over the box, not the browser's own (9 Dec 2026, Heeba; as Live's pickers) */}
                  <Dropdown
                    className="td-ddl--ghost pp-vselect"
                    aria-label={pt('report.vehicle')}
                    value={v.plate}
                    onChange={(p) => setV(all.find((x) => x.plate === p) ?? v)}
                    options={all.map((x) => ({ value: x.plate, label: `${x.name} · ${x.plate}` }))}
                  />
                </div>
              </section>
              <section className="rp-sec">
                <h3>{pt('report.reportType')}</h3>
                <TypeSelect type={type} onPick={setType} />
              </section>
              <section className="rp-sec">
                <h3>{pt('report.dateRange')}</h3>
                <div className="pp-presets rf-presets" role="group" aria-label={pt('report.quick')}>
                  {PRESETS.map(([k, l]) => (
                    <button key={k} type="button" data-p={k} className={k === preset ? 'on' : ''} onClick={() => pick(k)}>
                      {pt('report.preset.' + k, { defaultValue: l })}
                    </button>
                  ))}
                </div>
                <div className="rf-datewrap">
                  <button
                    type="button"
                    className={'pp-dd rf-date' + (cal ? ' open' : '')}
                    aria-haspopup="dialog"
                    aria-label={pt('report.chooseDates')}
                    onClick={() => setCal((c) => !c)}
                  >
                    <I d={IC.cal2} size={16} />
                    <span className="rf-dtxt">{dateTxt}</span>
                    <span className="ch">
                      <I d={IC.chev} size={15} />
                    </span>
                  </button>
                  {cal && (
                    <RangeCal
                      from={from}
                      to={to}
                      today={today}
                      onDone={(f, t) => {
                        setFrom(f);
                        setTo(t);
                        setPreset('custom');
                        setCal(false);
                      }}
                    />
                  )}
                </div>
              </section>
              </section>
              <p className="rp-audit">{pt('report.audit')}</p>
            </div>
            <footer className="rp-foot">
              <button
                type="button"
                className="pp-btn out pp-reset"
                onClick={() => {
                  setType('activity');
                  pick('l7');
                  setCal(false);
                  window.clearTimeout(timer.current);
                  setOut(null);
                  setShown(null);
                }}
              >
                <I d={IC.reset} />
                {pt('report.reset')}
              </button>
              <button
                type="button"
                className="pp-btn dark pp-gen"
                onClick={() => {
                  openDrawer(false);
                  generate();
                }}
              >
                <I d={IC.search} />
                {pt('report.generate')}
              </button>
            </footer>
          </aside>
        </div>
      )}
    </Frame>
  );
}
