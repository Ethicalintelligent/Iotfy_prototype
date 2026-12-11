// IT-0055. Nearby Vehicles popup (prototype openNearby, final approved state): header with the
// vehicle's status pill and the Radius bar (History Timeline look: radar icon, "Radius", km value,
// slider with tick marks and 5 · 10 · 20 · 50 · 100 under each stop); light Esri street map with the
// vehicle's info card; right panel = "Nearby Vehicles" (count on a second line), the "Show nearby
// vehicles on map" toggle and the list. Only the selected vehicle's pin ripples. Distances are demo.
import L from 'leaflet';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Frame, type PopupKind } from './Frame';
import { NOT_ASSIGNED, operatorText } from '../model';
import { pt } from './locales';
import { VehPanel } from './VehPanel';
import {
  I,
  IC,
  IcoNearby,
  Pic,
  PopupMap,
  TintChip,
  WORLD,
  WORLD_ZOOM,
  contactOf,
  hasDriver,
  home,
  pinMarker,
  rng,
  st,
  updateStamp,
  useToast,
  type PV,
} from './kit';
import { NEARBY_START, NEARBY_STEPS as NB_STEPS, nearbyDistance as fmtD } from '../../shared/nearby';
import './popups-nearby-immob.css';

let MINI = false;
/**
 * The other vehicles with a demo distance (km) from the selected one. A vehicle that has not reported a position
 * (Yet to Transmit) has no neighbours and is nobody's neighbour (bug sheet 4 Dec 2026, #42, #43; as the main app).
 */
function pool(all: PV[], sel: PV) {
  const c = home(sel);
  if (!c) return [];
  const r = rng(sel.plate + 'n');
  return all
    .filter((x) => x.id !== sel.id)
    .map((x) => {
      const d = Math.pow(r(), 1.5) * 14;
      const a = r() * 6.28;
      return { v: x, d, ll: [c[0] + (Math.cos(a) * d) / 111, c[1] + (Math.sin(a) * d) / 101] as [number, number] };
    })
    .filter((p) => home(p.v)); // drawn for every vehicle first, so the others keep their demo distances
}

/**
 * The phone button of a nearby vehicle (bug sheet 4 Dec 2026, #41: it only said "Calling the operator"): the operator's
 * number, shown on click and dialled through the phone link, or "No operator assigned", as Map View's Nearby list.
 * The numbers are demo (`contactOf`).
 */
function CallOperator({ v, toast }: { v: PV; toast: (msg: string) => void }) {
  const phone = hasDriver(v) ? contactOf(v) : '—';
  if (phone !== '—')
    return (
      <a
        className="nb-call"
        href={`tel:${phone.replace(/[^\d+]/g, '')}`}
        title={pt('nearby.callTitle', { name: v.operator, phone })}
        aria-label={pt('nearby.call', { name: v.operator })}
        onClick={(e) => {
          e.stopPropagation();
          toast(pt('nearby.calling', { name: v.operator, phone }));
        }}
      >
        <I d={IC.phone} size={14} />
      </a>
    );
  return (
    <button
      type="button"
      className="nb-call"
      title={pt('nearby.noOperator')}
      aria-label={pt('nearby.noOperator')}
      onClick={(e) => {
        e.stopPropagation();
        toast(pt('nearby.noOperator'));
      }}
    >
      <I d={IC.phone} size={14} />
    </button>
  );
}

