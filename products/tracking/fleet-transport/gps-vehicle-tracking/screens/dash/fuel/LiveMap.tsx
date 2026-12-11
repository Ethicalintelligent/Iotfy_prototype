// IT-0089. Real-Time Fuel Status map: a Leaflet map (as the dashboard's Real-Time Vehicle Tracking)
// with the design's fuel pins (status colour, alert halo, hover label), zoom buttons and the
// "Demo positions" tag. Pins sit at the vehicles' demo positions. Since the design of 10 Dec a pin
// click shows a small card on the map (live fuel, min / max thresholds, tank capacity); clicking the
// same pin again or its × closes it.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Ic } from './parts';
import { ft } from './locales';

function markOn(g: L.LayerGroup, plate: string | null) {
  g.eachLayer((l) => {
    const el = (l as L.Marker).getElement()?.querySelector<HTMLElement>('.lvpin');
    if (el) el.classList.toggle('on', !!plate && el.dataset.plate === plate);
  });
}

export interface LivePin {
  plate: string;
  at: [number, number];
  alert: boolean;
  /** Pin background (gradient). */
  color: string;
  label: string;
  aria: string;
}

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
// The design's fuel pump icon, for the pin.
const FUEL_SVG =
  '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex-shrink:0"><path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/></svg>';

export function LiveMap({
  pins,
  card,
}: {
  pins: LivePin[];
  /** The pin card of a vehicle (close calls the given function). */
  card: (plate: string, close: () => void) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const bounds = useRef<L.LatLngBounds | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const selRef = useRef(sel);
  selRef.current = sel;
  const pick = useRef((plate: string) => setSel((o) => (o === plate ? null : plate)));

  useEffect(() => {
    if (!box.current) return;
    const m = L.map(box.current, { zoomControl: false, attributionControl: false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(m);
    m.setView([24.7136, 46.6753], 10);
    map.current = m;
    layer.current = L.layerGroup().addTo(m);
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(box.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);

  const key = pins.map((p) => `${p.plate}:${p.at.join(',')}:${p.color}:${p.label}`).join('|');
  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    pins.forEach((p) => {
      // Pins on the right side show their label on the left (the design's `lvr`).
      const html = `<button type="button" class="lvpin${p.alert ? ' lva' : ''}" data-plate="${esc(p.plate)}" aria-label="${esc(p.aria)}"><i style="background:${p.color}"></i>${FUEL_SVG}<span>${esc(p.label)}</span></button>`;
      L.marker(p.at, {
        icon: L.divIcon({ className: 'lvpin-host', html, iconSize: [0, 0] }),
        keyboard: false,
        riseOnHover: true,
      })
        .on('click', () => pick.current(p.plate))
        .addTo(g);
    });
    const b = L.latLngBounds(pins.map((p) => p.at));
    bounds.current = b.isValid() ? b : null;
    if (bounds.current) m.fitBounds(bounds.current.pad(0.15), { maxZoom: 14, animate: false });
    // Labels of pins in the right part of the map open to the left.
    const flip = () => {
      const w = m.getSize().x;
      g.eachLayer((l) => {
        const mk = l as L.Marker;
        const el = mk.getElement()?.querySelector('.lvpin');
        if (el) el.classList.toggle('lvr', m.latLngToContainerPoint(mk.getLatLng()).x > w * 0.58);
      });
    };
    flip();
    markOn(g, selRef.current);
    m.on('moveend zoomend', flip);
    return () => {
      m.off('moveend zoomend', flip);
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  // The picked pin gets the design's ring (.lvpin.on).
  useEffect(() => {
    if (layer.current) markOn(layer.current, sel);
  }, [sel]);
  // A vehicle no longer on the map closes its card.
  const shown = sel && pins.some((p) => p.plate === sel) ? sel : null;

  const zoom = (v: 'in' | 'out' | 'reset') => {
    const m = map.current;
    if (!m) return;
    if (v === 'in') m.zoomIn();
    else if (v === 'out') m.zoomOut();
    else if (bounds.current) m.fitBounds(bounds.current.pad(0.15), { maxZoom: 14 });
  };
  return (
    <div className="lvm" data-lvmap="1">
      <div className="lvmi" />
      <div ref={box} className="lvleaf" style={{ position: 'absolute', inset: 0 }} />
      <div className="lvzc">
        <button type="button" title={ft('map.zoomIn')} aria-label={ft('map.zoomIn')} onClick={() => zoom('in')}>
          <Ic k="plus" s={14} style={{ display: 'block' }} />
        </button>
        <button type="button" title={ft('map.zoomOut')} aria-label={ft('map.zoomOut')} onClick={() => zoom('out')}>
          <Ic k="minus" s={14} style={{ display: 'block' }} />
        </button>
        <button
          type="button"
          title={ft('map.showAll')}
          aria-label={ft('map.showAll')}
          onClick={() => zoom('reset')}
        >
          <Ic k="target" s={14} style={{ display: 'block' }} />
        </button>
      </div>
      <span className="lvdemo">{ft('map.demo')}</span>
      {shown && card(shown, () => setSel(null))}
    </div>
  );
}
