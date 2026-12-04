// MVTS - Configuration (28) › Vehicle form › Tracking Options (the design's Tracking Device section:
// TTABS, the tracking pane, DCPANE, TRPANE, ioRow, analogRow, applyMaker / applyDevType, syncSensors,
// diExcl, portCap, SERHTML and the fuel calibration matrix script at the end of the design file).
// Tabs: Tracking, Dashcam (by Tracking Type) and any number of trailers (each a full tracking pane).
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { Fragment, useState } from 'react';
import type { FieldDef } from './data/store';
import { Ic, PhSelect } from './ui';

const DIN_OPTS = ['Engine', 'Panic Button', 'Door Sensor', 'Seatbelt', 'A/C'];
const DOUT_OPTS = ['Immobilizer / Engine Cut-off', 'Buzzer', 'LED Indicator'];
const AIN_OPTS = ['Fuel Sensor', 'Load/Weight Sensor'];
const SEROPT: Record<string, string[]> = {
  RS232: ['RFID Reader (serial)', 'Camera'],
  RS485: ['Fuel Level Sensor (LLS)'],
};
/** [digital in, digital out, analog in] per device model */
const DEVIO: Record<string, [number, number, number]> = {
  FMC920: [1, 1, 1],
  FMC130: [3, 3, 2],
  FMC650: [4, 4, 4],
  FMC125: [2, 1, 1],
};
/** [1-Wire, RS232 rows, RS485 rows] per device model */
const DEVPORT: Record<string, [number, number, number]> = {
  FMC920: [0, 0, 0],
  FMC130: [1, 0, 0],
  FMC650: [1, 2, 1],
  FMC125: [1, 1, 1],
};
const MAKERS: Record<string, string[]> = {
  Teltonika: ['FMC920', 'FMC130', 'FMC650', 'FMC125'],
  Concox: ['GT06N'],
  Queclink: ['GV75'],
  Jimi: ['VL502'],
};
const FUEL_MAKES: Record<string, string[]> = {
  Teltonika: ['Capacitive Fuel Probe (Analog)', 'Capacitive Fuel Probe (RS-485)'],
  Mechatronics: ['Eurosens Dominator', 'Eurosens Dominator BT', 'Eurosens Dominator Mini'],
};
const IMEIS = ['864502031243664', '864502031244790', '864502031245112', '864502031246387'];

interface IoRow {
  v: string;
  rev: boolean;
}
interface AnRow {
  type: string;
  unit: string;
  min: string;
  max: string;
}
interface RepRow {
  input: string;
  min: string;
  max: string;
}
export interface Pane {
  mfr: string;
  model: string;
  imei: string;
  debug: string;
  din: IoRow[];
  dout: IoRow[];
  ain: AnRow[];
  fuel: { type: string; mfr: string; model: string; id: string; shape: string };
  cal: { on: boolean; rows: [string, string][] };
  ow: RepRow[];
  bt: RepRow[];
  rs232: string[];
  rs485: string[];
}
export interface TrackState {
  type: string;
  tab: string;
  panes: Record<string, Pane>;
  trailers: number[];
  dc: { mfr: string; model: string; ch: string; imei: string };
}
const newPane = (): Pane => ({
  mfr: '',
  model: '',
  imei: '',
  debug: '',
  din: [{ v: 'Engine', rev: false }],
  dout: [{ v: '', rev: false }],
  ain: [{ type: '', unit: '', min: '', max: '' }],
  fuel: { type: '', mfr: '', model: '', id: '', shape: '' },
  cal: {
    on: false,
    rows: [
      ['', ''],
      ['', ''],
    ],
  },
  ow: [{ input: '', min: '', max: '' }],
  bt: [{ input: '', min: '', max: '' }],
  rs232: [''],
  rs485: [''],
});
export const newTrack = (): TrackState => ({
  type: '',
  tab: 'tracking',
  panes: { tracking: newPane() },
  trailers: [],
  dc: { mfr: '', model: '', ch: '', imei: '' },
});
/** Required fields of the visible tab that are empty (the design checks visible required fields). */
export function trackMissing(t: TrackState): string[] {
  if (!t.type) return [];
  if (t.tab === 'dashcam')
    return [
      ['Device Manufacturer', t.dc.mfr],
      ['Device Model', t.dc.model],
      ['IMEI No.', t.dc.imei],
    ]
      .filter(([, x]) => !x)
      .map(([l]) => l!);
  const p = t.panes[t.tab];
  if (!p) return [];
  return [
    ['Device Manufacturer', p.mfr],
    ['Device Model', p.model],
  ]
    .filter(([, x]) => !x)
    .map(([l]) => l!);
}
/** IMEI written to the vehicle grid: the tracking device, else the dashcam. */
export const trackImei = (t: TrackState) =>
  (t.panes.tracking && t.panes.tracking.imei) || t.dc.imei;

