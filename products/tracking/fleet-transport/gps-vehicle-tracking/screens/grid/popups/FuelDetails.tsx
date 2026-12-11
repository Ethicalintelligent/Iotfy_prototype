// Fuel Details popup (design of 10 Dec 2026, EIT Fuel monitoring prototype › Grid View › a card's
// "Fuel details"): its own tab right after Vehicle Details. Since 10 Dec 2026 (the developer's request)
// it opens with Vehicle Details' top row (Vehicle Info | Live Location | Alerts, `TopRow` in Details.tsx):
// Vehicle Info shows fuel sections instead of trip / operator / vehicle details (Fuel summary, Fuel info
// with the former "Fuel Info" card's rows and the fuel price Edit, Fuel sensor), the map shows the
// vehicle's location and Alerts lists today's fuel alerts. Then the whole Fuel section (FuelSection with
// its trends). The frame, header and tabs are the IT-0055 popup's. Figures are the shared fuel demo data
// (screens/shared/fuel.ts).
import { useState } from 'react';
import { FUEL_TYPE, SAR, fuelCost, useFuelRates } from '../../shared/fuel';
import { FuelPriceDialog } from '../../shared/FuelPriceDialog';
import { useFuelPrice } from '../fuel';
import { TopRow, VI, ViAddr, ViRow, fuelAlertRows, type InfoSection } from './Details';
import { Frame, type PopupKind } from './Frame';
import { FUEL_ICON, FuelSection } from './FuelSection';
import { I, TintChip, useToast, type PV } from './kit';

/** The design's small icons (Grid View `P`). */
const P = {
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  sensor: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/>',
  drop: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
};
/** The fuel status colour (the Fuel section's pill tones). */
const TONE_FG: Record<string, string> = {
  red: '#E1181B',
  amber: '#E8590C',
  green: 'var(--stx-fg-0b9467, #0B9467)',
  grey: 'var(--stx-fg-4b5563, #4B5563)',
};

