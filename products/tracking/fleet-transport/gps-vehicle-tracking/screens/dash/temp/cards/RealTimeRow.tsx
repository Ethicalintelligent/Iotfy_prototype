// Temperature tab, second row (11 Dec 2026, the developer's request with screenshots of the Fuel tab's
// "Real-Time Fuel Status | Fuel Theft, Idle & Drain | Fuel Alerts" row): the same three cards for
// temperature, built from the Fuel tab's own parts and stylesheet (`[data-dft]` classes in
// ../../fuel.css: .c / .ch / .lvtg / .lvm / .lvpin / .lvpc / .lvt / .pz / .lzt / .fal …).
// - Real-Time Temperature Status: map (pins in the vehicle's temperature state, a pin opens its
//   temperature card) | list (the standalone temperature design's "Temp Live Table Card": vehicle,
//   operator with tag ID, temperature, status, min / max today, last updated; 11 Dec 2026: Humidity and
//   Alerts columns removed at the developer's request).
// - Temperature Excursions: donut of the hours above range, below range and with the
//   cooling off, for the chosen period. The "Humidity out of range" and "Total time at risk" tiles
//   under it were removed on 14 Dec 2026 (the developer's request).
// - Temperature Alerts: today's temperature and humidity alerts, newest first.
// All figures are the shared demo temperature data (shared/temp.ts), labelled "Demo data" in the tab row.
import { useMemo, useState, type ReactNode } from 'react';
import { fmtNum } from '@iotify/ui';
import type { TempData } from '../data';
import { Ic as TIc, useLang } from '../kit';
import { register, tt } from '../locales';
import { rtRow } from '../locales/rtRow';
import { CTip, Dd, Donut, VCard, Ic, type DSeg, type TipAt } from '../../fuel/parts';
import { GRAD, gr } from '../../fuel/model';
import { TempLiveMap, type TempPin } from '../TempLiveMap';
import {
  ALERT_META,
  CAUTION_MARGIN,
  fmtT,
  type TempAlert,
  type TempAlertType,
  type TempRec,
  type TempRecord,
} from '../../../shared/temp';
import { locTime } from '../../fuel/locales';
import '../../fuel.css';
import './RealTimeRow.css';

register('rtRow', rtRow);

const T = (k: string, o?: Record<string, unknown>) => tt('rtRow.' + k, o as never);
const THERMO = '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>';
const USER = '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>';
const TAG = '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15h4M7 11h10"/>';
const TRUCK = '<path d="M1 3h15v13H1z"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>';
const BOX = '<path d="M21 8 12 3 3 8v8l9 5 9-5V8z"/><path d="M3 8l9 5 9-5M12 13v8"/>';
const CLOCK = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
const CAL = '<path d="M8 2v4M16 2v4M3 10h18"/><rect width="18" height="18" x="3" y="4" rx="2"/>';

