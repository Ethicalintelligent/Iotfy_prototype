// Bug #58 (Jameel's bug sheet, 12 Dec 2026): the No Transmission threshold comes from the Partner
// Portal (Customers › company › Operations › "No Transmission threshold"), not from Alert
// Configuration. It decides both when a vehicle's status becomes No transmit (every page) and when
// the No Transmission alert fires (the same moment).
//
// Stored per company in the existing gps.rule_settings table (Jameel's choice: no new table):
//   source_table 'core.company', source_id = the company id, settings { no_transmission_min }.
// No row = the Partner Portal's platform default (1440 min). The value is loaded once per screen
// (screens/lazy.tsx) and read synchronously by the pages' status rules through noTransmitMs().
import { useEffect } from 'react';
import { useRuleSettings } from '@iotify/data';

/** gps.rule_settings.source_table of company-level settings. */
export const COMPANY_SETTINGS_SOURCE = 'core.company';
/** The settings key of the threshold (minutes). */
export const NO_TRANSMIT_KEY = 'no_transmission_min';
/** The Partner Portal's platform default (Company settings › No Transmission threshold). */
export const DEFAULT_NO_TRANSMIT_MIN = 1440;
/** The Partner Portal's allowed range. */
export const NO_TRANSMIT_RANGE = { min: 15, max: 2880 } as const;

let minutes = DEFAULT_NO_TRANSMIT_MIN;

/** The threshold now in force, in minutes. */
export const noTransmitMinutes = (): number => minutes;
/** The threshold now in force, in milliseconds (time without data before No transmit). */
export const noTransmitMs = (): number => minutes * 60_000;

/** A stored value as minutes within the Partner Portal's range, or null when it is not usable. */
export function parseNoTransmitMinutes(settings: unknown): number | null {
  const raw = (settings as Record<string, unknown> | null | undefined)?.[NO_TRANSMIT_KEY];
  const n = typeof raw === 'string' ? Number(raw) : raw;
  if (typeof n !== 'number' || !Number.isFinite(n)) return null;
  return Math.min(NO_TRANSMIT_RANGE.max, Math.max(NO_TRANSMIT_RANGE.min, Math.round(n)));
}

/** Sets the threshold in force (tests, and the loader below). */
export function setNoTransmitMinutes(m: number | null): void {
  minutes = m ?? DEFAULT_NO_TRANSMIT_MIN;
}

/**
 * Loads the company's threshold and puts it in force. `ready` is false until it is read (or could
 * not be read: then the platform default is used), so a screen can wait before it computes statuses.
 */
export function useCompanyNoTransmit(companyId: string | number | null | undefined): {
  minutes: number;
  ready: boolean;
} {
  const id = companyId == null || companyId === '' ? null : String(companyId);
  const q = useRuleSettings(
    id ? { source_table: COMPANY_SETTINGS_SOURCE, source_id: id } : undefined,
    { enabled: !!id },
  );
  const value = parseNoTransmitMinutes(q.data?.[0]?.settings);
  // set during render too, so the first render of the page already uses the loaded value
  if (q.data || q.error || !id) setNoTransmitMinutes(value);
  useEffect(() => {
    if (q.data || q.error || !id) setNoTransmitMinutes(value);
  }, [q.data, q.error, id, value]);
  return { minutes: value ?? DEFAULT_NO_TRANSMIT_MIN, ready: !id || !!q.data || !!q.error };
}

/** "24 h", "90 min": the threshold as shown in messages. */
export function noTransmitText(m = minutes): string {
  if (m >= 60 && m % 60 === 0) return `${m / 60} h`;
  return `${m} min`;
}
