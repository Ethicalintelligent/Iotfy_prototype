// Temperature Monitoring add-on (N006): the Dashboard's Temperature tab, the approved
// "EIT Vehicle Tracking + Temperature" design's Dashboard › Temperature tab in React. Cards in the
// design's order and rows; every figure is demo temperature / humidity data (shared/temp.ts) on the
// company's vehicles, labelled "Demo data" in the tab row (root CLAUDE.md §8).
import type { TempData } from './data';
import { StatusSummary } from './cards/StatusSummary';
import { CoolingExpense } from './cards/CoolingExpense';
import { AlertSummary } from './cards/AlertSummary';
import { Activity } from './cards/Activity';
import { RangeSummary } from './cards/RangeSummary';
import { TopPerformance } from './cards/TopPerformance';
import { TopExcursion, type ExcView } from './cards/TopExcursion';
import { ExcursionWave } from './cards/ExcursionWave';
import { OverallPerformance } from './cards/OverallPerformance';
import type { Period } from './cards/ProfileDistribution';
import { TopOperators } from './cards/TopOperators';
import { RealTimeTemp, TempExcursions, TempAlerts } from './cards/RealTimeRow';
import { useLang } from './kit';
import { useRef, useState } from 'react';
import { DarkTips } from './cards/darkTips';

const row = (last = false): React.CSSProperties => ({
  padding: last ? '8px 0 14px' : '8px 0 0',
  display: 'grid',
  gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
  gap: 8,
});

export function TempTab({ data, onNavigate }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const box = useRef<HTMLDivElement>(null);
  // 18 Dec 2026: Top 10 Excursion and Overall Time Out of Range share the period and the filter
  const [perf, setPerf] = useState<Period>('yesterday');
  const [exc, setExc] = useState<ExcView>({ period: 'yesterday', mode: 'all', sel: null });
  return (
    <div ref={box} className="dtt" data-dtt="">
      {/* 15 Dec 2026 (Azeem): every tooltip on the tab in the same dark look. */}
      <DarkTips root={box} />
      {/* Right under the tab row, the same 10px gap as the Overview tab's first card. */}
      <StatusSummary data={data} />
      {/* The Fuel tab's "Real-Time Fuel Status | Fuel Theft, Idle & Drain | Fuel Alerts" row, for
          temperature (11 Dec 2026, the developer's request); its cards use the Fuel tab's styles. */}
      <div data-dft="1">
        <div className="dtt-rt g64 g442">
          <RealTimeTemp data={data} />
          <TempExcursions data={data} />
          <TempAlerts data={data} />
        </div>
      </div>
      {/* 11 Dec 2026 (the developer's request): Real-Time Vehicle Tracking removed; Temperature Alert
          Summary takes its place beside Cooling Expense Monitor, and Activity Overview has its own row. */}
      <div style={row()}>
        <AlertSummary data={data} />
        <CoolingExpense data={data} onNavigate={onNavigate} />
      </div>
      {/* 16 Dec 2026 (the developer's request): the fleet Temperature and Humidity graphs removed;
          Vehicle Performance Summary (was Time in Range Summary) | Activity Overview, then Top 10 Excursion |
          the new Top 10 Vehicle Performance. Temperature Compliance by Cargo Type removed the same day. */}
      <div style={row()}>
        <RangeSummary data={data} />
        <Activity data={data} />
      </div>
      {/* 18 Dec 2026 (the developer's request): Overall Temperature Excursions | Top 10 Excursion (overall on the left, same day), then Top 10 Vehicle
          Performance | Top Performed Operators (half width). */}
      <div style={row()}>
        <ExcursionWave data={data} period={exc.period} mode={exc.mode} onPeriod={(p) => setExc({ ...exc, period: p, sel: null })} />
        <TopExcursion data={data} view={exc} onView={setExc} />
      </div>
      {/* 18 Dec 2026 (the developer's request): Overall Vehicle Performance | Top 10 Vehicle Performance (one
          date), then Top Performed Operators full width again. */}
      <div style={row()}>
        <OverallPerformance data={data} period={perf} onPeriod={setPerf} />
        <TopPerformance data={data} period={perf} onPeriod={setPerf} />
      </div>
      <div style={{ ...row(true), gridTemplateColumns: 'minmax(0,1fr)' }}>
        <TopOperators data={data} />
      </div>
    </div>
  );
}
