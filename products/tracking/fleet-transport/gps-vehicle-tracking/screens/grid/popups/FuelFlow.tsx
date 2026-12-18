// Fuel Details popup › Fuel Consumption & Refuelling (14 Dec 2026, dev/irfan, the developer's request: "add
// the Dashboard's Fuel Consumption & Refuelling widget in the Grid fuel popup"). The Dashboard Fuel tab's own
// chart (`FlowChart` from dash/fuel/view.tsx), figures, legend and Litres | currency switch, for this one
// vehicle: Today (so far) and Yesterday one point per hour, Last 7 days one point per day; opens on Yesterday
// (15 Dec 2026, the developer's request). The popup's own
// heading (IT-0055 "one heading style") and period dropdown; no note under the legend (the popup's own
// "demo data" line labels it), and a lower chart so the row stays short. Demo data, as on the Dashboard: each day's litres
// (shared/fuel.ts) are spread over the hours with the Dashboard's driving pattern; refuels are today's fuel
// events at their hour, and on earlier days at the Fuel Activity Timeline's demo time, so both widgets agree.
import { useMemo, useState } from 'react';
import { SAR, SAR0, currencyText, hsh, type FuelRecord } from '../../shared/fuel';
import { FlowChart, type FlowPal, type FlowPt } from '../../dash/fuel/view';
import { Seg } from '../../dash/fuel/parts';
import { fmt, r1 } from '../../dash/fuel/model';
import { ft, uL } from '../../dash/fuel/locales';
import { OptionPick } from './dash';
import { I, SectionHead, fmtDay, rng } from './kit';
import { pt } from './locales';
// The Dashboard Fuel tab's styles (every rule is under `[data-dft]`, so only this card takes them).
import '../../dash/fuel.css';
/** The popup's charts use only the theme green-teal gradient (15 Dec 2026, the developer's request): fuel used
 *  deep teal along the brand gradient, fuel filled mint. */
const THEME_PAL: FlowPal = { used: '#005965', usedA: '#009863', usedB: '#005965', fill: '#03AD86' };

const TREND = '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>';
/** The Dashboard's hourly driving pattern (dash/fuel/view.tsx `H24P`). */
const H24P = [
  0.2, 0.15, 0.1, 0.1, 0.15, 0.4, 0.9, 1.4, 1.6, 1.3, 1.1, 1.0, 1.1, 1.0, 1.0, 1.1, 1.3, 1.6, 1.5, 1.1, 0.8,
  0.6, 0.4, 0.3,
];
type Period = 'today' | 'yesterday' | 'last7';
const hh2 = (h: number) => String((h + 48) % 24).padStart(2, '0') + ':00';
const dateOf = (back: number) => {
  const d = new Date();
  d.setDate(d.getDate() - back);
  return d;
};

