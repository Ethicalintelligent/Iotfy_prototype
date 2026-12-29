// Grid View's vehicle popups → the Alerts page (29 Dec 2026, Heeba). The Alerts card's "View all" opens the page
// filtered to the vehicle (Fuel Details: also to the fuel alert types); a click on one alert opens it there: the
// vehicle's alert of the same type closest in time is selected (the popup's non-fuel alerts are their own demo,
// so the exact alert may not exist on the page; fuel alerts come from the same fuel data on both). The popups get
// the page switch from Grid View through this context (popups opened from Map View or Centralized Tracking have
// none, so no link and no click); the request travels in sessionStorage, as the Dashboard's "Open in Grid View".
import { createContext } from 'react';

export const ALERTS_OPEN_KEY = 'iotify-alerts-open-vehicle';

export interface AlertsRequest {
  vehicleId: string;
  /** limit the page's Alert name filter to these types (Fuel Details) */
  types?: string[];
  /** select the vehicle's alert of this type nearest this time of day (minutes, company time) */
  pick?: { type: string; minutes: number; id?: string };
}

/** Opens the Alerts page for a request, or null where the popup cannot leave its page. */
export const ViewAlertsContext = createContext<((req: AlertsRequest) => void) | null>(null);

/** The Alerts page's types for the fuel alerts the popups list. */
export const FUEL_ALERT_TYPES = ['FUEL_FILLING', 'FUEL_THEFT', 'FUEL_DRAIN', 'FUEL_MIN_THRESHOLD', 'FUEL_MAX_THRESHOLD', 'FUEL_SENSOR_OFFLINE'];

/** The company's geofence names, for the popups' alert texts (the same list the Alerts page draws from). */
export const AlertFencesContext = createContext<string[]>([]);
