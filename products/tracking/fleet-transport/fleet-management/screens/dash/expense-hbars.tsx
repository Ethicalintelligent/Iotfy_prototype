// Fleet Expenses chart as horizontal bars (Azeem, 27 Nov 2026, replaces the design's bars):
// one row per month with its bar, total (₹ lakh) and change vs the month before
// (▲ red when spending rose, ▼ green when it fell). Hover a month to show it in the stat boxes,
// click to keep it.
import { BAR_KINDS } from './data';
import { INK } from './parts';

const th = BAR_KINDS.monthly.theme;
const k = BAR_KINDS.monthly;
const UP = '#C3161A';

export function ExpenseHBars({
  vals,
  picked,
  shown,
  onHover,
  onPick,
}: {
  vals: number[];
  picked: number;
  shown: number;
  onHover: (i: number | null) => void;
  onPick: (i: number) => void;
}) {
  const max = Math.max(...vals, 1);
  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 2,
      }}
      onMouseLeave={() => onHover(null)}
    >
      {vals.map((v, i) => {
        const month = k.bars[i]![0];
        const sel = i === picked;
        const on = i === shown;
        const prev = i > 0 ? vals[i - 1]! : null;
        const pct = prev ? Math.round(((v - prev) / prev) * 1000) / 10 : null;
        return (
          <div
            key={month}
            onMouseEnter={() => onHover(i)}
            onClick={() => onPick(i)}
            title={`${month}: ₹${v.toFixed(1)} lakh${pct === null ? '' : ` · ${pct > 0 ? '+' : ''}${pct}% vs ${k.bars[i - 1]![0]}`}`}
            style={{
              flex: 1,
              maxHeight: 30,
              display: 'grid',
              gridTemplateColumns: '30px minmax(0,1fr) 46px 58px',
              alignItems: 'center',
              gap: 10,
              padding: '0 10px',
              borderRadius: 8,
              cursor: 'pointer',
              background: sel ? th.statBg : on ? 'var(--fm-sub, #F9F9FB)' : 'transparent',
              transition: 'background .15s',
            }}
          >
            <span
              style={{
                fontSize: 11.5,
                fontWeight: sel ? 700 : 500,
                // the selected month in the card's accent; the dark theme only raises its lightness (--fm-text-l, dash.css)
                color: sel ? `oklch(from ${th.accent} var(--fm-text-l, l) c h)` : INK,
              }}
            >
              {month}
            </span>
            <span
              style={{
                // Same bar as the Documents & Compliance card: 8px, round ends, grey track.
                height: 8,
                borderRadius: 99,
                background: sel ? 'var(--stx-bg-ffffff, #fff)' : 'var(--fm-line, #EEF0F2)',
                overflow: 'hidden',
              }}
            >
              <span
                style={{
                  display: 'block',
                  height: '100%',
                  width: `${(v / max) * 100}%`,
                  borderRadius: 99,
                  // Every bar in the full colour; the selected month is marked by its row background.
                  background: 'linear-gradient(90deg, #1F7F8A 0%, #5CC0C9 100%)',
                  transition: 'width .35s ease, background .15s',
                }}
              />
            </span>
            <span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: sel ? `oklch(from ${th.accent} var(--fm-text-l, l) c h)` : INK,
                }}
              >
                {v.toFixed(1)}
              </span>
              <span style={{ fontSize: 10, fontWeight: 600, color: INK, marginLeft: 2 }}>L</span>
            </span>
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                textAlign: 'right',
                color:
                  pct === null
                    ? 'var(--fm-faint, #94A0AF)'
                    : `oklch(from ${pct > 0 ? UP : th.accent} var(--fm-text-l, l) c h)`,
              }}
            >
              {pct === null ? '—' : `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}%`}
            </span>
          </div>
        );
      })}
    </div>
  );
}
