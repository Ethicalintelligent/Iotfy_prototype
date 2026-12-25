import { SAR, SAR0 } from './fuel';

/**
 * Cost figures when no fuel price is set (bug sheet row 19, 25 Dec 2026). A litre figure is real even
 * without a price, but its cost is not "SAR 0": with no price behind it (no vehicle price, no city
 * price, no default price: `fuelCost(...).source === 'none'`, rate 0) the cost shows `none` instead:
 * "—" where space is tight (tiles, pills, table cells, chart tips), the page's "No fuel price set"
 * text in list rows. Litre figures are unchanged.
 */
export const NO_PRICE_DASH = '—';

/** A whole amount ("SAR 1,234"), or `none` without a price. */
export const cost0 = (n: number, priced: boolean, none: string = NO_PRICE_DASH): string =>
  priced ? SAR0(n) : none;

/** An amount with 2 decimals ("SAR 1.66"), or `none` without a price. */
export const cost2 = (n: number, priced: boolean, none: string = NO_PRICE_DASH): string =>
  priced ? SAR(n) : none;
