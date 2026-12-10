// IT-0055. Vehicle Immobilizer popup (prototype openImmob, final approved layout, 2 Dec 2026): two columns 50/50.
// Left: one white card whose header row is the Important safety note; below it the information rows
// (Vehicle Number with status chip, Operator, Last Location, Last Update) beside the vehicle picture on a
// gradient disc with the lock badge (green OFF / red ON) and the Immobilization Status control (state
// pill + OFF/ON switch that opens the confirmation). Right: map (no marker popup, centred on the vehicle,
// full-screen control) and the Command history (demo data). Commands are demo: nothing is sent to a device.
import L from 'leaflet';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Frame, type PopupKind } from './Frame';
import {
  I,
  IC,
  Pic,
  PopupMap,
  TintChip,
  clock12,
  contactOf,
  fmtDay,
  hasDriver,
  home,
  lastUpdateText,
  modelOf,
  opId,
  pad,
  rng,
  st,
  stopMap,
  trimmed,
  useToast,
  type PV,
} from './kit';
import './popups-nearby-immob.css';

type Cmd = { s: 'on' | 'off'; t: Date; st: 'Sent' | 'Confirmed' | 'Failed'; by: string };

const FULLSCREEN = '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>';
/** prototype yearOf: the vehicle's model year (demo, seeded per plate) */
const yearOf = (v: PV) => 2019 + Math.floor(rng(v.plate + 'yr')() * 6);
/** prototype tkPin: the Tracking page's pin (34px, status-colour ring); no ripple outside Nearby */
function tkIcon(v: PV, img: string) {
  const c = st(v.status).dot;
  return L.divIcon({
    className: '',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html:
      `<div class="nb-pin nb-pin--tk" style="--ring:${c};--rp:${c}">` +
      '<span class="rp"></span><span class="rp"></span><span class="rp"></span>' +
      `<div class="core">${img ? `<img src="${img}" alt="">` : ''}</div></div>`,
  });
}
/** "2 min ago" / "1 d ago" → the date-time it means, as "2026-11-30 04:38 PM" */
function whenOf(v: PV) {
  const m = /(\d+)\s*(d|h|min|m|s)/i.exec(lastUpdateText(v));
  let t = new Date();
  if (m) {
    const n = +m[1]!;
    const u = m[2]!.toLowerCase();
    t = new Date(t.getTime() - n * (u === 'd' ? 864e5 : u === 'h' ? 36e5 : u === 's' ? 1e3 : 6e4));
  }
  return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()) + ' ' + clock12(t.getHours() * 60 + t.getMinutes());
}

