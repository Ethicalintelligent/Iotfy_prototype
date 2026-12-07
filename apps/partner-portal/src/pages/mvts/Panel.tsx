// MVTS - Configuration (28) › company context › Add / Edit panel (the design's openPanel,
// sectionHTML, fieldHTML and save), as React. A drawer over the right half of the page with step
// tabs (they follow the scrolling), one section per part of the form, Reset per section and for
// the whole form, required-field checks and Save.
// Built: Vehicle (General Information with category fields, Assignment with the group tree and its
// Group editor, Map & Geofence with the map preview, Fuel), Device (with Additional Device cards),
// SIM, Operator and User. The Vehicle's Tracking Options block is TrackOptions.tsx.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { Fragment, useEffect, useRef, useState } from 'react';
import { coById, update, type Company, type FieldDef, type ModDef, type State } from './data/store';
import { audit, brandName } from './data/store';
import { Ic, PhSelect } from './ui';
import { TrackOptions, newTrack, trackImei, trackMissing, type TrackState } from './TrackOptions';

type Vals = Record<string, any>;
const SECICON: Record<string, string> = {
  'Fuel Monitoring': 'fuel',
  'Digital I/O': 'target',
  'Analog I/O': 'sliders',
  'Meter Reset': 'target',
  'Eco Driving': 'sliders',
  'Temperature Sensor (One Wire)': 'target',
  'Bluetooth Sensor': 'live',
  'General Information': 'info',
  'Category Fields': 'grid',
  Assignment: 'user',
  Fuel: 'fuel',
  'Tracking Device': 'cpu',
  'Analog Settings': 'sliders',
  'Map & Geofence': 'fence',
  Documents: 'file',
};
const TDSUB = [
  'Fuel Monitoring',
  'Meter Reset',
  'Eco Driving',
  'Temperature Sensor (One Wire)',
  'Bluetooth Sensor',
  'Digital I/O',
  'Analog I/O',
];
const STEPNAME: Record<string, string | null> = {
  'General Information': 'General Info',
  'Tracking Device': 'Tracking',
  'Analog Settings': 'Analog',
  'Digital I/O': 'Digital I/O',
  'Analog I/O': 'Analog',
  'Category Fields': null,
  'Temperature Sensor (One Wire)': 'One Wire',
  'Bluetooth Sensor': 'Bluetooth',
};
const CATFIELDS: Record<string, string[]> = {
  'Goods Carrier': ['Load Capacity (Kg)', 'Body Type'],
  'Staff Transport': ['Seating Capacity', 'Route Name'],
  Passenger: ['Seating Capacity', 'Permit Type'],
  'Service Vehicle': ['Service Kit Id', 'Coverage Area'],
  'Last Mile': ['Parcel Capacity', 'Delivery Zone'],
  Car: [],
};
const CATTYPES: Record<string, string[]> = {
  'Goods Carrier': ['Mini Truck', 'Truck', 'Van'],
  'Staff Transport': ['Bus', 'Van (Passenger)'],
  Passenger: ['Sedan', 'Sedan (EV)'],
  'Service Vehicle': ['Van', 'Two-Wheeler'],
  'Last Mile': ['Two-Wheeler', 'Mini Truck'],
  Car: ['Sedan', 'Sedan (EV)'],
};
export const GEOFENCES: Record<string, string[]> = {
  Circle: ['Guindy Service Hub', 'Sriperumbudur Plant', 'Poonamallee Depot', 'Hosur Service Hub'],
  'Free Form': [
    'Ambattur Depot',
    'Harbour Restricted',
    'OMR Night Parking',
    'Oragadam Customer Yard',
    'Manali Refinery Zone',
    'Sholinganallur Parking',
  ],
  'Road Map': ['Bengaluru Ring Corridor'],
  Landmark: ['Tiruvallur Warehouse'],
};
const ZPOS: Record<string, [number, number, string]> = {
  'Guindy Service Hub': [330, 220, 'c'],
  'Sriperumbudur Plant': [180, 140, 'c'],
  'Poonamallee Depot': [500, 130, 'c'],
  'Hosur Service Hub': [560, 300, 'c'],
  'Ambattur Depot': [250, 300, 'p'],
  'Harbour Restricted': [440, 320, 'p'],
  'OMR Night Parking': [620, 200, 'p'],
  'Oragadam Customer Yard': [120, 260, 'p'],
  'Manali Refinery Zone': [380, 90, 'p'],
  'Sholinganallur Parking': [680, 320, 'p'],
  'Bengaluru Ring Corridor': [400, 200, 'r'],
  'Tiruvallur Warehouse': [150, 80, 'l'],
};
const ZCOL = ['#03AD86', '#025EFE', '#F76C09', '#C3161A', '#07B1B4', '#E3940E'];
/** The design's group tree (in memory, as in the design). [name, level] */
let GROUPS: [string, number][] = [
  ['North Region', 0],
  ['South Region', 1],
  ['Fleet A', 2],
  ['Fleet B', 2],
  ['West Region', 0],
  ['Service Fleet', 1],
];
const NUM_ONLY = ['f_mileage', 'f_fuel_tank_capacity', 'f_oil_tank_capacity'];