export function NearbyPopup({
  v,
  all,
  onNav,
  onClose,
}: {
  v: PV;
  all: PV[];
  onNav: (k: PopupKind, v: PV) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const [stepI, setStepI] = useState(NEARBY_START);
  const [show, setShow] = useState(false);
  const [selNear, setSelNear] = useState<string | null>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const [mini, setMini] = useState(MINI);
  // By id, not plate or list position: vehicles without a plate all show "—" (bug sheet 4 Dec 2026).
  const sel = all.find((x) => x.id === v.id) ?? v;
  const km = NB_STEPS[stepI]!;
  const list = useMemo(
    () =>
      pool(all, sel)
        .filter((p) => p.d <= km)
        .sort((a, b) => a.d - b.d),
    [all, sel, km],
  );
  const markers = useRef<Map<string, L.Marker>>(new Map());
  const pending = useRef<{ id: string; ll: [number, number] } | null>(null);
  const listBox = useRef<HTMLDivElement>(null);

  // The pins and the view are two effects (bug sheet 4 Dec 2026, #39: one effect did both, so every refresh of the
  // vehicle data, which rebuilds the vehicle objects, sent the map back to its default view). Pins: redrawn whenever
  // the data changes. View: moves only when the user changes the vehicle, the radius or the map toggle, or picks a
  // vehicle in the list; otherwise the map stays where the user put it.
  const c = home(sel);
  const where = useRef(c);
  where.current = c;

  // pins
  useEffect(() => {
    if (!map) return;
    const layers: L.Layer[] = [];
    markers.current = new Map();
    const c = home(sel);
    // no position: no pins (the view effect shows the world)
    if (!c) return;
    // the selected vehicle: the only pin that ripples
    const me = pinMarker(c, sel, true, { zIndexOffset: 1000 })
      .addTo(map)
      .bindTooltip(`<span class="nb-lab"><i style="background:${st(sel.status).dot}"></i><bdi>${sel.plate}</bdi></span>`, {
        permanent: true,
        direction: 'top',
        offset: [0, -16],
        className: 'nb-tt',
      });
    layers.push(me);
    if (show) {
      const circle = L.circle(c, {
        radius: km * 1000,
        color: '#009863',
        weight: 2,
        dashArray: '6 6',
        fillColor: '#009863',
        fillOpacity: 0.04,
      }).addTo(map);
      layers.push(circle);
      list.forEach((p) => {
        const m = pinMarker(p.ll, p.v, false)
          .addTo(map)
          .bindTooltip(p.v.plate + ' · ' + pt('nearby.away', { d: fmtD(p.d) }));
        m.on('click', () => {
          setSelNear(p.v.id);
          listBox.current
            ?.querySelector(`[data-id="${CSS.escape(p.v.id)}"]`)
            ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          m.openTooltip();
        });
        markers.current.set(p.v.id, m);
        layers.push(m);
      });
    }
    return () => {
      layers.forEach((l) => map.removeLayer(l));
    };
  }, [map, sel, km, show, list]);

  // view (declared after the pins, so a picked vehicle's pin exists when its tooltip opens)
  useEffect(() => {
    if (!map) return;
    const c = where.current;
    // No position (e.g. reached with ‹ ›): the previous vehicle's place is left for the world view, so the centred
    // "No position reported yet" note is not misread (bug sheet 4 Dec 2026, #43).
    if (!c) {
      map.setView(WORLD, WORLD_ZOOM);
      return;
    }
    const go = pending.current;
    if (go) {
      // a vehicle picked in the list while the toggle was off: the toggle came on, go to that vehicle
      pending.current = null;
      map.setView(go.ll, 15);
      markers.current.get(go.id)?.openTooltip();
    } else if (show)
      map.fitBounds(L.latLng(c).toBounds(km * 2000), { paddingTopLeft: [20, 20], paddingBottomRight: [20, 120] });
    else map.setView(c, 12);
  }, [map, sel.id, km, show]);

  const pick = (p: (typeof list)[number]) => {
    setSelNear(p.v.id);
    if (!show) {
      pending.current = { id: p.v.id, ll: p.ll };
      setShow(true);
    } else {
      map?.setView(p.ll, 15);
      markers.current.get(p.v.id)?.openTooltip();
    }
  };
  const setStep = (i: number) => setStepI(Math.max(0, Math.min(4, i)));
  const pct = (stepI / 4) * 100 + '%';

  const radius = (
    <div className="pp-hplay nb-hrad">
      <div className="pp-tl" role="group" aria-label={pt('nearby.radiusAria')}>
        <span className="nb-radic" aria-hidden="true">
          <I d={IC.radar} size={14} />
        </span>
        <span className="nb-radlb">{pt('nearby.radius')}</span>
        <b className="pp-tl-now nb-km">{pt('nearby.km', { n: km })}</b>
        <div className="pp-tl-track nb-rtrack">
          <i className="pp-tl-fill" style={{ width: pct }} />
          {NB_STEPS.map((s, i) => (
            <span key={s} className="nb-rtick" style={{ left: (i / 4) * 100 + '%' }} />
          ))}
          <span className="pp-tl-thumb" style={{ left: pct }} />
          <input
            type="range"
            min={0}
            max={4}
            step={1}
            value={stepI}
            aria-label={pt('nearby.radiusAria')}
            onChange={(e) => setStep(+e.target.value)}
          />
          <div className="nb-steps">
            {NB_STEPS.map((s, i) => (
              <button
                key={s}
                type="button"
                data-i={i}
                className={i === stepI ? 'on' : ''}
                style={{ left: (i / 4) * 100 + '%' }}
                onClick={() => setStep(i)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <Frame
      kind="nearby"
      head={v}
      navV={sel}
      icon={<IcoNearby size={16} tone="white" />}
      title={pt('nearby.title')}
      extra={
        <>
          <span className="pp-hchip">
            <TintChip s={v.status} />
          </span>
          {radius}
        </>
      }
      onNav={onNav}
      onClose={onClose}
    >
      <PopupMap
        className="pp-map nb-map"
        center={home(sel)}
        zoom={12}
        opts={{ light: true, center: () => home(sel) }}
        onMap={setMap}
      >
        <VehPanel
          v={sel}
          speed={parseInt(sel.speed, 10) || 0}
          status={sel.status}
          stamp={updateStamp(sel)}
          loc={home(sel)}
          mini={mini}
          onMini={(m) => {
            MINI = m;
            setMini(m);
          }}
        />
      </PopupMap>
      <aside className="nb-ov">
        <div className="nb-scroll">
          <div className="nb-card nb-ncard">
            <div className="nb-row1">
              <span className="nb-ic">
                <IcoNearby size={18} tone="green" />
              </span>
              <div className="nb-hd2">
                <b>{pt('nearby.title')}</b>
                <small className="nb-cnt">
                  {pt(list.length === 1 ? 'nearby.count1' : 'nearby.countN', { n: list.length, km })}
                </small>
              </div>
            </div>
            <div className="nb-row1" style={{ margin: '10px 0 4px' }}>
              <span style={{ color: 'var(--st-text-soft, #3A4654)' }}>{pt('nearby.showOnMap')}</span>
              <button
                type="button"
                className={'pp-sw nb-show' + (show ? ' on' : '')}
                style={{ marginInlineStart: 'auto' }}
                aria-label={pt('nearby.showOnMap')}
                onClick={() => setShow(!show)}
              />
            </div>
            <div className="nb-list" ref={listBox}>
              {list.length ? (
                list.map((p) => (
                  <div
                    key={p.v.id}
                    data-id={p.v.id}
                    className={'nb-item' + (p.v.id === selNear ? ' is-active' : '')}
                    onClick={() => pick(p)}
                  >
                    {p.v.img ? <Pic src={p.v.img} /> : <span style={{ width: 52 }} />}
                    <div className="t">
                      <b><bdi>{p.v.plate}</bdi></b>
                      <small>
                        <I d={IC.shield} size={12} />
                        {operatorText(hasDriver(p.v) ? p.v.operator : NOT_ASSIGNED)}
                      </small>
                      <TintChip s={p.v.status} />
                    </div>
                    <div className="r">
                      <span>{pt('nearby.away', { d: fmtD(p.d) })}</span>
                      <CallOperator v={p.v} toast={toast} />
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ textAlign: 'center', color: 'var(--st-text-muted, #6B7685)', padding: '18px 6px' }}>{pt('nearby.none', { km })}</div>
              )}
            </div>
          </div>
        </div>
      </aside>
    </Frame>
  );
}
