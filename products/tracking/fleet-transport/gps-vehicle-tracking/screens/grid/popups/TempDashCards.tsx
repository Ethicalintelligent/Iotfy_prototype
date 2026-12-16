// Temperature Details › the Dashboard's Temperature cards for this one vehicle (15 Dec 2026, the developer's
// request: every Dashboard temperature feature in Grid View for a single vehicle). The Dashboard's own
// cards (same code, look and texts) get a TempData that holds only this vehicle, so each card's figures
// are this vehicle's, in the Dashboard's order: Temperature Excursions | the popup's Events Today, Temperature
// Alert Summary | Reefer Expense Monitor, Temperature Graph | the popup's Today's Statistics, Humidity Graph |
// Time in Range (its days, `VehicleRange`). Fleet-only cards (Status
// Summary, Real-Time Temperature, Activity, Cargo Profile Distribution, Top Excursion) are left out: for
// one vehicle the popup's own Vehicle Info, Alerts and Events already show them. Demo data.
import { useMemo, useRef, type ReactNode } from 'react';
import { DarkTips } from '../../dash/temp/cards/darkTips';
import { FUEL_TYPE, fuelCost, useFuelRates } from '../../shared/fuel';
import type { TempData } from '../../dash/temp/data';
import type { FleetVehicle } from '../../dash/fuel/model';
import { Activity } from '../../dash/temp/cards/Activity';
import { AlertSummary } from '../../dash/temp/cards/AlertSummary';
import { CoolingExpense } from '../../dash/temp/cards/CoolingExpense';
import { HumidityTrend } from '../../dash/temp/cards/HumidityTrend';
import { TempExcursions } from '../../dash/temp/cards/RealTimeRow';
import { TempTrend } from '../../dash/temp/cards/TempTrend';
import { VehicleRange } from '../../dash/temp/cards/VehicleRange';
import '../../dash/fuel.css';
import type { PV } from './kit';

const row: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8 };

export function TempDashCards({ v, events }: { v: PV; events?: ReactNode }) {
  const rates = useFuelRates();
  const box = useRef<HTMLDivElement>(null);
  const fleet = v.tempFleet;
  const one = useMemo<TempData | null>(() => {
    if (!fleet) return null;
    const rate = fuelCost({ id: v.id, plate: v.plate, ownRate: v.fuelOwnRate ?? null }, FUEL_TYPE, rates).rate || 1.7;
    return {
      temp: { ...fleet, inputs: fleet.inputs.filter((i) => i.id === v.id), alerts: () => fleet.alerts().filter((a) => a.id === v.id) },
      fleet: [],
      byId: new Map([[v.id, { id: v.id, plate: v.plate, name: v.name } as unknown as FleetVehicle]]),
      positions: new Map(),
      rateOf: () => rate,
      basisOf: () => '',
      tagOf: () => null,
      version: 0,
      today: {} as TempData['today'],
      single: true,
    };
  }, [fleet, v.id, v.plate, v.name, v.fuelOwnRate, rates]);
  if (!one) return null;
  return (
    <div ref={box} className="dtt" data-dtt="" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <DarkTips root={box} />
      {/* the Dashboard's rows: Excursions (with this vehicle's events); Alert Summary | Reefer Expense;
          Temperature Graph | Temperature Activity Overview (this vehicle, last 7 days); Humidity Graph | Time in Range */}
      <div style={row} data-dft="1">
        <div className="dtt-rt" style={{ margin: 0, display: 'grid' }}>
          <TempExcursions data={one} />
        </div>
        {events}
      </div>
      <div style={row}>
        {/* the Reefer Expense card sets the row's height; the Alert Summary fills it and its rows scroll */}
        <div style={{ position: 'relative', minHeight: 0 }}>
          <div style={{ position: 'absolute', inset: 0, display: 'flex' }}>
            <AlertSummary data={one} />
          </div>
        </div>
        <CoolingExpense data={one} />
      </div>
      <div style={row}>
        <TempTrend data={one} />
        <Activity data={one} />
      </div>
      <div style={row}>
        <HumidityTrend data={one} />
        <VehicleRange data={one} id={v.id} />
      </div>
    </div>
  );
}
