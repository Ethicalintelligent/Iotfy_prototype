// The default severity of each alert type in Manage › Alert Configuration: the value a new rule's
// form starts with. Shared with the Alerts page, which shows it when a vehicle has no rule of its own.
import { ALERT_DATA } from './alertData';

/** IT-0063: default severities that differ from the generated data (the MVTS - Configuration design). */
export const REF_SEVERITY: Record<string, string> = {
  OVERSPEED: 'HIGH',
  POWER_CUT: 'HIGH',
  ANTI_THEFT: 'HIGH',
  TOWED: 'HIGH',
  FUEL_THEFT: 'HIGH',
  SOS: 'CRITICAL',
  PANIC: 'CRITICAL',
  MAINTENANCE_DUE: 'LOW',
  SCHEDULED_MAINTENANCE: 'LOW',
};

const DEFAULTS = new Map(
  (ALERT_DATA.types as unknown as { code: string; defaultSeverity?: string }[]).map((t) => [
    t.code,
    REF_SEVERITY[t.code] ?? t.defaultSeverity ?? 'MEDIUM',
  ]),
);

/** Alert Configuration's default severity for an alert type code, or null for a type it does not configure. */
export function defaultSeverity(code: string): string | null {
  return DEFAULTS.get(code) ?? null;
}
