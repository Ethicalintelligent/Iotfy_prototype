// Temperature tab › Overall Vehicle Performance (18 Dec 2026, the developer's request: "like Overall
// Temperature Excursions beside its Top 10, the same for Top 10 Vehicle Performance"). Left of Top 10
// Vehicle Performance, built from the Fuel tab's parts (`VCard`, `Mini`, `BarChart`). One plain measure
// (the developer: "too hard to calculate for people", so no combined score): **Temperature in control** —
// the share of the readings of the vehicles with a sensor that were inside their allowed range, per step
// of the period (one day in 2-hour steps, longer periods one bar per day). Boxes: the fleet's temperature
// in control and the vehicles that never left their range. Shares the Top 10's date. Demo data (labelled).
import { useMemo } from 'react';
import type { TempData } from '../data';
import { useLang } from '../kit';
import { register, tt } from '../locales';
import { overallPerformance } from '../locales/overallPerformance';
import { SLOT } from '../../../shared/temp';
import { fmtDate } from '../../../shared/time';
import { BarChart, Ic, Mini, VCard, type BarGroup } from '../../fuel/parts';
import { PERIOD_DAYS, PeriodDd, type Period } from './ProfileDistribution';
import '../../fuel.css';

register('overallPerformance', overallPerformance);
const K = (k: string, o?: Record<string, unknown>) => tt('overallPerformance.' + k, o);

const SLOTS = 1440 / SLOT;
const pad = (n: number) => String(n).padStart(2, '0');
/** Keeps times and figures left to right inside Arabic text. */
const iso = (s: string) => '⁦' + s + '⁩';
const r1 = (n: number) => Math.round(n * 10) / 10;

interface Acc {
  n: number;
  inR: number;
}
export const inPct = (a: Acc) => (a.n ? r1((a.inR / a.n) * 100) : 0);

/** Per step of the period. `unitOf` groups the vehicles for the "always in control" count (default: each
 *  vehicle; Overall Operator Performance: each operator) and leaves out vehicles it returns null for. */
export function stepsOf(data: TempData, period: Period, unitOf: (vehicleId: string) => string | null = (id) => id) {
  const days = [...PERIOD_DAYS[period]].sort((a, b) => b - a);
  const one = days.length === 1;
  const perStep = one ? 24 : SLOTS; // 2 hours, or a whole day
  const steps: { label: string; name: string; a: Acc }[] = [];
  days.forEach((d) => {
    if (one)
      for (let b = 0; b < SLOTS / perStep; b++) {
        const from = (b * perStep * SLOT) / 60;
        steps.push({ label: pad(from) + ':00', name: pad(from) + ':00–' + pad(from + 2) + ':00', a: { n: 0, inR: 0 } });
      }
    else {
      const t = fmtDate(Date.now() - d * 86_400_000);
      steps.push({ label: t.replace(/ \d{4}$/, ''), name: t, a: { n: 0, inR: 0 } });
    }
  });
  const all: Acc = { n: 0, inR: 0 };
  // vehicles with readings, and those that left their range at least once in the period
  const seen = new Set<string>();
  const left = new Set<string>();
  days.forEach((d, di) => {
    for (const v of data.temp.inputs) {
      const unit = unitOf(v.id);
      if (unit == null) continue;
      const rec = data.temp.get(v.id, d);
      if (!rec.hasSensor) continue;
      const p = rec.profile;
      rec.series.forEach((t, i) => {
        if (t == null || i >= SLOTS) return;
        const a = steps[one ? Math.floor(i / perStep) : di]!.a;
        const ok = t >= p.min && t <= p.max ? 1 : 0;
        a.n++;
        a.inR += ok;
        all.n++;
        all.inR += ok;
        seen.add(unit);
        if (!ok) left.add(unit);
      });
    }
  });
  return { steps, all, one, always: seen.size - left.size, total: seen.size };
}

export function OverallPerformance({ data, period, onPeriod }: { data: TempData; period: Period; onPeriod: (p: Period) => void }) {
  useLang();
  const { steps, all, one, always, total } = useMemo(() => stepsOf(data, period), [data, period]);
  const groups: BarGroup[] = steps.map((s) => ({
    label: s.label,
    bars: [
      {
        v: inPct(s.a),
        c: '#0E7F5E',
        tip: s.a.n ? `${iso(s.name)} · ${K('inControl')}: ${iso(inPct(s.a) + '%')}` : `${iso(s.name)} · ${K('noReadings')}`,
      },
    ],
  }));
  return (
    <div data-dft="1" className="dtt-ow" data-screen-label="Temp Overall Performance Card">
      <VCard
        icon={<Ic k="trend" />}
        g="green"
        title={K('title')}
        sub={K(one ? 'subStep2h' : 'subStepDay')}
        right={<PeriodDd value={period} onChange={onPeriod} aria={K('selectDate')} />}
      >
        <Mini
          box
          list={[
            [K('inControl'), all.n ? iso(inPct(all) + '%') : '—'],
            [K('always'), iso(always + ' / ' + total)],
          ]}
        />
        <BarChart groups={groups} barW={steps.length > 12 ? 10 : 18} h={256} deg={180} axisFont={12} yLabel={K('axisY')} xLabel={K(one ? 'axisTime' : 'axisDay')} />
      </VCard>
    </div>
  );
}
