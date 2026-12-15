// MVTS - Configuration (28): the design's building blocks (Vehicle Tracking dashboard template),
// same markup and class names as the design, so its scoped stylesheet (mvts.css) styles them.
// Deliberate exception to root CLAUDE.md §3 (the developer asked for the exact design): see CLAUDE.md here.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { HeaderSlot } from '@iotify/app-kit';
import { ICONS } from './icons';
import './mvts.css';
import './mvts-root.css';
import './mvts-redesign.css';
import './mvts-gvt.css';
import './mvts-cal.css';

export function Ic({ n, s = 15 }: { n: string; s?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={s}
      height={s}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICONS[n] || '' }}
    />
  );
}

/**
 * A table row action as an icon (developer's request, 14 Dec 2026: every grid's actions are icons).
 * The name is the tooltip and the screen-reader label. Put them in `<div className="acts">`.
 */
export function IconBtn(p: {
  n: string;
  label: string;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
  /** shown pressed (e.g. View while its detail row is open) */
  on?: boolean;
}) {
  return (
    <button
      type="button"
      className={'ibt' + (p.danger ? ' del' : '') + (p.on ? ' on' : '')}
      aria-label={p.label}
      aria-pressed={p.on === undefined ? undefined : p.on}
      title={p.label}
      disabled={p.disabled}
      onClick={p.onClick}
    >
      <Ic n={p.n} s={15} />
    </button>
  );
}

