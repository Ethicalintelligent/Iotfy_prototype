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
import { TopExcursion } from './cards/TopExcursion';
import { TopOperators } from './cards/TopOperators';
import { RealTimeTemp, TempExcursions, TempAlerts } from './cards/RealTimeRow';
import { useLang } from './kit';
import { useRef } from 'react';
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
      <div style={row()}>
        <TopExcursion data={data} />
        <TopPerformance data={data} />
      </div>
      {/* 15 Dec 2026 (Azeem): Top Drivers (cargo temperature), full width. */}
      <div style={{ ...row(true), gridTemplateColumns: 'minmax(0,1fr)' }}>
        <TopOperators data={data} />
      </div>
    </div>
  );
}
