// Vehicle Details › Fuel (8 Dec 2026, dev/irfan; the developer's EIT Fuel monitoring prototype › Grid View ›
// Vehicle Details, its "Fuel" section): current level with the low-fuel threshold, today's figures (incl. fuel
// cost from the vehicle's own or its region's price), today's level chart, last 6 days, today's fuel events and
// the sensor (9 Dec 17:03 design layout: level card + six figure cards, chart | events, history | sensor). Figures are the shared fuel demo data (screens/shared/fuel.ts), labelled demo below the popup.
// The heading uses the popup's own section heading (IT-0055 "one heading style"); the body is the design's.
import { useMemo, type CSSProperties } from 'react';
import { fuelCost, fuelTypeLabel, litres2, type FuelHistoryDay, type FuelRate, type FuelRecord } from '../../shared/fuel';
import { unitText } from '../locales';
import { pt } from './locales';
import { FuelAlertSummary } from './FuelAlertSummary';
import { FuelActivityTimeline } from './FuelActivity';
import { stTheme } from '../../smart-track/kit';
import { FuelTrends } from './FuelTrends';
import { FuelFlow } from './FuelFlow';
import { FuelCostDay, useVehicleFuelDays, type XZ } from './FuelCostDay';
import { FuelExpenses } from './FuelExpenses';
import { FuelLoss } from './FuelLoss';
import { FuelMileage } from './FuelMileage';
import { FuelDaily } from './FuelDaily';
import { I, SectionHead, type PV } from './kit';

export const FUEL_ICON =
  '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/>';
/** Litres, km and km/L in the language shown. */
const U = unitText;

/** Fuel History as a table: since 14 Dec 2026 (the developer's request) the table view of the Fuel Details
 *  top row's map card (map / table switch), no longer its own card. Since 15 Dec 2026 (the developer's
 *  request) it shows the days of the period picked in the card header (Last 7 days, Last 30 days, Last month;
 *  newest first); the card scrolls the rows and the header row stays on top.
 *  Since 30 Dec 2026 (prompt P-0166, the developer's screenshot): 12px text, lighter weights, the date with its
 *  year ("29 Dec 2026"), no Mileage column, and Theft and High consumption columns (Idle consumption was tried and removed the same day): each day's
 *  litres from `loss` (index = days ago, `useVehicleFuelDays`, the same figures as the Fuel Theft, Idle, High
 *  Consumption & Drain card); "—" for none. */
