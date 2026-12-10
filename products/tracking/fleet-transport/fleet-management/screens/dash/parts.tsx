// Shared pieces of the Fleet Overview Dashboard design: line icon, card frame, card header and the
// "This Month" period picker. Sizes, colours and texts are the design's own (root CLAUDE.md §3a).
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { DATES, type Period } from './data';
import { P } from './paths';

export const FONT =
  "'Instrument Sans','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";
/** Ink; a variable so the dark theme can change it (dash.css). */
export const INK = 'var(--fm-ink, #0B1B2B)';

/** The design's 24×24 line icon (stroke = currentColor). */
export function Ic({
  d,
  size = 16,
  stroke = 2,
  color,
  style,
}: {
  d: string;
  size?: number;
  stroke?: number;
  color?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color ?? 'currentColor'}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: 'block', flexShrink: 0, ...style }}
      dangerouslySetInnerHTML={{ __html: d }}
    />
  );
}

/** White card with the design's radius, shadow and ring. */
export function Card({
  height,
  children,
  clip,
}: {
  height?: string;
  children: ReactNode;
  clip?: boolean;
}) {
  return (
    <div
      style={{
        width: '100%',
        height,
        boxSizing: 'border-box',
        flexShrink: 0,
        overflow: clip ? 'hidden' : undefined,
        background: 'var(--fm-card, #fff)',
        borderRadius: 14,
        boxShadow: '0 2px 10px rgba(1,29,50,.06),inset 0 0 0 1px var(--fm-ring, #E9ECEF)',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: FONT,
        color: INK,
        minWidth: 0,
      }}
    >
      {children}
    </div>
  );
}

/** 62px card header: gradient tile, title, subtitle, optional right side. */
export function CardHead({
  tile,
  tileRing,
  icon,
  title,
  subtitle,
  right,
  pad = '0 12px 0 16px',
  raised,
}: {
  tile: string;
  tileRing: string;
  icon: string;
  title: string;
  subtitle: string;
  right?: ReactNode;
  pad?: string;
  raised?: boolean;
}) {
  return (
    <div
      style={{
        height: 62,
        flexShrink: 0,
        boxSizing: 'border-box',
        padding: pad,
        display: 'flex',
        alignItems: 'center',
        gap: 11,
        boxShadow: 'inset 0 -1px 0 var(--fm-line, #EEF0F2)',
        position: raised ? 'relative' : undefined,
        zIndex: raised ? 5 : undefined,
      }}
    >
      <span
        style={{
          width: 30,
          height: 30,
          borderRadius: 8,
          background: tile,
          boxShadow: tileRing,
          color: '#fff',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          textShadow: '0 1px 2px rgba(1,29,50,.35)',
        }}
      >
        <Ic d={icon} size={15} />
      </span>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0 }}>
        <span style={{ fontSize: 14, lineHeight: '17px', fontWeight: 700, whiteSpace: 'nowrap' }}>
          {title}
        </span>
        <span
          style={{
            fontSize: 12,
            lineHeight: '15px',
            fontWeight: 400,
            color: 'var(--fm-faint, #94A0AF)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {subtitle}
        </span>
      </div>
      {right}
    </div>
  );
}

/** Closes a pop-up on a mouse-down outside `ref`. */
export function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open, close]);
  return ref;
}

/** The cards' period picker (This Month / Last Month / Quarter / Year to Date). */
export function PeriodPicker({
  value,
  onChange,
  width = 124,
  menuWidth = 150,
  optHeight = 28,
  aria = 'Select period',
}: {
  value: Period;
  onChange: (p: Period) => void;
  width?: number | 'min128';
  menuWidth?: number;
  optHeight?: number;
  aria?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        type="button"
        className="fm-h-btn"
        onClick={() => setOpen((o) => !o)}
        aria-label={aria}
        aria-expanded={open}
        style={{
          height: 31,
          width: width === 'min128' ? undefined : width,
          minWidth: width === 'min128' ? 128 : undefined,
          boxSizing: 'border-box',
          padding: '0 10px',
          border: 'none',
          borderRadius: 8,
          background: 'var(--fm-card, #fff)',
          boxShadow: 'inset 0 0 0 1px var(--fm-line-2, #E3E6EA)',
          display: 'flex',
          alignItems: 'center',
          gap: width === 'min128' ? 8 : 7,
          cursor: 'pointer',
          fontFamily: 'inherit',
          color: INK,
        }}
      >
        <Ic d={P.calendar} size={13} />
        <span
          style={{
            flex: 1,
            minWidth: 0,
            textAlign: 'left',
            fontSize: 11.5,
            fontWeight: 600,
            whiteSpace: 'nowrap',
          }}
        >
          {value}
        </span>
        <Ic
          d={P.chevDown}
          size={12}
          stroke={2.5}
          color="#0E7F5E"
          style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}
        />
      </button>
      {open && (
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: 36,
            width: menuWidth,
            zIndex: 20,
            background: 'var(--fm-card, #fff)',
            borderRadius: 10,
            boxShadow: '0 8px 24px rgba(1,29,50,.14),inset 0 0 0 1px var(--fm-ring, #E9ECEF)',
            padding: 5,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          {DATES.map((d) => (
            <button
              type="button"
              key={d}
              className="fm-h-opt"
              onClick={() => {
                onChange(d);
                setOpen(false);
              }}
              style={{
                height: optHeight,
                border: 'none',
                borderRadius: 8,
                background: d === value ? 'var(--stx-bg-e7f8ef, #E7F8EF)' : 'transparent',
                padding: '0 9px',
                display: 'flex',
                alignItems: 'center',
                cursor: 'pointer',
                fontFamily: 'inherit',
                textAlign: 'left',
                fontSize: 11.5,
                fontWeight: 600,
                color: d === value ? 'var(--stx-fg-0e7f5e, #0E7F5E)' : INK,
              }}
            >
              {d}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Small round pager / carousel button. */
export function RoundBtn({
  onClick,
  disabled,
  label,
  d,
  size,
  icon,
  radius,
  ring,
  color,
}: {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  d: string;
  size: number;
  icon: number;
  radius: string | number;
  ring: string;
  color: string;
}) {
  return (
    <button
      type="button"
      className="fm-h-btn"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      style={{
        width: size,
        height: size,
        border: 'none',
        borderRadius: radius,
        background: 'var(--fm-card, #fff)',
        boxShadow: ring,
        color,
        display: 'grid',
        placeItems: 'center',
        padding: 0,
        cursor: 'pointer',
        opacity: disabled ? 0.45 : 1,
      }}
    >
      <Ic d={d} size={icon} stroke={icon <= 10 ? 2.8 : 2.6} />
    </button>
  );
}
