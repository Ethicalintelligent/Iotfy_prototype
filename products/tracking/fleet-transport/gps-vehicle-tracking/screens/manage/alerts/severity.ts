// The default severity of each alert type in Manage › Alert Configuration: the value a new rule's
// form starts with. Shared with the Alerts page, which shows it when a vehicle has no rule of its own.
import { useEffect, useMemo } from 'react';
import { useAlertRuleTemplates } from '@iotify/data';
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

/* ------------------------------------------------------------------ Partner Portal severity */
// Jameel's bug sheet #77 (17 Dec 2026): each alert type's severity is fixed in the Partner Portal
// (Setup › Default alerts, gps.alert_rule_templates.params.severity of this product). Alert
// Configuration shows it view-only and saves it; the Alerts page shows it. An alert type the
// Partner Portal has not set uses the default above.

const LEVELS = new Set(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
let partner = new Map<string, string>();

/** The severity of an alert type (Alert Configuration code): the Partner Portal's, else the default. */
export function alertSeverity(code: string): string | null {
  return partner.get(code) ?? defaultSeverity(code);
}
/** Whether the Partner Portal has set this alert type's severity. */
export const partnerSetSeverity = (code: string): boolean => partner.has(code);

/** Loads the Partner Portal's severities (product N004) and puts them in force. */
export function usePartnerSeverities(): { ready: boolean; key: string } {
  const q = useAlertRuleTemplates({ product_id: 'N004' });
  const map = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of q.data ?? []) {
      const s = (t.params as { severity?: string } | null)?.severity;
      if (s && LEVELS.has(s)) m.set(t.event_type, s);
    }
    return m;
  }, [q.data]);
  partner = map; // set during render, so the first render already uses it
  useEffect(() => {
    partner = map;
  }, [map]);
  return { ready: !q.isLoading, key: [...map].join(',') };
}