export function ImmobPopup({ v, onNav, onClose }: { v: PV; onNav: (k: PopupKind, v: PV) => void; onClose: () => void }) {
  const toast = useToast();
  const c = home(v);
  const [state, setState] = useState<null | 'on' | 'off'>(null);
  const [hist, setHist] = useState<Cmd[]>([]);
  const [ask, setAsk] = useState<null | 'on' | 'off'>(null);
  const mapCard = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const loc = v.location !== '—' ? v.location : c ? c[0].toFixed(5) + ', ' + c[1].toFixed(5) : '—';
  const when = useMemo(() => whenOf(v), [v]);
  // demo command history for every vehicle (labelled demo): two on/off pairs
  const past = useMemo<Cmd[]>(() => {
    const hr = rng(v.plate + 'cmd');
    const d1 = 2 + Math.floor(hr() * 4);
    const d2 = d1 + 6 + Math.floor(hr() * 8);
    const ago = (days: number, mins: number) => new Date(Date.now() - days * 864e5 - mins * 6e4);
    const m1 = 35 + Math.floor(hr() * 90);
    const m2 = 20 + Math.floor(hr() * 120);
    return [
      { s: 'off', t: ago(d1, 0), st: 'Confirmed', by: 'Company A admin' },
      { s: 'on', t: ago(d1, m1), st: 'Confirmed', by: 'Company A admin' },
      { s: 'off', t: ago(d2, 0), st: 'Confirmed', by: 'Fleet supervisor' },
      { s: 'on', t: ago(d2, m2), st: 'Confirmed', by: 'Fleet supervisor' },
    ];
  }, [v]);
  const dis = state === 'on';
  const sub =
    state === null ? 'Remotely engine disable' : dis ? 'Engine disabled · vehicle cannot be started' : 'Engine enabled · vehicle can be started';
  const pill: [string, string] =
    state === null
      ? ['na', 'Not set · no command confirmed']
      : dis
        ? ['on', 'Immobilizer ON · engine disabled']
        : ['off', 'Immobilizer OFF · engine enabled'];
  const send = (s: 'on' | 'off') => {
    setAsk(null);
    const item: Cmd = { s, t: new Date(), st: 'Sent', by: 'You' };
    setHist((h) => [item, ...h]);
    toast('Command sent to the device');
    window.setTimeout(() => {
      if (!live.current) return;
      setHist((h) => h.map((x) => (x === item ? { ...x, st: 'Confirmed' } : x)));
      setState(s);
    }, 1800);
  };
  // Esc closes the confirmation first
  useEffect(() => {
    if (!ask) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setAsk(null);
      }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [ask]);
  const onMap = (m: L.Map | null) => {
    mapRef.current = m;
    if (!m || !c) return; // no position: the map shows the world with its note, no pin
    // no vehicle popup on this map (the owner's request, 2 Dec 2026); the map centres on the vehicle
    const mk = L.marker(c, { icon: tkIcon(v, '') }).addTo(m);
    // the pin picture with its blank border cut away (as the prototype)
    trimmed(v.img, (u) => {
      if (mapRef.current !== m) return;
      mk.setIcon(tkIcon(v, u));
    });
    m.setView(c, 17);
  };
  const fullScreen = () => {
    const bx = mapCard.current;
    if (!bx) return;
    const d0 = bx.ownerDocument;
    if (d0.fullscreenElement) void d0.exitFullscreen();
    else if (bx.requestFullscreen) void bx.requestFullscreen();
    window.setTimeout(() => mapRef.current?.invalidateSize(), 250);
  };
  const list = [...hist, ...past];
  const row = (ic: string, l: string, val: string, subLine: string, key = false, extra?: ReactNode) => (
    <div className={'im5-row' + (key ? ' im5-row--key' : '')}>
      <span className="im5-ic">
        <I d={ic} size={21} />
      </span>
      <div>
        <small>{l}</small>
        <b title={val}>
          {val}
          {extra}
        </b>
        <em>{subLine}</em>
      </div>
    </div>
  );
  return (
    <Frame
      kind="immob"
      head={v}
      icon={<I d={IC.lock} size={14} />}
      title="Vehicle Immobilizer"
      extra={
        <span className="pp-gchip pp-istate" style={{ background: state === null ? 'var(--st-chip-grey, #8A94A6)' : dis ? '#E0161B' : '#009863' }}>
          <i />
          {state === null ? 'Not set from the platform' : dis ? 'Immobilized' : 'Engine enabled'}
        </span>
      }
      onNav={onNav}
      onClose={onClose}
    >
      <div className="im4">
        <div className="im4-left">
          <div className="pp-card im5">
            <div className="im5-note">
              <span className="im5-note-ic" aria-hidden="true">
                <I d={IC.warn} size={20} />
              </span>
              <div>
                <b>Important</b>
                <p>Ensure the vehicle is in a safe location before immobilizing to avoid any risk or hazard.</p>
              </div>
            </div>
            <div className="im5-info">
              {row(IC.truck, 'Vehicle Number', v.plate, `${modelOf(v)} · ${yearOf(v)} · Diesel`, true, <TintChip s={v.status} />)}
              {row(IC.user, 'Operator', hasDriver(v) ? v.operator : 'Not Assigned', `${contactOf(v)} · ID ${opId(v)}`, true)}
              {row(IC.pin, 'Last Location', loc, c ? `Lat ${c[0].toFixed(4)}, Long ${c[1].toFixed(4)}` : '—')}
              {row(IC.clock, 'Last Update', when, lastUpdateText(v))}
            </div>
            <div className="im5-side">
              <div className="im5-art" data-k={dis ? 'on' : 'off'}>
                <span className="im5-ring r2" />
                <span className="im5-ring r1" />
                {v.img && <Pic src={v.img} />}
                <span className="im5-lock">
                  <I d={IC.lock} size={22} />
                </span>
              </div>
              <div className="im4-stbox im5-ctl">
                <div className="im4-stt">
                  <b>Immobilization Status</b>
                  <span>{sub}</span>
                </div>
                <span className={'im6-state im6-state--' + pill[0]} role="status">
                  <i />
                  {pill[1]}
                </span>
                <button
                  type="button"
                  className={'im2-sw' + (dis ? ' on' : '')}
                  role="switch"
                  aria-checked={dis}
                  aria-label="Immobilizer"
                  onClick={() => setAsk(dis ? 'off' : 'on')}
                >
                  <span className="knob" />
                  <span className="lb-off">OFF</span>
                  <span className="lb-on">ON</span>
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="im4-right">
          <div className="pp-card im4-map im2-map" ref={mapCard}>
            <PopupMap center={c} zoom={17} onMap={onMap}>
              <div className="pp-mctl im4-fsctl" ref={stopMap}>
                <button type="button" title="Full screen" onClick={fullScreen}>
                  <I d={FULLSCREEN} size={16} />
                </button>
              </div>
            </PopupMap>
          </div>
          <div className="pp-card im4-hist">
            <div className="pp-ch">
              <span className="pp-ctile blue">
                <I d={IC.history} size={16} />
              </span>
              <div>
                <b>Command history</b>
                <small>Immobilizer commands of this device, newest first · demo data</small>
              </div>
              <button type="button" className="pp-btn out im4-all" onClick={() => toast('Full command log opens in Reports (demo)')}>
                View All
              </button>
            </div>
            <div className="pp-hist">
              <table className="pp-tbl">
                <thead>
                  <tr>
                    <th>Command</th>
                    <th>Sent</th>
                    <th>Sent by</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((x, i) => {
                    // "Sent" shows as Pending; Confirmed green, Pending orange, Failed red
                    const stt = x.st === 'Sent' ? 'Pending' : x.st;
                    const bk = stt === 'Confirmed' ? 'ok' : stt === 'Failed' ? 'bad' : 'warn';
                    return (
                      <tr key={i}>
                        <td>
                          <span className={'im6-cmd im6-cmd--' + x.s}>
                            <span className="im6-cic">
                              <I d={x.s === 'on' ? IC.lock : IC.unlock} size={14} />
                            </span>
                            Immobilizer {x.s}
                          </span>
                        </td>
                        <td>
                          <span className="im6-when">
                            <b>{fmtDay(x.t)}</b>
                            <small>{x.t.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</small>
                          </span>
                        </td>
                        <td className="im6-by">{x.by}</td>
                        <td>
                          <span className={'im6-badge im6-badge--' + bk}>
                            <i />
                            {stt}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      {ask &&
        createPortal(
          <div className="pp-confirm">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className={'pp-cf-ic pp-cf--' + (ask === 'on' ? 'red' : 'green')}>
                  <I d={ask === 'on' ? IC.lock : IC.unlock} size={18} />
                </span>
                <b style={{ fontSize: 15 }}>{ask === 'on' ? 'Turn on the immobilizer?' : 'Turn off the immobilizer?'}</b>
              </div>
              <div style={{ color: 'var(--st-text-soft, #4E5A6B)', lineHeight: 1.5, margin: '12px 0 16px' }}>
                {ask === 'on' && (
                  <div className="im6-cfwarn">
                    <I d={IC.warn} size={16} />
                    <span>
                      Make sure the vehicle is <b>stationary</b> and in a <b>safe location</b> before you continue.
                    </span>
                  </div>
                )}
                The engine of{' '}
                <b>
                  {v.name} ({v.plate})
                </b>{' '}
                {ask === 'on' ? 'will be disabled through its tracking device.' : 'will be enabled again.'}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="pp-btn out" style={{ height: 32 }} onClick={() => setAsk(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className={'pp-btn pp-cf-go pp-cf--' + (ask === 'on' ? 'red' : 'green')}
                  style={{ height: 32 }}
                  onClick={() => send(ask)}
                >
                  {ask === 'on' ? 'Turn on' : 'Turn off'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </Frame>
  );
}
