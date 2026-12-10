// Fleet Overview Dashboard, upper cards: Alerts Strip, Fleet Status Summary, Bar Summary (expenses,
// categories, incidents), Monitor (documents, maintenance) and Fleet Alert Summary. Markup, sizes and
// colours follow the design's components one to one.
import { useState } from 'react';
import {
  ALERT_ALPHA,
  ALERT_CATS,
  ALERT_RGB,
  BAR_KINDS,
  BAR_MULT,
  CHIPS,
  GLOSS,
  GRAD_BRAND,
  MONITOR_KINDS,
  PERIODS,
  SUMMARY_TILES,
  TOTAL_COLORS,
  hash,
  monthStats,
  type BarKind,
  type MonitorKind,
  type Period,
  type SummaryCounts,
} from './data';
import { ExpenseHBars } from './expense-hbars';
import { Card, CardHead, FONT, INK, Ic, PeriodPicker } from './parts';
import { P } from './paths';

type Pick = (label: string) => void;
const fmtN = (n: number) => n.toLocaleString('en-US');

/* ------------------------------------------------------------------ Alerts strip */

export function AlertsStrip({ onPick }: { onPick: Pick }) {
  const chip = (c: (typeof CHIPS)[number], hidden: boolean) => (
    <button
      type="button"
      key={c.label}
      className="fm-h-lift"
      onClick={() => onPick(c.label)}
      title={`${c.label}: ${c.count} vehicles — view vehicles`}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      style={{
        border: 'none',
        fontFamily: 'inherit',
        cursor: 'pointer',
        height: 30,
        boxSizing: 'border-box',
        padding: '0 12px 0 10px',
        borderRadius: 999,
        background: 'var(--fm-sub, #F9F9FB)',
        boxShadow: 'inset 0 0 0 1px var(--fm-line-soft, #F2F4F6)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 9,
        flexShrink: 0,
        transition: 'box-shadow .15s',
      }}
    >
      <span
        style={{
          width: 20,
          height: 20,
          borderRadius: 6,
          background: c.c[0],
          boxShadow: c.c[1],
          color: '#fff',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          textShadow: '0 1px 2px rgba(1,29,50,.35)',
        }}
      >
        <Ic d={c.d} size={10} />
      </span>
      <span
        style={{
          fontSize: 13,
          fontWeight: 500,
          color: 'var(--fm-muted, #748093)',
          whiteSpace: 'nowrap',
        }}
      >
        {c.label}:
      </span>
      <span style={{ fontSize: 13, fontWeight: 700, color: INK, whiteSpace: 'nowrap' }}>
        {c.count}
      </span>
    </button>
  );
  const mask = 'linear-gradient(90deg,transparent,#000 24px,#000 calc(100% - 24px),transparent)';
  return (
    <div
      style={{
        width: '100%',
        height: 44,
        boxSizing: 'border-box',
        background: 'var(--fm-card, #fff)',
        boxShadow: 'inset 0 -1px 0 var(--fm-line-soft, #F2F4F6)',
        display: 'flex',
        alignItems: 'center',
        gap: 20,
        padding: '0 16px',
        fontFamily: FONT,
        color: INK,
      }}
    >
      <a
        href="#"
        className="fm-h-glow"
        onClick={(e) => e.preventDefault()}
        style={{
          flexShrink: 0,
          height: 28,
          boxSizing: 'border-box',
          padding: '0 14px 0 12px',
          borderRadius: 999,
          background: GRAD_BRAND,
          boxShadow: 'inset 0 0 0 1.5px #03AD86, 0 0 12px rgba(3,173,134,.45)',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          color: '#fff',
          textDecoration: 'none',
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: '.06em',
          whiteSpace: 'nowrap',
          textShadow: '0 1px 2px rgba(1,29,50,.35)',
        }}
      >
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: 'var(--fm-card, #fff)',
            flexShrink: 0,
          }}
        />
        Today Alerts
      </a>
      <div
        style={{ flex: 1, minWidth: 0, overflow: 'hidden', WebkitMaskImage: mask, maskImage: mask }}
      >
        <div
          className="fm-marquee"
          style={{ display: 'flex', alignItems: 'center', width: 'max-content', padding: '2px 0' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingRight: 8 }}>
            {CHIPS.map((c) => chip(c, false))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingRight: 8 }}>
            {CHIPS.map((c) => chip(c, true))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Fleet Status Summary */

export function StatusSummary({ counts, dateLabel }: { counts: SummaryCounts; dateLabel: string }) {
  const total = counts.all;
  const pct = (n: number) => (total ? Math.round((n / total) * 1000) / 10 : 0);
  return (
    <div
      style={{
        width: '100%',
        height: 160,
        boxSizing: 'border-box',
        flexShrink: 0,
        background: 'var(--fm-card, #fff)',
        borderRadius: 14,
        boxShadow: '0 2px 10px rgba(1,29,50,.06),inset 0 0 0 1px var(--fm-ring, #E9ECEF)',
        padding: '12px 18px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        fontFamily: FONT,
        color: INK,
      }}
    >
      <div style={{ height: 32, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
        <span
          style={{
            width: 26,
            height: 26,
            borderRadius: 8,
            background: GRAD_BRAND,
            boxShadow: 'inset 0 0 0 1.5px #03AD86',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            textShadow: '0 1px 2px rgba(1,29,50,.35)',
          }}
        >
          <Ic d={P.clipboard} size={14} />
        </span>
        <span
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: '.04em',
            color: 'var(--fm-muted, #748093)',
            whiteSpace: 'nowrap',
          }}
        >
          Fleet Status Summary
        </span>
        <span
          style={{
            fontSize: 12,
            fontWeight: 400,
            color: 'var(--fm-faint, #94A0AF)',
            whiteSpace: 'nowrap',
          }}
        >
          {dateLabel}
        </span>
      </div>
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: `repeat(${SUMMARY_TILES.length},minmax(0,1fr))`,
          gridTemplateRows: '14px minmax(0,1fr)',
          columnGap: 8,
          rowGap: 6,
        }}
      >
        {/* One heading per group (Fleet, Status, Operators, Ownership, Service) spanning its tiles. */}
        {SUMMARY_TILES.reduce<{ group: string; start: number; span: number }[]>((acc, s, i) => {
          const last = acc[acc.length - 1];
          if (last && last.group === s.group) last.span += 1;
          else acc.push({ group: s.group ?? '', start: i + 1, span: 1 });
          return acc;
        }, []).map((g) => (
          <div
            key={g.group}
            style={{
              gridRow: 1,
              gridColumn: `${g.start} / span ${g.span}`,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              minWidth: 0,
            }}
          >
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                letterSpacing: '.08em',
                textTransform: 'uppercase',
                color: 'var(--fm-faint, #94A0AF)',
                whiteSpace: 'nowrap',
              }}
            >
              {g.group}
            </span>
            <span style={{ flex: 1, height: 1, background: 'var(--fm-ring, #E9ECEF)' }} />
          </div>
        ))}
        {SUMMARY_TILES.map((s) => {
          const n = counts[s.key] || 0;
          const sub = s.key === 'all' ? 'Vehicles' : `${pct(n)}%`;
          return (
            <div
              key={s.key}
              title={`${s.group ? `${s.group} · ` : ''}${s.name}: ${n} · ${sub}`}
              className="fm-h-lift"
              style={{
                gridRow: 2,
                borderRadius: 10,
                background: 'var(--fm-sub, #F9F9FB)',
                boxShadow: 'inset 0 0 0 1px var(--fm-line-soft, #F2F4F6)',
                padding: '0 8px 0 10px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 4,
                minWidth: 0,
                cursor: 'default',
                transition: 'box-shadow .15s',
              }}
            >
              {/* Ten tiles share one row: the name on top across the full tile width (one line,
                  two for long names), the icon beside the number. */}
              <span
                style={{
                  fontSize: 11,
                  lineHeight: '13px',
                  fontWeight: 600,
                  color: INK,
                  overflow: 'hidden',
                  display: '-webkit-box',
                  WebkitBoxOrient: 'vertical',
                  WebkitLineClamp: 2,
                }}
              >
                {s.name}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <span
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: s.tile,
                    boxShadow: GLOSS,
                    color: '#fff',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                    textShadow: '0 1px 2px rgba(1,29,50,.35)',
                  }}
                >
                  <Ic d={s.d} size={20} />
                </span>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <span
                    style={{
                      fontSize: 24,
                      lineHeight: '28px',
                      fontWeight: 700,
                      color: INK,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {n}
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      lineHeight: '13px',
                      fontWeight: 600,
                      // the tile colour as text; the dark theme raises its lightness (--fm-text-l)
                      color: `oklch(from ${s.sub} var(--fm-text-l, l) c h)`,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {sub}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Bar Summary card */

export function BarSummaryCard({
  kind,
  height,
  demo,
}: {
  kind: BarKind;
  height: string;
  demo: string;
}) {
  const [date, setDate] = useState<Period>('This Month');
  const k = BAR_KINDS[kind];
  const th = k.theme;
  const scale = k.rank ? BAR_MULT[date] : 1;
  const vals = k.bars.map((b, i) =>
    k.rank && date !== 'This Month'
      ? Math.round(b[1] * scale * (0.85 + (hash(date + i) % 30) / 100) * 10) / 10
      : b[1],
  );
  const max = Math.max(...vals, 0.0001);
  const order = vals.map((_, i) => i).sort((a, b) => vals[b]! - vals[a]!);
  const cols = `repeat(${k.bars.length},minmax(0,1fr))`;
  // Monthly cards: hover a month to preview its figures in the stat boxes, click to keep it.
  const last = k.bars.length - 1;
  const [picked, setPicked] = useState(last);
  const [hover, setHover] = useState<number | null>(null);
  const shownMonth = hover ?? picked;
  const view = k.rank ? { stats: k.stats, right: k.right } : monthStats(kind, shownMonth, vals);
  return (
    <Card height={height}>
      <CardHead
        tile={th.tile}
        tileRing={th.tileRing}
        icon={k.head}
        title={k.title}
        subtitle={`${k.subtitle}${demo}`}
        raised
        right={<PeriodPicker value={date} onChange={setDate} />}
      />
      <div
        style={{
          flex: 1,
          minHeight: 0,
          boxSizing: 'border-box',
          padding: '12px 16px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        {kind === 'monthly' ? (
          // Fleet Expenses (Azeem, 27 Nov 2026): the figures as tiles like the Documents card's
          // (dashed-ring icon and label on top, the value centred below).
          <div
            style={{
              height: 66,
              flexShrink: 0,
              display: 'grid',
              gridTemplateColumns: 'repeat(4,minmax(0,1fr))',
              gap: 10,
            }}
          >
            {view.stats.map(([value, unit, label, d]) => (
              <div
                key={label}
                className="fm-h-lift"
                title={`${label}: ${unit === '₹' ? '₹' + value : `${value} ${unit}`}`}
                style={{
                  borderRadius: 10,
                  background: 'var(--fm-sub, #F9F9FB)',
                  boxShadow: 'inset 0 0 0 1px var(--fm-ring, #E9ECEF)',
                  padding: '7px 4px 6px 8px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minWidth: 0,
                  transition: 'box-shadow .15s',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <span style={{ display: 'block', flexShrink: 0, color: th.accent }}>
                    <RingIcon d={d} dot={false} />
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      lineHeight: '12px',
                      fontWeight: 400,
                      color: INK,
                      minWidth: 0,
                      letterSpacing: '-.01em',
                    }}
                  >
                    {label}
                  </span>
                </div>
                <span style={{ alignSelf: 'stretch', textAlign: 'center', whiteSpace: 'nowrap' }}>
                  <span style={{ fontSize: 18, lineHeight: '22px', fontWeight: 700, color: INK }}>
                    {unit === '₹' ? '₹' + value : value}
                  </span>
                  {unit !== '₹' && (
                    <span style={{ fontSize: 10.5, fontWeight: 600, color: INK, marginLeft: 3 }}>
                      {unit}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4,minmax(0,1fr))',
              gap: 8,
              flexShrink: 0,
            }}
          >
            {view.stats.map(([value, unit, label, d]) => (
              <div
                key={label}
                title={`${label}: ${value} ${unit}`}
                style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}
              >
                <span
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    background: th.statBg,
                    color: th.accent,
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Ic d={d} />
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <span style={{ whiteSpace: 'nowrap' }}>
                    <span style={{ fontSize: 16, lineHeight: '19px', fontWeight: 700, color: INK }}>
                      {unit === '₹' ? '₹' + value : value}
                    </span>
                    <span style={{ fontSize: 10.5, fontWeight: 600, color: INK, marginLeft: 3 }}>
                      {unit === '₹' ? '' : unit}
                    </span>
                  </span>
                  <span
                    style={{
                      fontSize: 10.5,
                      lineHeight: '13px',
                      fontWeight: 400,
                      color: 'var(--fm-muted, #748093)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {label}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: `oklch(from ${th.accent} var(--fm-text-l, l) c h)`,
            }}
          >
            {k.left}
          </span>
          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: `oklch(from ${th.accent} var(--fm-text-l, l) c h)`,
            }}
          >
            {view.right}
          </span>
        </div>
        {kind === 'monthly' ? (
          <ExpenseHBars
            vals={vals}
            picked={picked}
            shown={shownMonth}
            onHover={setHover}
            onPick={setPicked}
          />
        ) : (
          <>
            <div
              style={{
                flex: 1,
                minHeight: 0,
                display: 'grid',
                gridTemplateColumns: cols,
                gap: 6,
                alignItems: 'end',
                boxShadow: `inset 0 -2px 0 ${th.statBg}`,
              }}
              onMouseLeave={() => setHover(null)}
            >
              {k.bars.map((b, i) => {
                const rankIdx = order.indexOf(i);
                const fill = k.rank
                  ? th.fills[Math.min(rankIdx, 7)]
                  : i === picked
                    ? th.fills[0]
                    : th.fills[2];
                const v = vals[i]!;
                return (
                  <div
                    key={b[0]}
                    className="fm-bar-col"
                    onMouseEnter={k.rank ? undefined : () => setHover(i)}
                    onClick={k.rank ? undefined : () => setPicked(i)}
                    title={`${b[0]}: ${k.unit === 'L' ? '₹' + v + ' lakh' : v}`}
                    style={{
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'flex-end',
                      alignItems: 'center',
                      gap: 3,
                      cursor: k.rank ? 'default' : 'pointer',
                    }}
                  >
                    <span
                      style={{
                        fontSize: 13,
                        lineHeight: '16px',
                        fontWeight: 700,
                        color: INK,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {k.unit === 'L' ? v.toFixed(1) : String(v)}
                    </span>
                    <span style={{ color: th.accent, display: 'grid', placeItems: 'center' }}>
                      <Ic d={b[2] ?? k.barIcon!} size={16} />
                    </span>
                    <div
                      className="fm-bar"
                      style={{
                        // Hover ring colour: green charts use the VTS Odometer ring's green (#009863).
                        ['--ring' as string]: th.accent === '#0E7F5E' ? '#009863' : th.accent,
                        position: 'relative',
                        width: '100%',
                        // Share of the column left after the value (16px) and icon (16px) with their gaps,
                        // so the bar heights follow the values.
                        height: `calc((100% - 38px) * ${Math.max(0.06, v / max)})`,
                        flexShrink: 0,
                        borderRadius: '6px 6px 0 0',
                        background: fill,
                        transition: 'height .35s ease',
                      }}
                    >
                      <span
                        style={{
                          position: 'absolute',
                          left: '50%',
                          bottom: -6,
                          width: 10,
                          height: 10,
                          marginLeft: -5,
                          borderRadius: '50%',
                          background: 'var(--fm-card, #fff)',
                          boxShadow: `inset 0 0 0 1.5px ${th.accent}`,
                          display: 'grid',
                          placeItems: 'center',
                        }}
                      >
                        <span
                          style={{
                            width: 3,
                            height: 3,
                            borderRadius: '50%',
                            background: th.accent,
                          }}
                        />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: cols,
                gap: 6,
                flexShrink: 0,
                marginTop: 2,
              }}
            >
              {k.bars.map((b) => (
                <span
                  key={b[0]}
                  style={{
                    textAlign: 'center',
                    fontSize: 10.5,
                    fontWeight: 400,
                    color: INK,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {b[0]}
                </span>
              ))}
            </div>
            <span
              style={{
                textAlign: 'center',
                fontSize: 12,
                fontWeight: 500,
                color: INK,
                flexShrink: 0,
              }}
            >
              {k.axis}
            </span>
          </>
        )}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ Monitor card */

/** 30px dashed-ring glyph of the design. */
function RingIcon({ d, dot }: { d: string; dot: boolean }) {
  const html =
    '<circle cx="16" cy="16" r="14" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2.4"/><g transform="translate(8 8) scale(.6667)" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' +
    d +
    '</g>' +
    (dot ? '<circle cx="25.5" cy="6.5" r="2.4" fill="currentColor"/>' : '');
  return (
    <svg
      viewBox="0 0 32 32"
      width={30}
      height={30}
      fill="none"
      style={{ display: 'block' }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function MonitorCard({
  kind,
  height,
  onPick,
  demo,
}: {
  kind: MonitorKind;
  height: string;
  onPick: Pick;
  demo: string;
}) {
  const k = MONITOR_KINDS[kind];
  const th = k.theme;
  const max = Math.max(1, ...k.rows.map((r) => r[1]));
  return (
    <Card height={height} clip>
      <CardHead
        tile={th.tile}
        tileRing={th.tileRing}
        icon={k.head}
        title={k.title}
        subtitle={`${k.subtitle}${demo}`}
        right={
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: 4,
              flexShrink: 0,
            }}
          >
            <span
              style={{
                height: 22,
                padding: '0 10px',
                borderRadius: 999,
                background: th.pillBg,
                boxShadow: `inset 0 0 0 1px ${th.pillRing}`,
                display: 'inline-flex',
                alignItems: 'center',
                fontSize: 12,
                fontWeight: 700,
                color: INK,
                whiteSpace: 'nowrap',
              }}
            >
              {k.pillMain}
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              {k.pills.map((p) => (
                <span
                  key={p}
                  style={{
                    height: 20,
                    padding: '0 9px',
                    borderRadius: 999,
                    background: th.pillSoft,
                    boxShadow: `inset 0 0 0 1px ${th.pillRing}`,
                    display: 'inline-flex',
                    alignItems: 'center',
                    fontSize: 10.5,
                    fontWeight: 600,
                    color: INK,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {p}
                </span>
              ))}
            </div>
          </div>
        }
      />
      <div
        style={{
          flex: 1,
          minHeight: 0,
          boxSizing: 'border-box',
          padding: '10px 12px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div
          style={{
            height: 70,
            flexShrink: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(4,minmax(0,1fr))',
            justifyContent: 'start',
            gap: 10,
          }}
        >
          {k.boxes.map(([label, value, d, color, dot, alert]) => (
            <button
              type="button"
              key={label}
              className="fm-h-lift"
              onClick={() => alert && onPick(alert)}
              title={`${label}: ${value}`}
              style={{
                border: 'none',
                fontFamily: 'inherit',
                cursor: 'pointer',
                textAlign: 'left',
                borderRadius: 10,
                background: 'var(--fm-sub, #F9F9FB)',
                boxShadow: 'inset 0 0 0 1px var(--fm-ring, #E9ECEF)',
                padding: '7px 4px 7px 8px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minWidth: 0,
                transition: 'box-shadow .15s',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <span style={{ display: 'block', flexShrink: 0, color }}>
                  <RingIcon d={d} dot={dot} />
                </span>
                <span
                  style={{
                    fontSize: 10,
                    lineHeight: '12px',
                    fontWeight: 400,
                    color: INK,
                    minWidth: 0,
                    letterSpacing: '-.01em',
                  }}
                >
                  {label}
                </span>
              </div>
              <span
                style={{
                  alignSelf: 'stretch',
                  textAlign: 'center',
                  fontSize: 18,
                  lineHeight: '22px',
                  fontWeight: 700,
                  color: INK,
                }}
              >
                {value}
              </span>
            </button>
          ))}
        </div>
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-around',
            padding: '0 4px',
          }}
        >
          {k.rows.map(([label, value, d]) => (
            <div
              key={label}
              title={`${label}: ${value} ${k.rowNote}`}
              style={{
                display: 'grid',
                gridTemplateColumns: '18px 150px minmax(0,1fr) 48px',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <span style={{ color: INK, display: 'grid', placeItems: 'center' }}>
                <Ic d={d} />
              </span>
              <span style={{ fontSize: 12, fontWeight: 400, color: INK, whiteSpace: 'nowrap' }}>
                {label}
              </span>
              <div
                style={{
                  position: 'relative',
                  height: 8,
                  borderRadius: 99,
                  background: 'var(--fm-line, #EEF0F2)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: `${(value / max) * 100}%`,
                    borderRadius: 99,
                    background: th.barFill,
                    transition: 'width .4s ease',
                  }}
                />
              </div>
              <span style={{ textAlign: 'right', fontSize: 13, fontWeight: 700, color: INK }}>
                {value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ Fleet Alert Summary */

export function AlertSummaryCard({
  height,
  onPick,
  demo,
}: {
  height: string;
  onPick: Pick;
  demo: string;
}) {
  const data = ALERT_CATS.map((c) => c.v);
  const totals = PERIODS.map((_, pi) => data.reduce((a, row) => a + row[pi]!, 0));
  const grid = '150px repeat(4,minmax(0,1fr))';
  return (
    <Card height={height}>
      <CardHead
        tile="linear-gradient(135deg,#FF1F1F 0%,#FF6B6B 100%)"
        tileRing="inset 0 0 0 1.5px #FF8A8A"
        icon={P.bellRing}
        title="Fleet Alert Summary"
        subtitle={`Vehicles affected, by alert group and due window${demo}`}
        pad="0 16px"
      />
      <div
        style={{
          flex: 1,
          minHeight: 0,
          boxSizing: 'border-box',
          padding: '6px 10px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
        }}
      >
        <div
          style={{
            height: 28,
            flexShrink: 0,
            display: 'grid',
            gridTemplateColumns: grid,
            gap: 5,
            alignItems: 'center',
          }}
        >
          <span style={{ paddingLeft: 8, fontSize: 10.5, fontWeight: 600, color: INK }}>
            Category
          </span>
          {PERIODS.map((p) => (
            <span
              key={p}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                fontSize: 10.5,
                fontWeight: 600,
                color: INK,
                whiteSpace: 'nowrap',
              }}
            >
              <Ic d={P.calendar} size={12} stroke={2.5} color="#0E7F5E" />
              {p}
            </span>
          ))}
        </div>
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gridTemplateRows: 'repeat(8,minmax(0,1fr))',
            gap: 4,
          }}
        >
          {ALERT_CATS.map((cat, ci) => {
            const [r, g, b] = ALERT_RGB[cat.c];
            return (
              <div
                key={cat.name}
                style={{ display: 'grid', gridTemplateColumns: grid, gap: 5, minHeight: 0 }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '0 10px',
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{ color: cat.hue, display: 'grid', placeItems: 'center', flexShrink: 0 }}
                  >
                    <Ic d={cat.d} size={15} stroke={2.2} />
                  </span>
                  <span
                    style={{ fontSize: 11.5, fontWeight: 700, color: INK, whiteSpace: 'nowrap' }}
                  >
                    {cat.name}
                  </span>
                </div>
                {PERIODS.map((p, pi) => (
                  <button
                    type="button"
                    key={p}
                    className="fm-h-scale"
                    onClick={() => onPick(pi === 0 ? cat.alerts[0] : cat.alerts[1])}
                    title={`${cat.name} · ${p}: ${fmtN(data[ci]![pi]!)} vehicles — view vehicles`}
                    style={{
                      border: 'none',
                      fontFamily: 'inherit',
                      borderRadius: 8,
                      background: `linear-gradient(180deg, var(--stx-bg-ffffff99, rgba(255,255,255,.6)) 0%, rgba(255,255,255,.12) 48%, rgba(255,255,255,0) 52%), linear-gradient(135deg, rgba(${r},${g},${b},${ALERT_ALPHA[pi]! * 0.7}) 0%, rgba(${r},${g},${b},${ALERT_ALPHA[pi]! * 1.5}) 100%)`,
                      boxShadow: `inset 0 1px 0 var(--stx-ln-fffffff2, rgba(255,255,255,.95)), inset 0 -1px 0 rgba(${r},${g},${b},.18), inset 0 0 0 1px rgba(${r},${g},${b},.24), 0 2px 6px rgba(${r},${g},${b},.14)`,
                      backdropFilter: 'blur(6px)',
                      WebkitBackdropFilter: 'blur(6px)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12,
                      fontWeight: 600,
                      color: INK,
                      cursor: 'default',
                      transition: 'transform .12s ease',
                    }}
                  >
                    {fmtN(data[ci]![pi]!)}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
        <div
          style={{
            height: 38,
            flexShrink: 0,
            marginTop: 2,
            borderRadius: 8,
            background: 'var(--stx-bg-f7f8fa, #F7F8FA)',
            boxShadow: 'inset 0 0 0 1px var(--fm-line, #EEF0F2)',
            display: 'grid',
            gridTemplateColumns: grid,
            gap: 5,
            alignItems: 'center',
          }}
        >
          <span
            style={{
              paddingLeft: 10,
              fontSize: 12,
              fontWeight: 700,
              color: INK,
              whiteSpace: 'nowrap',
            }}
          >
            Total Vehicles
          </span>
          {totals.map((t, i) => (
            <span
              key={i}
              style={{ textAlign: 'center', fontSize: 14, fontWeight: 800, color: TOTAL_COLORS[i] }}
            >
              {fmtN(t)}
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}
