// Fuel Details popup (design of 10 Dec 2026, EIT Fuel monitoring prototype › Grid View › a card's
// "Fuel details"): its own tab right after Vehicle Details. Since 10 Dec 2026 (the developer's request)
// it opens with Vehicle Details' top row (Vehicle Info | Live Location | Alerts, `TopRow` in Details.tsx):
// Vehicle Info shows fuel sections instead of trip / operator / vehicle details (Fuel summary, Fuel info
// with the former "Fuel Info" card's rows and the fuel price Edit, Fuel sensor), the map shows the
// vehicle's location and Alerts lists today's fuel alerts. Then the whole Fuel section (FuelSection with
// its trends). The frame, header and tabs are the IT-0055 popup's. Figures are the shared fuel demo data
// (screens/shared/fuel.ts).
import { useState } from 'react';
import {
  FUEL_TYPE,
  SAR,
  fuelCost,
  fuelTypeLabel,
  litres2,
  useFuelRates,
} from '../../shared/fuel';
import { fuelAlertText, fuelEventParts } from '../../shared/fuelAlertText';
import { FEV, fevDesc, fevName, useViewAlerts } from '../fuel';
import { unitText } from '../locales';
import { TopRow, ViRow, type InfoSection, type TopAlert } from './Details';
import { locTime } from '../../dash/fuel/locales';
import { Frame, type PopupKind } from './Frame';
import { FUEL_ICON, FuelHistoryTable, FuelSection } from './FuelSection';
import { useVehicleFuelDays } from './FuelCostDay';
import { HIST_OPTS, PeriodPicker, historyDays } from './FuelTrends';
import { I, TintChip, type PV } from './kit';
import { pt } from './locales';

/** Today's fuel alerts in the one fuel alert wording of the Alerts page and the Dashboard (25 Dec 2026, fuel
 *  bug sheet row 14, shared/fuelAlertText.ts; the plate is the popup's own, so it is not repeated), at the
 *  event's own start time with seconds ("10:03:00 AM"), the same time as the Alerts page and Track History's
 *  fuel chart (row 10). Leakage keeps its own text (not an alert on the Dashboard). Newest first, as before. */
function fuelTodayRows(v: PV): TopAlert[] {
  const f = v.fuel;
  if (!f?.hasSensor || f.noData) return [];
  const two = (n: number) => String(n).padStart(2, '0');
  const hms = (t: number) => {
    const s = Math.round(t * 3600) % 86400;
    const H = Math.floor(s / 3600);
    return locTime(`${two(((H + 11) % 12) + 1)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)} ${H >= 12 ? 'PM' : 'AM'}`);
  };
  return f.events
    .slice()
    .reverse()
    .map((e) => {
      const parts = fuelEventParts(f, e);
      return {
        title: fevName(e.kind),
        desc: parts ? fuelAlertText(parts) : fevDesc(f, e),
        bg: FEV[e.kind][1],
        icon: FUEL_ICON,
        time: hms(e.hour),
      };
    });
}

