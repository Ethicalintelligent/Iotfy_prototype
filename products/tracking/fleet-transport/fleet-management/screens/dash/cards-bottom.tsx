// Fleet Overview Dashboard, lower cards: Maintenance Distribution, Renewal Due Summary, Top 10
// vehicles (cost, service, incidents), ranking tables (vehicles needing attention, driver
// compliance) and the affected-vehicles side panel. Markup, sizes and colours follow the design.
import { useEffect, useState, type ReactNode } from 'react';
import {
  BUCKETS,
  GRAD_BRAND,
  MAINT_MULT,
  MAINT_SAMPLE,
  MAINT_TYPES,
  RANK_KINDS,
  RANK_MULT,
  RENEWAL_SAMPLE,
  TOP_KINDS,
  TOP_MULT,
  grade,
  hash,
  type PanelAlert,
  type Period,
  type RankKind,
  type TopKind,
} from './data';
import { MEDALS } from './images';
import { Card, CardHead, FONT, INK, Ic, PeriodPicker, RoundBtn } from './parts';
import { P } from './paths';

type Pick = (label: string) => void;

/* ------------------------------------------------------------------ Maintenance Distribution */

function maintData(d: Period) {
  if (d === 'This Month') return MAINT_SAMPLE;
  const cost = MAINT_SAMPLE.cost.map(
    (c, i) => Math.round(c * MAINT_MULT[d] * (0.8 + (hash(d + i) % 40) / 100) * 100) / 100,
  );
  const tot = cost.reduce((a, b) => a + b, 0);
  const jobs = MAINT_SAMPLE.jobs.map((h, i) =>
    Math.round(h * MAINT_MULT[d] * (0.8 + (hash(d + 'j' + i) % 40) / 100)),
  );
  return {
    totalCost: Math.round(tot * 100) / 100,
    workOrders: jobs.reduce((a, b) => a + b, 0),
    jobs,
    cost,
    pct: cost.map((c) => Math.round((c / tot) * 1000) / 10),
  };
}

