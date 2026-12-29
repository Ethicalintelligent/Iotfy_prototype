// IT-0089. Dashboard Fuel tab: the design's building blocks (card, period dropdown, segmented
// buttons, stats, table, bar chart, donut, legends, bars) as React, with the design's markup and
// class names (styles: ../fuel.css, scoped under [data-dft]).
import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { hhmm, hsh, litres2, type FuelRecord } from '../../shared/fuel';
import {
  BAND,
  GRAD,
  PILL,
  periods,
  STRIPE,
  T,
  msCol,
  fmt,
  gr,
  grPair,
  sum,
  type Band,
  type FV,
  type TKey,
} from './model';
import { evName, ft, fv, locTime, uL } from './locales';

/* ------------------------------------------------------------------ icons */
const P: Record<string, string> = {
  fuel: '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/>',
  cost: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  refuel: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7z"/><path d="M12 11v6M9 14h6"/>',
  leak: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7z"/><path d="M8 14h3M13 17h3"/>',
  drain: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7z"/><path d="M9 15h6"/>',
  theft: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><path d="M12 15v2"/>',
  low: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  max: '<path d="M12 19V5M5 12l7-7 7 7"/><path d="M5 21h14"/>',
  offline: '<path d="M2 2l20 20"/><path d="M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.17-2.83M2 8.82a15 15 0 0 1 4.17-2.65"/><path d="M12 20h.01"/>',
  high: '<path d="M22 7 13.5 15.5 8.5 10.5 2 17"/><path d="M16 7h6v6"/>',
  gauge: '<path d="M12 14l4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  trend: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 6-6"/>',
  pulse: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18 10l-2.7-3.6A2 2 0 0 0 13.7 6H7.3a2 2 0 0 0-1.6.8L3 10.5 2.5 11C1.7 11.3 1 12.1 1 13v3c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  chip: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',
  cal: '<path d="M8 2v4M16 2v4M3 10h18"/><rect width="18" height="18" x="3" y="4" rx="2"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  map: '<path d="M14.1 5.1 9.9 3a2 2 0 0 0-1.8 0L3.6 5.3A1 1 0 0 0 3 6.2v13.2a1 1 0 0 0 1.4.9l3.7-1.8a2 2 0 0 1 1.8 0l4.2 2.1a2 2 0 0 0 1.8 0l4.5-2.3a1 1 0 0 0 .6-.9V4.6a1 1 0 0 0-1.4-.9l-3.7 1.8a2 2 0 0 1-1.8 0Z"/><path d="M15 5.8v15M9 3.2v15"/>',
  rows: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  target: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  odo: '<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M7.5 7v10M12 7v10M16.5 7v10"/>',
  ddlist: '<path d="M3 6h18M7 12h10M10 18h4"/>',
  overview: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
};
type INode = [string, Record<string, string>];
const camel = (k: string) => k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
const NODES: Record<string, INode[]> = Object.fromEntries(
  Object.entries(P).map(([k, html]) => [
    k,
    [...html.matchAll(/<(\w+)([^>]*)\/>/g)].map((m): INode => [
      m[1]!,
      Object.fromEntries([...m[2]!.matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [camel(a[1]!), a[2]!])),
    ]),
  ]),
);
/** The design's icon (`ic(k, s, c)`). */
export function Ic({
  k,
  s = 15,
  c,
  w = 2,
  style,
}: {
  k: string;
  s?: number;
  c?: string;
  w?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={s}
      height={s}
      fill="none"
      stroke={c || 'currentColor'}
      strokeWidth={w}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style ?? { display: 'block', flexShrink: 0 }}
    >
      {(NODES[k] ?? []).map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}
    </svg>
  );
}

/* ------------------------------------------------------------------ click-through */
/** Opens a vehicle's fuel details (the design's `data-dfa="veh"`). */
export const OpenVeh = createContext<(plate: string) => void>(() => {});
/** Props for a row or bar that opens the vehicle's fuel details. */
export function useVehAttr() {
  const open = useContext(OpenVeh);
  return (plate: string | undefined) =>
    plate
      ? {
          onClick: () => open(plate),
          title: ft('openDetails', { plate }),
          'data-dfa': 'veh',
          'data-v': plate,
        }
      : {};
}

