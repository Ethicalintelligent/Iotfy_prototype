// Temperature Details › the Dashboard's Temperature cards for this one vehicle (15 Dec 2026, the developer's
// request: every Dashboard temperature feature in Grid View for a single vehicle). The Dashboard's own
// cards (same code, look and texts) get a TempData that holds only this vehicle, so each card's figures
// are this vehicle's, in this order (16 Dec 2026, after the popup's Events Today card was removed): Temperature Excursions |
// Temperature Alert Summary, Time in Range (its days, `VehicleRange`) | Reefer Expense Monitor, Temperature
// Graph | Humidity Graph, Temperature Activity Overview (full width, last). Fleet-only cards (Status
// Summary, Real-Time Temperature, Activity, Cargo Profile Distribution, Top Excursion) are left out: for
// one vehicle the popup's own Vehicle Info and Alerts already show them. Demo data.
import { useMemo, useRef } from 'react';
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

export function TempDashCards({ v }: { v: PV }) {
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
      {/* rows (16 Dec 2026, the developer's request): Excursions | Alert Summary (as tall as Excursions, its rows
          scroll); Time in Range | Reefer Expense; Temperature Graph | Humidity Graph; Temperature Activity Overview
          (this vehicle, last 7 days; full width, last) */}
      <div style={row} data-dft="1">
        <div className="dtt-rt" style={{ margin: 0, display: 'grid' }}>
          <TempExcursions data={one} />
        </div>
        {/* Temperature Excursions sets the row's height; the Alert Summary fills it and its rows scroll */}
        <div style={{ position: 'relative', minHeight: 0 }}>
          <div style={{ position: 'absolute', inset: 0, display: 'flex' }}>
            <AlertSummary data={one} />
          </div>
        </div>
      </div>
      <div style={row}>
        <VehicleRange data={one} id={v.id} />
        <CoolingExpense data={one} />
      </div>
      <div style={row}>
        <TempTrend data={one} />
        <HumidityTrend data={one} />
      </div>
      <Activity data={one} />
    </div>
  );
}