/** The design's page root: its stylesheet only applies inside this element. */
export function MvtsRoot({
  children,
  toast,
  workClass,
  rootClass,
  bare,
  top,
}: {
  /** shown in the IoTIFY header row, before the search (the design's header company picker, CtxPick.tsx; 14 Dec 2026) */
  top?: ReactNode;
  children: ReactNode;
  /** extra class on the root (e.g. "cpapp" inside the customer's application, the design's body class) */
  rootClass?: string;
  /** children go straight into the work area, without the design's scroll box (the customer's application) */
  bare?: boolean;
  toast?: string;
  /** extra class on the design's work area (e.g. "cmro" for a read-only company) */
  workClass?: string;
}) {
  // gvt: the Customer portal look (mvts-gvt.css, 12 Dec 2026) on every MVTS screen
  return (
    <div data-mvts28="" className={'mvts28-root gvt' + (rootClass ? ' ' + rootClass : '')}>
      <section className={'work' + (workClass ? ' ' + workClass : '')}>
        {bare ? (
          children
        ) : (
          <div className="sx" id="cmx">
            {top ? (
              <HeaderSlot side="right">
                <div data-mvts28="" className="mvts-top gvt">
                  {top}
                </div>
              </HeaderSlot>
            ) : null}
            {children}
          </div>
        )}
      </section>
      {toast ? (
        <div className="toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}

/** The design's short message at the bottom of the page (2.2 s). Pass `toast` to MvtsRoot. */
export function useToast(): [string, (msg: string) => void] {
  const [msg, setMsg] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  return [
    msg,
    (m: string) => {
      setMsg(m);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setMsg(''), 2200);
    },
  ];
}

/**
 * A filter select as the design shows it: an "All …" first option stays as it is; any other
 * empty first option becomes a hidden "Select … ..." placeholder plus a "Select" choice that clears.
 */
export function PhSelect(p: {
  value: string;
  onChange: (v: string) => void;
  empty: string;
  opts: [value: string, label: string][];
  /** default "cmin"; the Manage forms use none (styled by .f select) */
  className?: string;
  id?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
}) {
  const all = /^All /.test(p.empty);
  // an empty choice already starting with "Select " keeps its text (the design's selPH rule)
  const ph =
    all || /^Select /.test(p.empty)
      ? p.empty
      : 'Select ' +
        p.empty
          .replace(/\.$/, '')
          .split(' ')
          .map((w) => (/[0-9]|^[A-Z]{2,}$/.test(w) ? w : w.toLowerCase()))
          .join(' ') +
        '...';
  return (
    <select
      className={p.className ?? 'cmin'}
      id={p.id}
      style={p.style}
      aria-label={p.ariaLabel}
      value={p.value}
      onChange={(e) => p.onChange(e.target.value)}
    >
      <option value="" hidden={!all}>
        {ph}
      </option>
      {all ? null : <option value="">Select</option>}
      {p.opts.map(([v, l]) => (
        <option value={v} key={v}>
          {l}
        </option>
      ))}
    </select>
  );
}

export function Kpis({
  list,
}: {
  list: [label: string, value: number, color: string, icon: string][];
}) {
  return (
    <div className="kpis">
      {list.map(([l, v, c, i]) => (
        <div className="kpi" key={l}>
          <i style={{ background: c }}>
            <Ic n={i} s={17} />
          </i>
          <div>
            <small>{l}</small>
            <b>{v}</b>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Date and time as the design writes it for the Partner: "3 Dec 2026, 16:49". */
export function fmtT(ms: number): string {
  if (!ms) return '—';
  const d = new Date(ms);
  return (
    d.getDate() +
    ' ' +
    d.toLocaleString('en-GB', { month: 'short' }) +
    ' ' +
    d.getFullYear() +
    ', ' +
    d.toTimeString().slice(0, 5)
  );
}

/** Downloads a CSV file, as the design's Export buttons do. Returns the row count. */
export function downloadCsv(name: string, head: string[], rows: (string | number)[][]): number {
  const q = (v: string | number) => '"' + String(v).replace(/"/g, '""') + '"';
  const csv = [head, ...rows].map((r) => r.map(q).join(',')).join('\n');
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = name + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch {
    /* ignore */
  }
  return rows.length;
}

export const VTG: Record<string, [string, string]> = {
  green: ['linear-gradient(90deg,#009863 0%,#005965 100%)', '#009863'],
  red: ['linear-gradient(135deg,#F90507 0%,#FF8887 100%)', '#F90507'],
  blue: ['linear-gradient(135deg,#0363FF 0%,#74AAFF 100%)', '#0363FF'],
  orange: ['linear-gradient(135deg,#FF5A14 0%,#FF9447 100%)', '#E8500F'],
  amber: ['linear-gradient(135deg,#F5A70A 0%,#FFD15C 100%)', '#C98800'],
  teal: ['linear-gradient(135deg,#2B98A5 0%,#86D0D6 100%)', '#2B98A5'],
  violet: ['linear-gradient(90deg,#7C4DFF 0%,#B96CE0 100%)', '#7C4DFF'],
  grey: ['linear-gradient(135deg,#4E5A6B 0%,#94A0AF 100%)', '#748093'],
  dark: ['linear-gradient(135deg,#1F2328 0%,#6B7280 100%)', '#0B1B2B'],
};
export const SEV_TONE: Record<string, string> = {
  Critical: 'red',
  High: 'orange',
  Medium: 'amber',
  Low: 'blue',
};
type Go = (() => void) | undefined;

export function VtCard(p: {
  t: string;
  sub: string;
  icon: string;
  tone: string;
  right?: ReactNode;
  cls?: string;
  children: ReactNode;
}) {
  return (
    <section className={'vtc' + (p.cls ? ' ' + p.cls : '')}>
      <header className="vtch">
        <span className="vti" style={{ background: VTG[p.tone]![0] }}>
          <Ic n={p.icon} s={15} />
        </span>
        <div className="vtct">
          <b>{p.t}</b>
          <small>{p.sub}</small>
        </div>
        {p.right}
      </header>
      <div className="vtcb">{p.children}</div>
    </section>
  );
}

export function VtStrip({ chips, go }: { chips: [string, number, string][]; go?: Go }) {
  return (
    <div className="vtstrip">
      <span className="vtpill">
        <i />
        Today Alerts
      </span>
      {chips.length ? (
        <div className="vtmq">
          <div className={'vtmqi' + (chips.length > 6 ? ' run' : '')}>
            {[0, chips.length > 6 ? 1 : null]
              .filter((x) => x !== null)
              .map((n) => (
                <div className="vtmqg" key={n} aria-hidden={n ? true : undefined}>
                  {chips.map(([lab, cnt, tone]) => (
                    <button
                      type="button"
                      className="vtchip"
                      key={lab}
                      onClick={go}
                      title={`${lab}: ${cnt}`}
                      tabIndex={n ? -1 : undefined}
                    >
                      <span style={{ background: VTG[tone]![0] }}>
                        <Ic n="bell" s={10} />
                      </span>
                      {lab}: <b>{cnt}</b>
                    </button>
                  ))}
                </div>
              ))}
          </div>
        </div>
      ) : (
        <span className="hint">No alerts today</span>
      )}
    </div>
  );
}

export type Tile = [name: string, value: number, sub: string, tone: string, icon: string, go?: Go];
export function VtStatus({ title, sub, tiles }: { title: string; sub: string; tiles: Tile[] }) {
  return (
    <section className="vtc vtss">
      <header className="vtssh">
        <span className="vti sm" style={{ background: VTG.green![0] }}>
          <Ic n="list" s={13} />
        </span>
        <span className="vtssn">{title}</span>
        <span className="sp" />
        <small>{sub}</small>
      </header>
      <div className="vtssg">
        {tiles.map(([n, v, s, tone, icon, go]) => (
          <button type="button" className="vtst" key={n} onClick={go} title={`${n}: ${v}`}>
            <span className="vtsi" style={{ background: VTG[tone]![0] }}>
              <Ic n={icon} s={22} />
            </span>
            <span className="vtsx">
              <small>{n}</small>
              <b>{v}</b>
              <em style={{ color: VTG[tone]![1] }}>{s}</em>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export const vtPl = (n: number, w: string) =>
  ' ' + (n === 1 ? w : w === 'company' ? 'companies' : w + 's');
export const vtPct = (n: number, t: number) =>
  t ? Math.round((n / t) * 1000) / 10 + '% of total' : '0% of total';

export function VtLegend({ keys }: { keys: [string, string][] }) {
  return (
    <div className="vtleg">
      {keys.map(([n, t]) => (
        <span key={n}>
          <i style={{ background: VTG[t]![0] }} />
          {n}
        </span>
      ))}
    </div>
  );
}

export function VtStack(p: {
  rows: [label: string, vals: number[], go?: Go][];
  keys: [string, string][];
  max: number;
}) {
  if (!p.rows.length) return <div className="hint">No data</div>;
  return (
    <>
      {p.rows.map(([lab, vals, go]) => {
        const t = vals.reduce((a, b) => a + b, 0);
        return (
          <button type="button" className="vtbr" key={lab} onClick={go}>
            <span className="vtbl" title={lab}>
              {lab}
            </span>
            <span className="vtbt">
              <span style={{ width: (p.max ? (t / p.max) * 100 : 0) + '%' }}>
                {vals.map((v, i) =>
                  v ? (
                    <i
                      key={i}
                      style={{ flex: v, background: VTG[p.keys[i]![1]]![0] }}
                      title={`${p.keys[i]![0]}: ${v}`}
                    />
                  ) : null,
                )}
              </span>
            </span>
            <b>{t}</b>
          </button>
        );
      })}
    </>
  );
}

export type Box = [label: string, value: number, tone: string, icon: string, go?: Go];
export function VtBoxes({ bx }: { bx: Box[] }) {
  return (
    <div className="vtbx">
      {bx.map(([l, v, tone, icon, go]) => (
        <button type="button" className="vtbox" key={l} onClick={go}>
          <span className="vtbxh">
            <span style={{ color: VTG[tone]![1] }}>
              <Ic n={icon} s={15} />
            </span>
            {l}
          </span>
          <b>{v}</b>
        </button>
      ))}
    </div>
  );
}

export function VtRows({
  rows,
  tone,
}: {
  rows: [label: string, value: number, suffix: string, go?: Go][];
  tone: string;
}) {
  const mx = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <div className="vtrows">
      {rows.length ? (
        rows.map(([l, v, suf, go]) => (
          <button type="button" className="vtrow" key={l} onClick={go}>
            <span className="vtrl" title={l}>
              {l}
            </span>
            <span className="vtrt">
              <i style={{ width: (v / mx) * 100 + '%', background: VTG[tone]![0] }} />
            </span>
            <b>
              {v}
              {suf}
            </b>
          </button>
        ))
      ) : (
        <div className="hint">No data</div>
      )}
    </div>
  );
}

const SEVS = ['Critical', 'High', 'Medium', 'Low'];
const SEV_RGB: Record<string, string> = {
  red: '249,5,7',
  orange: '255,90,20',
  amber: '245,167,10',
  blue: '3,99,255',
};
export function VtSevGrid({
  rows,
  label,
}: {
  rows: [name: string, counts: number[], go?: Go][];
  label: string;
}) {
  const tot = SEVS.map((_, i) => rows.reduce((n, r) => n + r[1][i]!, 0));
  const al = [0.34, 0.25, 0.18, 0.13];
  return (
    <div className="vtag">
      <div className="vtagr vtagh">
        <span>{label}</span>
        {SEVS.map((s) => (
          <span key={s}>{s}</span>
        ))}
      </div>
      {rows.length ? (
        rows.map(([n, v, go]) => (
          <div className="vtagr" key={n}>
            <span className="vtagn" title={n}>
              {n}
            </span>
            {v.map((x, i) => (
              <button
                type="button"
                className="vtagc"
                key={i}
                onClick={go}
                style={{
                  background: `rgba(${SEV_RGB[SEV_TONE[SEVS[i]!]!]},${x ? al[i] : 0.05})`,
                }}
              >
                {x}
              </button>
            ))}
          </div>
        ))
      ) : (
        <div className="hint" style={{ padding: 10 }}>
          No alerts today
        </div>
      )}
      <div className="vtagr vtagt">
        <span>Total</span>
        {tot.map((t, i) => (
          <span key={i} style={{ color: VTG[SEV_TONE[SEVS[i]!]!]![1] }}>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The design's searchable dropdown (cpCombo). */
export function Combo(p: {
  opts: [value: string, label: string][];
  value: string;
  placeholder: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', off);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', off);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  const cur = p.opts.find((o) => o[0] === p.value);
  const ql = q.trim().toLowerCase();
  return (
    <div className="cpcb" ref={ref}>
      <button
        type="button"
        className="cpcbt"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          setQ('');
        }}
      >
        <span>{cur ? cur[1] : p.placeholder}</span>
        <Ic n="chevd" s={14} />
      </button>
      <div className="cpcbp" hidden={!open}>
        <label className="cpsrch">
          <Ic n="search" s={13} />
          <input
            placeholder="Search..."
            aria-label="Search"
            value={q}
            autoFocus
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <div className="cpcbl" role="listbox">
          {p.opts
            .filter(([, l]) => !ql || l.toLowerCase().includes(ql))
            .map(([v, l]) => (
              <button
                type="button"
                role="option"
                aria-selected={v === p.value}
                key={v}
                className={v === p.value ? 'on' : ''}
                onClick={() => {
                  p.onChange(v);
                  setOpen(false);
                }}
              >
                {l}
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
