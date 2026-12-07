// MVTS - Configuration (28): View as Customer (the design's cdStartViewAs session and the customer's
// application: cdImpBar, caDashView, cpGridView, cpLiveView). The IoTIFY side menu shows the
// customer's menus while it is open (App.tsx); the design's own header (cptop) is left out by the
// shell rule. Demo data only.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { Fragment, useEffect, useReducer, useRef, type ReactNode } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  coById,
  limit,
  plan,
  update,
  usage,
  useMvts,
  type Company,
  type State,
} from './data/store';
import {
  CP,
  CP_MANAGE,
  CP_SC,
  CP_ST,
  caMods,
  cdIni,
  coColor,
  cpCity,
  cpBg,
  cpAreaXY,
  cpDay,
  cpD0,
  cpEvents,
  cpFit,
  cpFleet,
  cpH,
  cpHM,
  cpLL,
  cpMove,
  cpRepAudit,
  cpRepIds,
  cpRepRun,
  type RepOut,
  cpAt,
  cpDur,
  cpKm,
  cpPeriod,
  cpResolve,
  cpRoute,
  cpTodayIso,
  cpNum,
  endVac,
  switchVac,
  vacBlocked,
  vacExpired,
  vacPage,
  zoneOf,
  type City,
  type CpVeh,
  type Zone,
} from './data/customer';
import {
  Ic,
  MvtsRoot,
  SEV_TONE,
  VTG,
  VtBoxes,
  VtCard,
  VtLegend,
  VtRows,
  VtSevGrid,
  VtStack,
  VtStatus,
  VtStrip,
  downloadCsv,
  useToast,
  vtPct,
  type Tile,
} from './ui';
import { sVal, solName, subSt, tzLabel } from './data/store';
import { repOf } from './data/company';
import { ModBody } from './CompanyContext';
import { ModPick, PickCtx } from './ManagePick';
import { OpsView, ReqView, SubView, SupView } from './CustomerManage';

/** Pages built so far (the side menu shows only these; the rest follow screen by screen). */
export const VAC_BUILT = [
  'cdash',
  'cpgrid',
  'cplive',
  'cphist',
  'cpmulti',
  'cpalerts',
  'cpgroups',
  'creports',
  'cpapps',
  'cpfuel',
  'cptemp',
  'cpwaste',
  'manage',
  ...CP_MANAGE,
];

/* the design's CPV: page filters kept while the session is open */
const fresh = () => ({
  st: '',
  grp: '',
  q: {} as Record<string, string>,
  sel: '',
  dmode: 'map',
  multi: [] as string[],
  hist: { plate: '', day: 0, t: null as number | null, play: false, spd: 2 },
  aper: 'Today',
  asev: '',
  aname: '',
  ast: 'Active',
  afrom: '',
  ato: '',
  gopen: '',
  rep: '',
  repPer: '',
  repGrp: '',
  rfrom: '',
  rto: '',
  repOut: null as RepOut | null,
});
const CPV = fresh();
let lastMg = '';
function resetCpv() {
  Object.assign(CPV, fresh());
  lastMg = '';
}

interface Ctx {
  s: State;
  co: Company;
  z: Zone;
  page: string;
  /** the design's data-cpgo="<page>|<arg>" */
  go: (page: string, arg?: string, t?: number) => void;
  /** re-render after a page-local change */
  keep: () => void;
  /** the design's short message */
  toast: (m: string) => void;
}

