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
  fuelStatusLabel,
  fuelTypeLabel,
  regionLabel,
  useFuelRates,
} from '../../shared/fuel';
import { FuelPriceDialog } from '../../shared/FuelPriceDialog';
import { useFuelPrice } from '../fuel';
import { unitText } from '../locales';
import { FUEL_ALERT_TYPES } from './viewAlerts';
import { TopRow, VI, ViAddr, ViRow, fuelAlertRows, type InfoSection } from './Details';
import { Frame, type PopupKind } from './Frame';
import { FUEL_ICON, FuelSection } from './FuelSection';
import { I, TintChip, useToast, type PV } from './kit';
import { pt } from './locales';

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
      <span>{pt('fuel.costL')}</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
        <b title={value} style={warn ? { color: TONE_FG.amber } : undefined}>
          {value}
        </b>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            title={pt('fuel.editTitle')}
            aria-label={pt('fuel.editAria')}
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
  const status = !fu ? pt('fuel.noDataPill') : !rec ? pt('fuel.noSensor') : fuelStatusLabel(rec.status);
  const statusFg = rec ? (TONE_FG[rec.tone] ?? TONE_FG.grey) : TONE_FG.grey;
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
      body: (
        <>
          <div className="vi-stats">
            <div className="vi-stat">
              <span className="vi-sic vi-sic--g">
                <I d={FUEL_ICON} size={15} />
              </span>
              <span>
                <small>{pt('fuel.fuelLevel')}</small>
                <b style={rec && !nd ? { color: statusFg } : undefined}>
                  <bdi>
                    {rec && !nd
                      ? unitText(`${rec.levelL} L`) + ` · ${rec.levelPct}%`
                      : rec
                        ? '—'
                        : pt('fuel.noSensor')}
                  </bdi>
                </b>
              </span>
            </div>
            <i />
            <div className="vi-stat">
              <span className="vi-sic vi-sic--o">
                <I d={VI.gauge} size={15} />
              </span>
              <span>
                <small>{pt('fuel.consumed')}</small>
                <b>
                  <bdi>{rec && !nd ? unitText(rec.consumed + ' L') : '—'}</bdi>
                </b>
              </span>
            </div>
          </div>
          <div className="vi-trip">
            <div>
              <span className="vi-chip">
                <b>{pt('fuel.lastRefuel')}</b> <bdi>{rec ? rec.lastRefuel.time : '—'}</bdi>
              </span>
              <ViAddr t={rec?.lastRefuel.at || '—'} />
            </div>
            <i />
            <div>
              <span className="vi-chip">
                <b>{pt('fuel.statusL')}</b> <span style={{ color: statusFg, fontWeight: 700 }}>{status}</span>
              </span>
              <ViAddr
                t={
                  !rec
                    ? pt('fuel.noSensorFitted')
                    : nd
                      ? pt('fuel.noReading')
                      : pt('fuel.refuelledToday', {
                          v: unitText(`${rec.refuel ? '+' + rec.refuel : 0} L`),
                        })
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
      title: pt('fuel.infoAria'),
      body: (
        <>
          <ViRow l={pt('fuel.fuelType')} val={fuelTypeLabel(fu?.fuelType || FUEL_TYPE)} />
          <ViRow l={pt('fuel.region')} val={regionLabel(c.region)} />
          <CostRow
            value={
              c.rate
                ? SAR(c.rate) + (c.source === 'vehicle' ? pt('fuel.ownRate') : '')
                : pt('fuel.notSet')
            }
            warn={!c.rate}
            onEdit={editPrice}
          />
          <ViRow
            l={pt('fuel.tank')}
            val={rec?.capacity ? unitText(rec.capacity + ' L') : '—'}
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
        alerts={fuelAlertRows(v)}
        alertsSub={pt('fuel.alertsSub')}
        emptyText={pt('fuel.noAlerts')}
        label
        alertTypes={FUEL_ALERT_TYPES}
      />
      {fu ? (
        <FuelSection v={v} rates={rates} />
      ) : (
        <div className="pp-card" style={{ color: 'var(--stx-fg-4b5563, #4B5563)', fontSize: 14 }}>
          {pt('fuel.noData')}
        </div>
      )}
      <div className="dt-demo">{pt('fuel.demo')}</div>
      {priceOpen && price && (
        <FuelPriceDialog
          vehicles={price.vehicles}
          plate={v.plate}
          onClose={() => setPriceOpen(false)}
          onSaveOwn={price.saveOwn}
          onSaved={() => toast(pt('fuel.saved'))}
        />
      )}
    </Frame>
  );
}
