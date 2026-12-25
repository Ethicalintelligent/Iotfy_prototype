/**
 * One distance format for every fuel screen (bug sheet row 4, 25 Dec 2026): always one decimal
 * ("0.4", "12.3", "120.0"), Western digits, thousands with a comma ("1,204.5"). The unit ("km") is
 * added by each page's own unit text. Used by the Dashboard Fuel tab, Grid View's Fuel Details pop-up
 * and Tracking › Track History, so a short trip never reads "0 km" on one screen and "0.374 km" on
 * another.
 */
export const km1 = (n: number | null | undefined): string =>
  (Math.round(Number(n || 0) * 10) / 10).toLocaleString('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