export function MaintenanceDistributionCard({ demo }: { demo: string }) {
  const [date, setDate] = useState<Period>('This Month');
  const d = maintData(date);
  const stat = (icon: string, label: string, value: ReactNode) => (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        flexShrink: 0,
        paddingRight: 12,
        boxShadow: 'inset -1px 0 0 var(--fm-line-2, #E3E6EA)',
      }}
    >
      <span
        style={{
          width: 30,
          height: 30,
          borderRadius: '50%',
          background: 'var(--stx-bg-e7f8ef, #E7F8EF)',
          color: 'var(--stx-fg-0e7f5e, #0E7F5E)',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <Ic d={icon} size={15} />
      </span>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span
          style={{
            fontSize: 10,
            lineHeight: '12px',
            fontWeight: 500,
            color: 'var(--fm-muted, #748093)',
          }}
        >
          {label}
        </span>
        {value}
      </div>
    </div>
  );
  return (
    <Card height="334px">
      <CardHead
        tile="linear-gradient(135deg,#F5A70A 0%,#FFD15C 100%)"
        tileRing="inset 0 0 0 1.5px #FFD978"
        icon={P.pie}
        title="Maintenance Distribution"
        subtitle={`Maintenance cost split by job type${demo}`}
        raised
        right={<PeriodPicker value={date} onChange={setDate} aria="Select date" />}
      />
      <div
        style={{
          flex: 1,
          minHeight: 0,
          boxSizing: 'border-box',
          padding: '10px 12px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div
          style={{
            height: 52,
            flexShrink: 0,
            borderRadius: 10,
            background: 'var(--fm-sub, #F9F9FB)',
            boxShadow: 'inset 0 0 0 1px var(--fm-line, #EEF0F2)',
            display: 'flex',
            alignItems: 'center',
            padding: '0 12px',
            gap: 12,
            minWidth: 0,
          }}
        >
          {stat(
            P.clock,
            'Total Cost',
            <span style={{ whiteSpace: 'nowrap' }}>
              <span style={{ fontSize: 16, lineHeight: '19px', fontWeight: 700 }}>
                ₹{d.totalCost}
              </span>
              <span style={{ fontSize: 11, fontWeight: 600, marginLeft: 3 }}>L</span>
            </span>,
          )}
          {stat(
            P.users,
            'Work Orders',
            <span style={{ fontSize: 16, lineHeight: '19px', fontWeight: 700 }}>
              {d.workOrders}
            </span>,
          )}
          <span
            style={{
              flex: 1,
              minWidth: 0,
              fontSize: 11.5,
              fontWeight: 400,
              color: 'var(--fm-muted, #748093)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            Preventive vs corrective vs breakdown spend this period.
          </span>
        </div>
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(4,minmax(0,1fr))',
            gridTemplateRows: '180px',
            gap: 14,
            justifyContent: 'center',
            alignContent: 'center',
          }}
        >
          {MAINT_TYPES.map((st, i) => (
            <div
              key={st.name}
              className="fm-h-up"
              title={`${st.name}: ₹${d.cost[i]!.toFixed(2)} L · ${d.pct[i]}% of maintenance cost`}
              style={{
                borderRadius: 12,
                background: `linear-gradient(180deg, ${st.tint} 0%, var(--stx-bg-ffffff, #FFFFFF) 100%)`,
                boxShadow: `inset 0 0 0 1px ${st.ring}, 0 6px 16px ${st.glow}`,
                padding: '8px 9px 12px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                minWidth: 0,
                transition: 'transform .15s',
              }}
            >
              <span
                style={{
                  width: 46,
                  height: 50,
                  clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)',
                  background: st.tile,
                  color: '#fff',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  textShadow: '0 1px 2px rgba(1,29,50,.35)',
                }}
              >
                <Ic d={st.d} size={22} />
              </span>
              <span
                style={{
                  marginTop: 17,
                  fontSize: 12,
                  lineHeight: '15px',
                  fontWeight: 700,
                  color: st.text,
                  whiteSpace: 'nowrap',
                }}
              >
                {st.name}
              </span>
              <span
                style={{
                  alignSelf: 'stretch',
                  margin: '11px 0 0',
                  borderTop: `1.5px dashed ${st.ring}`,
                }}
              />
              <span
                style={{
                  marginTop: 10,
                  height: 18,
                  padding: '0 10px',
                  borderRadius: 999,
                  background: st.ring,
                  color: INK,
                  fontSize: 11,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  whiteSpace: 'nowrap',
                }}
              >
                ₹{d.cost[i]!.toFixed(2)} L
              </span>
              <span
                style={{
                  marginTop: 10,
                  fontSize: 18,
                  lineHeight: '22px',
                  fontWeight: 700,
                  color: st.text,
                }}
              >
                {d.pct[i]}%
              </span>
              <div
                style={{
                  alignSelf: 'stretch',
                  marginTop: 5,
                  height: 4,
                  borderRadius: 99,
                  background: st.ring,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${Math.min(100, d.pct[i]!)}%`,
                    borderRadius: 99,
                    background: st.bar,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ Renewal Due Summary */

export function RenewalDueCard({ onPick, demo }: { onPick: Pick; demo: string }) {
  const counts = RENEWAL_SAMPLE;
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <Card height="334px">
      <CardHead
        tile="linear-gradient(135deg,#FF5A14 0%,#FF9447 100%)"
        tileRing="inset 0 0 0 1.5px #FFA36B"
        icon={P.calendar}
        title="Renewal Due Summary"
        subtitle={`Insurance, PUC, fitness, permit & RC renewals by days left${demo}`}
      />
      <div
        style={{
          flex: 1,
          minHeight: 0,
          boxSizing: 'border-box',
          padding: '10px 12px',
          display: 'grid',
          // Same tile grid as the VTS Unused Vehicle Summary: 4 columns across the card, 118px rows.
          gridTemplateColumns: 'repeat(4,minmax(0,1fr))',
          gridTemplateRows: 'repeat(2,118px)',
          gap: 16,
          alignContent: 'start',
        }}
      >
        {BUCKETS.map((b, i) => (
          <button
            type="button"
            key={b.range}
            className="fm-h-up"
            onClick={() =>
              onPick(i === 0 ? 'Document Expired' : i <= 3 ? 'Insurance Expiring' : 'PUC Expiring')
            }
            title={`Renewal ${b.range}: ${counts[i]} documents${total ? ` (${Math.round((counts[i]! / total) * 1000) / 10}%)` : ''}`}
            style={{
              border: 'none',
              cursor: 'pointer',
              fontFamily: 'inherit',
              textAlign: 'left',
              position: 'relative',
              overflow: 'hidden',
              boxSizing: 'border-box',
              borderRadius: 12,
              background: `linear-gradient(180deg, var(--stx-bg-ffffff, #FFFFFF) 0%, ${b.tint} 100%)`,
              boxShadow: `inset 0 0 0 1px ${b.ring}`,
              padding: '11px 11px 0',
              display: 'flex',
              flexDirection: 'column',
              minWidth: 0,
              transition: 'transform .15s',
            }}
          >
            <svg
              viewBox="0 0 100 30"
              preserveAspectRatio="none"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                width: '100%',
                height: 30,
                display: 'block',
              }}
            >
              <path d="M0 30 L0 24 C 30 30, 55 22, 75 12 S 100 2, 100 2 L100 30 Z" fill={b.wave} />
            </svg>
            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                minWidth: 0,
                height: 16,
              }}
            >
              <Ic d={P.calendar} size={16} color={b.text} />
              <span
                style={{
                  fontSize: 11,
                  lineHeight: '14px',
                  fontWeight: 600,
                  color: b.text,
                  whiteSpace: 'nowrap',
                }}
              >
                {b.range}
              </span>
            </div>
            <span
              style={{ position: 'relative', marginTop: 9, borderTop: `1.5px dashed ${b.ring}` }}
            />
            <span
              style={{
                position: 'relative',
                marginTop: 7,
                textAlign: 'center',
                fontSize: 24,
                lineHeight: '28px',
                fontWeight: 700,
                color: b.text,
              }}
            >
              {counts[i]}
            </span>
            <span
              style={{
                position: 'relative',
                marginTop: 2,
                textAlign: 'center',
                fontSize: 12,
                lineHeight: '15px',
                fontWeight: 500,
                color: INK,
              }}
            >
              Documents
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ Top 10 vehicles */

export interface TopVehicle {
  plate: string;
  model: string;
  type: string;
  img: string;
  cost: number;
  svc: number;
  inc: number;
}

// 5 cards per page, as the VTS Top 10 cards (117px wide, 10px apart).
const VIEW = 5;
const ARROW_X = 'calc(50% - 346.5px)';

export function TopVehiclesCard({
  kind,
  fleet,
  demo,
}: {
  kind: TopKind;
  fleet: TopVehicle[];
  demo: string;
}) {
  const [date, setDate] = useState<Period>('This Month');
  const [start, setStart] = useState(0);
  const K = TOP_KINDS[kind];
  const list = fleet
    .map((v, i) => {
      const base = v[K.key];
      const f = TOP_MULT[date] * (0.85 + (hash(date + i) % 30) / 100);
      const val =
        date === 'This Month'
          ? base
          : K.key === 'cost'
            ? Math.round(base * f * 100) / 100
            : Math.round(base * f);
      return { ...v, val };
    })
    .sort((a, b) => b.val - a.val)
    .slice(0, 10)
    .map((v, i) => ({ ...v, rank: i + 1 }));
  const n = list.length;
  const maxStart = Math.max(0, n - VIEW);
  const st = Math.min(start, maxStart);
  const pageCount = Math.max(1, Math.ceil(n / VIEW));
  const page = Math.min(pageCount - 1, Math.floor((st + VIEW - 1) / VIEW));
  const go = (s: number) => setStart(Math.max(0, Math.min(maxStart, s)));
  const pagerRing = 'inset 0 0 0 1px var(--fm-line-2, #E3E6EA)';
  const arrowRing = '0 2px 8px rgba(1,29,50,.16),inset 0 0 0 1px var(--fm-line, #EEF0F2)';
  return (
    <Card height="380px">
      <CardHead
        tile={K.tile}
        tileRing={K.tileRing}
        icon={P.trophy}
        title={K.title}
        subtitle={`${K.subtitle}${demo}`}
        raised
        right={
          <PeriodPicker
            value={date}
            onChange={(p) => {
              setDate(p);
              setStart(0);
            }}
            aria="Select date"
          />
        }
      />
      <div
        style={{
          flex: 1,
          minHeight: 0,
          boxSizing: 'border-box',
          padding: '29px 0 6px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div
          style={{
            position: 'relative',
            alignSelf: 'stretch',
            height: 239,
            flexShrink: 0,
            display: 'flex',
            justifyContent: 'center',
            gap: 10,
          }}
        >
          <div style={{ position: 'absolute', left: ARROW_X, top: '50%', marginTop: -12 }}>
            <RoundBtn
              onClick={() => go(st - VIEW)}
              disabled={st === 0}
              label="Previous vehicle"
              d={P.chevLeft}
              size={24}
              icon={11}
              radius="50%"
              ring={arrowRing}
              color="#136E8A"
            />
          </div>
          {list.slice(st, st + VIEW).map((v) => (
            <div
              key={v.plate + v.rank}
              title={`#${v.rank} ${v.plate} · ${v.model} · ${K.fmt(v.val)} ${K.unit}`}
              style={{
                position: 'relative',
                width: 117,
                height: 239,
                flexShrink: 0,
                boxSizing: 'border-box',
                borderRadius: 8,
                background:
                  v.rank === 1 ? 'var(--stx-bg-f1f6f8, #F1F6F8)' : 'var(--stx-bg-f9fbfc, #F9FBFC)',
                boxShadow: v.rank === 1 ? 'inset 0 0 0 1px #1A6680' : 'inset 0 0 0 1px #4C96A8',
                padding: '29px 11px 0',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: -12,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: 32,
                  height: 32,
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                {v.rank <= 3 ? (
                  <img
                    src={MEDALS[v.rank - 1]!.src}
                    alt={`${MEDALS[v.rank - 1]!.title} · Rank ${v.rank}`}
                    width={29}
                    height={32}
                    style={{ display: 'block', width: 29, height: 32, objectFit: 'contain' }}
                  />
                ) : (
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      background: 'var(--fm-card, #fff)',
                      boxShadow: 'inset 0 0 0 1.5px #136E8A',
                      fontSize: 11,
                      fontWeight: 700,
                      color: 'var(--stx-fg-136e8a, #136E8A)',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {v.rank}
                  </span>
                )}
              </div>
              <span
                style={{
                  whiteSpace: 'nowrap',
                  color: 'var(--stx-fg-136e8a, #136E8A)',
                  lineHeight: '25px',
                }}
              >
                <span style={{ fontSize: 21, fontWeight: 700 }}>{K.fmt(v.val)}</span>
                <span style={{ fontSize: 13, fontWeight: 600, marginLeft: 3 }}>{K.unit}</span>
              </span>
              <img
                src={v.img}
                alt={v.model}
                style={{
                  width: 77,
                  height: 60,
                  objectFit: 'contain',
                  display: 'block',
                  marginTop: 11,
                }}
              />
              <span style={{ width: 79, marginTop: 22, borderTop: '1.5px dashed #136E8A' }} />
              <span
                style={{
                  marginTop: 13,
                  fontSize: 12,
                  lineHeight: '15px',
                  fontWeight: 600,
                  letterSpacing: '.06em',
                  color: 'var(--stx-fg-136e8a, #136E8A)',
                  whiteSpace: 'nowrap',
                }}
              >
                {v.plate}
              </span>
              <span
                style={{
                  alignSelf: 'stretch',
                  marginTop: 11,
                  fontSize: 11,
                  lineHeight: '14px',
                  fontWeight: 600,
                  color: INK,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {v.model}
              </span>
              <span
                style={{
                  alignSelf: 'stretch',
                  marginTop: 5,
                  fontSize: 11,
                  lineHeight: '14px',
                  fontWeight: 400,
                  color: INK,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {v.type}
              </span>
            </div>
          ))}
          <div style={{ position: 'absolute', right: ARROW_X, top: '50%', marginTop: -12 }}>
            <RoundBtn
              onClick={() => go(st + VIEW)}
              disabled={st >= maxStart}
              label="Next vehicle"
              d={P.chevRight}
              size={24}
              icon={11}
              radius="50%"
              ring={arrowRing}
              color="#136E8A"
            />
          </div>
        </div>
        <div
          style={{
            width: 363,
            maxWidth: 'calc(100% - 24px)',
            height: 31,
            flexShrink: 0,
            boxSizing: 'border-box',
            borderRadius: 6,
            background: 'var(--fm-card, #fff)',
            boxShadow: 'inset 0 0 0 1px var(--fm-line, #EEF0F2)',
            display: 'flex',
            alignItems: 'center',
            gap: 0,
            padding: '0 8px',
          }}
        >
          <span
            style={{
              width: 91,
              flexShrink: 0,
              fontSize: 9.5,
              fontWeight: 400,
              color: 'var(--fm-soft, #5C6878)',
              whiteSpace: 'nowrap',
            }}
          >
            Showing {n ? st + 1 : 0}–{Math.min(n, st + VIEW)} of {n}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <RoundBtn
              onClick={() => go((page - 1) * VIEW)}
              disabled={page === 0}
              label="Previous page"
              d={P.chevLeft}
              size={20}
              icon={10}
              radius={6}
              ring={pagerRing}
              color={INK}
            />
            {Array.from({ length: pageCount }, (_, i) => (
              <button
                type="button"
                key={i}
                onClick={() => go(i * VIEW)}
                aria-label={`Page ${i + 1}`}
                style={{
                  width: 20,
                  height: 20,
                  border: 'none',
                  borderRadius: 6,
                  background: i === page ? '#127A4C' : 'var(--stx-bg-ffffff, #fff)',
                  boxShadow: i === page ? 'none' : pagerRing,
                  color: i === page ? '#fff' : INK,
                  fontFamily: 'inherit',
                  fontSize: 9.5,
                  fontWeight: 600,
                  padding: 0,
                  cursor: 'pointer',
                }}
              >
                {i + 1}
              </button>
            ))}
            <RoundBtn
              onClick={() => go((page + 1) * VIEW)}
              disabled={page >= pageCount - 1}
              label="Next page"
              d={P.chevRight}
              size={20}
              icon={10}
              radius={6}
              ring={pagerRing}
              color={INK}
            />
          </div>
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ Ranking table */

export interface RankRow {
  name: string;
  vid: string;
  model: string;
  days: number;
  a: number;
  b: number;
  score: number;
  photo: string;
}

const KEYS = ['rank', 'name', 'days', 'a', 'b', 'score'] as const;
const ALIGN = ['center', 'left', 'center', 'center', 'center', 'center'] as const;
const WIDTHS = ['52px', 'auto', '84px', '74px', '74px', '96px'];
const RANGES: Period[] = ['This Month', 'Last Month', 'Quarter', 'Year to Date'];

export function RankingTableCard({
  kind,
  rows,
  height,
  demo,
}: {
  kind: RankKind;
  rows: RankRow[];
  height: string;
  demo: string;
}) {
  const K = RANK_KINDS[kind];
  const isDrv = kind === 'drivers';
  const [range, setRange] = useState<Period>('This Month');
  const [hover, setHover] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [sort, setSort] = useState<{ key: (typeof KEYS)[number]; dir: 1 | -1 }>({
    key: 'rank',
    dir: 1,
  });
  const m = RANK_MULT[range];
  const ops = rows.map((o, i) =>
    range === 'This Month'
      ? { ...o }
      : {
          ...o,
          a: isDrv ? Math.round(o.a * m + (hash(range + i) % 2)) : o.a,
          b: Math.round(o.b * (isDrv ? m : 1) + (hash(range + 'b' + i) % 2)),
          score: Math.max(40, Math.min(99, o.score + (hash(range + 's' + i) % 7) - 3)),
        },
  );
  const ranked = ops
    .slice()
    .sort((a, b) => (K.asc ? a.score - b.score : b.score - a.score))
    .map((o, i) => ({ ...o, rank: i + 1 }));
  const sorted = ranked.slice().sort((a, b) => {
    const x = a[sort.key];
    const y = b[sort.key];
    return (
      (typeof x === 'string' ? x.localeCompare(String(y)) : (x as number) - (y as number)) *
      sort.dir
    );
  });
  const pick = (r: Period) => {
    setRange(r);
    setHover(null);
    setSelected(null);
  };
  const B = 'var(--fm-line-soft, #F2F4F6)';
  return (
    <Card height={height}>
      <CardHead
        tile={K.tile}
        tileRing={K.tileRing}
        icon={P.trophy}
        title={K.title}
        subtitle={`${K.subtitle}${demo}`}
        pad="0 16px"
        right={
          <PeriodPicker
            value={range}
            onChange={pick}
            width="min128"
            menuWidth={160}
            optHeight={30}
            aria="Select date range"
          />
        }
      />
      <div
        style={{
          flex: 1,
          minHeight: 0,
          boxSizing: 'border-box',
          padding: '12px 14px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex' }}>
          <div
            style={{
              display: 'flex',
              borderRadius: 8,
              boxShadow: 'inset 0 0 0 1px var(--fm-line-2, #E3E6EA)',
              background: 'var(--fm-card, #fff)',
              padding: 2,
              gap: 2,
            }}
          >
            {RANGES.map((r) => {
              const on = r === range;
              return (
                <button
                  type="button"
                  key={r}
                  onClick={() => pick(r)}
                  style={{
                    height: 30,
                    padding: '0 10px',
                    border: 'none',
                    borderRadius: 6,
                    background: on ? GRAD_BRAND : 'transparent',
                    boxShadow: on ? 'inset 0 0 0 1.5px #03AD86' : 'none',
                    color: on ? '#fff' : INK,
                    fontFamily: 'inherit',
                    fontSize: 11.5,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    transition: 'background .15s',
                  }}
                >
                  {r}
                </button>
              );
            })}
          </div>
        </div>
        <div
          className="fm-scroll"
          style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}
        >
          <table
            style={{
              width: '100%',
              tableLayout: 'fixed',
              borderCollapse: 'separate',
              borderSpacing: '0 2px',
              fontSize: 12,
            }}
          >
            <thead>
              <tr>
                {K.cols.map((label, i) => {
                  const ck = KEYS[i]!;
                  const active = sort.key === ck;
                  const last = i === K.cols.length - 1;
                  return (
                    <th
                      key={label}
                      onClick={() =>
                        setSort((p) =>
                          p.key === ck
                            ? { key: ck, dir: p.dir === 1 ? -1 : 1 }
                            : { key: ck, dir: 1 },
                        )
                      }
                      style={{
                        boxSizing: 'border-box',
                        width: WIDTHS[i],
                        height: 44,
                        padding: '0 6px',
                        textAlign: ALIGN[i],
                        fontSize: 12,
                        lineHeight: '14px',
                        fontWeight: 600,
                        color: INK,
                        background: 'var(--stx-bg-bce6d5, #BCE6D5)',
                        backdropFilter: 'blur(12px) saturate(150%)',
                        WebkitBackdropFilter: 'blur(12px) saturate(150%)',
                        boxShadow:
                          'inset 0 1px 0 var(--stx-ln-92dbcb, #92DBCB),inset 0 -1px 0 var(--stx-ln-92dbcb, #92DBCB)' +
                          (i === 0 ? ',inset 1px 0 0 var(--stx-ln-92dbcb, #92DBCB)' : '') +
                          (last ? ',inset -1px 0 0 var(--stx-ln-92dbcb, #92DBCB)' : ''),
                        borderRadius: i === 0 ? '8px 0 0 8px' : last ? '0 8px 8px 0' : 0,
                        whiteSpace: 'normal',
                        position: 'sticky',
                        top: 0,
                        zIndex: 3,
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        {label}
                        <span
                          style={{
                            display: 'inline-flex',
                            flexShrink: 0,
                            color: active ? 'var(--stx-fg-005965, #005965)' : '#5FB79C',
                            transform: active && sort.dir === -1 ? 'rotate(180deg)' : 'none',
                          }}
                        >
                          <Ic d={P.chevDown} size={12} stroke={2.5} />
                        </span>
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {sorted.map((o) => {
                const sel = selected === o.rank;
                const hov = hover === o.rank;
                const ring = sel ? 'var(--fm-row-sel-ring, #92DBCB)' : B;
                const [label, scoreColor, labelBg] = grade(o.score);
                const md = isDrv ? MEDALS[o.rank - 1] : undefined;
                const c3Warn = isDrv ? o.days <= 30 : o.days >= 4;
                const bg = sel
                  ? 'var(--fm-row-sel-bg, #E7F8EF)'
                  : hov
                    ? 'var(--fm-sub, #F9F9FB)'
                    : 'var(--fm-card, #fff)';
                const shMid = `inset 0 1px 0 ${ring}, inset 0 -1px 0 ${ring}`;
                return (
                  <tr
                    key={o.vid + o.name}
                    onMouseEnter={() => setHover(o.rank)}
                    onMouseLeave={() => setHover(null)}
                    onClick={() => setSelected((p) => (p === o.rank ? null : o.rank))}
                    style={{ cursor: 'pointer' }}
                  >
                    <td
                      style={{
                        height: 56,
                        padding: '0 4px',
                        background: bg,
                        borderRadius: '8px 0 0 8px',
                        boxShadow: `${shMid}, inset 1px 0 0 ${ring}`,
                        textAlign: 'center',
                      }}
                    >
                      {md ? (
                        <img
                          src={md.src}
                          alt={`${md.title} · Rank ${o.rank}`}
                          title={`${md.title} · Rank ${o.rank}`}
                          width={27}
                          height={30}
                          style={{
                            display: 'inline-block',
                            width: 27,
                            height: 30,
                            verticalAlign: 'middle',
                            objectFit: 'contain',
                          }}
                        />
                      ) : (
                        <span
                          style={{
                            display: 'inline-grid',
                            placeItems: 'center',
                            width: 26,
                            height: 26,
                            borderRadius: '50%',
                            boxShadow: 'inset 0 0 0 1.5px #009863',
                            fontSize: 11.5,
                            fontWeight: 700,
                            color: 'var(--stx-fg-009863, #009863)',
                            verticalAlign: 'middle',
                          }}
                        >
                          {o.rank}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '0 6px', background: bg, boxShadow: shMid }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        <img
                          src={o.photo}
                          alt={o.name}
                          width={28}
                          height={28}
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: isDrv ? '50%' : 6,
                            flexShrink: 0,
                            objectFit: isDrv ? 'cover' : 'contain',
                            display: 'block',
                            boxShadow: '0 0 0 1px var(--fm-line, #EEF0F2)',
                            background: 'var(--fm-sub, #F9F9FB)',
                          }}
                        />
                        <div
                          style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}
                        >
                          <span
                            style={{
                              fontSize: 12,
                              lineHeight: '15px',
                              fontWeight: 500,
                              color: INK,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {o.name}
                          </span>
                          <span
                            style={{
                              fontSize: 10.5,
                              lineHeight: '13px',
                              fontWeight: 600,
                              color: 'var(--fm-soft, #5C6878)',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {o.vid}
                          </span>
                          <span
                            style={{
                              fontSize: 10,
                              lineHeight: '13px',
                              fontWeight: 400,
                              color: 'var(--fm-muted, #748093)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {o.model}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td
                      style={{
                        padding: '0 4px',
                        background: bg,
                        boxShadow: shMid,
                        textAlign: 'center',
                        fontSize: 12.5,
                        whiteSpace: 'nowrap',
                        color: c3Warn ? 'var(--stx-fg-ff4d4f, #FF4D4F)' : INK,
                        fontWeight: isDrv ? 400 : 700,
                      }}
                    >
                      {isDrv ? `${o.days} days` : o.days}
                    </td>
                    <td
                      style={{
                        padding: '0 4px',
                        background: bg,
                        boxShadow: shMid,
                        textAlign: 'center',
                        fontSize: 13,
                        fontWeight: 700,
                        color: o.a ? 'var(--stx-fg-ff4d4f, #FF4D4F)' : 'var(--fm-muted, #748093)',
                      }}
                    >
                      {o.a}
                    </td>
                    <td
                      style={{
                        padding: '0 4px',
                        background: bg,
                        boxShadow: shMid,
                        textAlign: 'center',
                        fontSize: 13,
                        fontWeight: 700,
                        color: o.b ? 'var(--stx-fg-ff4d4f, #FF4D4F)' : 'var(--fm-muted, #748093)',
                      }}
                    >
                      {o.b}
                    </td>
                    <td
                      style={{
                        padding: '0 4px',
                        background: bg,
                        borderRadius: '0 8px 8px 0',
                        boxShadow: `${shMid}, inset -1px 0 0 ${ring}`,
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 3,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 14,
                            lineHeight: '16px',
                            fontWeight: 600,
                            color: scoreColor,
                          }}
                        >
                          {o.score}%
                        </span>
                        <span
                          style={{
                            height: 16,
                            padding: '0 7px',
                            borderRadius: 6,
                            background: labelBg,
                            color: scoreColor,
                            fontSize: 10,
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {label}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ Affected-vehicles panel */

export function VehiclesPanel({
  alert,
  onClose,
  onViewAll,
}: {
  alert: PanelAlert;
  onClose: () => void;
  onViewAll: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  const cols = '1.3fr 1fr .8fr';
  return (
    <>
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 60,
          background: 'rgba(1,29,50,.4)',
          backdropFilter: 'blur(2px)',
          WebkitBackdropFilter: 'blur(2px)',
        }}
      />
      <aside
        className="fm-panel"
        aria-label={`${alert.name} vehicles`}
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: 380,
          maxWidth: '100%',
          zIndex: 61,
          background: 'var(--fm-card, #fff)',
          boxShadow: '-12px 0 32px rgba(1,29,50,.2)',
          display: 'flex',
          flexDirection: 'column',
          fontFamily: FONT,
          color: INK,
        }}
      >
        <div
          style={{
            height: 62,
            flexShrink: 0,
            boxSizing: 'border-box',
            padding: '0 12px 0 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 11,
            boxShadow: 'inset 0 -1px 0 var(--fm-line, #EEF0F2)',
          }}
        >
          <span
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              background: alert.tile,
              boxShadow: alert.tileRing,
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
              textShadow: '0 1px 2px rgba(1,29,50,.35)',
            }}
          >
            <Ic d={alert.iconD} size={15} />
          </span>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <span
              style={{
                fontSize: 14,
                lineHeight: '17px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {alert.name} – {alert.n}
            </span>
            <span
              style={{
                fontSize: 12,
                lineHeight: '15px',
                color: 'var(--fm-faint, #94A0AF)',
                whiteSpace: 'nowrap',
              }}
            >
              {alert.group} · {alert.sevLabel} · Demo data
            </span>
          </div>
          <button
            type="button"
            className="fm-h-btn"
            onClick={onClose}
            aria-label="Close"
            style={{
              width: 31,
              height: 31,
              border: 'none',
              borderRadius: 8,
              background: 'var(--fm-card, #fff)',
              boxShadow: 'inset 0 0 0 1px var(--fm-line-2, #E3E6EA)',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              color: INK,
            }}
          >
            <Ic d={P.close} size={14} />
          </button>
        </div>
        <div style={{ padding: '10px 12px 0' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: cols,
              gap: 8,
              alignItems: 'center',
              height: 40,
              padding: '0 10px',
              borderRadius: 8,
              background: 'var(--stx-bg-bce6d5, #BCE6D5)',
              boxShadow: 'inset 0 0 0 1px var(--stx-ln-92dbcb, #92DBCB)',
              fontSize: 12,
              fontWeight: 600,
              color: INK,
            }}
          >
            <span>Vehicle</span>
            <span>{alert.dateLabel}</span>
            <span style={{ textAlign: 'right' }}>{alert.daysLabel}</span>
          </div>
        </div>
        <div
          className="fm-scroll"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            padding: '4px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          {alert.rows.map((r, i) => (
            <div
              key={i}
              className="fm-h-row"
              style={{
                display: 'grid',
                gridTemplateColumns: cols,
                gap: 8,
                alignItems: 'center',
                minHeight: 52,
                padding: '0 10px',
                borderRadius: 8,
                boxShadow: 'inset 0 0 0 1px var(--fm-line-soft, #F2F4F6)',
                background: 'var(--fm-card, #fff)',
              }}
            >
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    letterSpacing: '.04em',
                    color: 'var(--stx-fg-136e8a, #136E8A)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {r.veh}
                </span>
                <span
                  style={{
                    fontSize: 10.5,
                    color: 'var(--fm-muted, #748093)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {r.detail}
                </span>
              </span>
              <span style={{ fontSize: 12, fontWeight: 500 }}>{r.date}</span>
              <span
                style={{
                  justifySelf: 'end',
                  height: 20,
                  padding: '0 8px',
                  borderRadius: 6,
                  background: alert.tint,
                  color: alert.color,
                  fontSize: 11,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  whiteSpace: 'nowrap',
                }}
              >
                {r.days}
              </span>
            </div>
          ))}
        </div>
        <div style={{ padding: '12px 16px', boxShadow: 'inset 0 1px 0 var(--fm-line, #EEF0F2)' }}>
          <button
            type="button"
            onClick={onViewAll}
            style={{
              width: '100%',
              height: 38,
              border: 'none',
              borderRadius: 8,
              background: GRAD_BRAND,
              boxShadow: 'inset 0 0 0 1.5px #03AD86',
              color: '#fff',
              fontFamily: 'inherit',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            View all in Alerts &amp; Notifications
          </button>
        </div>
      </aside>
    </>
  );
}
