// Temperature tab › the "Top 10" carousel card of the approved "Temp Top Excursion Card" design, shared
// (15 Dec 2026) by Top 10 Temperature Excursion Vehicles (high: red, low: blue) and Top 10 Operator
// Performance (green). Same sizes as the design: 117px cards, rank badge, value, picture, dashed line,
// name, bottom box; side arrows only (15 Dec 2026, Azeem: at most 10, so no "Showing … of …" pager).
import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { isAr } from '../locales';
import { Head, cardFrame } from './ProfileDistribution';
import { RANK_IMAGES } from '../../vehicle-types';
import './ProfileDistribution.css';

export interface Look {
  /** Text, rank ring, dashed line, current page. */
  main: string;
  /** Header tile and the first card's rank badge. */
  tile: string;
  ring: string;
  firstBg: string;
  bg: string;
  firstRing: string;
  cardRing: string;
  iconBg: string;
  boxBg: string;
  badgeShadow: string;
}

export const LOOK_HIGH: Look = {
  main: '#E0161A',
  tile: 'linear-gradient(135deg,#F90507 0%,#FF8887 100%)',
  ring: '#FF8A8A',
  firstBg: '#FFF1F2',
  bg: '#FFF7F7',
  firstRing: '#E0161A',
  cardRing: '#F28B8F',
  iconBg: '#FFE3E3',
  boxBg: '#FDECEC',
  badgeShadow: 'rgba(224,22,26,.3)',
};
export const LOOK_LOW: Look = {
  main: '#1C64D6',
  tile: 'linear-gradient(135deg,#1C64D6 0%,#7FB0F2 100%)',
  ring: '#8DB6FF',
  firstBg: '#EEF4FF',
  bg: '#F6F9FF',
  firstRing: '#1C64D6',
  cardRing: '#8DB6FF',
  iconBg: '#DDE9FF',
  boxBg: '#E8F0FE',
  badgeShadow: 'rgba(28,100,214,.3)',
};
export const LOOK_GOOD: Look = {
  main: '#0E7F5E',
  tile: 'linear-gradient(135deg,#03AD86 0%,#7FE0C4 100%)',
  ring: '#86D2C0',
  firstBg: '#E9F8F2',
  bg: '#F4FBF8',
  firstRing: '#0E7F5E',
  cardRing: '#86D2C0',
  iconBg: '#D5F2E7',
  boxBg: '#E3F5EE',
  badgeShadow: 'rgba(14,127,94,.3)',
};

/** Reefer off (violet, the Excursions card's reefer colour) and All (orange), 16 Dec 2026. */
export const LOOK_REEFER: Look = {
  main: '#6B3FE0',
  tile: 'linear-gradient(135deg,#7C4DFF 0%,#B39BFF 100%)',
  ring: '#C9B5FF',
  firstBg: '#F4EFFF',
  bg: '#F9F6FF',
  firstRing: '#6B3FE0',
  cardRing: '#C9B5FF',
  iconBg: '#EAE1FF',
  boxBg: '#F0EAFF',
  badgeShadow: 'rgba(107,63,224,.3)',
};
export const LOOK_ALL: Look = {
  main: '#C2410C',
  tile: 'linear-gradient(135deg,#EA580C 0%,#FDA35C 100%)',
  ring: '#FDBA8C',
  firstBg: '#FFF3EB',
  bg: '#FFF8F3',
  firstRing: '#C2410C',
  cardRing: '#FDBA8C',
  iconBg: '#FFE4D2',
  boxBg: '#FFEDE0',
  badgeShadow: 'rgba(194,65,12,.3)',
};

export interface TopItem {
  id: string;
  rank: number;
  tip: string;
  icon: ReactNode;
  /** Two lines (a caption), or one information line like the Fuel tab's Top 10 cards (28 Dec 2026). */
  label: [string, string] | string;
  value: ReactNode;
  media: ReactNode;
  name: string;
  sub?: string;
  boxLabel: string;
  boxValue: ReactNode;
}

const ARROW: CSSProperties = {
  position: 'absolute',
  top: '50%',
  marginTop: -12,
  width: 24,
  height: 24,
  border: 'none',
  borderRadius: '50%',
  background: '#fff',
  boxShadow: '0 2px 8px rgba(1,29,50,.16),inset 0 0 0 1px #EEF0F2',
  display: 'grid',
  placeItems: 'center',
  padding: 0,
  cursor: 'pointer',
};
const chev = (d: string, s: number, sw: number, flip: boolean) => (
  <svg
    viewBox="0 0 24 24"
    width={s}
    height={s}
    fill="none"
    stroke="currentColor"
    strokeWidth={sw}
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ display: 'block', transform: flip ? 'scaleX(-1)' : undefined }}
  >
    <path d={d} />
  </svg>
);

