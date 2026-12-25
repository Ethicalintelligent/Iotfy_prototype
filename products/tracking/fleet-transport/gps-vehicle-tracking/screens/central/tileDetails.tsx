// IT-0082 (7 Dec 2026, Heeba; the reference "EIT Track - Full Prototype (standalone) (3).html",
// Centralized Tracking › mini map › "Show vehicle details"): each mini map's collapsible details
// strip at the bottom of the map. Closed: a 24px "^" button on the map's bottom-right. Open: a white
// strip with (History only) the time range and one pill per day of that map's range (a pill switches
// the map to that day), then the operator (name, ID), Highest Speed and Total Odometer, and a
// Minimize button. Markup sizes and colours are the reference's own.
// 9 Dec 2026 (Heeba): no Highest Speed; every text (date pills too) in the size of the mini map's
// figures (the History Duration, 11px); Minimize in the open strip's top-right corner; the open strip
// draws over the map's tool stack (Share); closed: a double up arrow button with the operator's name.
import { useState, type CSSProperties } from 'react';
import { clock12s } from './analysis';
import { fmtIsoDate, fmtLocalDate } from '../shared/time';
import { ct, kmText } from './locales';

// "3 Dec 2026" (the one date look, 9 Dec 2026), on the browser's calendar like clock12s beside it.
const dayText = (ms: number) => fmtLocalDate(new Date(ms));
const pillText = (iso: string) => fmtIsoDate(iso);

/** The mini map's figures size (`.mt-figs`, the History Duration): 11px. */
const FS = 11;
const LH = '14px';
const SMALL: CSSProperties = {
  fontSize: FS,
  lineHeight: LH,
  color: 'var(--stx-fg-6b7685, #6B7685)',
  whiteSpace: 'nowrap',
};
const VALUE: CSSProperties = {
  fontSize: FS,
  lineHeight: LH,
  fontWeight: 700,
  whiteSpace: 'nowrap',
  fontVariantNumeric: 'tabular-nums',
};