/** One line of a cell tooltip: icon, grey label, white value (temperatures kept left-to-right). */
type TipLine = { i: string; l: string; v: string; c?: string; ltr?: boolean };
/** The list view's cell tooltip (Fuel tab's dark chart tooltip): a header line, then the cell's details. */
function CellTip({ head, lines }: { head: TipLine; lines: TipLine[] }) {
  const row = (x: TipLine, big = false) => (
    <>
      <span style={{ color: big ? '#7FE0C4' : '#9FB0C2', display: 'inline-flex' }}>
        <TIc d={x.i} s={big ? 14 : 12} />
      </span>
      <span style={{ flex: 1, fontWeight: 600, color: '#C9D4E0' }}>{x.l}</span>
      <b dir={x.ltr ? 'ltr' : undefined} style={{ fontSize: big ? 12.5 : 11.5, fontWeight: 700, color: x.c ?? '#fff' }}>
        {x.v}
      </b>
    </>
  );
  return (
    <>
      <div className="ct1" style={{ alignItems: 'center', ...(lines.length ? {} : { paddingBottom: 0, marginBottom: 0, boxShadow: 'none' }) }}>
        {row(head, true)}
      </div>
      {lines.length > 0 && (
        <div className="ct2">
          {lines.map((x) => (
            <div key={x.l} style={{ display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
              {row(x)}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/** Status colours of the temperature design's live table: [label key, fg, bg]. */
const ST: Record<string, [string, string, string]> = {
  ok: ['ok', '#009863', '#E7F8EF'],
  high: ['high', '#F90507', '#FFEFEF'],
  low: ['low', '#0363FF', '#EBF2FF'],
  off: ['off', '#748093', '#F2F4F6'],
  none: ['none', '#8A94A6', '#F2F4F6'],
};
/** State colours readable on the dark tooltip. */
const TIP_C: Record<string, string> = { ok: '#7FE0C4', high: '#FF8A8C', low: '#8DB6FF', off: '#C9D4E0', none: '#C9D4E0' };
const stLabel = (k: string) => tt('common.state.' + (ST[k]?.[0] ?? 'off'));
const ampm = (t: string | null) => (t ? locTime(ampm12(t)) : '—');
const ampm12 = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  if (h == null || Number.isNaN(h)) return t;
  return String(h % 12 || 12).padStart(2, '0') + ':' + String(m || 0).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM');
};
/** The day (0 = today) and time of the vehicle's last reading, looking back up to 30 days. */
function lastReading(data: TempData, id: string, t: TempRecord): { n: number | null; at: string | null } {
  for (let n = 0; n < 30; n++) {
    const d = n === 0 ? t : data.temp.get(id, n);
    if (d.hasSensor && d.stats.readings > 0 && d.lastAt) return { n, at: d.lastAt };
  }
  return { n: null, at: null };
}
const dayLabel = (n: number) => (n === 0 ? T('live.today') : n === 1 ? T('live.yesterday') : '');

/* ------------------------------------------------------------------ Real-Time Temperature Status */

interface LiveRow {
  id: string;
  plate: string;
  name: string;
  driver: string | null;
  vtype: string;
  t: TempRec;
  /** Needs attention: out of range, cooling off, humidity out of range or sensor offline. */
  att: boolean;
}

export function RealTimeTemp({ data }: { data: TempData }) {
  useLang();
  const [view, setView] = useState<'map' | 'list'>('map');
  const [sel, setSel] = useState<string | null>(null);
  const rows: LiveRow[] = useMemo(
    () =>
      data.temp.inputs.map((v) => {
        const t = data.temp.get(v.id, 0);
        const f = data.byId.get(v.id);
        const drv = f?.driver && f.driver.toLowerCase() !== tt('common.notAssigned').toLowerCase() && f.driver.toLowerCase() !== 'not assigned' ? f.driver : null;
        const att =
          t.hasSensor &&
          (t.state === 'high' || t.state === 'low' || t.state === 'off' || t.reeferNow === 0 || (t.hState !== 'ok' && t.hState !== 'off'));
        return { id: v.id, plate: v.plate, name: f?.name || '', driver: drv, vtype: f?.vtype || '', t, att };
      }),
    [data],
  );
  const sensed = rows.filter((r) => r.t.hasSensor);
  const need = sensed.filter((r) => r.att).length;
  const isMap = view === 'map';
  const cnt: Record<string, number> = {};
  rows.forEach((r) => {
    cnt[r.t.state] = (cnt[r.t.state] || 0) + 1;
  });

  const pins: TempPin[] = rows.flatMap((r) => {
    const at = data.positions.get(r.id);
    if (!at) return [];
    const st = stLabel(r.t.state);
    // 11 Dec 2026 (the developer's request): the hover label also shows today's lowest and highest reading
    // each value isolated (U+2066 … U+2069) so Arabic keeps "+5.0°C" whole and in place
    const iso = (x: string) => String.fromCharCode(0x2066) + x + String.fromCharCode(0x2069);
    const mm = r.t.hasSensor && r.t.stats.min != null && r.t.stats.max != null ? ' · ' + T('live.minMax', { min: iso(fmtT(r.t.stats.min)), max: iso(fmtT(r.t.stats.max)) }) : '';
    const label = (r.t.hasSensor && r.t.state !== 'off' && !r.t.noData ? `${iso(r.plate)} · ${iso(r.t.text)}` : `${iso(r.plate)} · ${st}`) + mm;
    return [{ plate: r.plate, at, alert: r.att, color: gr(ST[r.t.state]![1], 135), label, aria: `${r.plate}: ${st}` }];
  });

  const pinCard = (plate: string, close: () => void): ReactNode => {
    const r = rows.find((q) => q.plate === plate);
    if (!r) return null;
    const t = r.t;
    const [, fg, bg] = ST[t.state]!;
    const lr = t.hasSensor ? lastReading(data, r.id, t) : { n: null, at: null };
    const upd = lr.n == null ? T('live.never') : `${dayLabel(lr.n)} ${ampm(lr.at)}`.trim();
    const has = t.hasSensor && t.t1 != null && !t.noData && t.state !== 'off';
    // Bar: the allowed range sits in the middle third of the scale.
    let pos = 0;
    let lo = 0;
    let hi = 0;
    if (t.hasSensor) {
      const span = t.profile.max - t.profile.min || 1;
      const s0 = t.profile.min - span;
      const s1 = t.profile.max + span;
      lo = ((t.profile.min - s0) / (s1 - s0)) * 100;
      hi = ((t.profile.max - s0) / (s1 - s0)) * 100;
      if (has) pos = Math.max(0, Math.min(100, ((t.t1! - s0) / (s1 - s0)) * 100));
    }
    return (
      <div className="lvpc" data-lvpc={r.plate}>
        <div className="lvph">
          <span className="lvpt">
            <b>{r.plate}</b>
            <em>
              {r.name} · {T('live.updated', { t: upd })}
            </em>
          </span>
          <span className="lvs" style={{ background: bg, color: fg }}>
            <i style={{ background: fg }} />
            {stLabel(t.state)}
          </span>
          <button type="button" title={T('live.close')} aria-label={T('live.close')} onClick={close}>
            <Ic k="x" s={13} />
          </button>
        </div>
        <div className="lvpl">
          <span>{T('live.cargoTemp')}</span>
          {has ? (
            <b style={{ color: fg }}>{fmtT(t.t1)}</b>
          ) : (
            <b className="mu" style={{ fontSize: 13 }}>
              {t.hasSensor ? (t.state === 'off' ? stLabel('off') : T('live.noReading')) : stLabel('none')}
            </b>
          )}
        </div>
        {has && (
          <div className="lvpb" dir="ltr">
            <i style={{ position: 'absolute', insetInlineStart: `${lo}%`, width: `${hi - lo}%`, background: '#BDE4D6' }} />
            <s style={{ insetInlineStart: `${pos}%`, width: 3, background: fg }} />
          </div>
        )}
        {t.hasSensor && (
          <div className="lvpg">
            <span>{T('live.profile')}</span>
            <b>{tt('common.profile.' + t.profile.name, { defaultValue: t.profile.name })}</b>
            <span>{T('live.allowed')}</span>
            <b>
              {fmtT(t.profile.min)} … {fmtT(t.profile.max)}
            </b>
            <span>{T('live.minToday')}</span>
            <b style={t.stats.min != null && t.stats.min < t.profile.min ? { color: '#2B4FA8' } : undefined}>{t.stats.min == null ? '—' : fmtT(t.stats.min)}</b>
            <span>{T('live.maxToday')}</span>
            <b style={t.stats.max != null && t.stats.max > t.profile.max ? { color: '#B4232A' } : undefined}>{t.stats.max == null ? '—' : fmtT(t.stats.max)}</b>
            <span>{T('live.humidity')}</span>
            <b>{t.humNow == null || t.state === 'off' ? '—' : `${t.humNow}% · ${tt('common.hum.' + t.hState)}`}</b>
            <span>{T('live.cooling')}</span>
            <b>{t.reeferNow == null ? '—' : t.reeferNow === 0 ? T('live.coolingOff') : T('live.coolingOn')}</b>
          </div>
        )}
      </div>
    );
  };

  const toggle = (
    <div className="lvtg" role="group" aria-label={T('live.mapOrList')}>
      <button type="button" aria-pressed={isMap} title={T('live.mapView')} aria-label={T('live.mapView')} onClick={() => setView('map')}>
        <Ic k="map" s={14} style={{ display: 'block' }} />
      </button>
      <button type="button" aria-pressed={!isMap} title={T('live.listView')} aria-label={T('live.listView')} onClick={() => setView('list')}>
        <Ic k="rows" s={14} style={{ display: 'block' }} />
      </button>
    </div>
  );

  return (
    <VCard
      icon={<TIc d={THERMO} s={15} />}
      g="green"
      title={T('live.title')}
      sub={`${isMap ? T('live.subMap') : T('live.subList')} · ${T(need === 1 ? 'live.needOne' : 'live.needMany', { n: need })}`}
      right={toggle}
    >
      {isMap ? (
        <div className="lvmw">
          <TempLiveMap
            pins={pins}
            card={pinCard}
            hover={(plate) => {
              const r = rows.find((q) => q.plate === plate);
              if (!r) return null;
              if (!r.t.hasSensor) return <CellTip head={{ i: TRUCK, l: r.plate, v: '' }} lines={[{ i: THERMO, l: T('live.tip.status'), v: stLabel('none'), c: TIP_C.none }]} />;
              const fx = rowFacts(data, r);
              return <CellTip head={fx.all.head} lines={fx.all.lines} />;
            }}
          />
          <div className="lvlg">
            {(['ok', 'high', 'low', 'off', 'none'] as const)
              .filter((k) => cnt[k])
              .map((k) => (
                <span key={k}>
                  <i style={{ background: gr(ST[k]![1], 135) }} />
                  {stLabel(k)} <b>{cnt[k]}</b>
                </span>
              ))}
          </div>
        </div>
      ) : (
        <LiveTable data={data} rows={sensed} sel={sel} setSel={setSel} />
      )}
    </VCard>
  );
}

/** One live row's values as tooltip lines: per list cell, and all of them for the map pin's hover. */
function rowFacts(data: TempData, r: LiveRow) {
  const t = r.t as TempRecord;
  const p = t.profile;
  const offline = t.state === 'off';
  const st = t.stats;
  const lr = lastReading(data, r.id, t);
  const tag = data.tagOf(r.id);
  const tc = TIP_C[t.state] ?? '#fff';
  const now = offline ? (t.lastT1 != null ? fmtT(t.lastT1) : '—') : t.noData ? '—' : fmtT(t.t1);
  const mm = (v: number | null, low: boolean): TipLine => ({
    i: THERMO,
    l: T(low ? 'live.minToday' : 'live.maxToday'),
    v: v == null ? '—' : fmtT(v),
    c: v == null ? '#C9D4E0' : low ? (v < p.min ? TIP_C.low : '#fff') : v > p.max ? TIP_C.high : '#fff',
    ltr: v != null,
  });
  const cargo: TipLine = { i: BOX, l: T('live.profile'), v: tt('common.profile.' + p.name, { defaultValue: p.name }) };
  const vtype: TipLine[] = r.vtype ? [{ i: TRUCK, l: T('live.tip.vehicleType'), v: r.vtype }] : [];
  const operator: TipLine = { i: USER, l: T('live.col.operator'), v: r.driver || T('live.notAssigned'), c: r.driver ? '#fff' : '#C9D4E0' };
  const tagLine: TipLine[] = r.driver ? [{ i: TAG, l: T('live.tip.tagId'), v: tag || '—' }] : [];
  const temp: TipLine = { i: THERMO, l: T('live.cargoTemp'), v: now, c: offline ? '#C9D4E0' : tc, ltr: true };
  const status: TipLine = { i: THERMO, l: T('live.tip.status'), v: stLabel(t.state), c: tc };
  const time = lr.n == null ? T('live.never') : ampm(lr.at);
  const day = lr.n == null ? '' : dayLabel(lr.n);
  const updated: TipLine = { i: CLOCK, l: T('live.col.updated'), v: time };
  const dayLine: TipLine[] = day ? [{ i: CAL, l: T('live.tip.day'), v: day }] : [];
  return {
    now,
    vehicle: { head: { i: TRUCK, l: r.plate, v: '' } as TipLine, lines: [cargo, ...vtype] },
    operator: { head: operator, lines: tagLine },
    temp: { head: temp },
    status: { head: status },
    min: { head: mm(st.min, true) },
    max: { head: mm(st.max, false) },
    updated: { head: updated, lines: dayLine },
    /** Everything the list row shows, for the map pin's hover. */
    all: {
      head: { i: TRUCK, l: r.plate, v: '' } as TipLine,
      lines: [cargo, ...vtype, operator, ...tagLine, temp, status, mm(st.min, true), mm(st.max, false), { ...updated, v: [day, time].filter(Boolean).join(' ') }],
    },
  };
}

/** The temperature design's live table ("Temp Live Table Card"), same columns, widths and colours. */
function LiveTable({
  data,
  rows,
  sel,
  setSel,
}: {
  data: TempData;
  rows: LiveRow[];
  sel: string | null;
  setSel: (f: (s: string | null) => string | null) => void;
}) {
  const cols: [string, string, 'left' | 'center' | 'right'][] = [
    ['vehicle', '96px', 'left'],
    ['operator', 'auto', 'left'],
    ['temperature', '62px', 'left'],
    ['status', '98px', 'left'],
    ['min', '62px', 'left'],
    ['max', '58px', 'left'],
    ['updated', '64px', 'right'],
  ];
  // 15 Dec 2026 (Azeem's request): no tooltip for the whole row; hovering a cell shows only that
  // cell's details in the dark tooltip, with icons.
  const [tip, setTip] = useState<TipAt>(null);
  const hov = (head: TipLine, lines: TipLine[] = []) => ({
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => setTip({ el: e.currentTarget, html: <CellTip head={head} lines={lines} /> }),
    onMouseLeave: () => setTip(null),
  });
  return (
    <div className="lvw" onScroll={() => setTip(null)}>
      <CTip at={tip} />
      <div onScroll={() => setTip(null)}>
        <table className="lvt dtt-lvt">
          <colgroup>
            {cols.map(([k, w]) => (
              <col key={k} style={w === 'auto' ? undefined : { width: w }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {/* Column headings centred (14 Dec 2026, the developer's request). */}
              {cols.map(([k]) => (
                <th key={k} style={{ textAlign: 'center', padding: '0 5px' }}>
                  {T('live.col.' + k)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((r) => {
                const t = r.t as TempRecord;
                const p = t.profile;
                const on = sel === r.plate;
                const [, fg, pbg] = ST[t.state] ?? ST.off!;
                const offline = t.state === 'off';
                const st = t.stats;
                const lr = lastReading(data, r.id, t);
                const tag = data.tagOf(r.id);
                const td = (extra: React.CSSProperties = {}): React.CSSProperties => ({ padding: '0 8px', ...extra });
                // 15 Dec 2026 (Azeem): a cell's tooltip shows only that cell's own value (what "…" hides).
                const fx = rowFacts(data, r);
                const now = fx.now;
                const tipVehicle = hov(fx.vehicle.head, fx.vehicle.lines);
                const tipOperator = hov(fx.operator.head, fx.operator.lines);
                const tipTemp = hov(fx.temp.head);
                const tipStatus = hov(fx.status.head);
                const tipMin = hov(fx.min.head);
                const tipMax = hov(fx.max.head);
                const tipUpd = hov(fx.updated.head, fx.updated.lines);
                return (
                  <tr key={r.id} className={on ? 'on' : undefined} onClick={() => setSel((s) => (s === r.plate ? null : r.plate))} style={{ cursor: 'pointer' }}>
                    <td style={{ padding: '0 8px' }} {...tipVehicle}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
                        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--stx-fg-0b1b2b, #0B1B2B)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.plate}</span>
                        <span style={{ fontSize: 9.5, color: 'var(--stx-fg-748093, #748093)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {tt('common.profile.' + p.name, { defaultValue: p.name })}
                          {r.vtype ? ' · ' + r.vtype : ''}
                        </span>
                      </div>
                    </td>
                    <td style={td({ whiteSpace: 'nowrap', overflow: 'hidden' })} {...tipOperator}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
                        <span style={{ fontSize: 11, fontWeight: 500, color: r.driver ? 'var(--stx-fg-0b1b2b, #0B1B2B)' : 'var(--stx-fg-94a0af, #94A0AF)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {r.driver || T('live.notAssigned')}
                        </span>
                        {r.driver && (
                          <span style={{ fontSize: 9.5, color: 'var(--stx-fg-748093, #748093)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {T('live.tagId', { id: tag || '—' })}
                          </span>
                        )}
                      </div>
                    </td>
                    {/* Current temperature only (15 Dec 2026, Azeem: no allowed-range line under it; it is in the tooltip). */}
                    <td style={td({ padding: '0 4px', whiteSpace: 'nowrap', overflow: 'hidden' })} {...tipTemp}>
                      <span dir="ltr" style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: offline ? '#748093' : fg, textAlign: 'start' }}>
                        {now}
                      </span>
                    </td>
                    <td style={td({ padding: '0 4px', textOverflow: 'clip' })} {...tipStatus}>
                      <span style={{ height: 20, padding: '0 8px', borderRadius: 999, background: pbg, color: fg, fontSize: 10, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: fg }} />
                        {stLabel(t.state)}
                      </span>
                    </td>
                    <td
                      dir="ltr"
                      {...tipMin}
                      style={{ padding: '0 4px', whiteSpace: 'nowrap', fontSize: 11, fontWeight: 600, textAlign: 'start', color: st.min == null ? 'var(--stx-fg-94a0af, #94A0AF)' : st.min < p.min ? '#0363FF' : 'var(--stx-fg-0b1b2b, #0B1B2B)' }}
                    >
                      {st.min == null ? '—' : fmtT(st.min)}
                    </td>
                    <td
                      dir="ltr"
                      {...tipMax}
                      style={{ padding: '0 2px', whiteSpace: 'nowrap', fontSize: 11, fontWeight: 600, textAlign: 'start', color: st.max == null ? 'var(--stx-fg-94a0af, #94A0AF)' : st.max > p.max ? '#F90507' : 'var(--stx-fg-0b1b2b, #0B1B2B)' }}
                    >
                      {st.max == null ? '—' : fmtT(st.max)}
                    </td>
                    <td style={{ padding: '0 8px', textAlign: 'end', whiteSpace: 'nowrap' }} {...tipUpd}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'flex-end' }}>
                        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--stx-fg-0b1b2b, #0B1B2B)' }}>{lr.n == null ? '—' : ampm(lr.at)}</span>
                        <span style={{ fontSize: 9.5, color: 'var(--stx-fg-748093, #748093)' }}>{lr.n == null ? T('live.never') : dayLabel(lr.n)}</span>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} style={{ padding: 12, color: 'var(--stx-fg-748093, #748093)' }}>
                  {T('live.none')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Temperature Excursions & Cooling Off */

type Period = 'today' | 'yesterday' | 'last7' | 'last30';
const DAYS: Record<Period, number[]> = {
  today: [0],
  yesterday: [1],
  last7: [0, 1, 2, 3, 4, 5, 6],
  last30: Array.from({ length: 30 }, (_, i) => i),
};
const r1 = (v: number) => Math.round(v * 10) / 10;

export function TempExcursions({ data }: { data: TempData }) {
  useLang();
  const [per, setPer] = useState<Period>('today');
  const f = useMemo(() => {
    const m = { high: 0, low: 0, cool: 0, caution: 0 };
    const vs = { high: new Set<string>(), low: new Set<string>(), cool: new Set<string>(), caution: new Set<string>() };
    for (const v of data.temp.inputs)
      for (const d of DAYS[per]) {
        const t = data.temp.get(v.id, d);
        if (!t.hasSensor) continue;
        t.exc.forEach((x) => {
          const k = x.type === 'high' ? 'high' : 'low';
          m[k] += x.min;
          vs[k].add(v.id);
        });
        t.reeferOff.forEach((x) => {
          m.cool += x.min;
          vs.cool.add(v.id);
        });
        t.caution.forEach((x) => {
          m.caution += x.min;
          vs.caution.add(v.id);
        });
      }
    return { h: { high: r1(m.high / 60), low: r1(m.low / 60), cool: r1(m.cool / 60) }, caution: r1(m.caution / 60), vs };
  }, [data, per]);
  const tot = r1(f.h.high + f.h.low + f.h.cool);
  const pct = (v: number) => (tot ? Math.round((v / tot) * 100) : 0);
  const KEYS: ['high' | 'low' | 'cool', string, string, string][] = [
    ['high', '#F90507', 'red', '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/><path d="M19 10V4M16 7l3-3 3 3"/>'],
    ['low', '#0363FF', 'blue', '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/><path d="M19 4v6M16 7l3 3 3-3"/>'],
    ['cool', '#7C4DFF', 'violet', '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>'],
  ];
  const segs: DSeg[] = KEYS.map(([k, c]) => ({
    k,
    l: T('exc.' + k),
    v: f.h[k],
    c,
    t: T('exc.tip', { l: T('exc.' + k), h: fmtNum(f.h[k]), p: pct(f.h[k]) }),
  }));
  const vsTxt = (n: number) => (n === 1 ? T('exc.vehicle') : T('exc.vehicles', { n }));
  const opts: [string, string][] = (['today', 'yesterday', 'last7', 'last30'] as const).map((p) => [p, tt('common.period.' + p)]);
  return (
    <VCard
      icon={<TIc d={ALERT_META['High Temperature'].icon} s={15} />}
      g="red"
      title={T('exc.title')}
      sub={`${T('exc.sub')} · ${tt('common.period.' + per)}`}
      right={<Dd id="temp-exc" cur={per} opts={opts} label={tt('common.period.' + per)} onPick={(v) => setPer(v as Period)} />}
    >
      <div className="pz">
        <div className="pzc">
          {/* 15 Dec 2026 (the developer's request): the donut also shows when nothing was out of range (empty ring, 0) */}
          <Donut segs={segs} big={fmtNum(tot)} small={T('exc.hoursAtRisk')} px={172} lab />
        </div>
        <div className="lzk">
          {KEYS.map(([k, , g, icon]) => (
            <div className="lzt" key={k}>
              <span className="lzi" style={{ background: GRAD[g] }}>
                <TIc d={icon} s={15} />
              </span>
              <span className="lzn" title={T('exc.' + k)}>
                {T('exc.' + k)}
                {/* 15 Dec 2026 (Azeem): Grid View's popup is one vehicle, so no vehicle count there */}
                {!data.single && <em>{vsTxt(f.vs[k].size)}</em>}
              </span>
              <span className="lzv">
                <span>
                  {fmtNum(f.h[k])}
                  <small>{T('exc.unitH')}</small>
                </span>
                <span className="lzp">{pct(f.h[k])}%</span>
              </span>
            </div>
          ))}
        </div>
      </div>
      {/* Caution required (14 Dec 2026, the developer's request): time more than CAUTION_MARGIN °C outside
          the range. It is part of the High / Low range time (a severity), so it is not a slice of the donut. */}
      <div className="lzt dtt-caution" title={T('exc.cautionTip', { m: CAUTION_MARGIN })}>
        <span className="lzi" style={{ background: 'linear-gradient(135deg,#7F1D1D 0%,#C53030 100%)' }}>
          <TIc d='<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>' s={15} />
        </span>
        <span className="lzn">
          {T('exc.caution')}
          <em>
            {T('exc.cautionSub', { m: CAUTION_MARGIN })}
            {!data.single && <> · {vsTxt(f.vs.caution.size)}</>}
          </em>
        </span>
        <span className="lzv">
          <span>
            {fmtNum(f.caution)}
            <small>{T('exc.unitH')}</small>
          </span>
          <span className="lzp">{tot ? Math.round((f.caution / tot) * 100) : 0}%</span>
        </span>
      </div>
    </VCard>
  );
}

/* ------------------------------------------------------------------ Temperature Alerts */

const AL_GRAD: Record<TempAlertType, string> = {
  'High Temperature': 'red',
  'Low Temperature': 'blue',
  'Cooling Off': 'violet',
  'Condensation Risk': 'amber',
  'High Humidity': 'teal',
  'Low Humidity': 'amber',
  'Temp Sensor Offline': 'grey',
};
const ampmSec = (t: string) => locTime(ampm12(t));

// 16 Dec 2026 (the developer's request): the reading is in the header ("Low temperature (−2.8°C)") and the
// line under it is one short sentence against the vehicle's own limit ("Vehicle KSA 4077 at −2.8°C
// (Allowed: 0.0°C). Check cooling/ambient drift."). The hover no longer adds how long / where.
const isoT = (x: string) => String.fromCharCode(0x2066) + x + String.fromCharCode(0x2069);
function alertView(a: TempAlert, data: TempData): { head: string; line: string } {
  const ev = a.ev;
  const rec = data.temp.get(a.id, 0);
  const prof = rec.hasSensor ? rec.profile : a.profile;
  const hum = rec.hasSensor ? rec.humRange : { min: a.profile.hMin, max: a.profile.hMax };
  const pk = ev.peak;
  const name = tt('common.alert.' + a.type);
  const plate = isoT(a.plate);
  const head = (v: string | null) => (v == null ? name : T('alerts.head', { name, v: isoT(v) }));
  switch (a.type) {
    case 'High Temperature':
    case 'Low Temperature': {
      const lim = fmtT(a.type === 'High Temperature' ? prof.max : prof.min);
      if (pk == null) return { head: name, line: plate + ' · ' + T(a.type === 'High Temperature' ? 'alerts.text.highT0' : 'alerts.text.lowT0', { lim }) };
      return { head: head(fmtT(pk)), line: T('alerts.line.temp', { plate, v: isoT(fmtT(pk)), lim: isoT(lim) }) };
    }
    case 'High Humidity':
    case 'Low Humidity': {
      const lim = a.type === 'High Humidity' ? hum.max : hum.min;
      if (pk == null) return { head: name, line: plate + ' · ' + T(a.type === 'High Humidity' ? 'alerts.text.highH0' : 'alerts.text.lowH0', { lim }) };
      const v = Math.round(pk);
      return { head: head(v + '%'), line: T('alerts.line.hum', { plate, v: isoT(String(v)), lim: isoT(String(lim)) }) };
    }
    case 'Cooling Off':
      return { head: name, line: T('alerts.line.cool', { plate }) };
    case 'Condensation Risk': {
      const g = pk != null ? fmtT(pk) : '—';
      return { head: head(pk != null ? g : null), line: T('alerts.line.dew', { plate, g: isoT(g) }) };
    }
    default:
      return { head: name, line: T('alerts.line.off', { plate, t: isoT(ampmSec(a.time)) }) };
  }
}

export function TempAlerts({ data }: { data: TempData }) {
  useLang();
  const list = data.temp.alerts();
  return (
    <VCard
      icon={<Ic k="bell" />}
      g="red"
      title={T('alerts.title')}
      sub={T('alerts.sub')}
      right={
        list.length ? (
          <span className="falc" title={T('alerts.count', { n: list.length })}>
            {list.length}
          </span>
        ) : null
      }
    >
      <div className="fal" data-tal="">
        <div className="fals">
          {list.length ? (
            list.map((a, i) => {
              const { head, line } = alertView(a, data);
              return (
                <div className="fali" key={a.id + a.type + a.i + ':' + i}>
                  <span className="ft" style={{ background: GRAD[AL_GRAD[a.type]] }}>
                    <TIc d={ALERT_META[a.type].icon} s={16} />
                  </span>
                  <span className="fm">
                    <b title={head}>{head}</b>
                    <span title={line}>{line}</span>
                  </span>
                  <span className="fw">
                    <Ic k="clock" s={12} />
                    {ampmSec(a.time)}
                  </span>
                </div>
              );
            })
          ) : (
            <div className="empty">{T('alerts.none')}</div>
          )}
        </div>
      </div>
    </VCard>
  );
}
