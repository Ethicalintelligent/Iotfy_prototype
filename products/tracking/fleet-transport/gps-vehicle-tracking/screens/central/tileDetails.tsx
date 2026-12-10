// IT-0082 (7 Dec 2026, Heeba; the reference "EIT Track - Full Prototype (standalone) (3).html",
// Centralized Tracking › mini map › "Show vehicle details"): each mini map's collapsible details
// strip at the bottom of the map. Closed: a 24px "^" button on the map's bottom-right. Open: a white
// strip with (History only) the time range and one pill per day of that map's range (a pill switches
// the map to that day), then the operator (name, ID), Highest Speed and Total Odometer, and a
// Minimize button. Markup sizes and colours are the reference's own.
import { useState, type CSSProperties } from 'react';
import { clock12s } from './analysis';

const DAY = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const dayText = (ms: number) => DAY.format(ms);
const pillText = (iso: string) => DAY.format(new Date(`${iso}T00:00:00`));

const SMALL: CSSProperties = {
  fontSize: 9,
  lineHeight: '11px',
  color: 'var(--stx-fg-6b7685, #6B7685)',
  whiteSpace: 'nowrap',
};
const VALUE: CSSProperties = {
  fontSize: 10,
  lineHeight: '12px',
  fontWeight: 700,
  whiteSpace: 'nowrap',
  fontVariantNumeric: 'tabular-nums',
};

export function TileDetails({
  operator,
  maxSpeed,
  odometerKm,
  range: rawRange,
  days,
  day,
  onDay,
}: {
  operator: { name: string; tagId: string } | null;
  maxSpeed: number;
  odometerKm: number | null;
  /** History: the map's replay window (start and end, ms) */
  range?: { from: number; to: number };
  /** History: the days of the map's range (yyyy-mm-dd) and the one it replays */
  days?: string[];
  day?: string;
  onDay?: (d: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const name = operator?.name.trim() || 'Not Assigned';
  // A full day ends at the next midnight; shown as "11:59:00 PM" of the day itself (the reference).
  const end = rawRange ? new Date(rawRange.to) : null;
  const range =
    rawRange && end && end.getHours() === 0 && end.getMinutes() === 0 && rawRange.to > rawRange.from
      ? { from: rawRange.from, to: rawRange.to - 60_000 }
      : rawRange;
  return (
    <div
      className="mt-tdet"
      style={{ position: 'absolute', left: 8, right: 8, bottom: 8, zIndex: 940 }}
      onClick={(e) => e.stopPropagation()}
    >
      {!open ? (
        <button
          type="button"
          title="Show vehicle details"
          aria-label="Show vehicle details"
          aria-expanded={false}
          onClick={() => setOpen(true)}
          style={{
            position: 'absolute',
            right: 0,
            top: -24,
            zIndex: 2,
            width: 24,
            height: 24,
            boxSizing: 'border-box',
            padding: 0,
            border: 'none',
            borderRadius: 8,
            background: 'var(--stx-bg-ffffff, #fff)',
            boxShadow:
              '0 4px 12px rgba(1,29,50,.14), inset 0 0 0 1px var(--stx-ln-e9ecef, #E9ECEF)',
            color: 'var(--stx-fg-0b9467, #0B9467)',
            display: 'grid',
            placeItems: 'center',
            cursor: 'pointer',
          }}
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ display: 'block' }}
            aria-hidden="true"
          >
            <path d="m18 15-6-6-6 6" />
          </svg>
        </button>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-label="Hide vehicle details"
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
                  padding: '1px 0 0 2px',
                }}
              >
                <span
                  title={`${dayText(range.from)} ${clock12s(range.from)} – ${dayText(range.to)} ${clock12s(range.to)}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    minWidth: 0,
                    fontSize: 10,
                    lineHeight: '12px',
                    color: 'var(--stx-fg-6b7685, #6B7685)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="10"
                    height="10"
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
                  <span style={{ flexShrink: 0 }}>Time range:</span>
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
                      aria-label="Day to replay"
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
                              height: 18,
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
                              fontSize: 9,
                              lineHeight: '11px',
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
              <span
                title={name}
                style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="15"
                  height="15"
                  fill="none"
                  stroke="#12955F"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-label="Operator"
                  style={{ display: 'block', flexShrink: 0 }}
                >
                  {/* IT-0082: a person (head and shoulders), as the other operator icons */}
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21a8 8 0 0 1 16 0" />
                </svg>
                <span
                  style={{
                    flex: '1 1 0%',
                    minWidth: 0,
                    fontSize: 10,
                    lineHeight: '12px',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {name}
                </span>
              </span>
              <span
                style={{
                  paddingLeft: 21,
                  fontSize: 9,
                  lineHeight: '11px',
                  color: 'var(--stx-fg-4b5563, #4B5563)',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ fontWeight: 700, color: 'var(--stx-fg-6b7685, #6B7685)' }}>ID:</span>{' '}
                {operator?.tagId || '—'}
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1, flexShrink: 0 }}>
              <span style={SMALL}>Highest Speed</span>
              <span style={VALUE}>{Math.round(maxSpeed)} km/hr</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1, flexShrink: 0 }}>
              <span style={SMALL}>Total Odometer</span>
              <span style={VALUE}>{odometerKm != null ? `${Math.round(odometerKm)} km` : '—'}</span>
            </div>
          </div>
          <button
            type="button"
            title="Minimize"
            aria-label="Minimize details"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
            style={{
              position: 'absolute',
              right: 8,
              bottom: 11,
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