export default function ViewAsCustomer() {
  const s = useMvts();
  const { cid = '', page = 'cdash' } = useParams();
  const navigate = useNavigate();
  const loc = useLocation();
  const [toast, showToast] = useToast();
  const [, force] = useReducer((n: number) => n + 1, 0);
  const co = coById(s, cid);
  const ok = !!(s.vac && s.vac.co === cid && co);

  // the opening message ("Viewing … as its Company Admin")
  useEffect(() => {
    const t = (loc.state as any)?.toast;
    if (t) showToast(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // a direct link this session can't open is refused and recorded
  const blocked = useRef('');
  useEffect(() => {
    if (!ok && blocked.current !== cid) {
      blocked.current = cid;
      update((st) => vacBlocked(st, cid));
    }
  }, [ok, cid]);
  // pages opened in the session
  useEffect(() => {
    if (ok) update((st) => vacPage(st, page));
  }, [ok, page]);
  // the 2-hour token: the session ends by itself when it expires
  useEffect(() => {
    const t = setInterval(() => {
      if (vacExpired(s)) {
        let back = '';
        update((st) => (back = endVac(st, 'expired')));
        resetCpv();
        navigate(back, { state: { toast: 'The View as Customer session expired' } });
      }
    }, 5000);
    return () => clearInterval(t);
  }, [s, navigate]);
  // live movement every 3 seconds on Map View
  useEffect(() => {
    if (!ok || !['cplive', 'cpmulti'].includes(page)) return;
    const t = setInterval(() => {
      if (document.hidden || drag.on) return;
      cpMove(s, cid);
      force();
    }, 3000);
    return () => clearInterval(t);
  }, [ok, page, s, cid]);

  if (!ok) {
    return (
      <MvtsRoot rootClass="cpapp" bare>
        <div className="cpdeny">
          <span className="vti" style={{ background: VTG.red![0] }}>
            <Ic n="shield" s={18} />
          </span>
          <div>
            <b>Access denied (403)</b>
            <p>
              This session can only open its own company through View as Customer.{' '}
              {co ? co.n + "'s" : "That company's"} data was not loaded, and the attempt was
              recorded in the audit log.
            </p>
            <button type="button" className="cta" onClick={() => navigate('/mvts-customers')}>
              Back to the portal
            </button>
          </div>
        </div>
      </MvtsRoot>
    );
  }
  const al = caMods(s, co);
  // Manage opens the module used last (the design's CMV.lastMg), else Vehicle
  const page2 = page === 'manage' ? (lastMg && al.includes(lastMg) ? lastMg : 'vehicle') : page;
  const pg = al.includes(page2) && VAC_BUILT.includes(page2) ? page2 : 'cdash';
  if (CP_MANAGE.includes(pg)) lastMg = pg;
  const z = zoneOf(s, co!);
  const go = (p: string, arg?: string, at?: number) => {
    if (arg && arg.startsWith('st:')) CPV.st = arg.slice(3);
    else if (arg) {
      CPV.sel = arg;
      if (p === 'cphist') {
        CPV.hist.plate = arg;
        CPV.hist.t = at || null;
        if (at) CPV.hist.day = Math.max(0, Math.ceil((cpD0(z, 0) - at) / 864e5));
        CP.view.hist = null;
      }
      if (p === 'cplive') CP.view.live = null;
    }
    if (!VAC_BUILT.includes(p) || !al.includes(p)) return; // not built yet
    navigate('/mvts-vac/' + cid + '/' + p);
    force();
  };
  const ctx: Ctx = { s, co: co!, z, page: pg, go, keep: force, toast: showToast };
  const end = () => {
    let back = '';
    update((st) => (back = endVac(st, '')));
    resetCpv();
    navigate(back, { state: { toast: 'Back in the Partner portal' } });
  };
  const body =
    pg === 'cphist' ? (
      <HistView {...ctx} />
    ) : pg === 'cpmulti' ? (
      <MultiView {...ctx} />
    ) : pg === 'cpalerts' ? (
      <AlertsView {...ctx} />
    ) : pg === 'cpgroups' ? (
      <GroupsView {...ctx} />
    ) : pg === 'creports' ? (
      <ReportsView {...ctx} />
    ) : pg === 'cpapps' ? (
      <AppsView {...ctx} />
    ) : pg === 'cpfuel' ? (
      <FuelView {...ctx} />
    ) : pg === 'cptemp' ? (
      <TempView {...ctx} />
    ) : pg === 'cpwaste' ? (
      <WasteView {...ctx} />
    ) : pg === 'cpgrid' ? (
      <GridView {...ctx} />
    ) : pg === 'cplive' ? (
      <LiveView {...ctx} />
    ) : (
      <DashView {...ctx} />
    );
  if (CP_MANAGE.includes(pg)) {
    const goMod = (m: string) => go(m);
    const mods = CP_MANAGE.filter((m) => al.includes(m));
    const mb =
      pg === 'requests' ? (
        <ReqView s={s} co={co!} toast={showToast} />
      ) : pg === 'csupport' ? (
        <SupView s={s} co={co!} toast={showToast} />
      ) : pg === 'csub' ? (
        <SubView s={s} co={co!} />
      ) : pg === 'cops' ? (
        <OpsView s={s} co={co!} toast={showToast} />
      ) : (
        <ModBody s={s} co={co!} mod={pg} ro={false} toast={showToast} />
      );
    return (
      <MvtsRoot rootClass="cpapp" bare toast={toast}>
        <ImpBar s={s} co={co!} z={z} onEnd={end} />
        <PickCtx.Provider
          value={{ pick: <ModPick cur={pg} mods={mods} onPick={goMod} />, ca: true, go: goMod }}
        >
          <Fragment key={pg}>{mb}</Fragment>
        </PickCtx.Provider>
      </MvtsRoot>
    );
  }
  return (
    <MvtsRoot rootClass="cpapp" bare toast={toast}>
      <ImpBar s={s} co={co!} z={z} onEnd={end} />
      <div className="cppage" data-cppage={pg}>
        <div className="sx" id="cmx">
          {body}
        </div>
      </div>
    </MvtsRoot>
  );
}

/* ---------- the banner (cdImpBar) ---------- */
function ImpBar({ s, co, z, onEnd }: { s: State; co: Company; z: Zone; onEnd: () => void }) {
  // the company switch appears when the Partner has several active companies of its own
  const mine = s.CM.cos.filter((c: Company) => (c.ptn || '') === '' && c.status === 'Active');
  const navigate = useNavigate();
  return (
    <div className="cdctxbar cdimp" style={{ ['--cc' as any]: coColor(co) }}>
      <span className="cdctxchip lg" style={{ background: coColor(co) }}>
        {cdIni(co.n)}
      </span>
      <div className="cdctxt">
        <b>View as Customer · {co.n}</b>
        <small>
          {co.n}'s data only · actions recorded as {s.vac!.by} · session ends{' '}
          {cpHM(z, s.vac!.tok.exp)}
        </small>
      </div>
      <span className="sp" />
      {mine.length > 1 ? (
        <label className="cpsw">
          Company{' '}
          <select
            className="cmin"
            aria-label="Switch company"
            value={co.id}
            onChange={(e) => {
              const id = e.target.value;
              let ok = false;
              update((st) => (ok = switchVac(st, id)));
              if (ok) {
                resetCpv();
                navigate('/mvts-vac/' + id + '/cdash', {
                  state: { toast: 'Viewing ' + (coById(s, id) || co).n + ' as its Company Admin' },
                });
              }
            }}
          >
            {mine.map((c: Company) => (
              <option value={c.id} key={c.id}>
                {c.n}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <button type="button" className="cta" onClick={onEnd}>
        <Ic n="back" s={13} />
        Return to Partner portal
      </button>
    </div>
  );
}

/* ---------- the drawn map (cpMap) ---------- */
const drag: { on: boolean; moved: boolean } = { on: false, moved: false };
function CpMap(p: {
  id: string;
  city: City;
  veh: CpVeh[];
  h?: string;
  sel?: string;
  labels?: boolean;
  onSel?: (plate: string) => void;
  keep: () => void;
  /** points to fit instead of the vehicles (a route) */
  fit?: { x: number; y: number }[];
  minW?: number;
  /** keeps the first vehicle in the middle (Centralized Tracking) */
  follow?: boolean;
  /** drawn under the vehicles / on top of them, at the map's scale */
  extra?: (s: number) => ReactNode;
  top?: (s: number) => ReactNode;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const vw = p.follow
    ? (() => {
        const f = p.veh[0]!,
          w = CP.view[p.id]?.w || 36;
        return { x: f.x - w / 2, y: f.y - w / 3.2, w, h: w / 1.6 };
      })()
    : CP.view[p.id] || (CP.view[p.id] = cpFit(p.fit || p.veh, p.minW));
  const sc = vw.w / 85;
  // wheel zoom around the pointer
  useEffect(() => {
    const sv = ref.current;
    if (!sv || p.follow) return;
    let tm: ReturnType<typeof setTimeout>;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const vb = sv.viewBox.baseVal,
        f = e.deltaY < 0 ? 0.85 : 1 / 0.85,
        pt = sv.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const m = sv.getScreenCTM();
      if (!m) return;
      const q = pt.matrixTransform(m.inverse());
      const w = Math.min(700, Math.max(8, vb.width * f)),
        h = (w * vb.height) / vb.width;
      CP.view[p.id] = {
        x: q.x - ((q.x - vb.x) * w) / vb.width,
        y: q.y - ((q.y - vb.y) * h) / vb.height,
        w,
        h,
      };
      clearTimeout(tm);
      tm = setTimeout(p.keep, 60);
    };
    sv.addEventListener('wheel', onWheel, { passive: false });
    return () => sv.removeEventListener('wheel', onWheel);
  }, [p.id, p.keep, p.follow]);
  // drag to pan
  const D = useRef<any>(null);
  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (p.follow) return;
    const sv = e.currentTarget,
      vb = sv.viewBox.baseVal;
    D.current = {
      x: e.clientX,
      y: e.clientY,
      vb: { x: vb.x, y: vb.y, w: vb.width, h: vb.height },
      k: vb.width / (sv.clientWidth || 1),
    };
    drag.moved = false;
    drag.on = true;
  };
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = D.current;
    if (!d) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    if (!drag.moved) return;
    const sv = e.currentTarget,
      k = Math.max(d.k, d.vb.h / (sv.clientHeight || 1));
    d.nx = d.vb.x - dx * k;
    d.ny = d.vb.y - dy * k;
    sv.setAttribute('viewBox', `${d.nx} ${d.ny} ${d.vb.w} ${d.vb.h}`);
  };
  const up = () => {
    const d = D.current;
    D.current = null;
    drag.on = false;
    if (d && drag.moved && d.nx != null) CP.view[p.id] = { x: d.nx, y: d.ny, w: d.vb.w, h: d.vb.h };
    setTimeout(() => (drag.moved = false), 0);
  };
  const zoom = (a: 'in' | 'out' | 'fit') => {
    if (a === 'fit') delete CP.view[p.id];
    else {
      const v = CP.view[p.id] || (CP.view[p.id] = { x: -90, y: -60, w: 180, h: 120 }),
        f = a === 'in' ? 0.6 : 1 / 0.6,
        cx = v.x + v.w / 2,
        cy = v.y + v.h / 2;
      v.w *= f;
      v.h *= f;
      v.x = cx - v.w / 2;
      v.y = cy - v.h / 2;
    }
    p.keep();
  };
  const lbl = p.city.areas
    .map((n, i) => {
      const [x, y] = cpAreaXY(i);
      return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="cplbl" style="font-size:${(sc * 1.05).toFixed(2)}px">${n}</text>`;
    })
    .join('');
  return (
    <div className="cpmapw" style={{ height: p.h || 'calc(100vh - 250px)' }}>
      <svg
        ref={ref}
        className="cpmap"
        data-cpmap={p.id}
        viewBox={`${vw.x.toFixed(2)} ${vw.y.toFixed(2)} ${vw.w.toFixed(2)} ${vw.h.toFixed(2)}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={'Map of ' + p.city.city}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={up}
      >
        <g dangerouslySetInnerHTML={{ __html: cpBg(p.city) + lbl }} />
        {p.extra?.(sc)}
        {p.veh
          .filter((v) => v.st !== 'Yet to Transmit')
          .map((v) => (
            <Marker
              key={v.plate}
              v={v}
              s={sc}
              sel={v.plate === p.sel}
              lab={p.labels}
              onSel={p.onSel}
            />
          ))}
        {p.top?.(sc)}
      </svg>
      <div className="cpmapc">
        <button type="button" aria-label="Zoom in" onClick={() => zoom('in')}>
          <Ic n="plus" s={15} />
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => zoom('out')}>
          <Ic n="minus" s={15} />
        </button>
        {p.follow ? null : (
          <button type="button" aria-label="Fit all" onClick={() => zoom('fit')}>
            <Ic n="target" s={15} />
          </button>
        )}
      </div>
      <span className="cpattr">{p.city.city} · demo map</span>
    </div>
  );
}
function Marker({
  v,
  s,
  sel,
  lab,
  onSel,
}: {
  v: CpVeh;
  s: number;
  sel: boolean;
  lab?: boolean;
  onSel?: (p: string) => void;
}) {
  const c = VTG[CP_SC[v.st]!]![1],
    mv = ['Running', 'Overspeed', 'Towed'].includes(v.st);
  return (
    <g
      className={'cpmk' + (sel ? ' on' : '')}
      data-cpv={v.plate}
      transform={`translate(${v.x.toFixed(2)} ${v.y.toFixed(2)})`}
      onClick={() => {
        if (!drag.moved && onSel) onSel(v.plate);
      }}
    >
      <title>
        {v.plate} · {v.st}
        {v.spd ? ' · ' + v.spd + ' km/h' : ''}
      </title>
      {sel ? <circle r={s * 2.1} fill={c} opacity=".18" /> : null}
      <circle r={s} fill={c} stroke="#fff" strokeWidth={s * 0.28} />
      {mv ? (
        <path
          className="cphd"
          d={`M0 ${-s * 1.9} L${s * 0.6} ${-s * 1.15} L${-s * 0.6} ${-s * 1.15}Z`}
          fill={c}
          transform={`rotate(${v.hd})`}
        />
      ) : null}
      {lab !== false ? (
        <text y={-s * 2.3} className="cpml" style={{ fontSize: s * 1.25 + 'px' }}>
          {v.plate}
        </text>
      ) : null}
    </g>
  );
}

/* ---------- small parts ---------- */
const Pill = ({ st }: { st: string }) => (
  <span className="cppill" style={{ ['--c' as any]: VTG[CP_SC[st]!]![1] }}>
    <i />
    {st}
  </span>
);
const Bar = ({ sub, children }: { sub: string; children?: ReactNode }) => (
  <div className="vtbar cpbar">
    <div className="vtbart">
      <small>{sub}</small>
    </div>
    <span className="sp" />
    {children}
  </div>
);
function Search({ c, ph }: { c: Ctx; ph: string }) {
  return (
    <label className="cpsrch">
      <Ic n="search" s={14} />
      <input
        placeholder={ph}
        value={CPV.q[c.page] || ''}
        aria-label={ph}
        onChange={(e) => {
          CPV.q[c.page] = e.target.value;
          c.keep();
        }}
      />
    </label>
  );
}
const cpQ = (c: Ctx, v: CpVeh) => {
  const q = (CPV.q[c.page] || '').toLowerCase();
  return !q || [v.plate, v.driver, v.grp, v.loc, v.imei].join(' ').toLowerCase().includes(q);
};
function Chips({ c, fleet, onSt }: { c: Ctx; fleet: CpVeh[]; onSt?: () => void }) {
  const pick = (st: string) => {
    CPV.st = st;
    CP.view.live = null;
    onSt?.();
    c.keep();
  };
  return (
    <div className="cpchips">
      <button type="button" className={'cpchip' + (!CPV.st ? ' on' : '')} onClick={() => pick('')}>
        All <b>{fleet.length}</b>
      </button>
      {CP_ST.map((st) => (
        <button
          type="button"
          key={st}
          className={'cpchip' + (CPV.st === st ? ' on' : '')}
          style={{ ['--c' as any]: VTG[CP_SC[st]!]![1] }}
          onClick={() => pick(st)}
        >
          <i />
          {st} <b>{fleet.filter((v) => v.st === st).length}</b>
        </button>
      ))}
    </div>
  );
}

/* ---------- Dashboard (caDashView) ---------- */
function DashView(c: Ctx) {
  const { s, co, z, go } = c;
  const fleet = cpFleet(s, co.id),
    ev = cpEvents(s, co.id, z),
    t0 = cpD0(z, 0),
    today = ev.filter((e) => e.at >= t0),
    u = usage(s, co),
    p = plan(s, co),
    cnt = (k: string) => fleet.filter((v) => v.st === k).length,
    R = s.rows[co.id] || {};
  const sev = (l: typeof ev) =>
    ['Critical', 'High', 'Medium', 'Low'].map((x) => l.filter((e) => e.sev === x).length);
  const chips = Object.entries(
    today.reduce<Record<string, { n: number; s: string }>>((m, x) => {
      m[x.n!] = m[x.n!] || { n: 0, s: x.sev! };
      m[x.n!]!.n++;
      return m;
    }, {}),
  )
    .sort((a, b) => b[1].n - a[1].n)
    .map(([n, x]) => [n, x.n, SEV_TONE[x.s] || 'blue'] as [string, number, string]);
  const tile = (st: string, icon: string): Tile => [
    st,
    cnt(st),
    vtPct(cnt(st), fleet.length),
    CP_SC[st]!,
    icon,
    () => go('cpgrid', 'st:' + st),
  ];
  const tiles: Tile[] = [
    ['All', fleet.length, 'Total Vehicles', 'grey', 'truck', () => go('cpgrid', 'st:')],
    tile('Running', 'live'),
    tile('Stopped', 'ban'),
    tile('Idle', 'minus'),
    tile('No Transmit', 'ban'),
    tile('Overspeed', 'target'),
    tile('Towed', 'truck'),
    tile('Yet to Transmit', 'info'),
  ];
  const mode = CPV.dmode || 'map';
  const setMode = (m: string) => {
    CPV.dmode = m;
    c.keep();
  };
  const tog = (
    <span className="cpseg">
      <button
        type="button"
        className={mode === 'map' ? 'on' : ''}
        aria-label="Map"
        onClick={() => setMode('map')}
      >
        <Ic n="map" s={15} />
      </button>
      <button
        type="button"
        className={mode === 'list' ? 'on' : ''}
        aria-label="List"
        onClick={() => setMode('list')}
      >
        <Ic n="list" s={15} />
      </button>
    </span>
  );
  const city = cpCity(co);
  const gz = (R.geoconfig || []).filter((g) => g[6] !== 'Inactive'),
    pz = gz.filter((g) => g[2] === 'Preferred'),
    rz = gz.filter((g) => g[2] === 'Restricted'),
    as = R.geoassoc || [],
    plates = fleet.map((v) => v.plate),
    pm = as.filter((a) => a[7] === 'Preferred' && plates.includes(a[0]!)),
    rm = as.filter((a) => a[7] === 'Restricted' && plates.includes(a[0]!));
  const ge = today.filter((e) => /geofence|zone/i.test(e.n!)),
    gc = (re: RegExp) => ge.filter((e) => re.test(e.n!)).length,
    gmax = Math.max(1, ge.length);
  const mx = fleet
    .filter((v) => v.spd)
    .sort((a, b) => b.spd - a.spd)
    .slice(0, 6);
  const groups = [...new Set(fleet.map((v) => v.grp))],
    SK = CP_ST.map((x) => [x, CP_SC[x]!] as [string, string]);
  const lim = (k: string, n: number): any =>
    limit(s, co, k) != null ? n + ' / ' + limit(s, co, k) : n;
  return (
    <div className="vtdash">
      <VtStrip chips={chips} go={() => go('cpalerts')} />
      <div className="vtpad">
        <VtStatus
          title="Vehicle Status Summary"
          sub={'Today, ' + cpDay(z, Date.now()).replace(/^0/, '') + ' · ' + tzLabel(z.tz)}
          tiles={tiles}
        />
        <div className="vtg2">
          <VtCard
            t="Real-Time Vehicle Tracking"
            sub="Track vehicle movements and status"
            icon="route"
            tone="green"
            right={tog}
          >
            {mode === 'map' ? (
              <CpMap
                id="dash"
                city={city}
                veh={fleet}
                h="300px"
                labels={false}
                keep={c.keep}
                onSel={(pl) => ((CPV.sel = pl), c.keep())}
              />
            ) : (
              <div className="gridwrap cmtw" style={{ maxHeight: 300, overflow: 'auto' }}>
                <table className="cmtbl vttbl">
                  <thead>
                    <tr>
                      <th>Plate number</th>
                      <th>Status</th>
                      <th>Speed</th>
                      <th>Location</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fleet.map((v) => (
                      <tr key={v.plate}>
                        <td className="key">
                          <button
                            type="button"
                            className="cplink"
                            onClick={() => go('cplive', v.plate)}
                          >
                            {v.plate}
                          </button>
                        </td>
                        <td>
                          <Pill st={v.st} />
                        </td>
                        <td>{v.spd} km/h</td>
                        <td>{v.loc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </VtCard>
          <VtCard
            t="Geofence Monitoring (Today)"
            sub="Track vehicle movements across zones"
            icon="fence"
            tone="violet"
            right={
              <span className="cpgpills">
                <span>Active Geofences - {gz.length}</span>
                <span>Preferred Zone - {pz.length}</span>
                <span>Restricted Zone - {rz.length}</span>
              </span>
            }
          >
            <div className="vtbx">
              {(
                [
                  ['Preferred Zone Mapped Vehicles', new Set(pm.map((a) => a[0])).size],
                  [
                    'Vehicle Outside Preferred Zone',
                    pm.filter((a) => cpH(a[0]! + a[1]) % 5 === 0).length,
                  ],
                  ['Restricted Zone Mapped Vehicles', new Set(rm.map((a) => a[0])).size],
                  [
                    'Vehicle Inside Restricted Zone',
                    rm.filter((a) => cpH(a[0]! + a[1]) % 7 === 0).length,
                  ],
                ] as [string, number][]
              ).map(([l, v]) => (
                <button
                  type="button"
                  className="vtbox cpgbox"
                  key={l}
                  onClick={() => go('geoassoc')}
                >
                  <span className="vtbxh">{l}</span>
                  <b>{v}</b>
                </button>
              ))}
            </div>
            <div className="vtrows">
              {(
                [
                  ['Preferred Zone Entries', gc(/prefer.*entr|entr.*prefer/i)],
                  ['Preferred Zone Exits', gc(/prefer.*exit|exit.*prefer/i)],
                  ['Restricted Zone Entries', gc(/restrict.*entr|entr.*restrict/i)],
                  ['Restricted Zone Exits', gc(/restrict.*exit|exit.*restrict/i)],
                ] as [string, number][]
              ).map(([l, v]) => (
                <div className="vtrow" key={l}>
                  <span className="vtrl">{l}</span>
                  <span className="vtrt">
                    <i style={{ width: (v / gmax) * 100 + '%', background: VTG.violet![0] }} />
                  </span>
                  <b>{v}</b>
                </div>
              ))}
            </div>
          </VtCard>
        </div>
        <div className="vtg2">
          <VtCard
            t="Alert Summary"
            sub="Today, by alert and severity"
            icon="bell"
            tone="red"
            right={
              <span className="vtpills">
                <span>Active - {ev.filter((e) => e.status === 'Active').length}</span>
              </span>
            }
          >
            <VtSevGrid
              label="Alert"
              rows={Object.entries(
                today.reduce<Record<string, typeof ev>>((m, x) => {
                  (m[x.n!] = m[x.n!] || []).push(x);
                  return m;
                }, {}),
              ).map(([n, l]) => [n, sev(l), () => go('cpalerts')])}
            />
          </VtCard>
          <VtCard
            t="Speed Monitoring"
            sub={
              'Moving vehicles, fastest first · limit ' + (fleet[0] ? fleet[0].lim : 80) + ' km/h'
            }
            icon="target"
            tone="orange"
          >
            <VtBoxes
              bx={[
                [
                  'Moving',
                  fleet.filter((v) => v.spd > 0).length,
                  'green',
                  'live',
                  () => go('cplive'),
                ],
                [
                  'Overspeed',
                  cnt('Overspeed'),
                  'orange',
                  'target',
                  () => go('cpgrid', 'st:Overspeed'),
                ],
                [
                  'Ignition On',
                  fleet.filter((v) => v.ign).length,
                  'blue',
                  'check',
                  () => go('cpgrid'),
                ],
                [
                  'Ignition Off',
                  fleet.filter((v) => !v.ign && v.st !== 'Yet to Transmit').length,
                  'grey',
                  'minus',
                  () => go('cpgrid'),
                ],
              ]}
            />
            <VtRows
              tone="orange"
              rows={mx.map((v) => [v.plate, v.spd, ' km/h', () => go('cplive', v.plate)])}
            />
          </VtCard>
        </div>
        <div className="vtg2">
          <VtCard
            t="Vehicle Status by Group"
            sub="Current status of each group"
            icon="layers"
            tone="teal"
          >
            <VtLegend keys={SK} />
            <VtStack
              keys={SK}
              rows={groups.map((g) => [
                g,
                CP_ST.map((x) => fleet.filter((v) => v.grp === g && v.st === x).length),
                () => go('cpgroups'),
              ])}
              max={Math.max(1, ...groups.map((g) => fleet.filter((v) => v.grp === g).length))}
            />
          </VtCard>
          <VtCard
            t="Plan and Usage"
            sub={p ? p.n + ' plan' : 'No plan'}
            icon="layers"
            tone="violet"
          >
            <VtBoxes
              bx={[
                ['Vehicles', lim('veh', u.veh!), 'green', 'truck', () => go('vehicle')],
                ['Devices', lim('dev', u.dev!), 'blue', 'cpu', () => go('device')],
                ['SIMs', lim('sim', u.sim!), 'teal', 'sim', () => go('sim')],
                ['Apps', co.sol.length, 'violet', 'layers', () => go('cpapps')],
              ]}
            />
          </VtCard>
        </div>
      </div>
    </div>
  );
}

/* ---------- Grid View (cpGridView) ---------- */
function GridView(c: Ctx) {
  const { s, co, z, go } = c;
  const all = cpFleet(s, co.id),
    groups = [...new Set(all.map((v) => v.grp))],
    list = all.filter(
      (v) => (!CPV.st || v.st === CPV.st) && (!CPV.grp || v.grp === CPV.grp) && cpQ(c, v),
    );
  return (
    <>
      <Bar sub={co.n + ' · ' + list.length + ' of ' + all.length + ' vehicles'}>
        <Search c={c} ph="Search plate, driver, location" />
        <select
          className="cmin"
          aria-label="Group"
          value={CPV.grp}
          onChange={(e) => {
            CPV.grp = e.target.value;
            c.keep();
          }}
        >
          <option value="">All groups</option>
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </Bar>
      <Chips c={c} fleet={all} />
      <div className="cpgrid">
        {list.length ? (
          list.map((v) => (
            <article
              className="cpcard"
              key={v.plate}
              style={{ ['--c' as any]: VTG[CP_SC[v.st]!]![1] }}
            >
              <header>
                <span className="vti" style={{ background: VTG[CP_SC[v.st]!]![0] }}>
                  <Ic n="truck" s={15} />
                </span>
                <div>
                  <b>{v.plate}</b>
                  <small>{[v.make, v.model].filter(Boolean).join(' ') || v.cat}</small>
                </div>
                <span className="sp" />
                <Pill st={v.st} />
              </header>
              <dl>
                <div>
                  <dt>Speed</dt>
                  <dd>{v.spd} km/h</dd>
                </div>
                <div>
                  <dt>Ignition</dt>
                  <dd>{v.st === 'Yet to Transmit' ? '—' : v.ign ? 'On' : 'Off'}</dd>
                </div>
                <div>
                  <dt>Odometer</dt>
                  <dd>{cpNum(Math.round(v.odo))} km</dd>
                </div>
                <div>
                  <dt>Last update</dt>
                  <dd>{v.last ? cpHM(z, v.last) : '—'}</dd>
                </div>
                {v.fuel ? (
                  <div>
                    <dt>Fuel</dt>
                    <dd>{v.fuel.levelText}</dd>
                  </div>
                ) : null}
                {v.temp != null ? (
                  <div>
                    <dt>Temperature</dt>
                    <dd className={v.temp < v.tlo! || v.temp > v.thi! ? 'cpbad' : ''}>
                      {v.temp} °C
                    </dd>
                  </div>
                ) : null}
              </dl>
              <p>
                <Ic n="user" s={13} />
                {v.driver}
              </p>
              <p>
                <Ic n="pin" s={13} />
                {v.loc}
              </p>
              <footer>
                <button type="button" className="btn2" onClick={() => go('cplive', v.plate)}>
                  <Ic n="map" s={13} />
                  Map View
                </button>
                <button type="button" className="btn2" onClick={() => go('cphist', v.plate)}>
                  <Ic n="route" s={13} />
                  Tracking
                </button>
              </footer>
            </article>
          ))
        ) : (
          <div className="note">No vehicles match.</div>
        )}
      </div>
    </>
  );
}

/* ---------- Map View (cpLiveView) ---------- */
function LiveView(c: Ctx) {
  const { s, co, z, go } = c;
  const all = cpFleet(s, co.id),
    list = all.filter((v) => (!CPV.st || v.st === CPV.st) && cpQ(c, v)),
    sel = all.find((v) => v.plate === CPV.sel);
  const pick = (pl: string) => {
    CPV.sel = pl;
    c.keep();
  };
  return (
    <>
      <Bar sub={co.n + ' · updates every 3 seconds'} />
      <div className="cplive">
        <aside className="cpside">
          <Search c={c} ph="Search vehicle" />
          <Chips c={c} fleet={all} />
          <div className="cplist">
            {list.length ? (
              list.map((v) => (
                <button
                  type="button"
                  key={v.plate}
                  className={'cpli' + (v.plate === CPV.sel ? ' on' : '')}
                  onClick={() => pick(v.plate)}
                >
                  <i style={{ background: VTG[CP_SC[v.st]!]![1] }} />
                  <span>
                    <b>{v.plate}</b>
                    <small>{v.loc}</small>
                  </span>
                  <em>{v.spd} km/h</em>
                </button>
              ))
            ) : (
              <div className="hint">No vehicles</div>
            )}
          </div>
        </aside>
        <div className="cpmain">
          <CpMap id="live" city={cpCity(co)} veh={list} sel={CPV.sel} keep={c.keep} onSel={pick} />
          {sel ? (
            <div className="cptel">
              <span className="vti" style={{ background: VTG[CP_SC[sel.st]!]![0] }}>
                <Ic n="truck" s={15} />
              </span>
              <div>
                <b>{sel.plate}</b> <Pill st={sel.st} />
                <small>
                  {sel.driver} · {sel.loc} · {cpLL(cpCity(co), sel.x, sel.y).join(', ')}
                </small>
              </div>
              <dl>
                <div>
                  <dt>Speed</dt>
                  <dd>{sel.spd} km/h</dd>
                </div>
                <div>
                  <dt>Ignition</dt>
                  <dd>{sel.ign ? 'On' : 'Off'}</dd>
                </div>
                <div>
                  <dt>Odometer</dt>
                  <dd>{cpNum(Math.round(sel.odo))} km</dd>
                </div>
                <div>
                  <dt>Last update</dt>
                  <dd>{sel.last ? cpHM(z, sel.last) : '—'}</dd>
                </div>
                {sel.fuel ? (
                  <div>
                    <dt>Fuel</dt>
                    <dd>{sel.fuel.levelText}</dd>
                  </div>
                ) : null}
                {sel.temp != null ? (
                  <div>
                    <dt>Temp</dt>
                    <dd>{sel.temp} °C</dd>
                  </div>
                ) : null}
              </dl>
              <span className="sp" />
              <button type="button" className="btn2" onClick={() => go('cphist', sel.plate)}>
                <Ic n="route" s={13} />
                Tracking
              </button>
              <button type="button" className="btn2" onClick={() => pick('')}>
                <Ic n="close" s={13} />
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}

/* ---------- Groups (cpGroupsView) ---------- */
function GroupsView(c: Ctx) {
  const { s, co, go } = c;
  const fleet = cpFleet(s, co.id),
    q = (CPV.q[c.page] || '').toLowerCase(),
    groups = [...new Set(fleet.map((v) => v.grp))].filter((g) => !q || g.toLowerCase().includes(q)),
    open = CPV.gopen;
  return (
    <>
      <Bar sub={co.n + ' · ' + groups.length + ' groups'}>
        <Search c={c} ph="Search groups" />
      </Bar>
      <div className="card">
        <div className="gridwrap cmtw">
          <table className="cmtbl vttbl">
            <thead>
              <tr>
                <th>Group</th>
                <th>Vehicles</th>
                {CP_ST.map((x) => (
                  <th key={x}>{x}</th>
                ))}
                <th></th>
              </tr>
            </thead>
            <tbody>
              {groups.length ? (
                groups.map((g) => {
                  const l = fleet.filter((v) => v.grp === g);
                  return (
                    <Fragment key={g}>
                      <tr>
                        <td className="key">{g}</td>
                        <td>{l.length}</td>
                        {CP_ST.map((x) => (
                          <td key={x}>{l.filter((v) => v.st === x).length || '—'}</td>
                        ))}
                        <td>
                          <button
                            type="button"
                            className="btn2"
                            onClick={() => {
                              CPV.gopen = CPV.gopen === g ? '' : g;
                              c.keep();
                            }}
                          >
                            {open === g ? 'Hide' : 'Vehicles'}
                          </button>
                        </td>
                      </tr>
                      {open === g ? (
                        <tr>
                          <td colSpan={CP_ST.length + 3}>
                            <div className="cpchips">
                              {l.map((v) => (
                                <button
                                  type="button"
                                  key={v.plate}
                                  className="cpchip"
                                  style={{ ['--c' as any]: VTG[CP_SC[v.st]!]![1] }}
                                  onClick={() => go('cplive', v.plate)}
                                >
                                  <i />
                                  {v.plate} · {v.driver}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={10} className="hint">
                    No groups
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <div className="hint">Groups come from each vehicle's Group in Manage → Vehicle.</div>
    </>
  );
}

/* ---------- Centralized Tracking (cpMultiView) ---------- */
function MultiView(c: Ctx) {
  const { s, co, z } = c;
  const all = cpFleet(s, co.id).filter((v) => v.st !== 'Yet to Transmit');
  if (!CPV.multi.length)
    CPV.multi = all
      .filter((v) => v.spd > 0)
      .slice(0, 4)
      .map((v) => v.plate);
  CPV.multi = CPV.multi.filter((p) => all.some((v) => v.plate === p));
  const toggle = (pl: string) => {
    const i = CPV.multi.indexOf(pl);
    if (i >= 0) CPV.multi.splice(i, 1);
    else if (CPV.multi.length < 4) CPV.multi.push(pl);
    else c.toast('Up to 4 vehicles');
    c.keep();
  };
  return (
    <>
      <Bar sub={co.n + ' · up to 4 vehicles side by side'} />
      <div className="cpchips">
        {all.map((v) => (
          <button
            type="button"
            key={v.plate}
            className={'cpchip' + (CPV.multi.includes(v.plate) ? ' on' : '')}
            style={{ ['--c' as any]: VTG[CP_SC[v.st]!]![1] }}
            onClick={() => toggle(v.plate)}
          >
            <i />
            {v.plate}
          </button>
        ))}
      </div>
      <div className="cptiles">
        {CPV.multi.length ? (
          CPV.multi.map((p) => {
            const v = all.find((x) => x.plate === p)!;
            return (
              <section className="cptile" key={p}>
                <header>
                  <b>{v.plate}</b>
                  <Pill st={v.st} />
                  <span className="sp" />
                  <small>{v.driver}</small>
                  <em>{v.spd} km/h</em>
                </header>
                <CpMap
                  id={'m_' + v.plate}
                  city={cpCity(co)}
                  veh={[v]}
                  follow
                  h="300px"
                  sel={v.plate}
                  keep={c.keep}
                />
                <footer>
                  {v.loc} · {v.last ? cpHM(z, v.last) : '—'}
                </footer>
              </section>
            );
          })
        ) : (
          <div className="note">Choose up to 4 vehicles above.</div>
        )}
      </div>
    </>
  );
}

/* ---------- Tracking (cpHistView) ---------- */
function HistView(c: Ctx) {
  const { s, co, z } = c;
  const all = cpFleet(s, co.id),
    H = CPV.hist;
  if (!all.some((v) => v.plate === H.plate))
    H.plate = (all.find((v) => v.st !== 'Yet to Transmit') || all[0])?.plate || '';
  const v = all.find((x) => x.plate === H.plate);
  const R = v ? cpRoute(s, co.id, v, +H.day, z) : null;
  // playback: the position moves on by the chosen speed every 150 ms
  useEffect(() => {
    if (!H.play || !R) return;
    const t = setInterval(() => {
      H.t = Math.min(R.t1, (H.t || R.t0) + H.spd * 60000);
      if (H.t >= R.t1) H.play = false;
      c.keep();
    }, 150);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [H.play, H.plate, H.day, H.spd]);
  useEffect(
    () => () => {
      CPV.hist.play = false;
    },
    [],
  );
  const days: [number, string][] = [0, 1, 2, 3, 4, 5, 6].map((n) => [
    n,
    n === 0 ? 'Today' : n === 1 ? 'Yesterday' : cpDay(z, cpD0(z, n)),
  ]);
  const ctl = (
    <>
      <select
        className="cmin"
        aria-label="Vehicle"
        value={H.plate}
        onChange={(e) => {
          H.plate = e.target.value;
          H.t = null;
          CP.view.hist = null;
          c.keep();
        }}
      >
        {all.map((x) => (
          <option value={x.plate} key={x.plate}>
            {x.plate}
          </option>
        ))}
      </select>
      <select
        className="cmin"
        aria-label="Day"
        value={H.day}
        onChange={(e) => {
          H.day = +e.target.value;
          H.t = null;
          CP.view.hist = null;
          c.keep();
        }}
      >
        {days.map(([n, l]) => (
          <option value={n} key={n}>
            {l}
          </option>
        ))}
      </select>
    </>
  );
  if (!v || !R)
    return (
      <>
        <Bar sub={co.n} />
        <div className="note">No vehicles yet.</div>
      </>
    );
  if (!R.pts.length)
    return (
      <>
        <Bar sub={co.n}>{ctl}</Bar>
        <div className="note">{v.plate} has not sent any data (YTT).</div>
      </>
    );
  if (H.t == null || H.t < R.t0 || H.t > R.t1) H.t = R.t0;
  const at = H.t;
  const cp = cpAt(R, at)!,
    xy = (p: { x: number; y: number }) => p.x.toFixed(2) + ',' + p.y.toFixed(2),
    line = R.pts.map(xy).join(' '),
    done = R.pts
      .filter((p) => p.t <= at)
      .map(xy)
      .concat([xy(cp)])
      .join(' ');
  const d0 = cpD0(z, +H.day);
  const ev = cpEvents(s, co.id, z).filter(
    (e) => e.v.plate === v.plate && e.at >= d0 && e.at < d0 + 864e5,
  );
  const seek = (t: number) => {
    H.t = t;
    c.keep();
  };
  return (
    <>
      <Bar sub={co.n + ' · ' + v.plate + ' · ' + R.trips.length + ' trips'}>{ctl}</Bar>
      <div className="cplive">
        <aside className="cpside cphp">
          <h4>Distance Duration</h4>
          <div className="vtbx cpbx2">
            {(
              [
                ['Distance', cpKm(R.dist)],
                ['Running', cpDur(R.run)],
                ['Idle', cpDur(R.idle)],
                ['Stopped', cpDur(R.stop)],
                ['Max speed', R.max + ' km/h'],
                [
                  'Avg speed',
                  (R.run ? Math.round((R.dist * 0.111) / (R.run / 36e5)) : 0) + ' km/h',
                ],
              ] as [string, string][]
            ).map(([l, x]) => (
              <div className="vtbox" key={l}>
                <span className="vtbxh">{l}</span>
                <b>{x}</b>
              </div>
            ))}
          </div>
          <h4>Stops ({R.stops.length})</h4>
          {R.stops.length ? (
            R.stops.map((st, i) => (
              <button type="button" className="cpli" key={i} onClick={() => seek(st.t0)}>
                <i style={{ background: '#F90507' }} />
                <span>
                  <b>
                    {i + 1}. {cpHM(z, st.t0)} – {cpHM(z, st.t1)}
                  </b>
                  <small>{st.loc}</small>
                </span>
                <em>{cpDur(st.t1 - st.t0)}</em>
              </button>
            ))
          ) : (
            <div className="hint">No stops</div>
          )}
          <h4>Alerts on this day ({ev.length})</h4>
          {ev.length ? (
            ev.map((e) => (
              <button type="button" className="cpli" key={e.id} onClick={() => seek(e.at)}>
                <i style={{ background: VTG[SEV_TONE[e.sev!] || 'blue']![1] }} />
                <span>
                  <b>{e.n}</b>
                  <small>
                    {cpHM(z, e.at)} · {e.sev}
                  </small>
                </span>
              </button>
            ))
          ) : (
            <div className="hint">None</div>
          )}
        </aside>
        <div className="cpmain">
          <CpMap
            id="hist"
            city={cpCity(co)}
            veh={[]}
            fit={R.pts}
            minW={40}
            h="calc(100vh - 300px)"
            keep={c.keep}
            extra={(sc) => (
              <>
                <polyline points={line} className="cprt0" />
                <polyline points={done} className="cprt1" />
                {R.stops.map((st, i) => (
                  <g key={i} transform={`translate(${st.x.toFixed(2)} ${st.y.toFixed(2)})`}>
                    <circle r={sc * 0.9} fill="#fff" stroke="#F90507" strokeWidth={sc * 0.3} />
                    <text className="cpml" y={sc * 0.4} style={{ fontSize: sc + 'px' }}>
                      {i + 1}
                    </text>
                  </g>
                ))}
                <g transform={`translate(${R.pts[0]!.x.toFixed(2)} ${R.pts[0]!.y.toFixed(2)})`}>
                  <circle r={sc * 1.1} fill="#009863" />
                </g>
              </>
            )}
            top={(sc) => (
              <g transform={`translate(${cp.x.toFixed(2)} ${cp.y.toFixed(2)})`}>
                <circle r={sc * 1.6} fill="#0363FF" stroke="#fff" strokeWidth={sc * 0.35} />
              </g>
            )}
          />
          <div className="cpplay">
            <button
              type="button"
              className="cta"
              aria-label={H.play ? 'Pause' : 'Play'}
              onClick={() => {
                H.play = !H.play;
                c.keep();
              }}
            >
              {H.play ? (
                <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" />
                  <rect x="14" y="5" width="4" height="14" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
                  <path d="M7 5v14l12-7z" />
                </svg>
              )}
              {H.play ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              className="btn2"
              onClick={() => {
                H.play = false;
                H.t = null;
                c.keep();
              }}
            >
              Stop
            </button>
            <input
              type="range"
              min={R.t0}
              max={R.t1}
              step={30000}
              value={at}
              aria-label="Playback position"
              onChange={(e) => seek(+e.target.value)}
            />
            <b>{cpHM(z, at)}</b>
            <span>{cp.spd} km/h</span>
            <select
              className="cmin"
              aria-label="Playback speed"
              value={H.spd}
              onChange={(e) => {
                H.spd = +e.target.value;
                c.keep();
              }}
            >
              {[1, 2, 4, 8].map((n) => (
                <option value={n} key={n}>
                  {n}x
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------- Alerts (cpAlertsView) ---------- */
const PERIODS = [
  'Today',
  'Yesterday',
  'This week',
  'This month',
  'Last 7 days',
  'Last 30 days',
  'Custom range',
];
function AlertsView(c: Ctx) {
  const { s, co, z, go } = c;
  const ev = cpEvents(s, co.id, z),
    [from, to] = cpPeriod(z, CPV.aper, CPV.afrom, CPV.ato),
    names = [...new Set(ev.map((e) => e.n!))].sort();
  const per = ev.filter((e) => e.at >= from && e.at < to),
    list = per.filter(
      (e) =>
        (!CPV.asev || e.sev === CPV.asev) &&
        (!CPV.aname || e.n === CPV.aname) &&
        (CPV.ast === 'All' || e.status === CPV.ast) &&
        cpQ(c, e.v),
    );
  const set = (k: 'aper' | 'asev' | 'aname' | 'ast' | 'afrom' | 'ato', v: string) => {
    CPV[k] = v;
    c.keep();
  };
  const sevN = (x: string) => per.filter((e) => e.sev === x).length;
  const tiles: Tile[] = [
    ['Total', per.length, 'In the period', 'grey', 'bell'],
    ...['Critical', 'High', 'Medium', 'Low'].map(
      (x) =>
        [
          x,
          sevN(x),
          vtPct(sevN(x), per.length),
          SEV_TONE[x]!,
          'bell',
          () => set('asev', x),
        ] as Tile,
    ),
    [
      'Active',
      per.filter((e) => e.status === 'Active').length,
      'Need action',
      'red',
      'info',
      () => set('ast', 'Active'),
    ],
    [
      'Resolved',
      per.filter((e) => e.status === 'Resolved').length,
      'Closed',
      'green',
      'check',
      () => set('ast', 'Resolved'),
    ],
    ['Vehicles', new Set(per.map((e) => e.v.plate)).size, 'With alerts', 'blue', 'truck'],
  ];
  const today = cpTodayIso(z);
  const hasCfg = Object.keys((s.acStore[co.id] || { cfg: {} }).cfg || {}).length > 0;
  return (
    <>
      <Bar sub={co.n}>
        <Search c={c} ph="Search vehicle" />
        <select
          className="cmin"
          aria-label="Alert Name"
          value={CPV.aname}
          onChange={(e) => set('aname', e.target.value)}
        >
          <option value="">All alerts</option>
          {names.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <select
          className="cmin"
          aria-label="Severity"
          value={CPV.asev}
          onChange={(e) => set('asev', e.target.value)}
        >
          <option value="">All severities</option>
          {['Critical', 'High', 'Medium', 'Low'].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <button type="button" className="btn2" onClick={() => go('alertconfig')}>
          <Ic n="sliders" s={13} />
          Alert Configuration
        </button>
      </Bar>
      <div className="cpchips">
        {PERIODS.map((p) => (
          <button
            type="button"
            key={p}
            className={'cpchip' + (CPV.aper === p ? ' on' : '')}
            onClick={() => set('aper', p)}
          >
            {p}
          </button>
        ))}
        {CPV.aper === 'Custom range' ? (
          <>
            <input
              type="date"
              className="cmin cpdt"
              value={CPV.afrom || today}
              aria-label="From"
              onChange={(e) => set('afrom', e.target.value)}
            />
            <input
              type="date"
              className="cmin cpdt"
              value={CPV.ato || today}
              aria-label="To"
              onChange={(e) => set('ato', e.target.value)}
            />
          </>
        ) : null}
        <span className="sp" />
        {['Active', 'Resolved', 'All'].map((p) => (
          <button
            type="button"
            key={p}
            className={'cpchip' + (CPV.ast === p ? ' on' : '')}
            onClick={() => set('ast', p)}
          >
            {p} <b>{p === 'All' ? per.length : per.filter((e) => e.status === p).length}</b>
          </button>
        ))}
      </div>
      <div className="vtpad" style={{ padding: 0 }}>
        <VtStatus
          title="Alert Summary"
          sub={
            CPV.aper === 'Custom range'
              ? (CPV.afrom || today) + ' to ' + (CPV.ato || today)
              : CPV.aper
          }
          tiles={tiles}
        />
      </div>
      <div className="card">
        <div className="gridwrap cmtw">
          <table className="cmtbl vttbl">
            <thead>
              <tr>
                <th>Time</th>
                <th>Alert Name</th>
                <th>Vehicle</th>
                <th>Driver</th>
                <th>Location</th>
                <th>Severity</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.length ? (
                list.slice(0, 200).map((e) => (
                  <tr key={e.id}>
                    <td>
                      {cpDay(z, e.at)} {cpHM(z, e.at)}
                    </td>
                    <td className="key">{e.n}</td>
                    <td>{e.v.plate}</td>
                    <td>{e.v.driver}</td>
                    <td>{e.v.loc}</td>
                    <td>
                      <span
                        className={
                          'pill ' +
                          (e.sev === 'Critical' ? 'bad' : e.sev === 'High' ? 'warn' : 'neu')
                        }
                      >
                        {e.sev}
                      </span>
                    </td>
                    <td>
                      {e.status === 'Active' ? (
                        <span className="pill bad">Active</span>
                      ) : (
                        <>
                          <span className="pill ok">Resolved</span>
                          <div className="hint">{e.by}</div>
                        </>
                      )}
                    </td>
                    <td>
                      {e.status === 'Active' ? (
                        <button
                          type="button"
                          className="btn2"
                          onClick={() => {
                            update((st) => cpResolve(st, co.id, e));
                            c.toast('Alert resolved');
                          }}
                        >
                          Resolve
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="btn2"
                        onClick={() => go('cphist', e.v.plate, e.at)}
                      >
                        <Ic n="route" s={13} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="hint">
                    {hasCfg
                      ? 'No alerts in this period'
                      : 'No alerts are configured yet. Set them up in Alert Configuration.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

/* ---------- Reports (caReportsView) ---------- */
function ReportsView(c: Ctx) {
  const { s, co, z } = c;
  const ids = cpRepIds(s, co),
    groups: Record<string, string[]> = {};
  ids.forEach((id) => {
    const g = s.CM.pub.rep[id].cat || 'Other';
    (groups[g] = groups[g] || []).push(id);
  });
  const sel = CPV.rep && ids.includes(CPV.rep) ? CPV.rep : null,
    per = CPV.repPer || sVal(s, co, 'rrange') || 'Today',
    grpAll = [...new Set(cpFleet(s, co.id).map((v) => v.grp))],
    out = CPV.repOut && CPV.repOut.id === sel ? CPV.repOut : null,
    q = (CPV.q[c.page] || '').toLowerCase(),
    today = cpTodayIso(z);
  const r = sel ? s.CM.pub.rep[sel] : null;
  const setF = (k: 'repPer' | 'repGrp' | 'rfrom' | 'rto', v: string) => {
    CPV[k] = v;
    CPV.repOut = null;
    c.keep();
  };
  return (
    <>
      <Bar sub={co.n + ' · ' + ids.length + ' reports from its solutions'} />
      <div className="cplive">
        <aside className="cpside cprl">
          <Search c={c} ph="Search reports" />
          {ids.length ? (
            Object.entries(groups).map(([g, l]) => (
              <Fragment key={g}>
                <h4>{g}</h4>
                {l
                  .filter((id) => !q || s.CM.pub.rep[id].n.toLowerCase().includes(q))
                  .map((id) => (
                    <button
                      type="button"
                      key={id}
                      className={'cpli' + (id === sel ? ' on' : '')}
                      onClick={() => {
                        CPV.rep = id;
                        CPV.repOut = null;
                        c.keep();
                      }}
                    >
                      <i style={{ background: '#009863' }} />
                      <span>
                        <b>{s.CM.pub.rep[id].n}</b>
                        <small>
                          {co.sol
                            .filter((k) => repOf(s, co, k).includes(id))
                            .map((k) => solName(s, k))
                            .join(', ')}
                        </small>
                      </span>
                    </button>
                  ))}
              </Fragment>
            ))
          ) : (
            <div className="hint">No reports are assigned to this company.</div>
          )}
        </aside>
        <div className="cpmain cpscroll">
          {!r ? (
            <div className="note">Choose a report on the left.</div>
          ) : (
            <>
              <div className="card">
                <div className="chead">
                  <h3>{r.n}</h3>
                  <span className="sp" />
                  <small>{r.desc || ''}</small>
                </div>
                <div className="cmform" style={{ padding: '0 12px 12px' }}>
                  <label className="cmf">
                    <span>Period</span>
                    <select
                      className="cmin"
                      value={per}
                      onChange={(e) => setF('repPer', e.target.value)}
                    >
                      {[
                        'Today',
                        'Yesterday',
                        'This week',
                        'Last 7 days',
                        'This month',
                        'Custom range',
                      ].map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                  {per === 'Custom range' ? (
                    <>
                      <label className="cmf">
                        <span>From</span>
                        <input
                          type="date"
                          className="cmin"
                          value={CPV.rfrom || today}
                          onChange={(e) => setF('rfrom', e.target.value)}
                        />
                      </label>
                      <label className="cmf">
                        <span>To</span>
                        <input
                          type="date"
                          className="cmin"
                          value={CPV.rto || today}
                          onChange={(e) => setF('rto', e.target.value)}
                        />
                      </label>
                    </>
                  ) : null}
                  <label className="cmf">
                    <span>Vehicles</span>
                    <select
                      className="cmin"
                      value={CPV.repGrp}
                      onChange={(e) => setF('repGrp', e.target.value)}
                    >
                      <option value="">All groups</option>
                      {grpAll.map((g) => (
                        <option key={g}>{g}</option>
                      ))}
                    </select>
                  </label>
                  <div className="cmf" style={{ justifyContent: 'flex-end' }}>
                    <span>&nbsp;</span>
                    <button
                      type="button"
                      className="cta"
                      onClick={() => {
                        CPV.repOut = cpRepRun(
                          s,
                          co.id,
                          sel!,
                          per,
                          CPV.repGrp,
                          z,
                          CPV.rfrom,
                          CPV.rto,
                        );
                        c.keep();
                      }}
                    >
                      <Ic n="reports" s={14} />
                      Generate
                    </button>
                  </div>
                </div>
              </div>
              {out ? (
                <div className="card">
                  <div className="chead">
                    <h3>
                      {out.name} · {out.per} · {out.grp}
                    </h3>
                    <span className="sp" />
                    <small>
                      {out.rows.length} rows · generated {cpHM(z, out.at)} · times in {out.tz}
                    </small>
                    <button
                      type="button"
                      className="btn2"
                      onClick={() => {
                        downloadCsv(
                          (co.code || co.n).replace(/\W+/g, '-') +
                            '-' +
                            out.name.replace(/\W+/g, '-'),
                          out.cols,
                          out.rows,
                        );
                        update((st) => cpRepAudit(st, co.id, out));
                        c.toast('Report exported');
                      }}
                    >
                      <Ic n="download" s={13} />
                      Export CSV
                    </button>
                  </div>
                  <div className="gridwrap cmtw">
                    <table className="cmtbl vttbl">
                      <thead>
                        <tr>
                          {out.cols.map((h) => (
                            <th key={h}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {out.rows.length ? (
                          out.rows.slice(0, 300).map((rw, i) => (
                            <tr key={i}>
                              {rw.map((x, j) => (
                                <td key={j} className={j === 0 ? 'key' : undefined}>
                                  {String(x)}
                                </td>
                              ))}
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={out.cols.length} className="hint">
                              No data for this period
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </>
  );
}

/* ---------- All my apps (cpAppsView) ---------- */
const APP: Record<string, [string, string, string]> = {
  vt: ['cdash', 'route', 'Live tracking, history, alerts and reports'],
  fm: ['cpfuel', 'fuel', 'Fuel level, consumption, refuels and theft'],
  tm: ['cptemp', 'freeze', 'Cold-chain temperature against each sensor range'],
  at: ['cdash', 'pin', 'Asset positions and movement'],
  wm: ['cpwaste', 'trash', 'Bin collection, missed bins and routes'],
};
function AppsView(c: Ctx) {
  const { s, co, go } = c;
  const al = caMods(s, co);
  return (
    <>
      <Bar sub={co.n + ' · ' + co.sol.length + ' apps from your subscription'} />
      <div className="cpapps">
        {co.sol.length ? (
          co.sol.map((k) => {
            const a = APP[k] || ['cdash', 'layers', ''],
              x = (co.subs || {})[k],
              st = x ? subSt(x) : 'Active',
              on = !['Removed', 'Expired'].includes(st) && al.includes(a[0]);
            return (
              <button
                type="button"
                key={k}
                className={'cpappc' + (on ? '' : ' off')}
                disabled={!on}
                onClick={on ? () => go(a[0]) : undefined}
              >
                <span className="vti" style={{ background: VTG[on ? 'green' : 'grey']![0] }}>
                  <Ic n={a[1]} s={18} />
                </span>
                <b>{solName(s, k)}</b>
                <small>{a[2]}</small>
                <span className={'pill ' + (on ? 'ok' : 'neu')}>{st}</span>
              </button>
            );
          })
        ) : (
          <div className="note">No apps in the subscription.</div>
        )}
      </div>
    </>
  );
}

/* ---------- Fuel (cpFuelView) ---------- */
function FuelView(c: Ctx) {
  const { s, co } = c;
  const fleet = cpFleet(s, co.id),
    fv = fleet.filter((v) => v.fuel),
    sum = (k: 'consumed' | 'refuel' | 'theft' | 'leak' | 'distToday' | 'idleL') =>
      Math.round(fv.reduce((a, v) => a + (+v.fuel![k] || 0), 0));
  const tiles: any[] = [
    ['With sensor', fv.length, 'of ' + fleet.length + ' vehicles', 'grey', 'fuel'],
    ['Consumed', cpNum(sum('consumed')) + ' L', 'Today', 'blue', 'fuel'],
    [
      'Refuelled',
      cpNum(sum('refuel')) + ' L',
      fv.filter((v) => v.fuel!.refuel).length + ' refuels',
      'green',
      'fuel',
    ],
    ['Theft', fv.filter((v) => v.fuel!.theft).length, cpNum(sum('theft')) + ' L', 'red', 'ban'],
    ['Leakage', fv.filter((v) => v.fuel!.leak).length, cpNum(sum('leak')) + ' L', 'orange', 'info'],
    [
      'Low fuel',
      fv.filter((v) => v.fuel!.levelPct <= v.fuel!.threshold).length,
      'Below threshold',
      'amber',
      'fuel',
    ],
    ['Distance', cpNum(sum('distToday')) + ' km', 'Today', 'teal', 'route'],
    ['Idle fuel', cpNum(sum('idleL')) + ' L', 'Engine idling', 'dark', 'minus'],
  ];
  return (
    <>
      <Bar sub={co.n + ' · GPS Fuel Monitoring · today'} />
      <div className="vtpad" style={{ padding: 0 }}>
        <VtStatus title="Fuel Summary" sub="Today" tiles={tiles} />
      </div>
      <div className="card">
        <div className="gridwrap cmtw">
          <table className="cmtbl vttbl">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Level</th>
                <th>Consumed</th>
                <th>Refuel</th>
                <th>Theft / leak</th>
                <th>Mileage</th>
                <th>Last refuel</th>
              </tr>
            </thead>
            <tbody>
              {fleet.map((v) =>
                v.fuel ? (
                  <tr key={v.plate}>
                    <td className="key">{v.plate}</td>
                    <td>
                      <span className="cplvl">
                        <i
                          style={{
                            width: v.fuel.levelPct + '%',
                            background: v.fuel.levelPct <= v.fuel.threshold ? '#F90507' : '#009863',
                          }}
                        />
                      </span>
                      {v.fuel.levelText}
                    </td>
                    <td>{v.fuel.consumed} L</td>
                    <td>{v.fuel.refuel ? v.fuel.refuel + ' L' : '—'}</td>
                    <td>
                      {v.fuel.theft ? (
                        <span className="pill bad">Theft {v.fuel.theft} L</span>
                      ) : v.fuel.leak ? (
                        <span className="pill warn">Leak {v.fuel.leak} L</span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{v.fuel.kmpl != null ? v.fuel.kmpl + ' km/L' : '—'}</td>
                    <td>
                      {v.fuel.lastRefuel.time} · {v.fuel.lastRefuel.litres} L
                    </td>
                  </tr>
                ) : (
                  <tr key={v.plate}>
                    <td className="key">{v.plate}</td>
                    <td colSpan={6} className="hint">
                      No fuel sensor or no data
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

/* ---------- Temperature (cpTempView) ---------- */
function TempView(c: Ctx) {
  const { s, co } = c;
  const fleet = cpFleet(s, co.id),
    tv = fleet.filter((v) => v.temp != null),
    bad = (v: CpVeh) => v.temp! < v.tlo! || v.temp! > v.thi!,
    lo = tv[0] ? tv[0].tlo : 2,
    hi = tv[0] ? tv[0].thi : 8;
  const spark = (v: CpVeh) => {
    const P = [...Array(12)].map(
      (_, i) => v.tlo! - 1 + (cpH(v.plate + 't' + i) % Math.round((v.thi! - v.tlo! + 3) * 10)) / 10,
    );
    P.push(v.temp!);
    const mn = v.tlo! - 2,
      mx = v.thi! + 2;
    return (
      <svg viewBox="0 0 120 30" className="cpspark">
        <rect
          x="0"
          y={30 - ((v.thi! - mn) / (mx - mn)) * 30}
          width="120"
          height={((v.thi! - v.tlo!) / (mx - mn)) * 30}
          fill="rgba(0,152,99,.12)"
        />
        <polyline
          points={P.map(
            (t, i) => i * 10 + ',' + (30 - ((t - mn) / (mx - mn)) * 30).toFixed(1),
          ).join(' ')}
          fill="none"
          stroke={bad(v) ? '#F90507' : '#0363FF'}
          strokeWidth="1.5"
        />
      </svg>
    );
  };
  const inR = tv.filter((v) => !bad(v)).length;
  const tiles: any[] = [
    ['Sensors', tv.length, 'Reporting', 'grey', 'freeze'],
    ['In range', inR, vtPct(inR, tv.length), 'green', 'check'],
    [
      'Above range',
      tv.filter((v) => v.temp! > v.thi!).length,
      'Above ' + hi + ' °C',
      'red',
      'freeze',
    ],
    [
      'Below range',
      tv.filter((v) => v.temp! < v.tlo!).length,
      'Below ' + lo + ' °C',
      'blue',
      'freeze',
    ],
    [
      'Highest',
      tv.length ? Math.max(...tv.map((v) => v.temp!)) + ' °C' : '—',
      'Now',
      'orange',
      'freeze',
    ],
    [
      'Lowest',
      tv.length ? Math.min(...tv.map((v) => v.temp!)) + ' °C' : '—',
      'Now',
      'teal',
      'freeze',
    ],
    ['No data', fleet.length - tv.length, 'Yet to Transmit', 'dark', 'ban'],
    ['Doors open', tv.filter((v) => v.h % 9 === 0).length, 'Now', 'amber', 'info'],
  ];
  return (
    <>
      <Bar
        sub={co.n + ' · range ' + lo + ' to ' + hi + ' °C from the company default sensor range'}
      />
      <div className="vtpad" style={{ padding: 0 }}>
        <VtStatus title="Temperature Summary" sub="Now" tiles={tiles} />
      </div>
      <div className="card">
        <div className="gridwrap cmtw">
          <table className="cmtbl vttbl">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Now</th>
                <th>Range</th>
                <th>Last 12 h</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {fleet.map((v) =>
                v.temp == null ? (
                  <tr key={v.plate}>
                    <td className="key">{v.plate}</td>
                    <td colSpan={4} className="hint">
                      No data
                    </td>
                  </tr>
                ) : (
                  <tr key={v.plate}>
                    <td className="key">{v.plate}</td>
                    <td>
                      <b>{v.temp} °C</b>
                    </td>
                    <td>
                      {v.tlo} to {v.thi} °C
                    </td>
                    <td>{spark(v)}</td>
                    <td>
                      <span className={'pill ' + (bad(v) ? 'bad' : 'ok')}>
                        {v.temp > v.thi!
                          ? 'Above range'
                          : v.temp < v.tlo!
                            ? 'Below range'
                            : 'In range'}
                      </span>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

/* ---------- Waste Collection (cpWasteView) ---------- */
function WasteView(c: Ctx) {
  const { s, co } = c;
  const rows = cpFleet(s, co.id)
    .filter((v) => v.st !== 'Yet to Transmit')
    .map((v) => {
      const n = 20 + (v.h % 40),
        cc = Math.min(n, Math.round(n * (0.55 + (v.h % 40) / 100))),
        m = Math.max(0, n - cc - (v.h % 3));
      return { v, n, c: cc, m, p: n - cc - m };
    });
  const t = (k: 'n' | 'c' | 'm' | 'p') => rows.reduce((a, r) => a + r[k], 0);
  const tiles: any[] = [
    ['Bins planned', t('n'), 'On routes', 'grey', 'trash'],
    ['Collected', t('c'), vtPct(t('c'), t('n')), 'green', 'check'],
    ['Missed', t('m'), vtPct(t('m'), t('n')), 'red', 'ban'],
    ['Pending', t('p'), 'Still on route', 'amber', 'info'],
    ['Vehicles', rows.length, 'On collection', 'blue', 'truck'],
    ['Routes', rows.length, 'Assigned', 'teal', 'route'],
    [
      'Late collected',
      rows.filter((r) => r.v.h % 4 === 0).length,
      'After the window',
      'orange',
      'info',
    ],
    [
      'Repeatedly missed',
      rows.filter((r) => r.v.h % 7 === 0).length,
      '3 times in 7 days',
      'dark',
      'ban',
    ],
  ];
  return (
    <>
      <Bar sub={co.n + ' · GPS RFID Waste Management · today'} />
      <div className="vtpad" style={{ padding: 0 }}>
        <VtStatus title="Collection Summary" sub="Today" tiles={tiles} />
      </div>
      <div className="card">
        <div className="gridwrap cmtw">
          <table className="cmtbl vttbl">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Driver</th>
                <th>Planned</th>
                <th>Collected</th>
                <th>Missed</th>
                <th>Pending</th>
                <th>Progress</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.v.plate}>
                  <td className="key">{r.v.plate}</td>
                  <td>{r.v.driver}</td>
                  <td>{r.n}</td>
                  <td>{r.c}</td>
                  <td>{r.m}</td>
                  <td>{r.p}</td>
                  <td>
                    <span className="cplvl">
                      <i
                        style={{
                          width: Math.round((r.c / r.n) * 100) + '%',
                          background: '#009863',
                        }}
                      />
                    </span>
                    {Math.round((r.c / r.n) * 100)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
