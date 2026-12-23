// Temperature tab, second row (11 Dec 2026, the developer's request with screenshots of the Fuel tab's
// "Real-Time Fuel Status | Fuel Theft, Idle & Drain | Fuel Alerts" row): the same three cards for
// temperature, built from the Fuel tab's own parts and stylesheet (`[data-dft]` classes in
// ../../fuel.css: .c / .ch / .lvtg / .lvm / .lvpin / .lvpc / .lvt / .pz / .lzt / .fal …).
// - Real-Time Temperature Status: map (pins in the vehicle's temperature state, a pin opens its
//   temperature card) | list (the standalone temperature design's "Temp Live Table Card": vehicle,
//   operator with tag ID, temperature, status, min / max today, last updated; 11 Dec 2026: Humidity and
//   Alerts columns removed at the developer's request).
// - Temperature Excursions: donut of the hours above range, below range and with the
//   cooling off, for the chosen period; humidity out of range and the total below it.
// - Temperature Alerts: today's temperature and humidity alerts, newest first.
// All figures are the shared demo temperature data (shared/temp.ts), labelled "Demo data" in the tab row.
import { useMemo, useState, type ReactNode } from 'react';
import { fmtNum } from '@iotify/ui';
import type { TempData } from '../data';
import { Ic as TIc, durText, useLang } from '../kit';
import { register, tt } from '../locales';
import { rtRow } from '../locales/rtRow';
import { Dd, Donut, VCard, Ic, type DSeg } from '../../fuel/parts';
import { GRAD, gr } from '../../fuel/model';
import { TempLiveMap, type TempPin } from '../TempLiveMap';
import {
  ALERT_META,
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

/** Status colours of the temperature design's live table: [label key, fg, bg]. */
const ST: Record<string, [string, string, string]> = {
  ok: ['ok', '#009863', '#E7F8EF'],
  high: ['high', '#F90507', '#FFEFEF'],
  low: ['low', '#0363FF', '#EBF2FF'],
  off: ['off', '#748093', '#F2F4F6'],
  none: ['none', '#8A94A6', '#F2F4F6'],
};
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
              {r.name ? `${r.name} · ` : ''}{T('live.updated', { t: upd })}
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
            <b>{tt('common.profile.' + t.profile.name)}</b>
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
          <TempLiveMap pins={pins} card={pinCard} />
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
  return (
    <div className="lvw">
      <div>
        <table className="lvt dtt-lvt">
          <colgroup>
            {cols.map(([k, w]) => (
              <col key={k} style={w === 'auto' ? undefined : { width: w }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {cols.map(([k, , al]) => (
                <th key={k} style={{ textAlign: al, padding: '0 5px' }}
                >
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
                const lastTxt = lr.n == null ? '' : ` · ${T('live.lastReading', { d: dayLabel(lr.n), t: ampm(lr.at) })}`;
                const tip = `${r.plate} · ${r.driver || T('live.noOperator')} · ${tt('common.profile.' + p.name)} (${fmtT(p.min)} … ${fmtT(p.max)}) · ${stLabel(t.state)}${st.min != null && st.max != null ? ' · ' + T('live.minMax', { min: fmtT(st.min), max: fmtT(st.max) }) : ''}${offline ? (lr.n == null ? ' · ' + T('live.never') : lastTxt) : ''}`;
                const td = (extra: React.CSSProperties = {}): React.CSSProperties => ({ padding: '0 8px', ...extra });
                return (
                  <tr key={r.id} className={on ? 'on' : undefined} onClick={() => setSel((s) => (s === r.plate ? null : r.plate))} title={tip} style={{ cursor: 'pointer' }}>
                    <td style={{ padding: '0 8px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
                        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--stx-fg-0b1b2b, #0B1B2B)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.plate}</span>
                        <span style={{ fontSize: 9.5, color: 'var(--stx-fg-748093, #748093)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {tt('common.profile.' + p.name)}
                          {r.vtype ? ' · ' + r.vtype : ''}
                        </span>
                      </div>
                    </td>
                    <td title={r.driver ? r.driver + (tag ? ' · ' + T('live.tagId', { id: tag }) : '') : T('live.notAssigned')} style={td({ whiteSpace: 'nowrap', overflow: 'hidden' })}>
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
                    <td style={td({ padding: '0 4px', whiteSpace: 'nowrap', overflow: 'hidden' })}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
                        <span dir="ltr" style={{ fontSize: 11.5, fontWeight: 700, color: offline ? '#748093' : fg, textAlign: 'start' }}>
                          {offline ? (t.lastT1 != null ? fmtT(t.lastT1) : '—') : t.noData ? '—' : fmtT(t.t1)}
                        </span>
                        <span dir="ltr" style={{ fontSize: 9.5, color: 'var(--stx-fg-748093, #748093)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'start' }}>
                          {p.min}…{p.max}°C
                        </span>
                      </div>
                    </td>
                    <td style={td({ padding: '0 4px', textOverflow: 'clip' })}>
                      <span style={{ height: 20, padding: '0 8px', borderRadius: 999, background: pbg, color: fg, fontSize: 10, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: fg }} />
                        {stLabel(t.state)}
                      </span>
                    </td>
                    <td
                      dir="ltr"
                      title={st.min == null ? T('live.noReadingsToday') : T('live.minTip', { v: fmtT(st.min), m: fmtT(p.min) })}
                      style={{ padding: '0 4px', whiteSpace: 'nowrap', fontSize: 11, fontWeight: 600, textAlign: 'start', color: st.min == null ? 'var(--stx-fg-94a0af, #94A0AF)' : st.min < p.min ? '#0363FF' : 'var(--stx-fg-0b1b2b, #0B1B2B)' }}
                    >
                      {st.min == null ? '—' : fmtT(st.min)}
                    </td>
                    <td
                      dir="ltr"
                      title={st.max == null ? T('live.noReadingsToday') : T('live.maxTip', { v: fmtT(st.max), m: fmtT(p.max) })}
                      style={{ padding: '0 2px', whiteSpace: 'nowrap', fontSize: 11, fontWeight: 600, textAlign: 'start', color: st.max == null ? 'var(--stx-fg-94a0af, #94A0AF)' : st.max > p.max ? '#F90507' : 'var(--stx-fg-0b1b2b, #0B1B2B)' }}
                    >
                      {st.max == null ? '—' : fmtT(st.max)}
                    </td>
                    <td style={{ padding: '0 8px', textAlign: 'end', whiteSpace: 'nowrap' }}>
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
    const m = { high: 0, low: 0, cool: 0, hum: 0 };
    const vs = { high: new Set<string>(), low: new Set<string>(), cool: new Set<string>(), hum: new Set<string>() };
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
        t.hExc.forEach((x) => {
          m.hum += x.min;
          vs.hum.add(v.id);
        });
      }
    return { h: { high: r1(m.high / 60), low: r1(m.low / 60), cool: r1(m.cool / 60), hum: r1(m.hum / 60) }, vs };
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
          {tot ? <Donut segs={segs} big={fmtNum(tot)} small={T('exc.hoursAtRisk')} px={172} lab /> : <div className="empty">{T('exc.none')}</div>}
        </div>
        <div className="lzk">
          {KEYS.map(([k, , g, icon]) => (
            <div className="lzt" key={k}>
              <span className="lzi" style={{ background: GRAD[g] }}>
                <TIc d={icon} s={15} />
              </span>
              <span className="lzn" title={T('exc.' + k)}>
                {T('exc.' + k)}
                <em>{vsTxt(f.vs[k].size)}</em>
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
      <div className="lzf">
        <div className="lzfc">
          <span className="lzi" style={{ background: GRAD.teal }}>
            <TIc d={ALERT_META['High Humidity'].icon} s={14} />
          </span>
          <div>
            <span>{T('exc.humNote')}</span>
            <b>{T('exc.humVal', { v: vsTxt(f.vs.hum.size), h: fmtNum(f.h.hum) })}</b>
          </div>
        </div>
        <div className="lzfc lzx">
          <span className="lzi" style={{ background: GRAD.red }}>
            <TIc d={THERMO} s={14} />
          </span>
          <div>
            <span>{T('exc.total')}</span>
            <b>
              {fmtNum(tot)} {T('exc.unitH')}
            </b>
          </div>
        </div>
      </div>
    </VCard>
  );
}

/* ------------------------------------------------------------------ Temperature Alerts */

const AL_GRAD: Record<TempAlertType, string> = {
  'High Temperature': 'red',
  'Low Temperature': 'blue',
  'Cooling Off': 'violet',
  'High Humidity': 'teal',
  'Low Humidity': 'amber',
  'Temp Sensor Offline': 'grey',
};
const ampmSec = (t: string) => locTime(ampm12(t));

function alertText(a: TempAlert): string {
  const ev = a.ev;
  const dur = durText(ev.min) + (ev.ongoing ? ' · ' + T('alerts.ongoing') : '');
  switch (a.type) {
    case 'High Temperature':
    case 'Low Temperature':
      return (ev.peak != null ? T('alerts.peak', { v: fmtT(ev.peak) }) + ' · ' : '') + dur;
    case 'High Humidity':
    case 'Low Humidity':
      return (ev.peak != null ? T('alerts.peak', { v: Math.round(ev.peak) + '%' }) + ' · ' : '') + dur;
    case 'Cooling Off':
      return T('alerts.coolFor', { d: dur });
    default:
      return T('alerts.offSince', { t: ampmSec(a.time) });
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
      <div className="fal">
        <div className="fals">
          {list.length ? (
            list.map((a, i) => {
              const name = tt('common.alert.' + a.type);
              const txt = alertText(a);
              return (
                <div className="fali" key={a.id + a.type + a.i + ':' + i}>
                  <span className="ft" style={{ background: GRAD[AL_GRAD[a.type]] }}>
                    <TIc d={ALERT_META[a.type].icon} s={16} />
                  </span>
                  <span className="fm">
                    <b title={name}>{name}</b>
                    <span title={a.plate + ' · ' + txt + (a.loc ? ' · ' + a.loc : '')}>
                      {a.plate} · {txt}
                    </span>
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