/* ---------- the design's helpers ---------- */
const opts = (o: string) =>
  o && o.includes(',') && !/list|e\.g\./i.test(o)
    ? o
        .split(/,\s*/)
        .map((x) => x.replace(/\s*\(default\)/, '').replace(/^\(?DI 1.*$/, ''))
        .filter(Boolean)
    : [];
export const fid = (n: string) => 'f_' + n.toLowerCase().replace(/[^a-z0-9]+/g, '_');
const idOf = (f: FieldDef) => f.id || fid(f.n);
const defOf = (f: FieldDef) => ((f.o.match(/([^,]+?) \(default\)/) || [])[1] || '').trim();
function listOf(s: State, coId: string, f: FieldDef, isCatVehicle: boolean): string[] {
  const rows = s.rows[coId] || {};
  if (f.n === 'City') return ['Chennai', 'Bengaluru', 'Coimbatore', 'Kochi', 'Visakhapatnam'];
  if (f.n === 'State') return ['Tamil Nadu', 'Karnataka', 'Kerala', 'Andhra Pradesh'];
  if (f.n === 'Fleet Manager') return ['Priya Nair', 'Karthik R', 'Sneha Iyer', 'Rahul Verma'];
  if (f.n === 'Supervisor') return ['Vikram Shetty', 'Meera Joseph', 'Arun Prasad', 'Divya Menon'];
  if (f.n === 'Operator')
    return ['Ravi Kumar', 'Anitha S', 'Mohan Das', 'Suresh Babu', 'Vignesh M', 'Deepa R'];
  if (/^(Secondary )?Device$/.test(f.n) && !/Radio/.test(f.t))
    return (rows.device || []).filter((r) => r[1] === 'In Stock').map((r) => r[0]!);
  if (/SIM Card Number/.test(f.n))
    return (rows.sim || []).filter((r) => r[1] === 'Unpaired').map((r) => r[0]!);
  if (f.n === 'Year') return ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019'];
  if (f.n === 'Expiry Reminder') return ['7 days before', '15 days before', '30 days before'];
  void isCatVehicle;
  return opts(f.o);
}
/** Initial value of a field (the design's defaults: "(default)" option, first category, radios). */
function initVal(f: FieldDef, isCatVehicle: boolean): any {
  const t = f.t;
  if (/^Dropdown/.test(t) && !/Reverse/.test(t))
    return isCatVehicle ? defOf(f) || opts(f.o)[0] || '' : defOf(f);
  if (t === 'Radio')
    return (f.o.split(/,\s*/).find((x) => /\(default\)/.test(x)) || '').replace(' (default)', '');
  if (t === 'Number (step)') return '0.0';
  if (t === 'Toggle') return false;
  return '';
}

function mapSVG(zones: string[]) {
  let h = `<rect width="800" height="420" fill="#EFEBDD"/>
  <rect x="40" y="250" width="120" height="90" rx="6" fill="#D6E8C8"/><rect x="560" y="40" width="150" height="70" rx="6" fill="#D6E8C8"/><rect x="300" y="330" width="90" height="70" rx="6" fill="#D6E8C8"/>
  <path d="M0 120 C200 100 300 180 800 150" stroke="#fff" stroke-width="14" fill="none"/>
  <path d="M0 330 C250 300 520 380 800 300" stroke="#fff" stroke-width="10" fill="none"/>
  <path d="M260 0 C300 140 360 260 330 420" stroke="#F5D67A" stroke-width="16" fill="none"/>
  <path d="M260 0 C300 140 360 260 330 420" stroke="#E8BE4F" stroke-width="2" fill="none" stroke-dasharray="10 8"/>
  <path d="M600 0 C580 120 640 260 700 420" stroke="#fff" stroke-width="10" fill="none"/>
  <path d="M0 220 L800 240" stroke="#fff" stroke-width="6" fill="none"/>
  <path d="M120 0 L160 420" stroke="#fff" stroke-width="5" fill="none"/>
  <text x="420" y="60" font-family="Inter,sans-serif" font-size="14" font-weight="700" fill="#9FB6B0" letter-spacing="2">GUINDY</text>
  <text x="560" y="390" font-family="Inter,sans-serif" font-size="14" font-weight="700" fill="#9FB6B0" letter-spacing="2">NANDANAM</text>
  <text x="40" y="200" font-family="Inter,sans-serif" font-size="12" font-weight="600" fill="#B2A98A">Anna Salai</text>`;
  zones.forEach((z, i) => {
    const [x, y, t] = ZPOS[z] || [400, 210, 'c'];
    const c = ZCOL[i % ZCOL.length];
    if (t === 'c')
      h += `<circle cx="${x}" cy="${y}" r="60" fill="${c}" fill-opacity=".22" stroke="${c}" stroke-width="2.5"/><circle cx="${x}" cy="${y}" r="5" fill="${c}"/>`;
    else if (t === 'r')
      h += `<path d="M${x - 200} ${y + 60} C${x - 80} ${y - 90} ${x + 80} ${y + 90} ${x + 200} ${y - 60}" stroke="${c}" stroke-opacity=".5" stroke-width="22" fill="none" stroke-linecap="round"/>`;
    else if (t === 'l')
      h += `<circle cx="${x}" cy="${y}" r="16" fill="${c}"/><circle cx="${x}" cy="${y}" r="6" fill="#fff"/>`;
    else
      h += `<polygon points="${x - 50},${y - 40} ${x + 40},${y - 55} ${x + 60},${y + 10} ${x + 10},${y + 55} ${x - 55},${y + 25}" fill="${c}" fill-opacity=".22" stroke="${c}" stroke-width="2.5"/>`;
  });
  return h;
}
/** The design's demo map with controls (mapBox). */
export function MapBox({ zones, note }: { zones: string[]; note?: [string, string] }) {
  return (
    <div className="mapbox">
      <svg
        className="map"
        viewBox="0 0 800 420"
        preserveAspectRatio="xMidYMid slice"
        aria-label="Map"
        dangerouslySetInnerHTML={{ __html: mapSVG(zones) }}
      />
      <div className="mapctl">
        <button type="button" aria-label="Zoom in">
          <Ic n="plus" s={14} />
        </button>
        <button type="button" aria-label="Zoom out">
          <Ic n="minus" s={14} />
        </button>
        <button type="button" aria-label="Locate">
          <Ic n="target" s={14} />
        </button>
        <button type="button" aria-label="Layers">
          <Ic n="layers" s={14} />
        </button>
      </div>
      {!zones.length && note ? (
        <div className="mapnote">
          <b>{note[0]}</b>
          {note[1]}
        </div>
      ) : null}
    </div>
  );
}

/* ---------------------------------- panel ---------------------------------- */
export function Panel(p: {
  s: State;
  co: Company;
  m: ModDef;
  /** index of the row being edited, or null for Add */
  edit: number | null;
  onClose: () => void;
  toast: (msg: string) => void;
}) {
  const { s, co, m, edit } = p;
  const mod = m.id;
  const isEdit = edit != null;
  const rows: string[][] = (s.rows[co.id] || {})[mod] || [];
  const top = m.sections.filter(
    (x) => !(mod === 'vehicle' && TDSUB.includes(x.name)) && x.name !== 'Category Fields',
  );
  const allFields = m.sections.flatMap((x) => x.fields);
  const catNames = new Set(Object.values(CATFIELDS).flat());

  /* initial values: defaults, then the edited row's grid values, then the saved form */
  const initial = (): {
    v: Vals;
    groups: string[];
    gz: string[];
    cards: Vals[];
    trk: TrackState;
  } => {
    const v: Vals = {};
    allFields.forEach((f) => {
      const id = idOf(f);
      if (!(id in v)) v[id] = initVal(f, f.n === 'Category' && mod === 'vehicle');
    });
    let groups: string[] = [];
    let gz: string[] = [];
    let cards: Vals[] = [];
    let trk: TrackState = newTrack();
    if (isEdit) {
      const row = rows[edit]!;
      allFields.forEach((f) => {
        const k = m.grid.findIndex(
          (c) =>
            c.toLowerCase() === f.n.toLowerCase() ||
            (c === 'Odometer' && f.n === 'Odometer Value') ||
            (c === 'Status' && f.n === 'Asset Status') ||
            (c === 'Email Address' && f.n === 'Email Id') ||
            (c === 'Contact Number' && f.n === 'Mobile Number') ||
            (c === 'License' && f.n === 'License Number') ||
            (c === 'Manufacturer' && f.n === 'Manufacturer Name'),
        );
        if (k >= 0 && row[k] != null) v[idOf(f)] = row[k];
      });
      if (mod === 'vehicle') v.f_category = row[7];
      const saved = ((s.forms[co.id] || {})[mod] || {})[keyOf(mod, row)];
      if (saved) {
        Object.assign(v, saved.v || {});
        groups = saved.groups || [];
        gz = saved.gz || [];
        cards = saved.cards || [];
        if (saved.trk) trk = saved.trk;
      }
    }
    return { v, groups, gz, cards, trk };
  };
  const init = useRef(initial());
  const [v, setV] = useState<Vals>(init.current.v);
  const [groups, setGroups] = useState<string[]>(init.current.groups);
  const [gz, setGz] = useState<string[]>(init.current.gz);
  const [cards, setCards] = useState<Vals[]>(init.current.cards);
  const [trk, setTrk] = useState<TrackState>(init.current.trk);
  const [gOpen, setGOpen] = useState(false);
  const [, setGVer] = useState(0);
  const [stepOn, setStepOn] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const set = (id: string, val: any) =>
    setV((o) => ({
      ...o,
      [id]: NUM_ONLY.includes(id)
        ? String(val)
            .replace(/[^0-9.]/g, '')
            .replace(/(\..*)\./g, '$1')
        : val,
    }));

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !gOpen) p.onClose();
    };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [gOpen, p]);

  const title = (isEdit ? `Edit ${m.label}` : m.add) + ' · ' + co.n;
  const steps = top.filter((x) => STEPNAME[x.name] !== null);
  const onScroll = () => {
    const f = formRef.current;
    if (!f) return;
    let on = 0;
    steps.forEach((x, i) => {
      const t = f.querySelector<HTMLElement>('#sec_' + fid(x.name));
      if (t && t.offsetTop - f.offsetTop - 40 <= f.scrollTop) on = i;
    });
    setStepOn(on);
  };
  const goStep = (name: string) => {
    const f = formRef.current;
    const t = f && f.querySelector<HTMLElement>('#sec_' + fid(name));
    if (f && t) f.scrollTo({ top: t.offsetTop - f.offsetTop - 6, behavior: 'smooth' });
  };

  /* ---------- one field (the design's fieldHTML) ---------- */
  const field = (
    f: FieldDef,
    vals = v,
    setter: (id: string, x: any) => void = set,
    idMap: (id: string) => string = (x) => x,
  ) => {
    const id0 = idOf(f);
    const id = idMap(id0);
    const t = f.t;
    const isCat = f.n === 'Category' && mod === 'vehicle';
    const addBtn = /\+ Add/.test(t) ? (
      <button
        type="button"
        className="addl"
        onClick={(e) => {
          e.preventDefault();
          if (f.n === 'Group') setGOpen(true);
          else p.toast('Opens quick add');
        }}
      >
        + Add
      </button>
    ) : null;
    const lab = (forAttr = true) => (
      <label htmlFor={forAttr ? id : undefined} data-for={forAttr ? undefined : id}>
        {f.n}
        {f.r ? (
          <>
            {' '}
            <span className="req">*</span>
          </>
        ) : null}
        {addBtn}
      </label>
    );
    const wide = /Address Line|Device Selection/.test(f.n) ? ' s3' : '';
    const val = vals[id0] ?? '';
    if (/^Auto|Toggle \(grid\)|Button/.test(t)) return null;
    if (/^Dropdown/.test(t) && !/Reverse/.test(t)) {
      let list = listOf(s, co.id, f, isCat);
      if (f.n === 'Type' && mod === 'vehicle') list = CATTYPES[vals.f_category] || [];
      return (
        <div className="f" key={id}>
          {lab()}
          {isCat ? (
            <select id={id} data-cat="" value={val} onChange={(e) => setter(id0, e.target.value)}>
              {list.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          ) : (
            <PhSelect
              className=""
              id={id}
              value={val}
              onChange={(x) => setter(id0, x)}
              empty={f.n}
              opts={list.map((x) => [x, x])}
            />
          )}
        </div>
      );
    }
    if (t === 'Toggle')
      return (
        <div className="f" key={id}>
          <span className="lbl">{f.n}</span>
          <div style={{ height: 32, display: 'flex', alignItems: 'center' }}>
            <button
              type="button"
              className={'switch' + (val ? ' on' : '')}
              aria-label={f.n}
              onClick={() => setter(id0, !val)}
            />
          </div>
        </div>
      );
    if (t === 'Number (step)')
      return (
        <div className="f" key={id}>
          {lab()}
          <input
            className="in"
            type="number"
            step="0.1"
            id={id}
            value={val}
            onChange={(e) => setter(id0, e.target.value)}
          />
        </div>
      );
    if (t === 'Date' || t === 'Password')
      return (
        <div className="f" key={id}>
          {lab()}
          <input
            className="in"
            type={t === 'Date' ? 'date' : 'password'}
            id={id}
            placeholder={t === 'Password' ? '••••••••' : undefined}
            value={val}
            onChange={(e) => setter(id0, e.target.value)}
          />
        </div>
      );
    if (t === 'Radio')
      return (
        <div className={'f' + wide} key={id}>
          <span className="lbl">
            {f.n}
            {f.r ? (
              <>
                {' '}
                <span className="req">*</span>
              </>
            ) : null}
          </span>
          <div className="radios">
            {opts(f.o).map((x) => (
              <label key={x}>
                <input
                  type="radio"
                  name={id}
                  value={x}
                  checked={val === x}
                  onChange={() => setter(id0, x)}
                />
                {x}
              </label>
            ))}
          </div>
        </div>
      );
    if (/^File upload/.test(t)) {
      const pick = (e: React.MouseEvent) => {
        e.preventDefault();
        p.toast('Opens file picker');
      };
      if (f.n === 'Attach ID Proof' || f.n === 'License Proof' || f.n === 'Vehicle Photo')
        return (
          <div className="f" key={id}>
            {lab(false)}
            <button
              type="button"
              className="attach"
              style={{ color: 'var(--ink)', fontWeight: 500 }}
              onClick={pick}
            >
              <Ic n="upload" s={15} />
              Choose File
            </button>
          </div>
        );
      return (
        <div className={'f ' + (f.n === 'Documents' ? 's3x' : 's3')} key={id}>
          {lab(false)}
          <div className="docrow">
            <button type="button" className="attach" onClick={pick}>
              <Ic n="upload" s={15} />
              Attach Files
            </button>
            <div className="drop">No files attached yet</div>
            <span className="hint">PDF, JPG or PNG · up to 20 MB per file</span>
          </div>
        </div>
      );
    }
    if (/^Tree/.test(t) && f.n === 'Group')
      return (
        <div className="f" style={{ gridRow: 'span 3' }} key={id}>
          {lab(false)}
          <div className="tree" data-gtree="">
            {GROUPS.map(([g, l]) => (
              <label className={'t' + l} key={g}>
                <input
                  type="checkbox"
                  checked={groups.includes(g)}
                  onChange={(e) =>
                    setGroups(e.target.checked ? [...groups, g] : groups.filter((x) => x !== g))
                  }
                />
                {g}
              </label>
            ))}
          </div>
        </div>
      );
    const ph = t === 'Number' && f.o && f.o.length < 8 ? f.o : f.o.startsWith('e.g.') ? f.o : '';
    return (
      <div className={'f' + wide} key={id}>
        {lab()}
        <input
          className="in"
          id={id}
          inputMode={t === 'Number' ? 'decimal' : undefined}
          placeholder={ph}
          value={val}
          onChange={(e) => setter(id0, e.target.value)}
        />
      </div>
    );
  };

  /* ---------- sections (the design's sectionHTML) ---------- */
  const resetSec = (fields: FieldDef[]) => {
    const nv = { ...v };
    fields.forEach((f) => (nv[idOf(f)] = initVal(f, f.n === 'Category' && mod === 'vehicle')));
    setV(nv);
    if (fields.some((f) => f.n === 'Group')) setGroups([]);
    if (fields.some((f) => f.n === 'Geofence')) setGz([]);
    if (fields.some((f) => f.n === 'Tracking Type')) setTrk(newTrack());
  };
  const section = (sec: { name: string; fields: FieldDef[] }) => {
    const name = sec.name;
    let inner: React.ReactNode;
    if (name === 'Map & Geofence')
      inner = (
        <div className="mapform">
          <div className="f">
            <span className="lbl">
              Geofence{' '}
              <button
                type="button"
                className="addl"
                onClick={(e) => (e.preventDefault(), p.toast('Opens quick add'))}
              >
                + Add
              </button>
            </span>
            <div className="tree" style={{ maxHeight: 240 }}>
              {Object.entries(GEOFENCES).map(([shape, list]) => (
                <Fragment key={shape}>
                  <label>
                    <Ic n="chevd" s={13} />
                    {shape}
                    <span className="cnt">{list.length}</span>
                  </label>
                  {list.map((z) => (
                    <label className="t1" key={z}>
                      <input
                        type="checkbox"
                        data-gz={z}
                        checked={gz.includes(z)}
                        onChange={(e) =>
                          setGz(e.target.checked ? [...gz, z] : gz.filter((x) => x !== z))
                        }
                      />
                      {z}
                    </label>
                  ))}
                </Fragment>
              ))}
            </div>
          </div>
          <div className="f">
            <span className="lbl">Fence Map Area</span>
            <div id="fenceMap">
              <MapBox
                zones={gz}
                note={['No geofence selected', 'Tick a fence on the left to draw it here']}
              />
            </div>
          </div>
        </div>
      );
    else if (name === 'Assignment') {
      const left = sec.fields.filter((f) => f.n !== 'Group');
      const grp = sec.fields.find((f) => f.n === 'Group')!;
      inner = (
        <div className="asg">
          <div className="asg-l">{left.map((f) => field(f))}</div>
          <div className="asg-r">{field(grp)}</div>
        </div>
      );
    } else if (name === 'Additional Device')
      inner = (
        <>
          <div id="addcards">
            {cards.map((c, i) => (
              <div className="addpop" data-card="" key={i}>
                <div className="addpop-h">
                  <span>{i + 1} - Secondary Device</span>
                  <button
                    type="button"
                    className="addl"
                    style={{ color: 'var(--danger)' }}
                    onClick={(e) => {
                      e.preventDefault();
                      setCards(cards.filter((_, j) => j !== i));
                    }}
                  >
                    Remove
                  </button>
                </div>
                <div className="fg">
                  {sec.fields.map((f) =>
                    field(
                      { ...f, n: f.n.replace(/^Secondary /, '') },
                      c,
                      (id, x) =>
                        setCards(cards.map((cc, j) => (j === i ? { ...cc, [id]: x } : cc))),
                      (x) => x.replace(/^f_/, 'f_dev' + (i + 1) + '_'),
                    ),
                  )}
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="addrow"
            onClick={(e) => {
              e.preventDefault();
              const c: Vals = {};
              sec.fields.forEach(
                (f) => (c[fid(f.n.replace(/^Secondary /, ''))] = initVal(f, false)),
              );
              setCards([...cards, c]);
            }}
          >
            + Add Device
          </button>
        </>
      );
    else if (name === 'Tracking Device' && mod === 'vehicle') {
      const secOf = (n: string) => (m.sections.find((x) => x.name === n) || { fields: [] }).fields;
      inner = (
        <TrackOptions
          fields={sec.fields}
          analogFields={secOf('Analog I/O')}
          fuelFields={secOf('Fuel Monitoring')}
          owFields={secOf('Temperature Sensor (One Wire)')}
          btFields={secOf('Bluetooth Sensor')}
          value={trk}
          onChange={setTrk}
          tankCapacity={
            parseFloat(v.f_fuel_tank_capacity) > 0 ? parseFloat(v.f_fuel_tank_capacity) : null
          }
          toast={p.toast}
        />
      );
    } else {
      const fs = sec.fields.filter(
        (f) => !/Reverse/.test(f.t) && !(mod === 'vehicle' && catNames.has(f.n)),
      );
      const catFields = (CATFIELDS[v.f_category] || [])
        .map((n) => sec.fields.find((f) => f.n === n)!)
        .filter(Boolean);
      inner = (
        <div className={'fg' + (name === 'Meter Reset' || name === 'Documents' ? ' two' : '')}>
          {fs.map((f) => (
            <Fragment key={idOf(f)}>
              {field(f)}
              {name === 'General Information' && f.n === 'Call Sign' ? (
                <div id="catFields" style={{ display: 'contents' }}>
                  {catFields.map((cf) => field(cf))}
                </div>
              ) : null}
            </Fragment>
          ))}
        </div>
      );
    }
    return (
      <section
        className={
          'sec' + (name === 'Tracking Device' && mod === 'vehicle' && !trk.type ? ' tt-off' : '')
        }
        id={'sec_' + fid(name)}
        key={name}
      >
        <h4>
          <Ic n={SECICON[name] || 'info'} s={16} />
          {name === 'Tracking Device' ? 'Tracking Options' : name}
          <button
            type="button"
            className="resetall"
            onClick={(e) => {
              e.preventDefault();
              resetSec(sec.fields);
            }}
          >
            <Ic n="refresh" s={12} />
            Reset
          </button>
        </h4>
        {inner}
      </section>
    );
  };

  /* ---------- save (the design's save) ---------- */
  const visibleFields = (): FieldDef[] => {
    const out: FieldDef[] = [];
    top.forEach((sec) => {
      if (sec.name === 'Additional Device' || sec.name === 'Map & Geofence') return;
      if (sec.name === 'Tracking Device' && mod === 'vehicle') return;
      sec.fields.forEach((f) => {
        if (/^Auto|Toggle \(grid\)|Button|Reverse/.test(f.t)) return;
        if (
          mod === 'vehicle' &&
          catNames.has(f.n) &&
          !(CATFIELDS[v.f_category] || []).includes(f.n)
        )
          return;
        out.push(f);
      });
    });
    return out;
  };
  const save = () => {
    const missing = visibleFields()
      .filter(
        (f) => f.r && !/^Radio|^File|^Tree|^Multi/.test(f.t) && !String(v[idOf(f)] ?? '').trim(),
      )
      .map((f) => f.n);
    if (mod === 'vehicle') {
      if (!trk.type) missing.push('Tracking Type');
      missing.push(...trackMissing(trk));
    }
    if (missing.length && !isEdit)
      return p.toast('Fill in ' + missing.slice(0, 3).join(', ') + (missing.length > 3 ? '…' : ''));
    const g = (id: string) => String(v[id] ?? '');
    const by: Record<string, () => string[]> = {
      vehicle: () => [
        'South Fleet',
        g('f_plate_number'),
        g('f_call_sign'),
        g('f_operator') || 'Unassigned',
        g('f_fleet_manager') || '—',
        g('f_make') || '—',
        g('f_model'),
        g('f_category'),
        trackImei(trk) || (isEdit ? '' : 'Unassigned'),
        g('f_odometer_value') ? g('f_odometer_value') + ' km' : '—',
        g('f_asset_status') || 'Active',
      ],
      device: () => [
        g('f_imei_no'),
        'In Stock',
        g('f_manufacturer_name'),
        g('f_model'),
        g('f_date_of_purchase') || '—',
        g('f_warranty_expiry_date') || '—',
        g('f_sim_card_number') || 'Unpaired',
        'Active',
      ],
      sim: () => [
        g('f_sim_card_no'),
        'Unpaired',
        g('f_date_of_purchase') || '—',
        g('f_provider'),
        g('f_plan'),
        g('f_puk_code') || '—',
        g('f_support_number') || '—',
        'Active',
      ],
      operator: () => [
        g('f_operator_name'),
        g('f_tag_id') || '—',
        g('f_contact_no'),
        g('f_address_line_1'),
        g('f_branch_location') || '—',
        g('f_city'),
        'Unassigned',
        g('f_country'),
        g('f_email_address') || '—',
        g('f_emergency_contact_no') || '—',
        g('f_license_number') || '—',
        g('f_license_expiry_date') || '—',
      ],
      user: () => [
        g('f_user_name'),
        g('f_role') || 'Viewer',
        (g('f_first_name') + ' ' + g('f_last_name')).trim(),
        g('f_address_line_1') || '—',
        g('f_email_id'),
        g('f_city') || '—',
        g('f_country') || '—',
        g('f_mobile_number'),
        'off',
      ],
    };
    let row = by[mod]!();
    if (['Suspended', 'Deactivated'].includes(co.status))
      return p.toast('This company is read-only');
    if (isEdit) {
      const old = rows[edit]!;
      (
        ({ vehicle: [0], device: [1], sim: [1], operator: [6], user: [8] }) as Record<
          string,
          number[]
        >
      )[mod]!.forEach((j) => (row[j] = old[j]!));
      row = row.map((x, j) => (x === '' || x == null ? old[j]! : x.replace(/( km)+ km$/, ' km')));
    } else if (['device', 'sim'].includes(mod)) {
      const k = keyOf(mod, row);
      const dup = s.CM.cos.some(
        (c: Company) =>
          c.id !== co.id && ((s.rows[c.id] || {})[mod] || []).some((r) => keyOf(mod, r) === k),
      );
      if (dup)
        return p.toast(
          (mod === 'device' ? 'This IMEI' : 'This SIM number') +
            ' is already registered on the platform. Contact support if it should move to this company.',
        );
    }
    const label = (
      {
        vehicle: 'Vehicle',
        device: 'Device',
        sim: 'SIM',
        operator: 'Operator',
        user: 'User',
      } as Record<string, string>
    )[mod]!;
    update((st) => {
      const c = coById(st, co.id)!;
      st.rows[co.id] = st.rows[co.id] || {};
      const list = (st.rows[co.id]![mod] = st.rows[co.id]![mod] || []);
      const forms = ((st.forms[co.id] = st.forms[co.id] || {})[mod] =
        (st.forms[co.id] || {})[mod] || {});
      if (isEdit) {
        delete forms[keyOf(mod, list[edit]!)];
        list[edit] = row;
      } else list.unshift(row);
      forms[keyOf(mod, row)] = { v, groups, gz, cards, trk };
      // a device paired with a SIM marks the SIM as paired (the design's cmPairSync)
      if (mod === 'device' && row[6] && row[6] !== 'Unpaired') {
        const sim = (st.rows[co.id]!.sim || []).find((r) => r[0] === row[6]);
        if (sim) sim[1] = row[0]!;
      }
      const k = keyOf(mod, row);
      c.prov = c.prov || {};
      c.prov[mod + '|' + k] = {
        at: Date.now(),
        by: 'Partner (platform staff)',
        act: isEdit ? 'Edited' : 'Added',
      };
      audit(
        st,
        c.n,
        label + 's',
        (isEdit ? 'Edited' : 'Added') + ' ' + label.toLowerCase() + ' ' + k,
      );
      void brandName;
    });
    p.onClose();
    p.toast(
      isEdit
        ? missing.length
          ? `Saved. Still to fill: ${missing.slice(0, 3).join(', ')}${missing.length > 3 ? '…' : ''}`
          : `Saved ${m.label.toLowerCase()} changes`
        : `${m.label} added`,
    );
  };

  return (
    <>
      <div className="scrim" onClick={p.onClose} />
      <aside className="panel" role="dialog" aria-label={title}>
        <div className="ph">
          <span className="plus">
            <Ic n={isEdit ? 'edit' : 'plus'} s={18} />
          </span>
          <h2>{title}</h2>
          <span className="sp" />
          <button type="button" className="x" aria-label="Close" onClick={p.onClose}>
            <Ic n="close" s={15} />
          </button>
        </div>
        {steps.length > 1 ? (
          <div className="steps">
            {steps.map((x, i) => (
              <Fragment key={x.name}>
                {i ? (
                  <span className="chev">
                    <Ic n="chev" s={13} />
                  </span>
                ) : null}
                <button
                  type="button"
                  className={'step' + (i === stepOn ? ' on' : '')}
                  onClick={() => goStep(x.name)}
                >
                  {STEPNAME[x.name] || x.name}
                </button>
              </Fragment>
            ))}
          </div>
        ) : null}
        <form
          className="pb"
          id="pform"
          ref={formRef}
          onScroll={onScroll}
          onSubmit={(e) => e.preventDefault()}
        >
          {top.map(section)}
        </form>
        <div className="pf">
          <button
            type="button"
            className="reset"
            onClick={() => {
              const i = initial();
              setV(isEdit ? i.v : Object.fromEntries(Object.keys(i.v).map((k) => [k, i.v[k]])));
              if (!isEdit) {
                setGroups([]);
                setGz([]);
                setCards([]);
              }
              setTrk(isEdit ? i.trk : newTrack());
              p.toast('Form reset');
            }}
          >
            Reset
          </button>
          <button type="button" className="save" onClick={save}>
            {isEdit ? 'Save Changes' : m.add}
          </button>
        </div>
        {gOpen ? (
          <GroupEditor
            onClose={() => setGOpen(false)}
            onChange={() => setGVer((n) => n + 1)}
            toast={p.toast}
          />
        ) : null}
      </aside>
    </>
  );
}
const keyOf = (mod: string, row: string[]) => String(row[mod === 'vehicle' ? 1 : 0]);

/* ---------- the design's Group editor (gOpen) ---------- */
function GroupEditor(p: { onClose: () => void; onChange: () => void; toast: (m: string) => void }) {
  const [name, setName] = useState('');
  const [parent, setParent] = useState('');
  const [edit, setEdit] = useState(-1);
  const [ename, setEname] = useState('');
  const changed = () => p.onChange();
  const end = (i: number) => {
    const l = GROUPS[i]![1];
    let j = i + 1;
    while (j < GROUPS.length && GROUPS[j]![1] > l) j++;
    return j;
  };
  return (
    <div
      className="gmo"
      role="dialog"
      aria-label="Group"
      onClick={(e) => {
        if (e.target === e.currentTarget) p.onClose();
      }}
    >
      <div className="gmc">
        <div className="gmh">
          <Ic n="users" s={16} />
          Group
          <button type="button" aria-label="Close" onClick={p.onClose}>
            <Ic n="close" s={14} />
          </button>
        </div>
        <div className="gma">
          <div className="f">
            <label htmlFor="gm_name">Group Name</label>
            <input
              className="in"
              id="gm_name"
              placeholder="e.g. East Region"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="f">
            <label htmlFor="gm_parent">Parent Group</label>
            <PhSelect
              className=""
              id="gm_parent"
              value={parent}
              onChange={setParent}
              empty="Parent group"
              opts={GROUPS.map(([g, l], i): [string, string] | null =>
                l < 2 ? [String(i), '— '.repeat(l) + g] : null,
              ).filter((x): x is [string, string] => !!x)}
            />
          </div>
          <button
            type="button"
            className="cta"
            onClick={() => {
              const n = name.trim();
              if (!n) return;
              if (parent === '') GROUPS = [...GROUPS, [n, 0]];
              else {
                const i = +parent;
                GROUPS = [
                  ...GROUPS.slice(0, end(i)),
                  [n, GROUPS[i]![1] + 1] as [string, number],
                  ...GROUPS.slice(end(i)),
                ];
              }
              setName('');
              changed();
              p.toast('Group added');
            }}
          >
            <Ic n="plus" s={12} />
            Add
          </button>
        </div>
        <div className="gml">
          {GROUPS.map(([g, l], i) => (
            <div className={'gmi l' + l} key={g + i}>
              {i === edit ? (
                <>
                  <input
                    className="in"
                    aria-label="Group name"
                    autoFocus
                    value={ename}
                    onChange={(e) => setEname(e.target.value)}
                  />
                  <button
                    type="button"
                    className="gmb"
                    aria-label="Save"
                    onClick={() => {
                      const n = ename.trim();
                      if (n) GROUPS = GROUPS.map((x, j) => (j === i ? [n, x[1]] : x));
                      setEdit(-1);
                      changed();
                    }}
                  >
                    <Ic n="check" s={14} />
                  </button>
                </>
              ) : (
                <>
                  <span>{g}</span>
                  <button
                    type="button"
                    className="gmb"
                    aria-label="Edit"
                    onClick={() => {
                      setEdit(i);
                      setEname(g);
                    }}
                  >
                    <Ic n="edit" s={14} />
                  </button>
                </>
              )}
              <button
                type="button"
                className="gmb del"
                aria-label="Delete"
                onClick={() => {
                  GROUPS = [...GROUPS.slice(0, i), ...GROUPS.slice(end(i))];
                  changed();
                }}
              >
                <Ic n="trash" s={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
