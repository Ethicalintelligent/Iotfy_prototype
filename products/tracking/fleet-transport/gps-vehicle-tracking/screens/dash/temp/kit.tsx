// Small pieces shared by the Temperature tab's cards (the design's inline-styled card markup).
import type { CSSProperties, ReactNode } from 'react';
import { useLanguage } from '@iotify/ui';
import { STATES, fmtDur, type TempRec, type TempState } from '../../shared/temp';
import { tt } from './locales';

/** The design's 24px-viewBox line icon from an SVG path string. */
export function Ic({ d, s = 14, sw = 2, style }: { d: string; s?: number; sw?: number; style?: CSSProperties }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={s}
      height={s}
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: 'block', flexShrink: 0, ...style }}
      dangerouslySetInnerHTML={{ __html: d }}
    />
  );
}

/** The design's card frame (white, 14px corners, soft shadow and 1px ring). */
export const CARD: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  background: '#fff',
  borderRadius: 14,
  boxShadow: '0 2px 10px rgba(1,29,50,.06),inset 0 0 0 1px #E9ECEF',
  display: 'flex',
  flexDirection: 'column',
  fontFamily: "'Instrument Sans','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
  color: '#0B1B2B',
  minWidth: 0,
};

/** The design's 62px card header: gradient icon tile, title, sub line, optional right part. */
export function CardHead({
  icon,
  tile,
  ring,
  title,
  sub,
  right,
}: {
  icon: string;
  tile: string;
  ring: string;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div
      style={{
        height: 62,
        flexShrink: 0,
        boxSizing: 'border-box',
        padding: '0 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 11,
        boxShadow: 'inset 0 -1px 0 #EEF0F2',
      }}
    >
      <span
        style={{
          width: 30,
          height: 30,
          borderRadius: 8,
          background: tile,
          boxShadow: `inset 0 0 0 1.5px ${ring}`,
          color: '#fff',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
        }}
      >
        <Ic d={icon} s={15} />
      </span>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: 13, lineHeight: '17px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
        {sub != null && (
          <span style={{ fontSize: 11, lineHeight: '15px', color: '#94A0AF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</span>
        )}
      </div>
      {right}
    </div>
  );
}

/** Re-renders a card when the language changes. */
export const useLang = () => useLanguage();

/** A state's label in the language shown. */
export const stateText = (s: TempState | 'caution' | 'cooling') => tt('common.state.' + s);
export const stateColor = (s: TempState) => STATES[s].color;
/** "1 h 25 m" / "40 min" in the language shown. */
export const durText = (m: number) => {
  if (m < 60) return tt('common.min', { n: Math.round(m) });
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  return r ? tt('common.hm', { h, m: r }) : tt('common.h', { h });
};
export { fmtDur };
export type { TempRec };
