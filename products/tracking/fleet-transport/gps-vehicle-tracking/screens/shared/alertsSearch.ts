// Opening the Alerts page with a search already typed (14 Dec 2026, dev/irfan: the Fuel Details popup's
// Alerts "View all" opens the Alerts page for that vehicle). Kept for the browser tab only, read once.
const KEY = 'iotify-alerts-search';

/** Remember the search for the Alerts page; call before navigating there. */
export function setAlertsSearch(text: string) {
  try {
    sessionStorage.setItem(KEY, text);
  } catch {
    /* storage blocked: the Alerts page opens without a search */
  }
}

/** The search handed over, if any (not removed: call `clearAlertsSearch` once it is applied). */
export function peekAlertsSearch(): string {
  try {
    return sessionStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export function clearAlertsSearch() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* storage blocked */
  }
}
