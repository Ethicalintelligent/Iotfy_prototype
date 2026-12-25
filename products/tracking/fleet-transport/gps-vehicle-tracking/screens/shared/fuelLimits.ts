// A vehicle's own fuel thresholds for the shared fuel data (25 Dec 2026, fuel bug sheet rows 11 and 14):
// Fuel Min Threshold and Fuel Max Threshold from Manage › Alert Configuration (gps.alert_configs
// `threshold` + `threshold_unit`, L or %) and Fuel Drain's Minimum fuel level (L) from Manage › Vehicle ›
// Fuel data configuration (asset_info.fuelMonitoring.drainMinLevel). Every page that builds the fuel
// data (Dashboard, Grid View, Alerts, Tracking, Centralized Tracking) passes them, so a vehicle has the
// same low / high level and the same statuses everywhere; without a rule the defaults of shared/fuel.ts
// apply (15 % / 95 % of the tank, 1 L).
import { useMemo } from 'react';
import { useAlertConfigs } from '@iotify/data';
import type { FuelInput, FuelLimitValue } from './fuel';

/** A vehicle's Fuel Min Threshold / Fuel Max Threshold rules. */
export interface FuelLimits {
  min: FuelLimitValue | null;
  max: FuelLimitValue | null;
}

interface ConfigRow {
  asset_id?: unknown;
  alert_type?: unknown;
  threshold?: unknown;
  threshold_unit?: unknown;
  enabled?: unknown;
}

const squash = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const num = (x: unknown) => (x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
/** alert_configs.alert_type of the two rules (Alert Configuration saves the alert's label). */
const LIMIT_TYPE: Record<string, 'min' | 'max'> = {
  fuelminthreshold: 'min',
  fuelmaxthreshold: 'max',
};

/** Per vehicle id: its Fuel Min / Max Threshold rules. A turned-on rule wins over a turned-off one. */
export function fuelLimitsOf(configs: readonly ConfigRow[] | undefined | null): Map<string, FuelLimits> {
  const m = new Map<string, FuelLimits>();
  const on = new Set<string>();
  for (const c of configs ?? []) {
    const k = LIMIT_TYPE[squash(c.alert_type)];
    const value = num(c.threshold);
    if (!k || value == null) continue;
    const id = String(c.asset_id);
    const key = `${id}:${k}`;
    const enabled = c.enabled !== false;
    const cur = m.get(id) ?? { min: null, max: null };
    if (cur[k] && (on.has(key) || !enabled)) continue;
    const unit = typeof c.threshold_unit === 'string' ? c.threshold_unit.trim() : '';
    cur[k] = { value, unit };
    if (enabled) on.add(key);
    m.set(id, cur);
  }
  return m;
}

/** Fuel Drain's Minimum fuel level (L) saved on the vehicle (0 allowed); null = not set. */
export function drainMinOf(fuelMonitoring: unknown): number | null {
  const fm = (fuelMonitoring && typeof fuelMonitoring === 'object' ? fuelMonitoring : {}) as Record<string, unknown>;
  const raw = fm.drainMinLevel;
  const n = Number(raw);
  return raw != null && raw !== '' && Number.isFinite(n) && n >= 0 ? n : null;
}

/** The threshold fields of a vehicle's FuelInput. */
export function limitFields(
  id: string,
  limits: Map<string, FuelLimits>,
  fuelMonitoring: unknown,
): Pick<FuelInput, 'minLimit' | 'maxLimit' | 'drainMinL'> {
  const l = limits.get(id);
  return { minLimit: l?.min ?? null, maxLimit: l?.max ?? null, drainMinL: drainMinOf(fuelMonitoring) };
}

/** The company's Fuel Min / Max Threshold rules per vehicle (same query as Alert Configuration: shared cache). */
export function useFuelLimits(companyId: string | number | null | undefined): Map<string, FuelLimits> {
  const configs = useAlertConfigs({ company_id: Number(companyId) });
  return useMemo(() => fuelLimitsOf(configs.data as readonly ConfigRow[] | undefined), [configs.data]);
}