export function FuelHistoryTable({ fu, days, loss }: { fu: FuelRecord; days?: FuelHistoryDay[]; loss?: XZ[] }) {
  const num: CSSProperties = { padding: '7px 8px', textAlign: 'end', whiteSpace: 'nowrap' };
  const rows = days ?? fu.history;
  const now = new Date();
  const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  /** the row's day as days ago (its index in `loss`) */
  const ago = (date: string) => {
    const t = Date.parse(date);
    return Number.isFinite(t) ? Math.round((mid - t) / 86_400_000) : -1;
  };
  const lit = (l: number | undefined, color?: string) =>
    l && l > 0 ? <span style={color ? { color, fontWeight: 600 } : undefined}>{U(litres2(l) + ' L')}</span> : '—';
  return (
    <div style={{ borderRadius: 10, boxShadow: 'inset 0 0 0 1px var(--stx-ln-e3e7ec, #E3E7EC)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontWeight: 400, color: 'var(--stx-fg-0b1b2b, #0B1B2B)' }}>
        <thead>
          <tr style={{ textAlign: 'start' }}>
            {['Date', 'Distance', 'Consumed', 'Refuelled', 'Theft', 'High'].map((h, i) => (
              <th
                key={h}
                style={{
                  padding: '6px 8px',
                  fontWeight: 600,
                  lineHeight: 1.25,
                  whiteSpace: 'normal',
                  verticalAlign: 'middle',
                  textAlign: i ? 'end' : 'start',
                  position: 'sticky',
                  top: 0,
                  zIndex: 1,
                  background: 'var(--stx-bg-bfe8da, #BFE8DA)',
                }}
              >
                <span style={{ whiteSpace: 'normal', display: 'block' }}>{pt('fuel.hcol.' + h)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((h) => {
            const z = loss?.[ago(h.date)];
            return (
              <tr key={h.date} style={{ borderTop: '1px solid var(--stx-ln-eef0f3, #EEF0F3)' }}>
                <td style={{ padding: '7px 8px', whiteSpace: 'nowrap', fontWeight: 500 }}>{h.date}</td>
                <td style={num}>{U(h.distance + ' km')}</td>
                {/* P-0183: consumed = driving + idle + high consumption + theft (the Theft column's figure) */}
                <td style={num}>{U(litres2((h.consumed || 0) + (z ? z.thL : h.theft || 0)) + ' L')}</td>
                <td style={{ ...num, color: 'var(--stx-fg-009863, #009863)' }}>
                  {h.refuelled ? U('+' + litres2(h.refuelled) + ' L') : '—'}
                </td>
                <td style={num}>{lit(z ? z.thL : h.theft, 'var(--stx-fg-f90507, #F90507)')}</td>
                <td style={num}>{lit(z?.hcL)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Pill({ bg, fg, text }: { bg: string; fg: string; text: string }) {
  return (
    <span
      style={{
        marginInlineStart: 'auto',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        height: 24,
        padding: '0 10px',
        borderRadius: 999,
        background: bg,
        color: fg,
        fontSize: 13,
        fontWeight: 700,
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: fg }} />
      {text}
    </span>
  );
}

/** P-0183: the day's theft from the Dashboard's daily model (`useVehicleFuelDays`, the figure the Day-wise Overall Fuel
 *  Status, Fuel Theft / Idle / High Consumption & Drain and the Fuel History table already show) written into each
 *  history day, so every widget's Fuel consumed (driving + idle + high consumption + theft, `usedL`) and theft agree.
 *  The history record's own theft could differ (another demo source). Today keeps the live record's theft. */
function withModelTheft(fu: FuelRecord, loss: XZ[]): FuelRecord {
  if (!loss.length) return fu;
  const now = new Date();
  const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const fix = (arr: FuelHistoryDay[]) =>
    arr.map((h) => {
      const t = Date.parse(h.date);
      const n = Number.isFinite(t) ? Math.round((mid - t) / 86_400_000) : -1;
      const z = n > 0 ? loss[n] : undefined;
      return z ? { ...h, theft: z.thL } : h;
    });
  return { ...fu, history: fix(fu.history), history30: fix(fu.history30), history90: fix(fu.history90) };
}

export function FuelSection({ v, rates }: { v: PV; rates: FuelRate[] }) {
  const fu = v.fuel;
  if (!fu) return null;
  const icon = <I d={FUEL_ICON} size={16} />;
  if (!fu.hasSensor)
    return (
      <section aria-label={pt('fuel.section')} className="pp-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionHead
          icon={icon}
          tone="green"
          title={pt('fuel.section')}
          sub={pt('fuel.typeSub', { t: fuelTypeLabel(fu.fuelType) })}
          extra={<Pill bg="#EEF0F3" fg="#4B5563" text={pt('fuel.noSensor')} />}
        />
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: 16,
            borderRadius: 10,
            border: '1.5px dashed var(--stx-ln-d5dae0, #D5DAE0)',
            color: 'var(--stx-fg-4b5563, #4B5563)',
            fontSize: 15,
            fontWeight: 500,
          }}
        >
          <span style={{ display: 'grid', color: 'var(--stx-fg-8a94a6, #8A94A6)' }}>{icon}</span>
          {pt('fuel.noSensorText')}
        </div>
      </section>
    );

  return <FuelWidgets v={v} fu={fu} rates={rates} />;
}

/** The sensor widgets (own component so the daily model hook runs after FuelSection's early returns). */
function FuelWidgets({ v, fu: fu0, rates }: { v: PV; fu: FuelRecord; rates: FuelRate[] }) {
  const c = useMemo(
    () => fuelCost({ id: v.id, plate: v.plate, ownRate: v.fuelOwnRate }, fu0.fuelType, rates),
    [v.id, v.plate, v.fuelOwnRate, fu0.fuelType, rates],
  );
  const loss = useVehicleFuelDays(v, c, 95);
  const fu = useMemo(() => withModelTheft(fu0, loss), [fu0, loss]);
  // 10 Dec 2026 (the developer's request): Vehicle Details' widget layout, each part its own card with the
  // popup's section heading: Fuel Alert Summary | Fuel History, Fuel Status | Fuel Sensor, Fuel Level
  // Today (full width), Fuel vs Odometer | Average Fleet Mileage.
  return (
    <>
      {/* 11 Dec 2026 (the developer's request): Vehicle Details' Activity Timeline | Odometer Overview with
          fuel data only, first under the top row (FuelActivity.tsx). Since 14 Dec 2026 (the developer's
          requests) the rows are: Fuel Activity Timeline (full width); Fuel Consumption & Refuelling (FuelFlow.tsx)
          | Fuel vs Odometer; Fuel Alert Summary | Fuel Consumption Overview; Fuel Cost by Day | Fuel Consumption
          vs Cost; Fuel Expenses vs Idling Losses (half width) */}
      <div className="st-dash pp-dash fd-vt" data-st="" data-theme={stTheme()}>
        <div className="pp-dash-grid fd-vt__rows">
          <FuelActivityTimeline v={v} f={fu} rate={c.rate} days={loss} />
        </div>
      </div>
      <div className="fd-row fd-row--two">
        <FuelFlow f={fu} plate={v.plate} rate={c.rate} />
        <FuelTrends fu={fu} odometer={v.odometer} rate={c.rate} part="odo" />
      </div>
      {/* Fuel History is the table view of the top row's map card (FuelHistoryTable, FuelDetails.tsx, 14 Dec 2026).
          15 Dec 2026 (the developer's request): the Fuel Level chart card is removed; Fuel Alert Summary takes its
          place, Fuel Cost by Day takes Fuel Alert Summary's, and Fuel Expenses vs Idling Losses is full width. */}
      {/* 18 Dec 2026 (the developer's request): Fuel Consumption Overview removed from the popup; since the same day
          ("add the recommended widgets") the Dashboard's Fuel Theft, Idle & Drain pie for this vehicle takes the right
          half (FuelLoss.tsx). */}
      <div className="fd-row fd-row--two">
        <FuelAlertSummary f={fu} consPct={v.fuelConsPct} />
        <FuelLoss v={v} cost={c} />
      </div>
      <div className="fd-row fd-row--two">
        <FuelCostDay v={v} cost={c} />
        <FuelTrends fu={fu} odometer={v.odometer} rate={c.rate} part="cost" />
      </div>
      {/* 15 Dec 2026 (the developer's request): Fuel Expenses vs Idling Losses half width (left half); since 18 Dec 2026
          ("add the recommended widgets") Mileage vs Target, the Dashboard's Vehicle Performance for this vehicle by day,
          on the right (FuelMileage.tsx). */}
      <div className="fd-row fd-row--two">
        <FuelExpenses v={v} cost={c} />
        <FuelMileage fu={fu} />
      </div>
      {/* 30 Dec 2026 (prompt P-0172): Daily Consumption & Refuelling, full width, last (FuelDaily.tsx) */}
      <div className="fd-row">
        <FuelDaily fu={fu} plate={v.plate} rate={c.rate} />
      </div>
    </>
  );
}