/** The design's small icons (Grid View `P`). */
const P = {
  sensor: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/>',
  drop: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
};
export function FuelDetailsPopup({
  v,
  onNav,
  onClose,
}: {
  v: PV;
  onNav: (k: PopupKind, v: PV) => void;
  onClose: () => void;
}) {
  const rates = useFuelRates();
  const viewAlerts = useViewAlerts();
  // Fuel History's period (15 Dec 2026, the developer's request: more than 6 days, with a filter)
  const [histP, setHistP] = useState('7');
  const fu = v.fuel;
  const histDays = fu?.hasSensor
    ? [...(historyDays(fu.history90 ?? fu.history30 ?? fu.history, histP) ?? [])].reverse()
    : [];
  const histLabel = pt('fuel.' + HIST_OPTS.find((o) => o[0] === histP)![1]);
  const rec = fu && fu.hasSensor ? fu : null;
  const nd = !rec || rec.noData;
  const c = fuelCost(
    { id: v.id, plate: v.plate, ownRate: v.fuelOwnRate },
    fu?.fuelType || FUEL_TYPE,
    rates,
  );
  // Fuel History's Theft and High consumption per day (P-0166): index = days ago, enough for Last month
  const histLoss = useVehicleFuelDays(v, c, 95);
  /** Litres with their cost at the vehicle's fuel price ("5 L (SAR 8.30)"; litres only without a price). */
  const litresCost = (l: number) =>
    unitText(`${litres2(l)} L`) + (c.rate ? ` (${SAR((l || 0) * c.rate)})` : '');
  const sensorState = !rec
    ? pt('fuel.noSensor')
    : rec.offline
      ? pt('fuel.offline')
      : rec.noData
        ? pt('fuel.noDataPill')
        : pt('fuel.online');

  const sections: InfoSection[] = [
    {
      key: 'fsum',
      icon: FUEL_ICON,
      title: pt('fuel.summary'),
      // 30 Dec 2026 (the developer's request, P-0154): the same plain label | value rows as Fuel info, no boxes or
      // icons; the current level as "41.60 L (SAR 70.30)" with the percentage on its own row; last refuel and its
      // place on one row; brackets instead of dots and no Consumed today (same day).
      body: (
        <>
          <ViRow
            l={pt('fuel.current')}
            val={
              rec && !nd
                ? unitText(`${litres2(rec.levelL)} L`) + (c.rate ? ` (${SAR(rec.levelL * c.rate)})` : '')
                : rec
                  ? '—'
                  : pt('fuel.noSensor')
            }
          />
          <ViRow l={pt('fuel.levelPctRow')} val={rec && !nd ? `${rec.levelPct}%` : '—'} />
          {/* today's number of refuels in brackets (15 Dec 2026), the Fuel Activity Timeline's refuel marks */}
          <ViRow
            l={
              pt('fuel.refuelled') +
              (rec && !nd ? ` (${rec.events.filter((e) => e.kind === 'refuel' && e.litres).length})` : '')
            }
            val={rec && !nd ? litresCost(rec.refuel) : '—'}
          />
          <ViRow
            l={pt('fuel.lastRefuel').replace(/[:：]\s*$/, '')}
            val={rec ? (rec.lastRefuel.time || '—') + (rec.lastRefuel.at ? ` (${rec.lastRefuel.at})` : '') : '—'}
          />
        </>
      ),
    },
    {
      key: 'finfo',
      icon: P.drop,
      title: pt('fuel.infoAria'),
      body: (
        <>
          <ViRow l={pt('fuel.fuelType')} val={fuelTypeLabel(fu?.fuelType || FUEL_TYPE)} />
          <ViRow
            l={pt('fuel.tank')}
            val={rec?.capacity ? unitText(litres2(rec.capacity) + ' L') : '—'}
          />
          <ViRow
            l={pt('fuel.mileageTarget')}
            val={rec?.mileageTarget ? unitText(rec.mileageTarget + ' km/L') : '—'}
          />
        </>
      ),
    },
    {
      key: 'fsens',
      icon: P.sensor,
      title: pt('fuel.sensor'),
      body: (
        <>
          <ViRow l={pt('fuel.sensorStatus')} val={sensorState} />
          <ViRow l={pt('fuel.sensorType')} val={rec?.sensorType || '—'} />
          <ViRow l={pt('fuel.sensorId')} val={rec?.sensorId || '—'} />
          <ViRow l={pt('fuel.calibration')} val={rec?.calibration || '—'} />
        </>
      ),
    },
  ];

  return (
    <Frame
      kind="fuel"
      head={v}
      icon={<I d={FUEL_ICON} size={16} />}
      title={pt('fuel.title')}
      extra={<TintChip s={v.status} />}
      onNav={onNav}
      onClose={onClose}
    >
      <TopRow
        v={v}
        sections={sections}
        // 18 Dec 2026 (as the Dashboard's Today Fuel Alerts): title, subtitle, wording, seconds and row layout
        alerts={fuelTodayRows(v)}
        alertsTitle={pt('fuel.todayAlerts')}
        timeOnTop
        // no subtitle (18 Dec 2026, the developer's request)
        alertsSub=''
        emptyText={pt('fuel.noAlerts')}
        label
        onViewAll={viewAlerts ? () => viewAlerts(v.plate) : undefined}
        table={
          fu?.hasSensor
            ? {
                title: pt('fuel.histTitle'),
                sub: histLabel,
                body: <FuelHistoryTable fu={fu} days={histDays} loss={histLoss} />,
                extra: <PeriodPicker value={histP} onChange={setHistP} opts={HIST_OPTS} />,
              }
            : undefined
        }
      />
      {fu ? (
        <FuelSection v={v} rates={rates} />
      ) : (
        <div className="pp-card" style={{ color: 'var(--stx-fg-4b5563, #4B5563)', fontSize: 14 }}>
          {pt('fuel.noData')}
        </div>
      )}
      <div className="dt-demo">{pt('fuel.demo')}</div>
    </Frame>
  );
}