export function TileDetails({
  operator,
  odometerKm,
  range: rawRange,
  days,
  day,
  onDay,
  fuel,
}: {
  operator: { name: string; tagId: string } | null;
  odometerKm: number | null;
  /** History: the map's replay window (start and end, ms) */
  range?: { from: number; to: number };
  /** History: the days of the map's range (yyyy-mm-dd) and the one it replays */
  days?: string[];
  day?: string;
  onDay?: (d: string) => void;
  /** Fuel bug sheet row 26: the tank level line ("58 L · 48%") and its colour; none without a sensor. */
  fuel?: { text: string; color: string };
}) {
  const [open, setOpen] = useState(false);
  const name = operator?.name.trim() || ct('common.notAssigned');
  // A full day ends at the next midnight; shown as "11:59:00 PM" of the day itself (the reference).
  const end = rawRange ? new Date(rawRange.to) : null;
  const range =
    rawRange && end && end.getHours() === 0 && end.getMinutes() === 0 && rawRange.to > rawRange.from
      ? { from: rawRange.from, to: rawRange.to - 60_000 }
      : rawRange;
  return (
    <div
      className="mt-tdet"
      // open: above the map's tool stack (z-index 950), so Share stays behind the strip
      style={{ position: 'absolute', left: 8, right: 8, bottom: 8, zIndex: open ? 960 : 940 }}
      onClick={(e) => e.stopPropagation()}
    >
      {!open ? (
        <button
          type="button"
          className="mt-tdet__show"
          title={ct('details.show', { name })}
          aria-label={ct('details.showAria', { name })}
          aria-expanded={false}
          onClick={() => setOpen(true)}
          style={{
            position: 'absolute',
            right: 0,
            top: -24,
            zIndex: 2,
            maxWidth: 'min(150px, 100%)',
            height: 24,
            boxSizing: 'border-box',
            padding: '0 8px 0 5px',
            border: 'none',
            borderRadius: 7,
            background: 'var(--stx-bg-ffffff, #fff)',
            boxShadow:
              '0 2px 7px rgba(2,27,58,.18), 0 1px 2px rgba(2,27,58,.12), inset 0 0 0 1px var(--stx-ln-dce5e1, #DCE5E1)',
            color: 'var(--stx-fg-0b1b2b, #0B1B2B)',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            fontFamily: 'inherit',
            fontSize: FS,
            lineHeight: LH,
            fontWeight: 600,
            whiteSpace: 'nowrap',
            cursor: 'pointer',
          }}
        >
          {/* 10 Dec 2026 (Heeba): a double up arrow (the strip opens upward) instead of the info mark */}
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="#0B9467"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ display: 'block', flexShrink: 0 }}
            aria-hidden="true"
          >
            <path d="m17 11-5-5-5 5" />
            <path d="m17 18-5-5-5 5" />
          </svg>
          <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
        </button>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-label={ct('details.hide')}
          onClick={() => setOpen(false)}
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          style={{
            position: 'relative',
            boxSizing: 'border-box',
            padding: '5px 14px 5px 7px',
            background: 'var(--stx-bg-ffffff, #fff)',
            borderRadius: 12,
            overflow: 'hidden',
            boxShadow:
              '0 12px 32px rgba(1,29,50,.16), 0 2px 6px rgba(1,29,50,.06), inset 0 0 0 1px var(--stx-ln-e9ecef, #E9ECEF)',
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
            cursor: 'pointer',
            color: 'var(--stx-fg-0b1b2b, #0B1B2B)',
          }}
        >
          {range && (
            <>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 3,
                  minWidth: 0,
                  // room for Minimize in the top-right corner
                  padding: '1px 22px 0 2px',
                }}
              >
                <span
                  title={`${dayText(range.from)} ${clock12s(range.from)} – ${dayText(range.to)} ${clock12s(range.to)}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    minWidth: 0,
                    fontSize: FS,
                    lineHeight: LH,
                    color: 'var(--stx-fg-6b7685, #6B7685)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="11"
                    height="11"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ display: 'block', flexShrink: 0 }}
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                  <span style={{ flexShrink: 0 }}>{ct('details.timeRange')}</span>
                  <span
                    style={{
                      minWidth: 0,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      fontWeight: 700,
                      color: 'var(--stx-fg-0b1b2b, #0B1B2B)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {dayText(range.from)}{' '}
                    <span style={{ fontWeight: 400 }}>{clock12s(range.from)}</span> –{' '}
                    {dayText(range.to)}{' '}
                    <span style={{ fontWeight: 400 }}>{clock12s(range.to)}</span>
                  </span>
                </span>
                {days && days.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                    <div
                      role="group"
                      aria-label={ct('details.dayToReplay')}
                      style={{
                        flex: '1 1 0%',
                        minWidth: 0,
                        display: 'flex',
                        gap: 4,
                        overflowX: 'auto',
                        overflowY: 'hidden',
                        scrollbarWidth: 'none',
                      }}
                    >
                      {days.map((d) => {
                        const on = d === day;
                        return (
                          <button
                            key={d}
                            type="button"
                            aria-pressed={on}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDay?.(d);
                            }}
                            style={{
                              flexShrink: 0,
                              height: 20,
                              boxSizing: 'border-box',
                              padding: '0 7px',
                              border: 'none',
                              borderRadius: 6,
                              background: on
                                ? 'var(--stx-bg-eaf7f1, #EAF7F1)'
                                : 'var(--stx-bg-ffffff, #fff)',
                              boxShadow: on
                                ? 'inset 0 0 0 1px var(--stx-ln-92dbcb, #92DBCB)'
                                : 'inset 0 0 0 1px var(--stx-ln-e3e6ea, #E3E6EA)',
                              color: on
                                ? 'var(--stx-fg-0b1b2b, #0B1B2B)'
                                : 'var(--stx-fg-4b5563, #4B5563)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                              fontFamily: 'inherit',
                              fontSize: FS,
                              lineHeight: LH,
                              fontWeight: on ? 700 : 600,
                              whiteSpace: 'nowrap',
                              cursor: 'pointer',
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {pillText(d)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
              <div
                style={{ height: 1, background: 'var(--stx-bg-eef0f2, #EEF0F2)', flexShrink: 0 }}
              />
            </>
          )}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-start',
              columnGap: 18,
              flexWrap: 'nowrap',
              minWidth: 0,
              paddingRight: 22,
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 1,
                minWidth: 0,
                flex: '0 0 calc(60% - 18px)',
                overflow: 'hidden',
              }}
            >
              {/* 9 Dec 2026 (Heeba): the Total Odometer format: grey label (with the ID), bold value */}
              <span
                style={{ ...SMALL, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
              >
                {ct('details.operatorId', { id: operator?.tagId || '—' })}
              </span>
              <span
                title={name}
                style={{ ...VALUE, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
              >
                {name}
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1, flexShrink: 0 }}>
              <span style={SMALL}>{ct('details.totalOdometer')}</span>
              <span style={VALUE}>{odometerKm != null ? kmText(Math.round(odometerKm)) : '—'}</span>
            </div>
          </div>
          {/* fuel bug sheet row 26 (25 Dec 2026): the "Fuel:" line with the last reading (History: at the
              replay moment), as the bottom vehicle cards; vehicles without a fuel sensor have none */}
          {fuel && (
            <span
              title={fuel.text}
              style={{
                ...SMALL,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                paddingRight: 22,
              }}
            >
              {ct('fleet.fuelLabel')}{' '}
              <bdi style={{ ...VALUE, color: fuel.color }}>{fuel.text}</bdi>
            </span>
          )}
          <button
            type="button"
            title={ct('common.minimize')}
            aria-label={ct('common.minimizeDetails')}
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
            style={{
              // 9 Dec 2026 (Heeba): Minimize in the open strip's top-right corner
              position: 'absolute',
              right: 6,
              top: 6,
              zIndex: 1,
              width: 18,
              height: 18,
              border: 'none',
              borderRadius: '50%',
              background: 'var(--stx-bg-ffffff, #fff)',
              boxShadow:
                '0 2px 6px rgba(1,29,50,.18), inset 0 0 0 1px var(--stx-ln-eef0f2, #EEF0F2)',
              color: 'var(--stx-fg-3d4a5c, #3D4A5C)',
              display: 'grid',
              placeItems: 'center',
              padding: 0,
              cursor: 'pointer',
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width="12"
              height="12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              style={{ display: 'block' }}
              aria-hidden="true"
            >
              <path d="M5 12h14" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