export function FuelFlow({ f, plate, rate }: { f: FuelRecord; plate: string; rate: number }) {
  const [period, setPeriod] = useState<Period>('yesterday');
  const [cost, setCost] = useState(false);
  const now = new Date().getHours();
  const nowF = now + new Date().getMinutes() / 60;

  const data = useMemo(() => {
    const w = (hd: number) => H24P[hd]! * (0.75 + ((hsh(plate + ':' + hd) >>> 3) % 50) / 100);
    /** litres used `back` days ago (today: so far) and filled that day */
    const used = (back: number) => (back ? (f.history30[back - 1]?.consumed ?? 0) : f.noData ? 0 : f.consumed);
    const filled = (back: number) => (back ? (f.history30[back - 1]?.refuelled ?? 0) : f.refuel || 0);
    /** litres used in hour hd of the day `back` days ago (today: null after the current hour) */
    const hourLit = (back: number, hd: number) => {
      if (back === 0 && hd > now) return null;
      let sum = 0;
      for (let h = 0; h < 24; h++) if (back > 0 || h <= now) sum += w(h);
      return sum ? (used(back) * w(hd)) / sum : 0;
    };
    /** refuels of a day by hour: today the fuel events, earlier days the Activity Timeline's demo time */
    const fillAt = (back: number): Record<number, number> => {
      const out: Record<number, number> = {};
      if (!back) {
        f.events.forEach((e) => {
          if (e.kind === 'refuel' && e.litres && e.t <= nowF) out[Math.floor(e.t)] = (out[Math.floor(e.t)] ?? 0) + e.litres;
        });
      } else if (filled(back)) {
        const r = rng(plate + 'fat' + back);
        out[7 + Math.floor(r() * 11)] = filled(back);
      }
      return out;
    };
    const dayName = (back: number) => (back === 0 ? ft('period.today') : back === 1 ? ft('period.yesterday') : fmtDay(dateOf(back)));
    let pts: FlowPt[];
    if (period === 'last7') {
      pts = [7, 6, 5, 4, 3, 2, 1].map((b) => {
        const fl = filled(b);
        return {
          label: fmtDay(dateOf(b)).replace(/ \S+$/, ''),
          when: fmtDay(dateOf(b)),
          used: used(b),
          usedC: used(b) * rate,
          fill: fl,
          fillC: fl * rate,
          who: fl ? [plate] : [],
        };
      });
    } else {
      const back = period === 'yesterday' ? 1 : 0;
      const fills = fillAt(back);
      pts = Array.from({ length: 24 }, (_, k) => {
        const u = hourLit(back, k);
        const fl = fills[k] ?? 0;
        return {
          label: hh2(k),
          when: dayName(back) + ' · ' + hh2(k) + ' – ' + hh2(k + 1),
          used: u,
          usedC: (u ?? 0) * rate,
          fill: fl,
          fillC: fl * rate,
          who: fl ? [plate] : [],
        };
      });
    }
    // Peak / off-peak hour (Last 7 days: each hour added up over the 7 days, as the Dashboard)
    const days = period === 'last7' ? [1, 2, 3, 4, 5, 6, 7] : [period === 'yesterday' ? 1 : 0];
    const hours = Array.from({ length: 24 }, (_, hd) => {
      let t: number | null = null;
      days.forEach((b) => {
        const v = hourLit(b, hd);
        if (v != null) t = (t ?? 0) + v;
      });
      return t as number | null;
    });
    const shown = hours.flatMap((v, k) => (v == null ? [] : [[v, k] as const]));
    const pk = shown.length ? shown.reduce((m, q) => (q[0] > m[0] ? q : m))[1] : 0;
    const lo = shown.length ? shown.reduce((m, q) => (q[0] < m[0] ? q : m))[1] : 0;
    const tot = pts.reduce((x, p) => x + (p.used ?? 0), 0);
    const fill = pts.reduce((x, p) => x + (p.used == null ? 0 : p.fill), 0);
    return { pts, tot, fill, hours, shown: shown.length > 0, pk, lo };
  }, [f, plate, rate, period, now, nowF]);

  const hourLabel = (l: string, k: number) => (data.shown ? l + ' (' + hh2(k) + '⁠–⁠' + hh2(k + 1) + ')' : l);
  const hourLitres = (k: number) => (data.shown ? fmt(r1(data.hours[k] ?? 0)) : '—');
  const st = (l: string, v: string, u: string, extra: string) => (
    <div className="h24st" title={extra ? `${l}: ${v} ${u} ${extra}` : l}>
      <span>{l}</span>
      <b>
        {v}
        {u ? (
          <>
            {' '}
            <small>{u}</small>
          </>
        ) : null}
        {extra ? (
          <>
            {' '}
            <small className="h24x">{extra}</small>
          </>
        ) : null}
      </b>
    </div>
  );
  const title = period === 'last7' ? ft('h24.last7Title') : period === 'yesterday' ? ft('period.yesterday') : ft('period.today');
  const span =
    period === 'last7'
      ? fmtDay(dateOf(7)) + ' – ' + fmtDay(dateOf(1))
      : period === 'yesterday'
        ? fmtDay(dateOf(1))
        : ft('h24.spanToday');
  return (
      <section aria-label={ft('h24.title')} className="pp-card fd-card fd-flow" data-dft="">
        <SectionHead
          icon={<I d={TREND} size={16} />}
          tone="green"
          title={ft('h24.title')}
          sub={pt(cost ? 'fuel.flowSubCost' : 'fuel.flowSub', { cur: currencyText() }) + ' · ' + span}
          extra={
            <div style={{ marginInlineStart: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
              <Seg
                items={[
                  ['l', ft('cf.litres')],
                  ['c', currencyText()],
                ]}
                cur={cost ? 'c' : 'l'}
                onPick={(v) => setCost(v === 'c')}
              />
              <div className="pp-vt" style={{ position: 'relative', flex: 'none' }}>
                <OptionPick
                  value={period}
                  options={[
                    ['today', ft('period.today')],
                    ['yesterday', ft('period.yesterday')],
                    ['last7', ft('last7')],
                  ]}
                  onPick={setPeriod}
                  label={ft('h24.day')}
                />
              </div>
            </div>
          }
        />
        <div>
          <div className="h24sts h24s5 h24s4">
            <div className="h24pair">
              {st(ft('h24.totalFuel'), fmt(r1(data.tot)), uL(), rate ? '· ' + SAR0(data.tot * rate) : '')}
              {st(ft('dv.totalFilled'), fmt(r1(data.fill)), uL(), rate ? '· ' + SAR0(data.fill * rate) : '')}
            </div>
            {st(ft('cf.avgCost'), rate ? SAR(rate) : '—', rate ? '/ ' + uL() : '', '')}
            {st(hourLabel(ft('h24.peak'), data.pk), hourLitres(data.pk), data.shown ? uL() : '', '')}
            {st(hourLabel(ft('h24.offPeak'), data.lo), hourLitres(data.lo), data.shown ? uL() : '', '')}
          </div>
          <FlowChart
            pts={data.pts}
            cost={cost}
            now={period === 'today' ? now : null}
            title={title}
            every={period === 'last7' ? 1 : 3}
            day={period === 'last7'}
            height={240}
            pal={THEME_PAL}
          />
          <div className="h24lg">
            <div>
              <span>
                <i className="h24lu" />
                {ft('h24.legUsed')}
              </span>
              <span>
                <i className="h24lf" />
                {ft('h24.legFilled')}
              </span>
              <span>
                <i className="h24lp" />
                {ft('h24.legPin')}
              </span>
            </div>
          </div>
        </div>
      </section>
  );
}
