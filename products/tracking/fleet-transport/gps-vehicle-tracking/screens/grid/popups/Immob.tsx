// IT-0055. Vehicle Immobilizer popup (prototype openImmob, final approved layout): two columns.
// Left: one information card (vehicle picture, plate, model · year · Diesel, status chip as its header,
// then seven label/value rows), the status card (title, subtitle, large OFF/ON switch that opens the
// confirmation) and the red Important note. Right: map (info popup on the marker, full-screen control)
// and the Command history (demo data). Commands are demo: nothing is sent to a device.
import L from 'leaflet';
import { useEffect, useMemo, useRef, useState } from 'react';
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

type Cmd = { s: 'on' | 'off'; t: Date; st: 'Sent' | 'Confirmed'; by: string };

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
const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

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
  const loc = v.location !== '—' ? v.location : c[0].toFixed(5) + ', ' + c[1].toFixed(5);
  const coords = c[0].toFixed(4) + ', ' + c[1].toFixed(4);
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
  const title = state === null ? 'Not set from the platform' : dis ? 'Engine Disabled' : 'Engine Enabled';
  const sub =
    state === null ? 'No command confirmed for this device yet' : dis ? 'Vehicle cannot be started' : 'Vehicle can be started and operated';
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
    if (!m) return;
    const pop = (img: string) =>
      '<div class="vi-veh im4-pop">' +
      (img ? `<img src="${esc(img)}" alt="">` : '') +
      `<div class="vi-id"><b>${esc(v.plate)}</b><span>${esc(loc)}<small> · ${coords}</small></span></div></div>`;
    const mk = L.marker(c, { icon: tkIcon(v, '') }).addTo(m);
    mk.bindPopup(pop(''), { offset: [0, -14], closeButton: true, autoPan: false, className: 'im4-popwrap' }).openPopup();
    // the pin and popup pictures with their blank border cut away (as the prototype)
    trimmed(v.img, (u) => {
      if (mapRef.current !== m) return;
      mk.setIcon(tkIcon(v, u));
      mk.setPopupContent(pop(u));
    });
    m.setView([c[0] + 0.0012, c[1]], 17);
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
  const row = (l: string, val: string) => (
    <div className="vi-row">
      <span>{l}</span>
      <b title={val}>{val}</b>
    </div>
  );
  return (
    <Frame
      kind="immob"
      head={v}
      icon={<I d={IC.lock} size={14} />}
      title="Vehicle Immobilizer"
      extra={
        <span className="pp-gchip pp-istate" style={{ background: state === null ? '#8A94A6' : dis ? '#E0161B' : '#009863' }}>
          <i />
          {state === null ? 'Not set from the platform' : dis ? 'Immobilized' : 'Engine enabled'}
        </span>
      }
      onNav={onNav}
      onClose={onClose}
    >
      <div className="im4">
        <div className="im4-left">
          <div className="pp-card im4-info">
            <div className="vi-veh im4-vhead">
              {v.img && <Pic src={v.img} />}
              <div className="vi-id">
                <b>{v.plate}</b>
                <span>
                  {modelOf(v)}
                  <small> · {yearOf(v)} · Diesel</small>
                </span>
              </div>
              <span className="pp-hchip">
                <TintChip s={v.status} />
              </span>
            </div>
            <div className="im4-rows">
              {row('Vehicle Number', v.plate)}
              {row('Operator', hasDriver(v) ? v.operator : 'Not Assigned')}
              {row('Operator ID', opId(v))}
              {row('Contact Number', contactOf(v))}
              {row('Last Location', loc)}
              {row('Coordinates', coords)}
              {row('Last Update', when)}
            </div>
          </div>
          <div className="pp-card im4-st">
            <div className="im4-stbox pp-ictl">
              <div className="im4-stt">
                <b>{title}</b>
                <span>{sub}</span>
              </div>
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
          <div className="pp-imp im4-warn">
            <I d={IC.warn} size={22} />
            <div>
              <b>Important</b>
              <span>Ensure the vehicle is in a safe location before immobilizing to avoid any risk or hazard.</span>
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
                  {list.map((x, i) => (
                    <tr key={i}>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontWeight: 700,
                            color: x.s === 'on' ? '#E0161B' : '#0E7F5E',
                          }}
                        >
                          <I d={x.s === 'on' ? IC.lock : IC.unlock} size={14} />
                          Immobilizer {x.s === 'on' ? 'on' : 'off'}
                        </span>
                      </td>
                      <td>
                        {fmtDay(x.t)}, {x.t.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td>{x.by}</td>
                      <td>
                        <span className="pp-lchip" style={{ height: 22, fontSize: 12 }}>
                          <i style={{ background: x.st === 'Confirmed' ? '#009863' : '#F5A70A' }} />
                          {x.st}
                        </span>
                      </td>
                    </tr>
                  ))}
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
              <p style={{ color: '#4E5A6B', lineHeight: 1.5, margin: '12px 0 16px' }}>
                The engine of{' '}
                <b>
                  {v.name} ({v.plate})
                </b>{' '}
                {ask === 'on'
                  ? 'will be disabled through its tracking device. Make sure the vehicle is in a safe location.'
                  : 'will be enabled again.'}
              </p>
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
