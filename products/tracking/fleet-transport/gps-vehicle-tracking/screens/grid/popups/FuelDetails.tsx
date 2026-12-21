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
  useFuelRates,
} from '../../shared/fuel';
import { FuelPriceDialog } from '../../shared/FuelPriceDialog';
import { FEV, fevDesc, fevName, useFuelPrice, useViewAlerts } from '../fuel';
import { unitText } from '../locales';
import { TopRow, VI, ViAddr, ViRow, type InfoSection, type TopAlert } from './Details';
import { fmt } from '../../dash/fuel/model';
import { ft, locTime, uL } from '../../dash/fuel/locales';
import { Frame, type PopupKind } from './Frame';
import { FUEL_ICON, FuelHistoryTable, FuelSection } from './FuelSection';
import { HIST_OPTS, PeriodPicker, historyDays } from './FuelTrends';
import { I, TintChip, useToast, type PV } from './kit';
import { pt } from './locales';

/** Today's fuel alerts in the Dashboard's Today Fuel Alerts wording (18 Dec 2026, CP-37; the plate is the
 *  popup's own, so it is not repeated): "Refilled from 10 L to 30 L", "Drop from 18 L to 12 L", "Fuel level 9%
 *  for 22 h", "Decreased to 10 L (min threshold 12 L)"; the time with seconds ("10:03:00 AM"). Leakage keeps
 *  its own text (not an alert on the Dashboard). Newest first, as before. */
function fuelTodayRows(v: PV): TopAlert[] {
  const f = v.fuel;
  if (!f?.hasSensor || f.noData) return [];
  const L = (pct: number) => fmt(Math.round(((f.capacity || 0) * pct) / 100)) + ' ' + uL();
  const two = (n: number) => String(n).padStart(2, '0');
  const hms = (t: number) => {
    const s = Math.round(t * 3600) % 86400;
    const H = Math.floor(s / 3600);
    return locTime(`${two(((H + 11) % 12) + 1)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)} ${H >= 12 ? 'PM' : 'AM'}`);
  };
  return f.events
    .slice()
    .reverse()
    .map((e) => ({
      title: fevName(e.kind),
      desc:
        e.kind === 'refuel'
          ? ft('fa.refilled', { b: L(e.before), a: L(e.after) })
          : e.kind === 'theft'
            ? ft('fa.drop', { b: L(e.before), a: L(e.after) })
            : e.kind === 'drain'
              ? e.hours
                ? ft('fa.drainFor', { p: e.after, h: fmt(e.hours) })
                : ft('fa.drainAt', { p: e.after })
              : e.kind === 'low'
                ? ft('fa.minTxt', { v: L(e.after), m: L(f.threshold) })
                : fevDesc(f, e),
      bg: FEV[e.kind][1],
      icon: FUEL_ICON,
      time: hms(e.t),
    }));
}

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
  const viewAlerts = useViewAlerts();
  const [priceOpen, setPriceOpen] = useState(false);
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
  const editPrice = price ? () => setPriceOpen(true) : null;
  /** Litres with their cost at the vehicle's fuel price ("5 L · SAR 8.30"; litres only without a price). */
  const litresCost = (l: number) =>
    unitText(`${l || 0} L`) + (c.rate ? ` · ${SAR((l || 0) * c.rate)}` : '');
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
          <div className="vi-stats" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
            <div className="vi-stat vi-stat--row">
              <span className="vi-sic vi-sic--g">
                <I d={FUEL_ICON} size={15} />
              </span>
              <span>
                <small>{pt('fuel.current')}</small>
                <b style={rec && !nd ? { color: statusFg } : undefined}>
                  <bdi>
                    {rec && !nd
                      ? // 15 Dec 2026 (the developer's request): the fuel in the tank with its value ("5 L · 40% · SAR 8.30")
                        unitText(`${rec.levelL} L`) +
                        ` · ${rec.levelPct}%` +
                        (c.rate ? ` · ${SAR(rec.levelL * c.rate)}` : '')
                      : rec
                        ? '—'
                        : pt('fuel.noSensor')}
                  </bdi>
                </b>
              </span>
            </div>
          </div>
          {/* 15 Dec 2026 (the developer's request): Refuelled today and Consumed today each on its own line, with
              their cost (they were side by side) */}
          <div className="vi-stats" style={{ gridTemplateColumns: 'minmax(0,1fr)', marginTop: 6 }}>
            <div className="vi-stat vi-stat--row">
              <span className="vi-sic vi-sic--g">
                <I d={P.drop} size={15} />
              </span>
              <span>
                {/* 15 Dec 2026 (the developer's request): today's number of refuels in brackets ("Refuelled today (1)"),
                    the same refuel events as the Fuel Activity Timeline's marks */}
                <small>
                  {pt('fuel.refuelled')}
                  {rec && !nd ? ` (${rec.events.filter((e) => e.kind === 'refuel' && e.litres).length})` : ''}
                </small>
                <b>
                  <bdi>{rec && !nd ? litresCost(rec.refuel) : '—'}</bdi>
                </b>
              </span>
            </div>
          </div>
          <div className="vi-stats" style={{ gridTemplateColumns: 'minmax(0,1fr)', marginTop: 6 }}>
            <div className="vi-stat vi-stat--row">
              <span className="vi-sic vi-sic--o">
                <I d={VI.gauge} size={15} />
              </span>
              <span>
                <small>{pt('fuel.consumed')}</small>
                <b>
                  <bdi>{rec && !nd ? litresCost(rec.consumed) : '—'}</bdi>
                </b>
              </span>
            </div>
          </div>
          <div className="vi-trip" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
            <div>
              <span className="vi-chip">
                <b>{pt('fuel.lastRefuel')}</b> <bdi>{rec ? rec.lastRefuel.time : '—'}</bdi>
              </span>
              <ViAddr t={rec?.lastRefuel.at || '—'} />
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
                body: <FuelHistoryTable fu={fu} days={histDays} />,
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
