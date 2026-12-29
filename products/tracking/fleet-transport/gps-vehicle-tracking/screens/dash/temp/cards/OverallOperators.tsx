// Temperature tab › Overall Operator Performance (28 Dec 2026, the developer's request: "the Top 10 vehicle
// performance and Top 10 excursion cards have an overall view beside them; the same for operators"). Left of
// Top 10 Operator Performance, built like Overall Vehicle Performance (Fuel tab parts `VCard`, `Mini`,
// `BarChart`) with the same plain measure, **Temperature in control**, counted only on vehicles that have an
// operator assigned (Manage › Vehicle › Assignment): per step of the period (one day in 2-hour steps, longer
// periods one bar per day). Boxes: their temperature in control, and the operators whose cargo never left its
// range ("always in control" / operators with readings). Shares the Top 10's date. Demo data (labelled).
import { useMemo } from 'react';
import type { TempData } from '../data';
import { useLang } from '../kit';
import { register, tt } from '../locales';
import { overallOperators } from '../locales/overallOperators';
import { BarChart, Ic, Mini, VCard, type BarGroup } from '../../fuel/parts';
import { PeriodDd, type Period } from './ProfileDistribution';
import { inPct, stepsOf } from './OverallPerformance';
import { operatorKey } from './TopOperators';
import '../../fuel.css';

register('overallOperators', overallOperators);
const K = (k: string, o?: Record<string, unknown>) => tt('overallOperators.' + k, o);
/** Keeps times and figures left to right inside Arabic text. */
const iso = (s: string) => '⁦' + s + '⁩';

export function OverallOperators({ data, period, onPeriod }: { data: TempData; period: Period; onPeriod: (p: Period) => void }) {
  useLang();
  const { steps, all, one, always, total } = useMemo(
    () => stepsOf(data, period, (id) => operatorKey(data.byId.get(id)?.driver)),
    [data, period],
  );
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
    <div data-dft="1" className="dtt-ow" data-screen-label="Temp Overall Operator Performance Card">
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
        {total ? (
          <BarChart groups={groups} barW={steps.length > 12 ? 10 : 18} h={256} deg={180} axisFont={12} yLabel={K('axisY')} xLabel={K(one ? 'axisTime' : 'axisDay')} />
        ) : (
          <div style={{ height: 256, display: 'grid', placeItems: 'center', fontSize: 12, color: '#748093', textAlign: 'center' }}>{K('empty')}</div>
        )}
      </VCard>
    </div>
  );
}
