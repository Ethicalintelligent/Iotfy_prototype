// Fuel Monitoring (add-on N005 of GPS Vehicle Tracking) is shown only to companies that have it.
// Partner Admin › Customers › Plan and solutions adds or removes "GPS Fuel Monitoring", which is
// the company's N005 subscription in core.subscriptions. The rule (active subscription, what a
// subscription grants) is @iotify/core's `companyProducts`; this file only asks it.
import { useAuth } from '@iotify/auth';

/** The Fuel Monitoring add-on's product id (core.nodes). */
export const FUEL_MONITORING = 'N005';

/**
 * true when the signed-in company has Fuel Monitoring (Vehicle Solution + Fuel Monitoring):
 * Fuel dashboard, Fuel details, fuel widgets, alerts, reports, Fuel Pricing and the full
 * Fuel section in Manage › Vehicle. false = Vehicle Solution only (every fuel feature hidden).
 * `companyId` defaults to the signed-in company.
 */
export function useFuelMonitoring(companyId?: string | null): boolean {
  const auth = useAuth();
  const id = companyId ?? auth.companyId;
  if (!id || !auth.rules) return false;
  return auth.rules.companyProducts(String(id)).has(FUEL_MONITORING);
}