/** Two-button switch for the card header (High / Low, Best / Worst). */
export function Switch<K extends string>({ value, options, onChange, look, aria }: { value: K; options: { k: K; label: string; tip?: string }[]; onChange: (k: K) => void; look: Look; aria: string }) {
  return (
    <div role="radiogroup" aria-label={aria} style={{ display: 'flex', height: 28, padding: 2, boxSizing: 'border-box', borderRadius: 8, background: '#F3F5F7', boxShadow: 'inset 0 0 0 1px #E3E6EA', flexShrink: 0 }}>
      {options.map((o) => {
        const on = o.k === value;
        return (
          <button
            key={o.k}
            type="button"
            role="radio"
            aria-checked={on}
            title={o.tip}
            onClick={() => onChange(o.k)}
            style={{
              border: 'none',
              borderRadius: 6,
              padding: '0 10px',
              fontFamily: 'inherit',
              fontSize: 11,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              background: on ? look.tile : 'transparent',
              color: on ? '#fff' : '#5C6878',
              boxShadow: on ? `0 1px 3px ${look.badgeShadow}` : 'none',
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function TopCarousel({
  look,
  icon,
  title,
  sub,
  right,
  items,
  view = 5,
  resetKey,
  empty,
  texts,
  label,
  bar,
  selected,
  onSelect,
  medals,
}: {
  look: Look;
  icon: string;
  title: string;
  sub: string;
  right: ReactNode;
  items: TopItem[];
  view?: number;
  /** Goes back to the first card when it changes (period, switch). */
  resetKey: string;
  empty: string;
  texts: { prev: string; next: string };
  label: string;
  /** A row above the cards (Top 10 Excursion's All / High / Low / Reefer off filter). */
  bar?: ReactNode;
  /** 18 Dec 2026: a clickable card picks a vehicle (Top 10 Excursion → Temperature Wave); the picked one is ringed. */
  selected?: string;
  onSelect?: (id: string) => void;
  /** 18 Dec 2026: ranks 1–3 show the Top Performed Operators table's gold / silver / bronze medals. */
  medals?: boolean;
}) {
  const ar = isAr();
  const [st, setSt] = useState({ key: resetKey, start: 0 });
  const startRaw = st.key === resetKey ? st.start : 0;
  const n = items.length;
  const maxStart = Math.max(0, n - view);
  const start = Math.min(startRaw, maxStart);
  const go = (s: number) => setSt({ key: resetKey, start: Math.max(0, Math.min(maxStart, s)) });
  const prevOff = start === 0;
  const nextOff = start >= maxStart;
  const C = look;

  return (
    // 28 Dec 2026: 416px, the height of the Overall cards beside it and of the operators row
    <div data-screen-label={label} style={{ ...cardFrame, height: 416, width: '100%' }}>
      <Head tile={C.tile} ring={C.ring} icon={icon} title={title} sub={sub} right={right} />

      <div style={{ flex: 1, minHeight: 0, boxSizing: 'border-box', padding: bar ? '10px 0 12px' : '12px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: bar ? 'flex-start' : 'center' }}>
        {bar && <div style={{ flexShrink: 0, marginBottom: 20, display: 'flex', justifyContent: 'center' }}>{bar}</div>}
        <div style={{ position: 'relative', alignSelf: 'stretch', height: 239, flexShrink: 0, boxSizing: 'border-box', padding: '0 36px', display: 'flex', justifyContent: 'center', gap: 10 }}>
          {n === 0 ? (
            <div style={{ alignSelf: 'center', fontSize: 12, color: '#748093', textAlign: 'center' }}>{empty}</div>
          ) : (
            <>
              <button type="button" className="tpd-hov" onClick={() => go(start - 1)} disabled={prevOff} aria-label={texts.prev} style={{ ...ARROW, color: C.main, insetInlineStart: 6, opacity: prevOff ? 0.45 : 1 }}>
                {chev('m15 18-6-6 6-6', 11, 2.6, ar)}
              </button>
              {items.slice(start, start + view).map((v) => {
                const first = v.rank === 1;
                const picked = onSelect != null && selected === v.id;
                return (
                  <div
                    key={v.id}
                    title={v.tip}
                    {...(onSelect
                      ? {
                          role: 'button',
                          tabIndex: 0,
                          'aria-pressed': picked,
                          onClick: () => onSelect(v.id),
                          onKeyDown: (e: KeyboardEvent) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelect(v.id);
                            }
                          },
                        }
                      : {})}
                    style={{
                      cursor: onSelect ? 'pointer' : undefined,
                      outline: picked ? `2px solid ${C.main}` : undefined,
                      outlineOffset: picked ? 2 : undefined,
                      transition: 'outline-color .15s',
                      position: 'relative',
                      flex: '1 1 0',
                      minWidth: 0,
                      maxWidth: 117,
                      height: 239,
                      boxSizing: 'border-box',
                      borderRadius: 8,
                      background: first ? C.firstBg : C.bg,
                      boxShadow: `inset 0 0 0 1px ${first ? C.firstRing : C.cardRing}`,
                      padding: '19px 8px 8px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                    }}
                  >
                    {medals && v.rank <= 3 && RANK_IMAGES[v.rank - 1] ? (
                      <img
                        src={RANK_IMAGES[v.rank - 1]}
                        alt={String(v.rank)}
                        width={26}
                        height={29}
                        style={{ position: 'absolute', top: -16, left: '50%', transform: 'translateX(-50%)', display: 'block', filter: 'drop-shadow(0 2px 3px rgba(1,29,50,.18))' }}
                      />
                    ) : (
                    <span
                      style={{
                        position: 'absolute',
                        top: -12,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        background: first ? C.tile : '#fff',
                        boxShadow: first ? `0 2px 6px ${C.badgeShadow}` : `inset 0 0 0 1.5px ${C.main}`,
                        fontSize: 11,
                        fontWeight: 600,
                        color: first ? '#fff' : C.main,
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      {v.rank}
                    </span>
                    )}
                    <div style={{ height: 30, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 30, height: 30, borderRadius: '50%', background: C.iconBg, color: C.main, display: 'grid', placeItems: 'center', flexShrink: 0 }}>{v.icon}</span>
                      <span style={{ fontSize: 9.5, lineHeight: '12px', fontWeight: 600, color: C.main, textAlign: 'center' }}>
                        {typeof v.label === 'string' ? (
                          <span style={{ fontSize: 10.5, fontWeight: 700, whiteSpace: 'nowrap', letterSpacing: '-.01em' }} dir="auto">{v.label}</span>
                        ) : (
                          <>
                            {/* 28 Dec 2026: each line stays on one line (Arabic "المثالية ⁦−18.0°C⁩" wrapped into two) */}
                            <span style={{ whiteSpace: 'nowrap' }} dir="auto">{v.label[0]}</span>
                            <br />
                            <span style={{ whiteSpace: 'nowrap' }} dir="auto">{v.label[1]}</span>
                          </>
                        )}
                      </span>
                    </div>
                    <span style={{ marginTop: 6, whiteSpace: 'nowrap', color: C.main, lineHeight: '24px' }} dir="ltr">
                      {v.value}
                    </span>
                    <div style={{ height: 54, marginTop: 7, display: 'grid', placeItems: 'center' }}>{v.media}</div>
                    <span style={{ width: '80%', marginTop: 14, borderTop: `1.5px dashed ${C.main}` }} />
                    <span
                      style={{
                        marginTop: v.sub ? 6 : 11,
                        maxWidth: '100%',
                        fontSize: 11,
                        lineHeight: '15px',
                        fontWeight: 600,
                        letterSpacing: v.sub ? 0 : '.06em',
                        color: C.main,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {v.name}
                    </span>
                    {v.sub && <span style={{ maxWidth: '100%', fontSize: 9.5, lineHeight: '12px', color: '#5C6878', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v.sub}</span>}
                    <div
                      style={{
                        alignSelf: 'stretch',
                        marginTop: 'auto',
                        height: 39,
                        borderRadius: 6,
                        background: first ? '#FFFFFF' : C.boxBg,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 1,
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, lineHeight: '13px', fontWeight: 400, color: '#0B1B2B', whiteSpace: 'nowrap' }}>
                        <svg viewBox="0 0 24 24" width="11" height="11" fill={C.main} style={{ display: 'block', flexShrink: 0 }}>
                          <rect x="3" y="14" width="4" height="7" rx="1" />
                          <rect x="10" y="9" width="4" height="12" rx="1" />
                          <rect x="17" y="3" width="4" height="18" rx="1" />
                        </svg>
                        {v.boxLabel}
                      </span>
                      <span style={{ fontSize: 12, lineHeight: '16px', fontWeight: 700, color: C.main, whiteSpace: 'nowrap' }}>{v.boxValue}</span>
                    </div>
                  </div>
                );
              })}
              <button type="button" className="tpd-hov" onClick={() => go(start + 1)} disabled={nextOff} aria-label={texts.next} style={{ ...ARROW, color: C.main, insetInlineEnd: 6, opacity: nextOff ? 0.45 : 1 }}>
                {chev('m9 18 6-6-6-6', 11, 2.6, ar)}
              </button>
            </>
          )}
        </div>

      </div>
    </div>
  );
}