/* ------------------------------------------------------------------ small pieces */
export function Pill({ t, tone }: { t: ReactNode; tone: string }) {
  const p = PILL[tone] || PILL.grey!;
  return (
    <span className="pl" style={{ background: p[0], color: p[1] }}>
      {t}
    </span>
  );
}
export const TPill = ({ k }: { k: TKey }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, color: T[k].hue }}>
    <Ic k={T[k].icon} s={14} />
    <span style={{ color: '#0B1B2B' }}>{evName(k, T[k].name)}</span>
  </span>
);
export const BandPill = ({ b }: { b: Band }) => <Pill t={fv(BAND[b][0])} tone={BAND[b][2]} />;
export const SensorPill = ({ s }: { s: string }) => (
  <Pill
    t={fv(s)}
    tone={s === 'Connected' || s === 'Healthy' ? 'green' : s === 'Disconnected' ? 'grey' : 'amber'}
  />
);
export const Mu = ({ children = '—' }: { children?: ReactNode }) => <span className="mu">{children}</span>;
export const LvBar = ({ V }: { V: FV }) =>
  V.disc ? (
    <Mu />
  ) : (
    <>
      <span className="lv">
        <i style={{ width: `${V.f.levelPct}%`, background: gr(BAND[V.band][1]) }} />
      </span>
      {V.f.levelPct}%
    </>
  );

interface CardProps {
  icon: ReactNode;
  g?: string;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
}
/** A full card (the View all pop-ups' content). */
export function Card({ icon, g, title, sub, right, children }: CardProps) {
  return (
    <div className="c">
      <div className="ch">
        <span className="ci" style={{ background: GRAD[g || 'green'] }}>
          {icon}
        </span>
        <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column' }}>
          <span className="ct">{title}</span>
          <span className="cs tr" title={typeof sub === 'string' ? sub : undefined}>
            {sub}
          </span>
        </div>
        {right}
      </div>
      <div className="cb">{children}</div>
    </div>
  );
}
/** A dashboard card with an optional View all button. */
export function VCard({
  icon,
  g,
  title,
  sub,
  right,
  children,
}: CardProps & {
  /** Kept for the callers; since the design of 10 Dec the cards have no View all button. */
  full?: string;
  onFull?: (k: string) => void;
}) {
  return (
    <div className="c">
      <div className="ch" style={{ minHeight: 54 }}>
        <span className="ci" style={{ background: GRAD[g || 'green'] }}>
          {icon}
        </span>
        <div style={{ flex: 1, minWidth: 120, display: 'flex', flexDirection: 'column' }}>
          <span className="ct">{title}</span>
          <span className="cs tr" title={typeof sub === 'string' ? sub : undefined}>
            {sub}
          </span>
        </div>
        {right}
      </div>
      <div className="cb" style={{ flex: 1, gap: 12 }}>
        {children}
      </div>
    </div>
  );
}

