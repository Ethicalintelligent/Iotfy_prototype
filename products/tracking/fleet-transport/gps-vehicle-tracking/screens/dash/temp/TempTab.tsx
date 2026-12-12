// Temperature Monitoring add-on (N006): the Dashboard's Temperature tab, the approved
// "EIT Vehicle Tracking + Temperature" design's Dashboard › Temperature tab in React. Cards in the
// design's order and rows; every figure is demo temperature / humidity data (shared/temp.ts) on the
// company's vehicles, labelled "Demo data" in the tab row (root CLAUDE.md §8).
import type { TempData } from './data';
import { StatusSummary } from './cards/StatusSummary';
import { CoolingExpense } from './cards/CoolingExpense';
import { AlertSummary } from './cards/AlertSummary';
import { Activity } from './cards/Activity';
import { HumidityTrend } from './cards/HumidityTrend';
import { RangeSummary } from './cards/RangeSummary';
import { TempTrend } from './cards/TempTrend';
import { ProfileDistribution } from './cards/ProfileDistribution';
import { TopExcursion } from './cards/TopExcursion';
import { RealTimeTemp, TempExcursions, TempAlerts } from './cards/RealTimeRow';
import { useLang } from './kit';

const row = (last = false): React.CSSProperties => ({
  padding: last ? '8px 0 14px' : '8px 0 0',
  display: 'grid',
  gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
  gap: 8,
});

export function TempTab({ data, onNavigate }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  return (
    <div className="dtt" data-dtt="">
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
      {/* 11 Dec 2026 (the developer's requests): the new Temperature Trend (one vehicle's temperature
          against its range) on the left, Activity Overview on the right. Temperature Deviation Summary removed. */}
      <div style={row()}>
        <TempTrend data={data} />
        <Activity data={data} />
      </div>
      {/* Humidity Trend | Time in Range Summary in one row (11 Dec 2026, the developer's request). */}
      <div style={row()}>
        <HumidityTrend data={data} />
        <RangeSummary data={data} />
      </div>
      <div style={row(true)}>
        <ProfileDistribution data={data} />
        <TopExcursion data={data} />
      </div>
    </div>
  );
}
