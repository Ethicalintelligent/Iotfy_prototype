// Temperature tab › hover readout for the Temperature Graph and Humidity Graph (14 Dec 2026, the
// developer's request: "hovering the chart nothing is showing"). The charts are SVG strings from
// `tempChart` (shared/temp.ts); this maps the mouse to the 5-minute reading under it, using the chart's
// own margins, and draws a small dark card with the time and the values.
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';

// tempChart's plot margins (left 40, right 12): keep in step with shared/temp.ts.
const ML = 40;
const MR = 12;

/** Hides a chart's hover card once the mouse is no longer over the chart, also when the chart's own
 *  mouseleave is missed (14 Dec 2026 bug: the card stayed after leaving the chart): the page scrolls under
 *  the mouse, the mouse leaves the window, or the window loses focus. */
export function useHideOutside(el: { current: HTMLElement | null }, active: boolean, hide: () => void) {
  useEffect(() => {
    if (!active) return;
    const move = (e: PointerEvent) => {
      const n = el.current;
      if (!n || !(e.target instanceof Node) || !n.contains(e.target)) hide();
    };
    const out = (e: globalThis.MouseEvent) => {
      if (!e.relatedTarget) hide();
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('blur', hide);
    document.addEventListener('mouseout', out);
    return () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('blur', hide);
      document.removeEventListener('mouseout', out);
    };
  }, [el, active, hide]);
}

/** The reading index under the mouse (null outside the plot), for a chart drawn from 0 to `last`. */
export function useChartHover(last: number) {
  const [cur, setCur] = useState<number | null>(null);
  const box = useRef<HTMLElement | null>(null);
  const hide = useRef(() => setCur(null)).current;
  useHideOutside(box, cur != null, hide);
  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    box.current = el;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    // The page frame zooms the dashboard, so turn screen px back into the element's own px.
    const x = (e.clientX - r.left) * (el.clientWidth / r.width);
    const n = Math.max(1, last);
    const i = Math.round(((x - ML) / Math.max(1, el.clientWidth - ML - MR)) * n);
    setCur(i < 0 || i > n ? null : i);
  };
  return { cur, onMove, onLeave: () => setCur(null) };
}

/** Left position (px) of reading `i` in a chart `w` px wide drawn from 0 to `last`. */
export const xOf = (i: number, w: number, last: number) => ML + (i / Math.max(1, last)) * (w - ML - MR);

export interface TipLine {
  label: string;
  value: string;
  color?: string;
}

/** The dark hover card beside the cursor line (flips to the other side past the middle). */
export function ChartTip({ x, w, title, lines, note }: { x: number; w: number; title: string; lines: TipLine[]; note?: ReactNode }) {
  const right = x > w / 2;
  return (
    <div
      // The chart box is LTR (time runs left to right); the card's text follows the page language.
      dir={document.documentElement.dir || 'ltr'}
      style={{
        position: 'absolute',
        top: 8,
        ...(right ? { right: w - x + 10 } : { left: x + 10 }),
        zIndex: 3,
        pointerEvents: 'none',
        minWidth: 128,
        boxSizing: 'border-box',
        padding: '7px 10px',
        borderRadius: 8,
        background: 'rgba(11,27,43,.94)',
        boxShadow: '0 6px 18px rgba(1,29,50,.22)',
        color: '#fff',
        fontSize: 10.5,
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ fontWeight: 700, fontSize: 11 }}>{title}</span>
      {lines.map((l) => (
        <span key={l.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 14 }}>
          <span style={{ color: '#AEB7C4' }}>{l.label}</span>
          <b style={{ color: l.color ?? '#fff' }}>{l.value}</b>
        </span>
      ))}
      {note}
    </div>
  );
}

/** Axis titles around a chart (15 Dec 2026, Azeem: "for every chart need an x axis and y axis label"):
 *  the y title turned up the left side, the x title centred under the plot. The chart goes in the middle
 *  and keeps measuring its own box, so its hover and sizes are unchanged. */
export function AxisFrame({ x, y, children }: { x: string; y: string; children: ReactNode }) {
  const lbl = { fontSize: 10, fontWeight: 600, color: '#5C6878', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;
  return (
    <div dir="ltr" style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '14px minmax(0,1fr)', gridTemplateRows: 'minmax(0,1fr) auto', columnGap: 2 }}>
      <span dir="auto" title={y} style={{ ...lbl, gridRow: 1, gridColumn: 1, writingMode: 'vertical-rl', transform: 'rotate(180deg)', alignSelf: 'center', justifySelf: 'center', maxHeight: '100%', lineHeight: '14px' }}>
        {y}
      </span>
      <div style={{ gridRow: 1, gridColumn: 2, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>{children}</div>
      <span dir="auto" title={x} style={{ ...lbl, gridRow: 2, gridColumn: 2, textAlign: 'center', lineHeight: '13px' }}>
        {x}
      </span>
    </div>
  );
}
