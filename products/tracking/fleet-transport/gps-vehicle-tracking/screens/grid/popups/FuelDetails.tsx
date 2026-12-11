// Fuel Details popup (design of 10 Dec 2026, EIT Fuel monitoring prototype › Grid View › a card's
// "Fuel details"): its own tab right after Vehicle Details. A "Fuel Info" card (vehicle number, fuel
// type, region, fuel cost per litre with Edit, tank capacity, mileage target), then the whole Fuel
// section that was in Vehicle Details until then (FuelSection with its trends). The frame, header and
// tabs are the IT-0055 popup's. Figures are the shared fuel demo data (screens/shared/fuel.ts).
import { useState, type ReactNode } from 'react';
import { FUEL_TYPE, SAR, fuelCost, fuelTypeLabel, regionLabel, useFuelRates } from '../../shared/fuel';
import { unitText } from '../locales';
import { pt } from './locales';
import { FuelPriceDialog } from '../../shared/FuelPriceDialog';
import { useFuelPrice } from '../fuel';
import { Frame, type PopupKind } from './Frame';
import { FUEL_ICON, FuelSection } from './FuelSection';
import { I, TintChip, useToast, type PV } from './kit';

/** The design's small row icons (Grid View `P`). */
const P = {
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
};

interface InfoRow {
  icon: string;
  label: string;
  value: string;
  weight: number;
  fg: string;
  edit?: boolean;
}

function Row({ r, onEdit }: { r: InfoRow; onEdit: (() => void) | null }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '9px 0',
        borderBottom: '1px solid #F1F3F5',
        fontSize: 13,
        minWidth: 0,
      }}
    >
      <span style={{ display: 'grid', color: '#0B9467' }}>
        <I d={r.icon} size={16} />
      </span>
      <span style={{ flex: 1, color: '#2B3644', fontWeight: 500 }}>{r.label}</span>
      <span style={{ fontWeight: r.weight, color: r.fg, textAlign: 'end' }}>
        <bdi>{r.value}</bdi>
      </span>
      {r.edit && onEdit && (
        <button
          type="button"
          onClick={onEdit}
          title={pt('fuel.editTitle')}
          aria-label={pt('fuel.editAria')}
          style={{
            width: 26,
            height: 26,
            border: 'none',
            borderRadius: 7,
            background: '#E6F5EF',
            boxShadow: 'inset 0 0 0 1px #A9D8C3',
            color: '#0B6E58',
            display: 'grid',
            placeItems: 'center',
            cursor: 'pointer',
            padding: 0,
            flexShrink: 0,
          }}
        >
          <I d={P.edit} size={13} />
        </button>
      )}
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label={pt('fuel.infoAria')}
      className="pp-card"
      style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          paddingBottom: 10,
          borderBottom: '1px solid #EEF0F3',
        }}
      >
        <span
          style={{
            width: 34,
            height: 34,
            borderRadius: 9,
            background: '#0B9467',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <I d={FUEL_ICON} size={16} />
        </span>
        <span style={{ flex: 1, fontSize: 15, fontWeight: 700 }}>{pt('fuel.info')}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', columnGap: 24 }}>
        {children}
      </div>
    </section>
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
  const c = fuelCost(
    { id: v.id, plate: v.plate, ownRate: v.fuelOwnRate },
    fu?.fuelType || FUEL_TYPE,
    rates,
  );
  const DARK = '#0B1B2B';
  const rows: InfoRow[] = [
    { icon: P.hash, label: pt('fuel.vehicleNo'), value: v.plate, weight: 700, fg: DARK },
    { icon: FUEL_ICON, label: pt('fuel.fuelType'), value: fuelTypeLabel(fu?.fuelType || FUEL_TYPE), weight: 600, fg: DARK },
    { icon: P.pin, label: pt('fuel.region'), value: regionLabel(c.region), weight: 600, fg: DARK },
    {
      icon: FUEL_ICON,
      label: pt('fuel.costL'),
      value: c.rate ? SAR(c.rate) + (c.source === 'vehicle' ? pt('fuel.ownRate') : '') : pt('fuel.notSet'),
      weight: 700,
      fg: c.rate ? DARK : '#E8590C',
      edit: true,
    },
    {
      icon: FUEL_ICON,
      label: pt('fuel.tank'),
      value: rec?.capacity ? unitText(rec.capacity + ' L') : '—',
      weight: 700,
      fg: DARK,
    },
    {
      icon: FUEL_ICON,
      label: pt('fuel.mileageTarget'),
      value: rec?.mileageTarget ? unitText(rec.mileageTarget + ' km/L') : '—',
      weight: 600,
      fg: DARK,
    },
  ];
  const editPrice = price ? () => setPriceOpen(true) : null;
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
      <Card>
        {rows.map((r) => (
          <Row key={r.label} r={r} onEdit={editPrice} />
        ))}
      </Card>
      {fu ? (
        <FuelSection v={v} rates={rates} />
      ) : (
        <div className="pp-card" style={{ color: '#4B5563', fontSize: 14 }}>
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
