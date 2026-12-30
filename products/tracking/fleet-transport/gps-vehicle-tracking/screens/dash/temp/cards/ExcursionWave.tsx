// Temperature tab › Overall Time Out of Range in Vehicles (18 Dec 2026, the developer's request: "like the
// Fuel tab's Overall Fuel Consumption in Vehicles beside its Top 10"). Beside Top 10 Temperature Excursion
// Vehicles and built from the Fuel tab's own parts (`VCard`, `Mini`, `BarChart`): the fleet's time out of
// range per step of the period (one day in 2-hour steps, longer periods one bar per day), the same figure
// the Top 10 shows per vehicle, split High range (red) · Low range (blue) · Reefer off (violet). Each
// 5-minute reading of a vehicle counts once (High, then Low, then Reefer off), so the parts add up and the
// total matches the Top 10's hours. Figure boxes: time out of range, vehicles affected. Shares the Top 10
// card's period and All / High / Low / Reefer off filter. Demo temperature data (labelled in the tab row).
import { useMemo } from 'react';
import type { TempData } from '../data';
import { useLang } from '../kit';
import { register, tt } from '../locales';
import { excursionWave } from '../locales/excursionWave';
import { SLOT } from '../../../shared/temp';
import { fmtDate } from '../../../shared/time';
import { BarChart, Ic, Mini, VCard, type BarGroup } from '../../fuel/parts';
import { PERIOD_DAYS, PeriodDd, type Period } from './ProfileDistribution';
import type { Mode } from './TopExcursion';
import '../../fuel.css';

register('excursionWave', excursionWave);
const K = (k: string, o?: Record<string, unknown>) => tt('excursionWave.' + k, o);

const SLOTS = 1440 / SLOT;
type Kind = 'high' | 'low' | 'reefer';
const KINDS: Kind[] = ['high', 'low', 'reefer'];
const COLOR: Record<Kind, string> = { high: '#E5191C', low: '#0363FF', reefer: '#7C4DFF' };
const pad = (n: number) => String(n).padStart(2, '0');
const r1 = (n: number) => Math.round(n * 10) / 10;
const hText = (min: number) => r1(min / 60) + ' ' + K('unitH');
/** Keeps times and figures left to right inside Arabic text. */
const iso = (s: string) => '⁦' + s + '⁩';

interface Step {
  label: string;
  /** hover heading: "00:00–02:00" or the date */
  name: string;
  min: Record<Kind, number>;
}

/** Minutes out of range per step and kind for the whole fleet, and the vehicles affected. */
function stepsOf(data: TempData, period: Period, kinds: Kind[]): { steps: Step[]; total: number; affected: number } {
  const days = [...PERIOD_DAYS[period]].sort((a, b) => b - a);
  const one = days.length === 1;
  const perStep = one ? 24 : SLOTS; // 2 hours, or a whole day
  const steps: Step[] = [];
  days.forEach((d) => {
    if (one)
      for (let b = 0; b < SLOTS / perStep; b++) {
        const from = (b * perStep * SLOT) / 60;
        steps.push({ label: pad(from) + ':00', name: pad(from) + ':00–' + pad(from + 2) + ':00', min: { high: 0, low: 0, reefer: 0 } });
      }
    else {
      const t = fmtDate(Date.now() - d * 86_400_000);
      steps.push({ label: t.replace(/ \d{4}$/, ''), name: t, min: { high: 0, low: 0, reefer: 0 } });
    }
  });
  let total = 0;
  let affected = 0;
  for (const v of data.temp.inputs) {
    let sensed = false;
    let hit = false;
    days.forEach((d, di) => {
      const rec = data.temp.get(v.id, d);
      if (!rec.hasSensor) return;
      sensed = true;
      // the kind of each reading (High first, then Low, then Reefer off), only the kinds shown
      const kindAt = new Array<Kind | null>(SLOTS).fill(null);
      const put = (k: Kind, s: number, e: number) => {
        if (!kinds.includes(k)) return;
        for (let i = s; i <= e && i < SLOTS; i++) if (kindAt[i] == null) kindAt[i] = k;
      };
      for (const x of rec.exc) if (x.type === 'high') put('high', x.s, x.e);
      for (const x of rec.exc) if (x.type === 'low') put('low', x.s, x.e);
      for (const x of rec.reeferOff) put('reefer', x.s, x.e);
      kindAt.forEach((k, i) => {
        if (!k) return;
        hit = true;
        steps[one ? Math.floor(i / perStep) : di]!.min[k] += SLOT;
      });
    });
    if (sensed) total++;
    if (hit) affected++;
  }
  return { steps, total, affected };
}

export function ExcursionWave({ data, period, mode, onPeriod }: { data: TempData; period: Period; mode: Mode; onPeriod: (p: Period) => void }) {
  useLang();
  const kinds = mode === 'all' ? KINDS : [mode];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { steps, total, affected } = useMemo(() => stepsOf(data, period, kinds), [data, period, mode]);
  const outMin = steps.reduce((a, s) => a + KINDS.reduce((b, k) => b + s.min[k], 0), 0);
  const one = PERIOD_DAYS[period].length === 1;
  const groups: BarGroup[] = steps.map((s) => {
    const sum = KINDS.reduce((a, k) => a + s.min[k], 0);
    const parts = kinds.filter((k) => s.min[k] > 0);
    return {
      label: s.label,
      bars: [
        {
          v: r1(sum / 60),
          tip: `${iso(s.name)} · ${K('out')}: ${iso(hText(sum))}` + (parts.length > 1 ? ` (${parts.map((k) => K(k) + ' ' + hText(s.min[k])).join(' · ')})` : ''),
          segs: kinds.map((k) => ({ v: r1(s.min[k] / 60), c: COLOR[k] })),
        },
      ],
    };
  });
  return (
    <div data-dft="1" className="dtt-ow" data-screen-label="Temp Excursion Wave Card">
      <VCard
        icon={<Ic k="clock" />}
        g="orange"
        title={K('title')}
        sub={K(one ? 'subStep2h' : 'subStepDay')}
        right={<PeriodDd value={period} onChange={onPeriod} aria={K('selectDate')} />}
      >
        <Mini
          box
          list={[
            [K('out'), hText(outMin)],
            [K('affected'), K('of', { n: affected, total })],
          ]}
        />
        <BarChart
          groups={groups}
          barW={steps.length > 12 ? 10 : 18}
          h={kinds.length > 1 ? 248 : 256}
          deg={180}
          axisFont={12}
          yLabel={K('axisY')}
          xLabel={K(one ? 'axisTime' : 'axisDay')}
        />
        {kinds.length > 1 && (
          <div className="dtt-ow-lg">
            {kinds.map((k) => (
              <span key={k}>
                <i style={{ background: COLOR[k] }} />
                {K(k)}
              </span>
            ))}
          </div>
        )}
      </VCard>
    </div>
  );
}
