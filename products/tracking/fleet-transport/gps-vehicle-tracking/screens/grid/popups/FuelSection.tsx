// Vehicle Details › Fuel (8 Dec 2026, dev/irfan; the developer's EIT Fuel monitoring prototype › Grid View ›
// Vehicle Details, its "Fuel" section): current level with the low-fuel threshold, today's figures (incl. fuel
// cost from the vehicle's own or its region's price), today's level chart, last 6 days, today's fuel events and
// the sensor (9 Dec 17:03 design layout: level card + six figure cards, chart | events, history | sensor). Figures are the shared fuel demo data (screens/shared/fuel.ts), labelled demo below the popup.
// The heading uses the popup's own section heading (IT-0055 "one heading style"); the body is the design's.
import { type CSSProperties } from 'react';
import { fuelCost, fuelTypeLabel, litres2, type FuelHistoryDay, type FuelRate, type FuelRecord } from '../../shared/fuel';
import { unitText } from '../locales';
import { pt } from './locales';
import { FuelAlertSummary } from './FuelAlertSummary';
import { FuelActivityTimeline } from './FuelActivity';
import { stTheme } from '../../smart-track/kit';
import { FuelTrends } from './FuelTrends';
import { FuelFlow } from './FuelFlow';
import { FuelCostDay } from './FuelCostDay';
import { FuelExpenses } from './FuelExpenses';
import { FuelLoss } from './FuelLoss';
import { FuelMileage } from './FuelMileage';
import { I, SectionHead, type PV } from './kit';

export const FUEL_ICON =
  '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/>';
/** Litres, km and km/L in the language shown. */
const U = unitText;

/** Fuel History as a table: since 14 Dec 2026 (the developer's request) the table view of the Fuel Details
 *  top row's map card (map / table switch), no longer its own card. Since 15 Dec 2026 (the developer's
 *  request) it shows the days of the period picked in the card header (Last 7 days, Last 30 days, Last month;
 *  newest first); the card scrolls the rows and the header row stays on top. */
export function FuelHistoryTable({ fu, days }: { fu: FuelRecord; days?: FuelHistoryDay[] }) {
  const num: CSSProperties = { padding: '8px 12px', textAlign: 'end' };
  const rows = days ?? fu.history;
  return (
    <div style={{ borderRadius: 10, boxShadow: 'inset 0 0 0 1px var(--stx-ln-e3e7ec, #E3E7EC)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, color: 'var(--stx-fg-0b1b2b, #0B1B2B)' }}>
        <thead>
          <tr style={{ textAlign: 'start' }}>
            {['Date', 'Distance', 'Consumed', 'Refuelled', 'Mileage'].map((h, i) => (
              <th
                key={h}
                style={{
                  padding: '9px 12px',
                  textAlign: i ? 'end' : 'start',
                  position: 'sticky',
                  top: 0,
                  zIndex: 1,
                  background: 'var(--stx-bg-bfe8da, #BFE8DA)',
                }}
              >
                {pt('fuel.hcol.' + h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((h) => (
            <tr key={h.date} style={{ borderTop: '1px solid var(--stx-ln-eef0f3, #EEF0F3)' }}>
              <td style={{ padding: '8px 12px', whiteSpace: 'nowrap', fontWeight: 600 }}>
                {h.date.replace(/ \d{4}$/, '')}
              </td>
              <td style={num}>{U(h.distance + ' km')}</td>
              <td style={num}>{U(litres2(h.consumed) + ' L')}</td>
              <td style={{ ...num, color: 'var(--stx-fg-0b9467, #0B9467)', fontWeight: 600 }}>
                {h.refuelled ? U('+' + litres2(h.refuelled) + ' L') : '—'}
              </td>
              <td
                style={{ ...num, fontWeight: 700, color: h.kmpl >= fu.mileageTarget ? 'var(--stx-fg-0b9467, #0B9467)' : 'var(--stx-fg-e8590c, #E8590C)' }}
              >
                {U(h.kmpl + ' km/L')}
              </td>
            </tr>
          ))}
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

  const c = fuelCost({ id: v.id, plate: v.plate, ownRate: v.fuelOwnRate }, fu.fuelType, rates);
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
          <FuelActivityTimeline v={v} f={fu} rate={c.rate} />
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
    </>
  );
}
