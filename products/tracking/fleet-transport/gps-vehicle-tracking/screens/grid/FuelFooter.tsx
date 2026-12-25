// Grid View footer (fuel design, 8 Dec 2026): "Avg fuel price SAR 1.66 – 2.24 / L · 3 regions [Edit]" on the
// left, the pager ("Showing … · Demo data") in the middle, today's date on the right (fuel.css, .eit-gfoot).
import type { ReactNode } from 'react';
import { useT } from '@iotify/ui';
import { dayStr, rateNote, rateRange, type FuelRate } from '../shared/fuel';
import { Icon } from './icons';
import { NS } from './locales';

export function FuelFooter({
  rates,
  onEdit,
  show = true,
  children,
}: {
  rates: FuelRate[];
  /** false = the company has no Fuel Monitoring (N005): only the pager, as before the fuel design */
  show?: boolean;
  onEdit: () => void;
  /** the pager */
  children: ReactNode;
}) {
  const t = useT(NS);
  if (!show) return <>{children}</>;
  return (
    <div className="eit-gfoot">
      <span className="eit-gfoot__l">
        <span style={{ color: 'var(--st-a-green, #12955F)' }}>
          <Icon name="fuel" size={15} />
        </span>
        {t('footer.avgFuelPrice')} <b style={{ color: 'var(--stx-fg-0b1b2b, #0B1B2B)' }}><bdi>{rateRange(rates)}</bdi></b>
        <span style={{ fontSize: 11 }}>{rateNote(rates)}</span>
        <button type="button" title={t('footer.editTitle')} onClick={onEdit}>
          <Icon name="edit" size={14} />
          {t('footer.edit')}
        </button>
      </span>
      <div style={{ justifySelf: 'center', minWidth: 0 }}>{children}</div>
      <span className="eit-gfoot__r">{t('footer.today', { day: dayStr(0).slice(0, 6) })}</span>
    </div>
  );
}
