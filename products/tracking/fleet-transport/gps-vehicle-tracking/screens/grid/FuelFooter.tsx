// Grid View footer (fuel design, 8 Dec 2026): "Avg fuel price SAR 1.66 – 2.24 / L · 3 regions [Edit]" on the
// left, the pager ("Showing … · Demo data") in the middle, today's date on the right (fuel.css, .eit-gfoot).
import type { ReactNode } from 'react';
import { dayStr, rateNote, rateRange, type FuelRate } from '../shared/fuel';
import { Icon } from './icons';

export function FuelFooter({
  rates,
  onEdit,
  children,
}: {
  rates: FuelRate[];
  onEdit: () => void;
  /** the pager */
  children: ReactNode;
}) {
  return (
    <div className="eit-gfoot">
      <span className="eit-gfoot__l">
        <span style={{ color: '#12955F' }}>
          <Icon name="fuel" size={15} />
        </span>
        Avg fuel price <b style={{ color: '#0B1B2B' }}>{rateRange(rates)}</b>
        <span style={{ fontSize: 11 }}>{rateNote(rates)}</span>
        <button type="button" title="Edit average fuel price per litre by region" onClick={onEdit}>
          <Icon name="edit" size={14} />
          Edit
        </button>
      </span>
      <div style={{ justifySelf: 'center', minWidth: 0 }}>{children}</div>
      <span className="eit-gfoot__r">Today, {dayStr(0).slice(0, 6)}</span>
    </div>
  );
}