/** Fuel cost per litre with the design's Edit button (Vehicle Info row look). */
function CostRow({ value, warn, onEdit }: { value: string; warn: boolean; onEdit: (() => void) | null }) {
  return (
    <div className="vi-row">
      <span>Fuel cost/litre</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
        <b title={value} style={warn ? { color: TONE_FG.amber } : undefined}>
          {value}
        </b>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            title="Edit fuel cost/litre"
            aria-label="Edit fuel cost per litre"
            style={{
              width: 20,
              height: 20,
              border: 'none',
              borderRadius: 6,
              background: 'var(--stx-bg-e6f5ef, #E6F5EF)',
              boxShadow: 'inset 0 0 0 1px var(--stx-ln-a9d8c3, #A9D8C3)',
              color: 'var(--stx-fg-0b6e58, #0B6E58)',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              padding: 0,
              flexShrink: 0,
            }}
          >
            <I d={P.edit} size={11} />
          </button>
        )}
      </span>
    </div>
  );
}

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
  const price = useFuelPrice();
  const toast = useToast();
  const [priceOpen, setPriceOpen] = useState(false);
  const fu = v.fuel;
  const rec = fu && fu.hasSensor ? fu : null;
  const nd = !rec || rec.noData;
  const c = fuelCost(
    { id: v.id, plate: v.plate, ownRate: v.fuelOwnRate },
    fu?.fuelType || FUEL_TYPE,
    rates,
  );
  const editPrice = price ? () => setPriceOpen(true) : null;
  const status = !fu ? 'No data' : !rec ? 'No sensor' : rec.status;
  const statusFg = rec ? (TONE_FG[rec.tone] ?? TONE_FG.grey) : TONE_FG.grey;
  const sensorState = !rec ? 'No sensor' : rec.offline ? 'Offline' : rec.noData ? 'No data' : 'Online';

  const sections: InfoSection[] = [
    {
      key: 'fsum',
      icon: FUEL_ICON,
      title: 'Fuel summary',
      body: (
        <>
          <div className="vi-stats">
            <div className="vi-stat">
              <span className="vi-sic vi-sic--g">
                <I d={FUEL_ICON} size={15} />
              </span>
              <span>
                <small>Fuel level</small>
                <b style={rec && !nd ? { color: statusFg } : undefined}>
                  {rec && !nd ? `${rec.levelL} L · ${rec.levelPct}%` : rec ? '—' : 'No sensor'}
                </b>
              </span>
            </div>
            <i />
            <div className="vi-stat">
              <span className="vi-sic vi-sic--o">
                <I d={VI.gauge} size={15} />
              </span>
              <span>
                <small>Consumed today</small>
                <b>{rec && !nd ? rec.consumed + ' L' : '—'}</b>
              </span>
            </div>
          </div>
          <div className="vi-trip">
            <div>
              <span className="vi-chip">
                <b>Last refuel:</b> {rec ? rec.lastRefuel.time : '—'}
              </span>
              <ViAddr t={rec?.lastRefuel.at || '—'} />
            </div>
            <i />
            <div>
              <span className="vi-chip">
                <b>Status:</b> <span style={{ color: statusFg, fontWeight: 700 }}>{status}</span>
              </span>
              <ViAddr
                t={
                  !rec
                    ? 'No fuel sensor fitted'
                    : nd
                      ? 'No reading yet'
                      : `Refuelled ${rec.refuel ? '+' + rec.refuel : 0} L today`
                }
              />
            </div>
          </div>
        </>
      ),
    },
    {
      key: 'finfo',
      icon: P.drop,
      title: 'Fuel info',
      body: (
        <>
          <ViRow l="Fuel type" val={fu?.fuelType || FUEL_TYPE} />
          <ViRow l="Region" val={c.region} />
          <CostRow
            value={c.rate ? SAR(c.rate) + (c.source === 'vehicle' ? ' · own rate' : '') : 'Not set'}
            warn={!c.rate}
            onEdit={editPrice}
          />
          <ViRow l="Tank capacity" val={rec?.capacity ? rec.capacity + ' L' : '—'} />
          <ViRow l="Mileage target" val={rec?.mileageTarget ? rec.mileageTarget + ' km/L' : '—'} />
        </>
      ),
    },
    {
      key: 'fsens',
      icon: P.sensor,
      title: 'Fuel sensor',
      body: (
        <>
          <ViRow l="Sensor status" val={sensorState} />
          <ViRow l="Sensor type" val={rec?.sensorType || '—'} />
          <ViRow l="Sensor ID" val={rec?.sensorId || '—'} />
          <ViRow l="Calibration" val={rec?.calibration || '—'} />
        </>
      ),
    },
  ];

  return (
    <Frame
      kind="fuel"
      head={v}
      icon={<I d={FUEL_ICON} size={16} />}
      title="Fuel Details"
      extra={<TintChip s={v.status} />}
      onNav={onNav}
      onClose={onClose}
    >
      <TopRow
        v={v}
        sections={sections}
        alerts={fuelAlertRows(v)}
        alertsSub="Fuel · today"
        emptyText="No fuel alerts today"
      />
      {fu ? (
        <FuelSection v={v} rates={rates} />
      ) : (
        <div className="pp-card" style={{ color: 'var(--stx-fg-4b5563, #4B5563)', fontSize: 14 }}>
          No fuel data for this vehicle yet.
        </div>
      )}
      <div className="dt-demo">Fuel readings, events and history: demo data</div>
      {priceOpen && price && (
        <FuelPriceDialog
          vehicles={price.vehicles}
          plate={v.plate}
          onClose={() => setPriceOpen(false)}
          onSaveOwn={price.saveOwn}
          onSaved={() => toast('Fuel price saved')}
        />
      )}
    </Frame>
  );
}