const opts = (o: string) =>
  o && o.includes(',') ? o.split(/,\s*/).map((x) => x.replace(/\s*\(default\)/, '')) : [];
/** Sets rows to the device's counts (the design's applyDevType). */
function applyModel(p: Pane, model: string): Pane {
  const c = DEVIO[model];
  const n = c || [1, 1, 1];
  const fit = <T,>(list: T[], cnt: number, mk: () => T) => {
    const out = list.slice(0, Math.max(cnt, 1));
    while (out.length < cnt) out.push(mk());
    return out;
  };
  const port = DEVPORT[model];
  return {
    ...p,
    model,
    din: fit(p.din, n[0], () => ({ v: '', rev: false })),
    dout: fit(p.dout, n[1], () => ({ v: '', rev: false })),
    ain: fit(p.ain, Math.max(n[2], 1), () => ({ type: '', unit: '', min: '', max: '' })),
    rs232: fit(p.rs232, port ? port[1] : 1, () => ''),
    rs485: fit(p.rs485, port ? port[2] : 1, () => ''),
  };
}

export function TrackOptions(p: {
  fields: FieldDef[];
  analogFields: FieldDef[];
  fuelFields: FieldDef[];
  owFields: FieldDef[];
  btFields: FieldDef[];
  value: TrackState;
  onChange: (t: TrackState) => void;
  tankCapacity: number | null;
  toast: (m: string) => void;
}) {
  const t = p.value;
  const set = (patch: Partial<TrackState>) => p.onChange({ ...t, ...patch });
  const setPane = (k: string, np: Pane) => set({ panes: { ...t.panes, [k]: np } });
  const ttField = p.fields.find((f) => f.n === 'Tracking Type')!;
  const show = { tracking: t.type !== 'Dashcam', dashcam: t.type !== '' && t.type !== 'Tracking' };
  // the selected tab falls back to the first visible one
  const visibleTabs = [
    ...(show.tracking ? ['tracking'] : []),
    ...(show.dashcam ? ['dashcam'] : []),
    ...t.trailers.map((n) => 'trailer' + n),
  ];
  const tab = visibleTabs.includes(t.tab) ? t.tab : visibleTabs[0] || 'tracking';
  const off = !t.type;

  return (
    <>
      <div className="fg">
        <div className="f">
          <label htmlFor="f_tracking_type">
            Tracking Type <span className="req">*</span>
          </label>
          <PhSelect
            className=""
            id="f_tracking_type"
            value={t.type}
            onChange={(v) => set({ type: v })}
            empty="Tracking Type"
            opts={opts(ttField.o).map((x) => [x, x])}
          />
        </div>
      </div>
      <div className="ttabs" data-ttabs="" {...(off ? { inert: '' as any } : {})}>
        <button
          type="button"
          className={'ttab' + (tab === 'tracking' ? ' on' : '')}
          hidden={!show.tracking}
          onClick={() => set({ tab: 'tracking' })}
        >
          <Ic n="cpu" s={14} />
          Tracking
        </button>
        <button
          type="button"
          className={'ttab' + (tab === 'dashcam' ? ' on' : '')}
          hidden={!show.dashcam}
          onClick={() => set({ tab: 'dashcam' })}
        >
          <Ic n="eye" s={14} />
          Dashcam
        </button>
        {t.trailers.map((n) => (
          <button
            type="button"
            key={n}
            className={'ttab' + (tab === 'trailer' + n ? ' on' : '')}
            onClick={() => set({ tab: 'trailer' + n })}
          >
            <Ic n="truck" s={14} />
            Trailer {n}
            <span
              className="ttx"
              aria-label="Remove trailer"
              onClick={(e) => {
                e.stopPropagation();
                const panes = { ...t.panes };
                delete panes['trailer' + n];
                set({
                  trailers: t.trailers.filter((x) => x !== n),
                  panes,
                  tab: tab === 'trailer' + n ? 'tracking' : tab,
                });
              }}
            >
              <Ic n="close" s={10} />
            </span>
          </button>
        ))}
        <button
          type="button"
          className="ttadd"
          onClick={() => {
            const n = (t.trailers.length ? Math.max(...t.trailers) : 0) + 1;
            set({
              trailers: [...t.trailers, n],
              panes: { ...t.panes, ['trailer' + n]: newPane() },
              tab: 'trailer' + n,
            });
          }}
        >
          <Ic n="plus" s={12} />
          Add Trailer
        </button>
      </div>
      <div data-tpane="tracking" hidden={tab !== 'tracking'} {...(off ? { inert: '' as any } : {})}>
        <TrackPane
          {...p}
          pane={t.panes.tracking!}
          setPane={(np) => setPane('tracking', np)}
          sfx=""
        />
      </div>
      <div data-tpane="dashcam" hidden={tab !== 'dashcam'} {...(off ? { inert: '' as any } : {})}>
        <div className="subsec">
          <h5>
            <Ic n="eye" s={14} />
            Dashcam Device
          </h5>
          <div className="fg">
            {(
              [
                [
                  'f_dc_manufacturer',
                  'Device Manufacturer',
                  ['Streamax', 'Howen', 'Jimi'],
                  true,
                  'mfr',
                ],
                ['f_dc_model', 'Device Model', ['C6 Lite', 'Hero-ME31', 'JC400'], true, 'model'],
                ['f_dc_channels', 'Channels', ['2', '4', '8'], false, 'ch'],
                ['f_dc_imei', 'IMEI No.', IMEIS, true, 'imei'],
              ] as const
            ).map(([id, l, o, r, k]) => (
              <div className="f" key={id}>
                <label htmlFor={id}>
                  {l}
                  {r ? (
                    <>
                      {' '}
                      <span className="req">*</span>
                    </>
                  ) : null}
                </label>
                <PhSelect
                  className=""
                  id={id}
                  value={t.dc[k]}
                  onChange={(v) => set({ dc: { ...t.dc, [k]: v } })}
                  empty={l}
                  opts={o.map((x) => [x, x])}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
      {t.trailers.map((n) => (
        <div data-tpane={'trailer' + n} key={n} hidden={tab !== 'trailer' + n}>
          <TrackPane
            {...p}
            pane={t.panes['trailer' + n]!}
            setPane={(np) => setPane('trailer' + n, np)}
            sfx={'_tr' + n}
          />
        </div>
      ))}
    </>
  );
}

/* ---------- one tracking pane (device, I/O, analog with fuel, 1-Wire, Bluetooth, serial) ---------- */
function TrackPane(p: {
  analogFields: FieldDef[];
  fuelFields: FieldDef[];
  owFields: FieldDef[];
  btFields: FieldDef[];
  fields: FieldDef[];
  pane: Pane;
  setPane: (p: Pane) => void;
  sfx: string;
  tankCapacity: number | null;
  toast: (m: string) => void;
}) {
  const pn = p.pane;
  const up = (patch: Partial<Pane>) => p.setPane({ ...pn, ...patch });
  const fld = (n: string) => p.fields.find((f) => f.n === n);
  const io = DEVIO[pn.model];
  const port = DEVPORT[pn.model];
  const sx = (id: string) => id + p.sfx;
  const fuelRow = pn.ain.findIndex((a) => a.type === 'Fuel Sensor');
  const [calOpen, setCalOpen] = useState(false);
  const [calSnap, setCalSnap] = useState<string | null>(null);
  const [first, setFirst] = useState(false);

  /* digital inputs: each choice is used once (the design's diExcl) */
  const usedIn = pn.din.map((r) => r.v).filter(Boolean);
  const dinSel = (i: number) => {
    const r = pn.din[i]!;
    const choices = DIN_OPTS.filter((x) => x === r.v || !usedIn.includes(x));
    const setR = (patch: Partial<IoRow>) =>
      up({ din: pn.din.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
    if (i === 0)
      return (
        <select
          aria-label="Digital Input"
          data-di0=""
          value={r.v || 'Engine'}
          onChange={(e) => setR({ v: e.target.value })}
        >
          {['Engine', ...DIN_OPTS.filter((x) => x !== 'Engine')]
            .filter((x) => x === (r.v || 'Engine') || !usedIn.includes(x))
            .map((x) => (
              <option key={x}>{x}</option>
            ))}
        </select>
      );
    return (
      <PhSelect
        className=""
        value={r.v}
        onChange={(v) => setR({ v })}
        empty="Digital Input"
        opts={choices.map((x) => [x, x])}
      />
    );
  };
  const ioList = (k: 'din' | 'dout') => {
    const list = pn[k];
    const L = k === 'dout' ? 'Output' : 'Input';
    const max = io ? io[k === 'din' ? 0 : 1] : 0;
    const full = !!max && list.length >= max;
    return (
      <div className="iolist" data-iolist={k === 'din' ? 'in' : 'out'}>
        {list.map((r, i) => {
          const setR = (patch: Partial<IoRow>) =>
            up({ [k]: list.map((x, j) => (j === i ? { ...x, ...patch } : x)) } as Partial<Pane>);
          const engine =
            k === 'din' && (i === 0 ? (r.v || 'Engine') === 'Engine' : r.v === 'Engine');
          return (
            <div className="arow drow" key={i}>
              <div className="f">
                <span className="lbl">{L} No</span>
                <input
                  className="in"
                  readOnly
                  data-ion=""
                  value={`${L} ${i + 1}`}
                  aria-label={`${L} No`}
                />
              </div>
              <div className="f">
                <span className="lbl">Digital {L}</span>
                {k === 'din' ? (
                  dinSel(i)
                ) : (
                  <PhSelect
                    className=""
                    value={r.v}
                    onChange={(v) => setR({ v })}
                    empty="Digital Output"
                    opts={DOUT_OPTS.map((x) => [x, x])}
                  />
                )}
              </div>
              <div className="f" style={engine ? { visibility: 'hidden' } : undefined}>
                <span className="lbl">Reverse</span>
                <label className="rev">
                  <input
                    type="checkbox"
                    aria-label="Reverse"
                    checked={r.rev}
                    onChange={(e) => setR({ rev: e.target.checked })}
                  />
                </label>
              </div>
              {i === 0 ? (
                <button
                  type="button"
                  className="addrow"
                  hidden={full}
                  data-addio=""
                  onClick={() => up({ [k]: [...list, { v: '', rev: false }] } as Partial<Pane>)}
                >
                  + Add
                </button>
              ) : (
                <button
                  type="button"
                  className="rmrow"
                  data-rmio=""
                  aria-label="Remove row"
                  onClick={() => up({ [k]: list.filter((_, j) => j !== i) } as Partial<Pane>)}
                >
                  <Ic n="trash" s={14} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  /* fuel calibration matrix (the script at the end of the design file) */
  const cal = pn.cal;
  const unit = fuelRow >= 0 ? pn.ain[fuelRow]!.unit : '';
  const calCheck = () => {
    const errs: string[] = [];
    const bad: Record<string, 1> = {};
    const c = p.tankCapacity;
    const pts = cal.rows
      .map((r, i) => ({ i, x: r[0] === '' ? null : +r[0], y: r[1] === '' ? null : +r[1] }))
      .filter((q) => q.x !== null && q.y !== null) as { i: number; x: number; y: number }[];
    if (pts.length < 2) errs.push('Add at least 2 complete rows.');
    for (let j = 1; j < pts.length; j++) {
      if (pts[j]!.x <= pts[j - 1]!.x) {
        bad[pts[j]!.i + ':0'] = 1;
        errs.push('Row ' + (pts[j]!.i + 1) + ': reading must be higher than the row above.');
      }
      if (pts[j]!.y <= pts[j - 1]!.y) {
        bad[pts[j]!.i + ':1'] = 1;
        errs.push('Row ' + (pts[j]!.i + 1) + ': litres must be higher than the row above.');
      }
    }
    if (c)
      pts.forEach((q) => {
        if (q.y > c) {
          bad[q.i + ':1'] = 1;
          errs.push(
            'Row ' + (q.i + 1) + ': ' + q.y + ' L is more than the tank capacity (' + c + ' L).',
          );
        }
      });
    return { ok: !errs.length, errs, bad, n: pts.length };
  };
  const ck = calCheck();
  const setCal = (patch: Partial<Pane['cal']>) => up({ cal: { ...cal, ...patch } });
  const numOnly = (x: string) => x.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
  const [gen, setGen] = useState<{
    open: boolean;
    r0: string;
    r1: string;
    st: string;
    msg: string;
  }>({ open: false, r0: '', r1: '', st: '', msg: '' });
  const closeCal = (keep: boolean) => {
    let rows = cal.rows;
    if (!keep && calSnap) rows = JSON.parse(calSnap);
    const on = !keep && first && !rows.some((r) => r[0] !== '' && r[1] !== '') ? false : cal.on;
    up({ cal: { rows, on } });
    setCalOpen(false);
    setFirst(false);
  };
  const openCal = () => {
    setCalSnap(JSON.stringify(cal.rows));
    setCalOpen(true);
  };
  const status = (inSum: boolean) => (
    <span className={'cmx-st ' + (ck.ok ? 'ok' : 'bad')} title={ck.n + ' calibration points'}>
      {ck.ok ? (inSum ? 'Valid' : ck.n + ' points · Valid') : 'Incomplete'}
    </span>
  );

  const fuelSub = (
    <div
      className={'subsec plain' + (fuelRow >= 0 ? ' disub' : '')}
      id={sx('sec_f_fuel_monitoring')}
      hidden={fuelRow < 0}
    >
      <div className="fg">
        {p.fuelFields.map((f) => {
          const k = (
            {
              'Fuel Sensor Type': 'type',
              'Fuel Sensor ID': 'id',
              'Fuel Tank Shape / Type': 'shape',
            } as Record<string, keyof Pane['fuel']>
          )[f.n]!;
          const id = sx('f_' + f.n.toLowerCase().replace(/[^a-z0-9]+/g, '_'));
          const node = (
            <div className="f" key={f.n}>
              <label htmlFor={id}>
                {f.n}
                {/\+ Add/.test(f.t) ? (
                  <button
                    type="button"
                    className="addl"
                    onClick={(e) => (e.preventDefault(), p.toast('Opens quick add'))}
                  >
                    + Add
                  </button>
                ) : null}
              </label>
              {/^Dropdown/.test(f.t) ? (
                <PhSelect
                  className=""
                  id={id}
                  value={pn.fuel[k]}
                  onChange={(v) => up({ fuel: { ...pn.fuel, [k]: v } })}
                  empty={f.n}
                  opts={opts(f.o).map((x) => [x, x])}
                />
              ) : (
                <input
                  className="in"
                  id={id}
                  placeholder={f.o.startsWith('e.g.') ? f.o : ''}
                  value={pn.fuel[k]}
                  onChange={(e) => up({ fuel: { ...pn.fuel, [k]: e.target.value } })}
                />
              )}
            </div>
          );
          if (f.n !== 'Fuel Sensor Type') return node;
          // the fuel sensor's make and model come right after Fuel Sensor Type
          const models = FUEL_MAKES[pn.fuel.mfr] || [];
          return [
            node,
            <div className="f" key="fmk">
              <label htmlFor={sx('f_fuel_sensor_manufacturer')}>Device Manufacturer</label>
              <select
                id={sx('f_fuel_sensor_manufacturer')}
                value={pn.fuel.mfr}
                onChange={(e) => up({ fuel: { ...pn.fuel, mfr: e.target.value, model: '' } })}
              >
                <option value="" hidden>
                  Select device manufacturer...
                </option>
                <option value="">Select</option>
                {Object.keys(FUEL_MAKES).map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>,
            <div className="f" key="fmd">
              <label htmlFor={sx('f_fuel_sensor_model')}>Device Model</label>
              <select
                id={sx('f_fuel_sensor_model')}
                disabled={!models.length}
                value={pn.fuel.model}
                onChange={(e) => up({ fuel: { ...pn.fuel, model: e.target.value } })}
              >
                <option value="" hidden>
                  {models.length ? 'Select device model...' : 'Select device manufacturer first'}
                </option>
                <option value="">Select</option>
                {models.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>,
          ];
        })}
      </div>
    </div>
  );

  const analog = (
    <div className="subsec" id={sx('sec_f_analog_i_o')}>
      <h5>
        <Ic n="sliders" s={14} />
        Analog
      </h5>
      <div id={sx('arows')}>
        {pn.ain.map((a, i) => {
          const setA = (patch: Partial<AnRow>) =>
            up({ ain: pn.ain.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
          const max = io ? io[2] : 0;
          return [
            <div className="arow" key={'a' + i}>
              <div className="f">
                <span className="lbl">Analog No</span>
                <input
                  className="in"
                  readOnly
                  data-ano=""
                  value={'Analog ' + (i + 1)}
                  aria-label="Analog No"
                />
              </div>
              <div className="f">
                <span className="lbl">Sensor Type</span>
                <PhSelect
                  className=""
                  value={a.type}
                  onChange={(v) => setA({ type: v })}
                  empty="Sensor Type"
                  opts={AIN_OPTS.map((x) => [x, x])}
                />
              </div>
              <div className="f">
                <span className="lbl">Analog Unit</span>
                <PhSelect
                  className=""
                  value={a.unit}
                  onChange={(v) => setA({ unit: v })}
                  empty="Analog Unit"
                  opts={opts(
                    (p.analogFields.find((f) => f.n === 'Analog Input') || { o: '' }).o,
                  ).map((x) => [x, x])}
                />
              </div>
              <div className="lastline">
                <div className="f">
                  <span className="lbl">Min Analog Unit</span>
                  <input
                    className="in"
                    inputMode="decimal"
                    aria-label="Min"
                    value={a.min}
                    onChange={(e) => setA({ min: e.target.value })}
                  />
                </div>
                <div className="f">
                  <span className="lbl">Max Analog Unit</span>
                  <input
                    className="in"
                    inputMode="decimal"
                    aria-label="Max"
                    value={a.max}
                    onChange={(e) => setA({ max: e.target.value })}
                  />
                </div>
                {i === fuelRow ? (
                  <div className="f cmx-f" data-cmx-sum="">
                    <span className="lbl">Calibrate Fuel</span>
                    <div className="cmx-sum">
                      <button
                        type="button"
                        className={'switch' + (cal.on ? ' on' : '')}
                        role="switch"
                        aria-checked={cal.on}
                        aria-label="Calibrate Fuel"
                        onClick={() => {
                          if (cal.on) setCal({ on: false });
                          else {
                            setCal({ on: true });
                            setFirst(true);
                            openCal();
                          }
                        }}
                      />
                      <span className="cmx-on" hidden={!cal.on}>
                        {status(true)}
                      </span>
                      <button
                        type="button"
                        className="cmx-btn pri cmx-on"
                        hidden={!cal.on}
                        onClick={openCal}
                      >
                        Edit Matrix
                      </button>
                    </div>
                  </div>
                ) : null}
                {i === 0 ? (
                  <button
                    type="button"
                    className="addrow"
                    hidden={!!max && pn.ain.length >= max}
                    data-arow=""
                    onClick={() =>
                      up({ ain: [...pn.ain, { type: '', unit: '', min: '', max: '' }] })
                    }
                  >
                    + Add
                  </button>
                ) : (
                  <button
                    type="button"
                    className="rmrow"
                    aria-label="Remove row"
                    data-rmrow=""
                    onClick={() => up({ ain: pn.ain.filter((_, j) => j !== i) })}
                  >
                    <Ic n="trash" s={14} />
                  </button>
                )}
              </div>
            </div>,
            i === fuelRow ? <Fragment key="fuel">{fuelSub}</Fragment> : null,
          ];
        })}
      </div>
      <div
        className="noain hint"
        style={{ fontSize: 11, fontWeight: 600, color: 'var(--eit-muted)' }}
        hidden={!(io && io[2] === 0)}
      >
        This device has no analog input.
      </div>
    </div>
  );

  const rep = (key: 'ow' | 'bt', fs: FieldDef[], title: string, id: string, hidden: boolean) => (
    <div className="subsec" id={sx(id)} hidden={hidden}>
      <h5>
        <Ic n={key === 'ow' ? 'target' : 'live'} s={14} />
        {title}
      </h5>
      <div className="rwrap">
        <div className="rtab" data-rt={id.replace(/^sec_/, '')}>
          <div className="rhead">
            <span>{fs[0]!.n}</span>
            <span>{fs[1]!.n}</span>
            <span>{fs[2]!.n}</span>
            <span />
          </div>
          {pn[key].map((r, i) => {
            const setR = (patch: Partial<RepRow>) =>
              up({
                [key]: pn[key].map((x, j) => (j === i ? { ...x, ...patch } : x)),
              } as Partial<Pane>);
            return (
              <div className="rrow" key={i}>
                <div className="f">
                  <PhSelect
                    className=""
                    value={r.input}
                    onChange={(v) => setR({ input: v })}
                    empty={fs[0]!.n}
                    opts={fs[0]!.o.split(/,\s*/).map((x) => [x, x])}
                  />
                </div>
                <input
                  className="in"
                  inputMode="decimal"
                  aria-label={fs[1]!.n}
                  placeholder="-20"
                  value={r.min}
                  onChange={(e) => setR({ min: e.target.value })}
                />
                <input
                  className="in"
                  inputMode="decimal"
                  aria-label={fs[2]!.n}
                  placeholder="40"
                  value={r.max}
                  onChange={(e) => setR({ max: e.target.value })}
                />
                <button
                  type="button"
                  className="rmrow"
                  data-rmrep=""
                  aria-label="Delete row"
                  onClick={() => up({ [key]: pn[key].filter((_, j) => j !== i) } as Partial<Pane>)}
                >
                  <Ic n="trash" s={14} />
                </button>
              </div>
            );
          })}
        </div>
        <div className="rbtns">
          <button
            type="button"
            className="addrow"
            data-addrep={id.replace(/^sec_/, '')}
            onClick={() =>
              up({ [key]: [...pn[key], { input: '', min: '', max: '' }] } as Partial<Pane>)
            }
          >
            + Add More
          </button>
        </div>
      </div>
    </div>
  );

  const serial = (k: 'RS232' | 'RS485', hidden: boolean) => {
    const list = k === 'RS232' ? pn.rs232 : pn.rs485;
    const key = k === 'RS232' ? 'rs232' : 'rs485';
    return (
      <div className="subsec" id={sx('sec_f_' + key)} hidden={hidden} key={k}>
        <h5>
          <Ic n="cpu" s={14} />
          {k}
        </h5>
        <div className="rtab" data-srows={k}>
          <div className="rhead srow">
            <span>{k} No</span>
            <span>{k} Input</span>
            <span />
          </div>
          {list.map((v, i) => (
            <div className="rrow srow" key={i}>
              <input
                className="in"
                readOnly
                data-sno=""
                value={`${k} ${i + 1}`}
                aria-label={`${k} No`}
              />
              <div className="f">
                <PhSelect
                  className=""
                  value={v}
                  onChange={(x) =>
                    up({ [key]: list.map((y, j) => (j === i ? x : y)) } as Partial<Pane>)
                  }
                  empty={`${k} Input`}
                  opts={SEROPT[k]!.map((x) => [x, x])}
                />
              </div>
              <span />
            </div>
          ))}
        </div>
      </div>
    );
  };

  const devFields: [string, string, string[], boolean, keyof Pane][] = [
    ['f_device_manufacturer', 'Device Manufacturer', Object.keys(MAKERS), true, 'mfr'],
    [
      'f_device_model',
      'Device Model',
      MAKERS[pn.mfr] || Object.values(MAKERS).flat(),
      true,
      'model',
    ],
    ['f_imei_no_', 'IMEI No.', opts((fld('IMEI No.') || { o: '' }).o), false, 'imei'],
    [
      'f_debugging_mode',
      'Debugging Mode',
      opts((fld('Debugging Mode') || { o: '' }).o),
      false,
      'debug',
    ],
  ];
  const hint = io
    ? `${io[0]} digital in · ${io[1]} digital out · ${io[2]} analog in${port && port[0] ? ' · 1-Wire' : ''} · Bluetooth${port && port[1] ? ` · ${port[1]} RS232` : ''}${port && port[2] ? ` · ${port[2]} RS485` : ''}`
    : '';

  return (
    <>
      <div className="subsec">
        <h5>
          <Ic n="cpu" s={14} />
          Device
        </h5>
        <div className="fg">
          {devFields.map(([id, l, o, r, k]) => (
            <div className="f" key={id}>
              <label htmlFor={sx(id)}>
                {l}
                {r ? (
                  <>
                    {' '}
                    <span className="req">*</span>
                  </>
                ) : null}
              </label>
              <PhSelect
                className=""
                id={sx(id)}
                value={pn[k] as string}
                onChange={(v) => {
                  if (k === 'mfr') p.setPane(applyModel({ ...pn, mfr: v }, ''));
                  else if (k === 'model') p.setPane(applyModel(pn, v));
                  else up({ [k]: v } as Partial<Pane>);
                }}
                empty={l}
                opts={o.map((x) => [x, x])}
              />
              {k === 'model' ? (
                <span
                  className="hint"
                  data-devhint=""
                  style={{ fontSize: '9.5px', fontWeight: 600, color: 'var(--eit-muted)' }}
                >
                  {hint}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </div>
      <div hidden data-allopts="">
        <div className="f s2" aria-label="Options">
          <div className="sckl" data-sensors="">
            {(fld('Options') || { o: '' }).o.split(/,s*/).map((x) => {
              const n = x.replace(' (default)', '');
              return (
                <label className="sck" key={n}>
                  <input type="checkbox" data-sensor={n} defaultChecked />
                  {n}
                </label>
              );
            })}
          </div>
        </div>
      </div>
      <div className="subsec" id={sx('sec_f_digital_i_o')}>
        <h5>
          <Ic n="target" s={14} />
          Digital I/O
        </h5>
        <div className="iocap">Digital Input</div>
        {ioList('din')}
        <div className="iocap">Digital Output</div>
        {ioList('dout')}
      </div>
      {fuelRow < 0 ? fuelSub : null}
      {analog}
      {rep('ow', p.owFields, '1-Wire', 'sec_f_temperature_sensor_one_wire_', !!port && !port[0])}
      {rep('bt', p.btFields, 'Bluetooth Sensor', 'sec_f_bluetooth_sensor', false)}
      {serial('RS232', !!port && !port[1])}
      {serial('RS485', !!port && !port[2])}
      {calOpen ? (
        <div
          className="cmx-ov on"
          role="dialog"
          aria-modal="true"
          aria-label="Fuel Calibration Matrix"
          onClick={(e) => e.target === e.currentTarget && closeCal(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              closeCal(false);
            }
          }}
        >
          <div className="cmx-dlg">
            <div className="cmx-dh">
              <b>Fuel Calibration Matrix</b>
              {status(false)}
              <button
                type="button"
                className="cmx-x"
                aria-label="Close"
                onClick={() => closeCal(false)}
              >
                ×
              </button>
            </div>
            <div className="cmx-db">
              <div className="cmx" data-cmx="">
                <p className="cmx-sub">
                  Fill the tank in steps from empty and enter the sensor reading at each step. The
                  platform converts readings between two points in a straight line.
                </p>
                <div className="cmx-body">
                  <div>
                    <table>
                      <thead>
                        <tr>
                          <th />
                          <th className="cmx-uh">
                            {unit ? 'Sensor Reading (' + unit + ')' : 'Sensor Reading'}
                          </th>
                          <th>Fuel (Litre)</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {cal.rows.map((r, i) => (
                          <tr key={i}>
                            <td className="n">{i + 1}</td>
                            {[0, 1].map((k) => (
                              <td key={k}>
                                <input
                                  className={'in' + (ck.bad[i + ':' + k] ? ' err' : '')}
                                  inputMode="decimal"
                                  placeholder="0"
                                  autoFocus={i === 0 && k === 0}
                                  value={r[k]}
                                  onChange={(e) =>
                                    setCal({
                                      rows: cal.rows.map((x, j) =>
                                        j === i
                                          ? ((k === 0
                                              ? [numOnly(e.target.value), x[1]]
                                              : [x[0], numOnly(e.target.value)]) as [
                                              string,
                                              string,
                                            ])
                                          : x,
                                      ),
                                    })
                                  }
                                />
                              </td>
                            ))}
                            <td className="x">
                              <button
                                type="button"
                                className="cmx-del"
                                aria-label="Remove row"
                                onClick={() => {
                                  const rows = cal.rows.filter((_, j) => j !== i);
                                  setCal({ rows: rows.length ? rows : [['', '']] });
                                }}
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="cmx-acts">
                      <button
                        type="button"
                        className="cmx-btn pri"
                        onClick={() => setCal({ rows: [...cal.rows, ['', '']] })}
                      >
                        + Add Row
                      </button>
                      <button
                        type="button"
                        className="cmx-btn"
                        onClick={() => setGen({ ...gen, open: !gen.open })}
                      >
                        Generate Steps
                      </button>
                      <button
                        type="button"
                        className="cmx-btn"
                        onClick={() =>
                          setCal({
                            rows: [
                              ['', ''],
                              ['', ''],
                            ],
                          })
                        }
                      >
                        Clear
                      </button>
                    </div>
                    <div className={'cmx-gen' + (gen.open ? ' on' : '')}>
                      {(
                        [
                          ['r0', 'Empty Reading', '0'],
                          ['r1', 'Full Reading', '0'],
                          ['st', 'Step (Litre)', '10'],
                        ] as const
                      ).map(([k, l, ph]) => (
                        <div className="f" key={k}>
                          <label>{l}</label>
                          <input
                            className="in"
                            inputMode="decimal"
                            placeholder={ph}
                            value={gen[k]}
                            onChange={(e) => setGen({ ...gen, [k]: numOnly(e.target.value) })}
                          />
                        </div>
                      ))}
                      <button
                        type="button"
                        className="cmx-btn pri"
                        onClick={() => {
                          const r0 = parseFloat(gen.r0);
                          const r1 = parseFloat(gen.r1);
                          const stp = parseFloat(gen.st) || 10;
                          const c = p.tankCapacity;
                          if (!(r1 > r0))
                            return setGen({
                              ...gen,
                              msg: 'Enter an Empty Reading lower than the Full Reading.',
                            });
                          if (!c)
                            return setGen({
                              ...gen,
                              msg: 'Enter Fuel Tank Capacity (Litre) in the Fuel section first.',
                            });
                          const rows: [string, string][] = [];
                          for (let l = 0; l < c + 1e-9; l += stp)
                            rows.push([
                              String(+(r0 + ((r1 - r0) * l) / c).toFixed(1)),
                              String(+l.toFixed(1)),
                            ]);
                          if (+rows[rows.length - 1]![1] < c) rows.push([String(r1), String(c)]);
                          setCal({ rows });
                          setGen({ ...gen, open: false, msg: '' });
                        }}
                      >
                        Create Rows
                      </button>
                    </div>
                    <div className="cmx-msg">
                      {gen.msg ||
                        ck.errs.slice(0, 4).map((x, i) => (
                          <span key={i}>
                            {i ? <br /> : null}
                            {x}
                          </span>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="cmx-df">
              <button type="button" className="cmx-btn" onClick={() => closeCal(false)}>
                Cancel
              </button>
              <button type="button" className="cmx-btn pri" onClick={() => closeCal(true)}>
                Save
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