export function Seg<V extends string>({
  items,
  cur,
  onPick,
  className,
}: {
  items: [V, ReactNode][];
  cur: string;
  onPick: (v: V) => void;
  className?: string;
}) {
  return (
    <div className={className ? `seg ${className}` : 'seg'}>
      {items.map(([v, l]) => (
        <button key={v} type="button" aria-pressed={cur === v} onClick={() => onPick(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export type Stat = [ReactNode, ReactNode, string?];
export const Stats = ({ list }: { list: Stat[] }) => (
  <div className="stats">
    {list.map(([l, v, c], i) => (
      <div key={i} className="st" style={c ? { background: c } : undefined}>
        <b>{v}</b>
        <span title={typeof l === 'string' ? l : undefined}>{l}</span>
      </div>
    ))}
  </div>
);
/** `box`: each figure in its own small card (Fuel Theft / Fuel Drain / Idle Fuel, 11 Dec 2026). */
export const Mini = ({ list, box }: { list: [ReactNode, ReactNode, string?][]; box?: boolean }) => (
  <div className={box ? 'mini mini--box' : 'mini'}>
    {list.map(([l, v, c], i) => (
      <div key={i}>
        <b style={c ? { color: c } : undefined}>{v}</b>
        <span title={box && typeof l === 'string' ? l : undefined}>{l}</span>
      </div>
    ))}
  </div>
);

export interface Col {
  h: ReactNode;
  r?: boolean;
}
export interface Row {
  plate?: string;
  cells: ReactNode[];
}
export function DTable({ cols, rows, empty }: { cols: Col[]; rows: Row[]; empty?: string }) {
  const attr = useVehAttr();
  if (!rows.length) return <div className="empty">{empty || ft('empty.filters')}</div>;
  return (
    <div className="tw">
      <table className="dt">
        <thead>
          <tr>
            {cols.map((c, i) => (
              <th key={i} className={c.r ? 'r' : undefined}>
                {c.h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} {...attr(r.plate)}>
              {r.cells.map((x, j) => (
                <td key={j} className={cols[j]?.r ? 'r' : undefined}>
                  {x}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ dropdown */
// Period / fuel type dropdown, same look and behaviour as the Vehicle Tracking dashboard's. The menu
// sits on the page body, so a pop-up never cuts it off.
export type Opt = [string, string, number?];
export function Dd({
  id,
  cur,
  opts: optsIn,
  label: labelIn,
  icon = 'cal',
  onPick,
}: {
  id: string;
  cur: string;
  opts?: Opt[];
  label?: string;
  icon?: 'cal' | 'fuel' | 'ddlist';
  onPick: (v: string) => void;
}) {
  const opts = optsIn ?? periods();
  const label = labelIn ?? ft('period.label');
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const at = useRef('');
  const sel = opts.find((o) => o[0] === cur) ?? opts[0]!;
  const close = (focus?: boolean) => {
    setOpen(false);
    if (focus) btn.current?.focus({ preventScroll: true });
  };
  useLayoutEffect(() => {
    const m = menu.current;
    const b = btn.current;
    if (!open || !m || !b) return;
    const r = b.getBoundingClientRect();
    const w = m.offsetWidth;
    const h = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)) + 'px';
    m.style.top =
      (window.innerHeight - r.bottom < h + 13 && r.top > h + 13 ? r.top - h - 5 : r.bottom + 5) + 'px';
    at.current = Math.round(r.left) + ',' + Math.round(r.top);
    (m.querySelector<HTMLElement>('[aria-selected="true"]') ?? (m.firstChild as HTMLElement | null))?.focus({
      preventScroll: true,
    });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const t = e.target as globalThis.Node | null;
      if (t && (menu.current?.contains(t) || btn.current?.contains(t))) return;
      setOpen(false);
    };
    // A scroll closes it only if its button really moved.
    const scroll = () => {
      const r = btn.current?.getBoundingClientRect();
      if (!r || Math.round(r.left) + ',' + Math.round(r.top) !== at.current) setOpen(false);
    };
    const resize = () => setOpen(false);
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', resize);
    };
  }, [open]);
  return (
    <>
      <button
        ref={btn}
        type="button"
        className="ddl"
        data-ddid={id}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${sel[1]}`}
        title={icon === 'cal' ? undefined : label}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <Ic k={icon} s={13} style={{ display: 'block', flexShrink: 0 }} />
        <span>{sel[1]}</span>
        <svg
          className="ddc"
          viewBox="0 0 24 24"
          width="12"
          height="12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            className="dft-ddm"
            role="listbox"
            aria-label={label}
            data-for={id}
            onKeyDown={(e) => {
              const items = Array.from(e.currentTarget.children) as HTMLElement[];
              const i = items.indexOf(document.activeElement as HTMLElement);
              const go = (n: number) => {
                e.preventDefault();
                items[(n + items.length) % items.length]?.focus();
              };
              if (e.key === 'ArrowDown') go(i + 1);
              else if (e.key === 'ArrowUp') go(i - 1);
              else if (e.key === 'Home') go(0);
              else if (e.key === 'End') go(items.length - 1);
              else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                close(true);
              } else if (e.key === 'Tab') close(true);
            }}
          >
            {opts.map(([v, l, n]) => (
              <button
                key={v}
                type="button"
                role="option"
                aria-selected={v === cur}
                onClick={() => {
                  close(true);
                  if (v !== cur) onPick(v);
                }}
              >
                {l}
                {n != null && <span className="ddn">{ft(n === 1 ? 'n.vehicle' : 'n.vehicles', { n })}</span>}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}

/* ------------------------------------------------------------------ charts */
export const nice = (max: number, n: number) => {
  const rw = max / n;
  const p = Math.pow(10, Math.floor(Math.log10(rw || 1)));
  const m = rw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
};
export interface BarSeg {
  v: number;
  c: string;
  pat?: boolean;
}
export interface Bar {
  v: number;
  c?: string;
  tip?: string;
  /** Rich tooltip (design `data-ctip`, 9 Dec): shown in the dark chart tooltip instead of `tip`. */
  html?: ReactNode;
  segs?: BarSeg[];
}
/** `fit` (16 Dec 2026, the Temperature tooltips): the box is as wide as its text (up to 300px) instead of 230px at least. */
export type TipAt = { el: HTMLElement; html: ReactNode; fit?: boolean } | null;
/** The design's rich chart tooltip (`.dft-ctip`): on the page body, centred over the bar, below it
 *  when there is no room above, hidden on scroll. */
export function CTip({ at, className }: { at: TipAt; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const arrow = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const t = box.current;
    const a = arrow.current;
    if (!t || !a || !at) return;
    const r = at.el.getBoundingClientRect();
    const w = t.offsetWidth;
    const h = t.offsetHeight;
    const below = r.top - h - 9 < 4;
    const x = Math.max(6, Math.min(window.innerWidth - w - 6, r.left + r.width / 2 - w / 2));
    t.style.left = x + 'px';
    t.style.top = (below ? r.bottom + 9 : r.top - h - 9) + 'px';
    a.style.left = Math.max(10, Math.min(w - 10, r.left + r.width / 2 - x)) + 'px';
    a.style.top = below ? '-4px' : 'auto';
    a.style.bottom = below ? 'auto' : '-4px';
    t.style.opacity = '1';
    t.style.transform = 'none';
  }, [at]);
  if (!at) return null;
  return createPortal(
    <div ref={box} className={['dft-ctip', at.fit ? 'dft-ctip--fit' : '', className ?? ''].filter(Boolean).join(' ')} role="tooltip">
      {at.html}
      <span ref={arrow} className="ctar" />
    </div>,
    document.body,
  );
}
/** A chart's text tooltip ("22:00 – 24:00 · Fuel stolen: 24 L (Diesel 10 L · Petrol 14 L)") shown in the
 *  dark chart tooltip (CTip): the time / day as its header, then the label and value, then the split.
 *  Every Fuel tab chart uses this one look (11 Dec 2026, the developer's request). */
export function tipHtml(text: string): ReactNode {
  let head = '';
  let rest = text;
  const i = text.indexOf(' · ');
  if (i > 0 && !text.slice(0, i).includes(': ')) {
    head = text.slice(0, i);
    rest = text.slice(i + 3);
  }
  let parts: string[] = [];
  const m = rest.match(/^(.*?) \((.*)\)$/);
  // a split names its parts ("Diesel 10 L · Petrol 14 L"); a bare "(60%)" stays with the value
  if (m && /[^\d\s.,%()+-]/.test(m[2]!)) {
    rest = m[1]!;
    parts = m[2]!.split(' · ');
  }
  const row = (x: string, k: number) => {
    const j = x.indexOf(': ');
    return (
      <div key={k} className="ct1r ctx">
        {j > 0 ? (
          <>
            <span>{x.slice(0, j)}</span>
            <b>{x.slice(j + 2)}</b>
          </>
        ) : (
          <span>{x}</span>
        )}
      </div>
    );
  };
  return (
    <>
      {head && (
        <div className="ct1">
          <span>{head}</span>
        </div>
      )}
      {rest.split(' · ').map(row)}
      {parts.length > 0 && <div className="ct2 ctxs">{parts.map((x, k) => row(x, k))}</div>}
    </>
  );
}
/** Mouse handlers that show `html` in the dark chart tooltip. */
const tipOn = (onTip: (t: TipAt) => void, html: ReactNode) => ({
  onMouseEnter: (e: { currentTarget: Element }) => onTip({ el: e.currentTarget as HTMLElement, html }),
  onMouseLeave: () => onTip(null),
});
export interface BarGroup {
  label: string;
  bold?: boolean;
  tip?: string;
  bars: Bar[];
}
/** A bar, or a bar split into stacked parts (first part at the bottom) with a 2px gap. */
function BarFill({ b, top, onTip, deg = 0 }: { b: Bar; top: number; onTip: (t: TipAt) => void; deg?: number }) {
  const segs = b.segs?.filter((x) => x.v > 0);
  const html = b.html ?? (b.tip ? tipHtml(b.tip) : null);
  const tt = html ? { className: 'bfl', 'aria-label': b.tip || '', ...tipOn(onTip, html) } : {};
  if (!segs)
    return (
      <div
        {...tt}
        style={{ width: '100%', height: `${(b.v / top) * 100}%`, background: gr(b.c ?? '#0363FF', deg), borderRadius: '4px 4px 0 0' }}
      />
    );
  return (
    <div
      {...tt}
      style={{ width: '100%', height: `${(b.v / top) * 100}%`, display: 'flex', flexDirection: 'column-reverse', gap: 2 }}
    >
      {segs.map((x, i) => (
        <div
          key={i}
          style={{
            flex: `${x.v} 1 0`,
            minHeight: 2,
            background: (x.pat ? STRIPE + ',' : '') + gr(x.c, deg),
            borderRadius: i === segs.length - 1 ? '4px 4px 0 0' : '0',
          }}
        />
      ))}
    </div>
  );
}
export function BarChart({
  groups,
  barW = 26,
  h = 220,
  tick,
  labels,
  fill,
  xLabel,
  yLabel,
  deg = 0,
  axisFont = 10,
}: {
  groups: BarGroup[];
  barW?: number;
  h?: number;
  tick?: number;
  labels?: boolean;
  fill?: boolean;
  /** Axis titles (16 Dec 2026, the developer's request on the Idle Fuel card). */
  xLabel?: string;
  yLabel?: string;
  /** The bars' gradient direction (default 0: darker at the bottom). 180 = the card icon's look, its
   *  strong colour at the top fading lighter down (17 Dec 2026, the developer's request, only on the
   *  five Overall Fuel charts). */
  deg?: number;
  /** Size of the axis values (Y numbers, X labels). 18 Dec 2026 (the developer's request): 12px Medium on
   *  the five Overall Fuel charts; every other chart keeps 10px. */
  axisFont?: number;
}) {
  const big = axisFont > 10;
  const max = Math.max(1, ...groups.map((g) => Math.max(...g.bars.map((b) => b.v))));
  const tk = tick || nice(max, 4);
  const top = Math.ceil(max / tk) * tk || 1;
  const ticks: number[] = [];
  for (let y = 0; y <= top + 1e-9; y += tk) ticks.push(y);
  const many = groups.length > 16;
  const [tip, setTip] = useState<TipAt>(null);
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    document.addEventListener('scroll', hide, true);
    return () => document.removeEventListener('scroll', hide, true);
  }, [tip]);
  return (
    <div
      style={{
        ...(fill ? { flex: 1, minHeight: h } : { height: h }),
        display: 'flex',
        flexDirection: 'column',
        paddingLeft: yLabel ? 56 : 40,
        position: 'relative',
        // A chart keeps its left-to-right time axis in Arabic too.
        direction: 'ltr',
      }}
    >
      {yLabel ? (
        <span
          style={{
            position: 'absolute',
            left: 0,
            top: 14,
            bottom: xLabel ? 40 : 22,
            width: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 10,
            fontWeight: 600,
            color: '#6B7685',
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ transform: 'rotate(-90deg)' }}>{yLabel}</span>
        </span>
      ) : null}
      <div style={{ position: 'relative', flex: 1, minHeight: 0, marginTop: 14 }}>
        {ticks.map((y) => (
          <div
            key={y}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: `${(y / top) * 100}%`,
              borderTop: `1px solid ${y ? '#EEF0F3' : '#C9CFD6'}`,
            }}
          >
            <span
              style={{
                position: 'absolute',
                left: -38,
                width: 32,
                textAlign: 'right',
                top: big ? -8 : -7,
                fontSize: axisFont,
                ...(big ? { fontWeight: 500 } : null),
                color: '#6B7685',
              }}
            >
              {fmt(y)}
            </span>
          </div>
        ))}
        <div style={{ position: 'absolute', inset: 0, display: 'flex' }}>
          {groups.map((g, gi) => (
            <div
              key={gi}
              title={g.tip && !g.bars.some((b) => b.tip) ? g.tip : undefined}
              style={{
                flex: 1,
                minWidth: 0,
                height: '100%',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'flex-end',
                gap: 2,
                padding: '0 3px',
              }}
            >
              {g.bars.map((b, bi) => (
                <div
                  key={bi}
                  style={{
                    flex: `0 1 ${barW}px`,
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    minWidth: 5,
                  }}
                >
                  {labels && b.v ? (
                    <span style={{ fontSize: 10, fontWeight: 700, marginBottom: 3 }}>{fmt(Math.round(b.v))}</span>
                  ) : null}
                  <BarFill b={b} top={top} onTip={setTip} deg={deg} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <CTip at={tip} />
      <div style={{ display: 'flex', height: 22, alignItems: 'flex-end' }}>
        {groups.map((g, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              minWidth: 0,
              textAlign: 'center',
              fontSize: axisFont,
              fontWeight: g.bold ? 700 : 500,
              color: g.bold ? '#0B1B2B' : '#6B7685',
              whiteSpace: 'nowrap',
              ...(many
                ? { display: 'flex', justifyContent: 'center', overflow: 'visible' }
                : { overflow: 'hidden', textOverflow: 'ellipsis' }),
            }}
          >
            {/* Every third label and the last; a third label 1–2 steps before the last is left out (11 Dec 2026). */}
            {many && i !== groups.length - 1 && (i % 3 || groups.length - 1 - i < 3) ? ' ' : g.label}
          </div>
        ))}
      </div>
      {xLabel ? (
        <div
          style={{ height: 18, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', fontSize: 10, fontWeight: 600, color: '#6B7685' }}
        >
          {xLabel}
        </div>
      ) : null}
    </div>
  );
}

export interface DSeg {
  k?: string;
  l: string;
  v: number;
  c: string;
  t?: string;
}
const n2 = (v: number) => Math.round(v * 100) / 100;
/** Donut (design `donut`); `lab` = the glass style with % labels on slices of 6% or more
 *  (Fuel Theft, Leakage, Idle & Drain; design of 8 Dec 16:28). Each slice is its own arc,
 *  starting at 12 o'clock, 2.5 units between slices. */
export function Donut({
  segs,
  big,
  small,
  px = 128,
  lab,
}: {
  segs: DSeg[];
  big: ReactNode;
  small: string;
  px?: number;
  lab?: boolean;
}) {
  const R = 46;
  const C = 2 * Math.PI * R;
  const [tip, setTip] = useState<TipAt>(null);
  const live = segs.filter((x) => x.v > 0);
  const tot = sum(live, (x) => x.v) || 1;
  const gap = live.length > 1 ? 2.5 : 0;
  const key = 'dfd' + hsh(segs.map((x) => x.l + x.v).join('|'));
  const Pt = (a: number) => [60 + R * Math.cos(a), 60 + R * Math.sin(a)] as const;
  const f2 = (v: number) => v.toFixed(2);
  let off = 0;
  const arcs = live.map((x, i) => {
    const len = (x.v / tot) * C;
    const sh = x.v / tot;
    const t0 = off / R - Math.PI / 2;
    const t1 = (off + Math.max(0.5, len - gap)) / R - Math.PI / 2;
    const am = (off + len / 2) / R - Math.PI / 2;
    const p = Pt(t0);
    const q = Pt(t0 + Math.min(t1 - t0, Math.PI));
    const e = Pt(t1);
    const d =
      t1 - t0 >= 2 * Math.PI - 0.001
        ? `M${f2(60)} ${f2(60 - R)}A${R} ${R} 0 1 1 ${f2(60)} ${f2(60 + R)}A${R} ${R} 0 1 1 ${f2(60)} ${f2(60 - R)}`
        : `M${f2(p[0])} ${f2(p[1])}A${R} ${R} 0 ${t1 - t0 > Math.PI ? 1 : 0} 1 ${f2(e[0])} ${f2(e[1])}`;
    off += len;
    return { x, i, p, q, g: grPair(x.c), sh, am, d };
  });
  const grads = arcs.map((a) => (
    <linearGradient
      key={a.i}
      id={key + a.i}
      gradientUnits="userSpaceOnUse"
      x1={n2(a.p[0])}
      y1={n2(a.p[1])}
      x2={n2(a.q[0])}
      y2={n2(a.q[1])}
    >
      <stop offset="0" stopColor={a.g[0]} />
      <stop offset="1" stopColor={a.g[1]} />
    </linearGradient>
  ));
  const paths = arcs.map((a) => (
    <path
      key={a.i}
      d={a.d}
      fill="none"
      stroke={`url(#${key + a.i})`}
      strokeWidth="15"
      style={{ cursor: 'default' }}
      aria-label={a.x.t || a.x.l + ': ' + a.x.v}
      {...tipOn(setTip, tipHtml(a.x.t || a.x.l + ': ' + a.x.v))}
    />
  ));
  const txt = lab ? (
    <>
      <text x="60" y="61" textAnchor="middle" fontSize="17" fontWeight="700" fill="#0B1B2B" fontFamily="inherit">
        {big}
      </text>
      <text x="60" y="73" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#6B7685" fontFamily="inherit">
        {small}
      </text>
    </>
  ) : (
    <>
      <text x="60" y="61" textAnchor="middle" fontSize="24" fontWeight="700" fill="#0B1B2B" fontFamily="inherit">
        {big}
      </text>
      <text x="60" y="78" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#6B7685" fontFamily="inherit">
        {small}
      </text>
    </>
  );
  if (!lab)
    return (
      <svg viewBox="0 0 120 120" width={px} height={px} style={{ flexShrink: 0, display: 'block' }}>
        <circle r={R} cx="60" cy="60" fill="none" stroke="#F1F3F5" strokeWidth="15" />
        <defs>{grads}</defs>
        {paths}
        {txt}
        <CTip at={tip} />
      </svg>
    );
  // glass: frosted rim, soft shadow under the ring, shine across the top, thin white edges, raised
  // glass disc in the middle
  return (
    <svg
      viewBox="0 0 120 120"
      width={px}
      height={px}
      style={{ flexShrink: 0, display: 'block', overflow: 'visible' }}
    >
      <defs>
        {grads}
        <linearGradient id={key + 'gl'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".2" />
          <stop offset=".3" stopColor="#fff" stopOpacity=".04" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={key + 'rm'} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".95" />
          <stop offset=".5" stopColor="#E6EAEF" stopOpacity=".7" />
          <stop offset="1" stopColor="#fff" stopOpacity=".95" />
        </linearGradient>
        <radialGradient id={key + 'cd'} cx=".5" cy=".3" r=".75">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset=".7" stopColor="#F7F9FB" />
          <stop offset="1" stopColor="#EDF1F5" />
        </radialGradient>
        <filter id={key + 'sh'} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="2.2" stdDeviation="2.4" floodColor="#0B1B2B" floodOpacity=".16" />
        </filter>
        <filter id={key + 'ds'} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="1.2" stdDeviation="1.6" floodColor="#0B1B2B" floodOpacity=".12" />
        </filter>
      </defs>
      <circle
        r="57"
        cx="60"
        cy="60"
        fill="rgba(255,255,255,.55)"
        stroke={`url(#${key}rm)`}
        strokeWidth="1.2"
        filter={`url(#${key}ds)`}
      />
      <circle r="57" cx="60" cy="60" fill="none" stroke="rgba(11,27,43,.06)" strokeWidth=".5" />
      <circle r={R} cx="60" cy="60" fill="none" stroke="#EEF1F4" strokeWidth="15" />
      <g filter={`url(#${key}sh)`}>{paths}</g>
      <circle r={R} cx="60" cy="60" fill="none" stroke={`url(#${key}gl)`} strokeWidth="15" pointerEvents="none" />
      <circle r={R + 7.3} cx="60" cy="60" fill="none" stroke="rgba(255,255,255,.75)" strokeWidth=".8" pointerEvents="none" />
      <circle r={R - 7.3} cx="60" cy="60" fill="none" stroke="rgba(255,255,255,.75)" strokeWidth=".8" pointerEvents="none" />
      <circle
        r={R - 10}
        cx="60"
        cy="60"
        fill={`url(#${key}cd)`}
        stroke="#fff"
        strokeWidth="1.4"
        filter={`url(#${key}ds)`}
      />
      <path
        d={`M${60 - (R - 13)} 54 A${R - 13} ${R - 13} 0 0 1 ${60 + (R - 13)} 54`}
        fill="none"
        stroke="rgba(255,255,255,.9)"
        strokeWidth="1.2"
        strokeLinecap="round"
        pointerEvents="none"
      />
      {arcs
        .filter((a) => a.sh >= 0.06)
        .map((a) => (
          <text
            key={a.i}
            x={(60 + R * Math.cos(a.am)).toFixed(1)}
            y={(60 + R * Math.sin(a.am) + 2.4).toFixed(1)}
            textAnchor="middle"
            fontSize="6.6"
            fontWeight="800"
            fill="#fff"
            stroke="rgba(11,27,43,.35)"
            strokeWidth=".7"
            paintOrder="stroke"
            fontFamily="inherit"
            pointerEvents="none"
          >
            {Math.round(a.sh * 100)}%
          </text>
        ))}
      {txt}
      <CTip at={tip} />
    </svg>
  );
}
export function BLegend({ segs, onPick }: { segs: DSeg[]; onPick: (k: string) => void }) {
  const tot = sum(segs, (x) => x.v) || 1;
  return (
    <div className="lgb">
      {segs.map((x) => {
        const p = Math.round((x.v / tot) * 100);
        return (
          <button key={x.l} type="button" className="lgbr" title={ft('showX', { x: x.l })} onClick={() => onPick(x.k ?? '')}>
            <span className="lgbt">
              <span className="dot" style={{ background: gr(x.c) }} />
              <span className="tr">{x.l}</span>
              <b>{x.v}</b>
              <em>{p}%</em>
            </span>
            <span className="lgbb">
              <i style={{ width: `${p}%`, background: gr(x.c) }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
export function DLegend({ segs, children }: { segs: DSeg[]; children?: ReactNode }) {
  const tot = sum(segs, (x) => x.v) || 1;
  return (
    <div className="lg">
      {segs.map((x) => (
        <div key={x.l} className="lgr">
          <span className="dot" style={{ background: gr(x.c), width: 10, height: 10, borderRadius: 3 }} />
          <span className="tr">{x.l}</span>
          <b>{x.v}</b>
          <em>{Math.round((x.v / tot) * 100)}%</em>
        </div>
      ))}
      {children}
    </div>
  );
}
export interface HBar {
  plate?: string;
  label: ReactNode;
  sub?: ReactNode;
  val: ReactNode;
  vc?: string;
  pct: number;
  c: string;
  mark?: number;
  markTip?: string;
}
export function HBars({ rows, empty }: { rows: HBar[]; empty?: string }) {
  const attr = useVehAttr();
  if (!rows.length) return <div className="empty">{empty || ft('empty.nothing')}</div>;
  return (
    <div className="vb2">
      {rows.map((r, i) => (
        <div key={i} className="hr" {...attr(r.plate)}>
          <div className="hrt">
            <span className="tr">
              <b>{r.label}</b>
              {r.sub ? (
                <>
                  {' '}
                  <span className="mu">{r.sub}</span>
                </>
              ) : null}
            </span>
            <b style={{ whiteSpace: 'nowrap', color: r.vc || '#0B1B2B' }}>{r.val}</b>
          </div>
          <div className="trk">
            <i style={{ width: `${Math.max(1.5, Math.min(100, r.pct))}%`, background: gr(r.c) }} />
            {r.mark != null && <u style={{ insetInlineStart: `calc(${Math.min(100, r.mark)}% - 1px)` }} title={r.markTip || ''} />}
          </div>
        </div>
      ))}
    </div>
  );
}
/** Vehicle Performance Based on Fuel (16 Dec 2026, the developer's request): every vehicle, `page`
 *  at a time. The list is exactly `page` rows tall; scrolling to its end loads the next `page`.
 *  A new period or order starts again at the first rows, at the top. */
export function HBarsPaged({
  rows,
  empty,
  page = 5,
  more,
}: {
  rows: HBar[];
  empty?: string;
  page?: number;
  /** Text at the end of the list while more vehicles remain. */
  more: string;
}) {
  const attr = useVehAttr();
  const box = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(page);
  const [rh, setRh] = useState(0);
  const sig = rows.map((r) => r.plate).join('|');
  useEffect(() => {
    setN(page);
    box.current?.scrollTo({ top: 0 });
  }, [sig, page]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setRh(el.clientHeight / page);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [page, rows.length > 0]);
  if (!rows.length) return <div className="empty">{empty || ft('empty.nothing')}</div>;
  const left = n < rows.length;
  const onScroll = () => {
    const el = box.current;
    if (el && left && el.scrollTop + el.clientHeight >= el.scrollHeight - 8)
      setN((v) => Math.min(rows.length, v + page));
  };
  return (
    <div className="vbp">
      <div ref={box} className="vbps" onScroll={onScroll} style={{ ['--rh' as string]: rh ? `${rh}px` : undefined }}>
        {/* No hover text on the rows or the target line (18 Dec 2026, the developer's request; Vehicle
            Performance Based on Fuel): a click still opens the vehicle's fuel details */}
        {rows.slice(0, n).map((r, i) => (
          <div key={`${r.plate ?? ""}-${i}`} className="hr" {...attr(r.plate)} title={undefined}>
            <div className="hrt">
              <span className="tr">
                <b>{r.label}</b>
                {r.sub ? (
                  <>
                    {' '}
                    <span className="mu">{r.sub}</span>
                  </>
                ) : null}
              </span>
              <b style={{ whiteSpace: 'nowrap', color: r.vc || '#0B1B2B' }}>{r.val}</b>
            </div>
            <div className="trk">
              <i style={{ width: `${Math.max(1.5, Math.min(100, r.pct))}%`, background: gr(r.c) }} />
              {r.mark != null && (
                <u style={{ insetInlineStart: `calc(${Math.min(100, r.mark)}% - 1px)` }} />
              )}
            </div>
          </div>
        ))}
        {left && <div className="vbpm">{more}</div>}
      </div>
    </div>
  );
}
/** Legend groups: [measure, label, [[fuel type, litres], …]]. */
export function FtLegend({
  groups,
  fv: fmtV,
}: {
  groups: [string, ReactNode, [string, number][]][];
  fv?: (v: number) => string;
}) {
  return (
    <>
      {groups.map(([m, l, parts], gi) => (
        <span key={gi} className="lsg">
          <span className="lsn">{l}</span>
          {parts.map(([t, v]) => (
            <span key={t} className="lsi">
              <span className="lsd" style={{ background: gr(msCol(m, t)) }} />
              {fv(t)}
              <b>{fmtV ? fmtV(v) : litres2(v) + ' ' + uL()}</b>
            </span>
          ))}
        </span>
      ))}
    </>
  );
}

/** Yesterday's tank level line with fillings and losses (Vehicle-wise fuel activity). */
export function Spark({ f }: { f: FuelRecord }) {
  const [tip, setTip] = useState<TipAt>(null);
  const W = 600;
  const H = 30;
  const n = f.series.length;
  if (n < 2) return <Mu />;
  const X = (t: number) => 4 + (t / (n - 1)) * (W - 8);
  const Y = (p: number) => 3 + ((100 - p) / 100) * (H - 6);
  const thrY = Y(f.threshold);
  const tone = ({ red: '#E1181B', amber: '#E8590C', green: '#0B9467', grey: '#8A94A6' } as Record<string, string>)[f.tone] || '#0B9467';
  const g = grPair(tone);
  const id = 'dfs' + tone.slice(1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="30" preserveAspectRatio="none" style={{ display: 'block' }}>
      <rect x="0" y={thrY} width={W} height={H - thrY} fill="#FDECEC" opacity=".55" />
      <polyline
        points={f.series.map((p, t) => X(t) + ',' + Y(p)).join(' ')}
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth="2"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2="0">
          <stop offset="0" stopColor={g[0]} />
          <stop offset="1" stopColor={g[1]} />
        </linearGradient>
      </defs>
      {f.events
        .filter((e) => e.kind !== 'low')
        .map((e, i) => (
          <line
            key={i}
            x1={X(e.t)}
            x2={X(e.t)}
            y1="0"
            y2={H}
            stroke={e.kind === 'refuel' ? '#0B9467' : '#E1181B'}
            strokeWidth="1.5"
            strokeDasharray="3 2"
            vectorEffect="non-scaling-stroke"
            {...tipOn(
              setTip,
              tipHtml(ft(e.kind === 'refuel' ? 'spark.filling' : 'spark.loss', { l: litres2(e.litres), t: locTime(hhmm(e.t)) })),
            )}
          />
        ))}
      <CTip at={tip} />
    </svg>
  );
}
