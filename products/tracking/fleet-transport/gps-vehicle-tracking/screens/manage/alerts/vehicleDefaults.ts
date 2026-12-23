// Global default alerts for every new vehicle (developer's request, 12 Dec 2026). The platform staff
// choose them in the Partner Portal (Setup › Default alerts); they are stored in
// gps.alert_rule_templates for this product (N004). Every vehicle-creation path of this product and
// of Fleet Management calls useNewVehicleAlerts and adds the rows to the same save as the vehicle.
import { useCallback } from 'react';
import { useDefaultAlertPicker } from '@iotify/app-kit';
import type { DefaultAlertType } from './AlertConfigModule';

/** This product's id in the product tree (gps.alert_rule_templates.product_id). */
export const DEFAULT_ALERT_PRODUCT = 'N004';

/**
 * Alert type → app feature (core.features, type Alert), for the plan check. An alert type without
 * a feature here belongs to GPS Vehicle Tracking itself (the company needs the product).
 */
export const ALERT_FEATURE: Record<string, string> = {
  OVERSPEED: 'F04',
  ENGINE_STATUS: 'F05',
  DEVICE_OFFLINE: 'F78',
  POWER_CUT: 'F79',
  LOW_BATTERY: 'F79',
  BATTERY_DRAIN: 'F79',
  STOP: 'F80',
  IDLE: 'F80',
  MOVEMENT: 'F81',
  TOWED: 'F81',
  ANTI_THEFT: 'F81',
  DEVICE_TAMPER: 'F82',
  UNAUTHORIZED_USE: 'F83',
  UNAUTHORIZED_OPERATOR: 'F84',
  HARSH_ACCELERATION: 'F85',
  HARSH_BRAKING: 'F85',
  FATIGUE: 'F85',
  SEATBELT: 'F24',
  SOS: 'F26',
  PANIC: 'F26',
  // Temperature Monitoring (16 Dec 2026): the per-probe TEMP_1–4 / BT_TEMP_1–4 were removed.
  TEMP_HIGH: 'F13',
  TEMP_LOW: 'F13',
  TEMP_CAUTION: 'F13',
  HUMIDITY_HIGH: 'F13',
  HUMIDITY_LOW: 'F13',
  DEW_RISK: 'F13',
  REEFER_OFF: 'F13',
  TEMP_SENSOR_OFFLINE: 'F13',
  DOOR_OPEN: 'F17',
  DOOR_OPEN_BACK: 'F17',
  FUEL_FILL: 'F11',
  FUEL_THEFT: 'F12',
  FUEL_DRAIN: 'F12',
};
const featureOf = (code: string) => ALERT_FEATURE[code];

/** Fuel alerts need a fuel sensor on the vehicle (and a company with Fuel Monitoring). */
const needsFuel = (code: string) => code.startsWith('FUEL_');
/** Temperature Monitoring alerts need a temperature sensor on the vehicle (22 Dec 2026, like fuel). */
const TEMP_CODES = new Set(['TEMP_HIGH', 'TEMP_LOW', 'TEMP_CAUTION', 'HUMIDITY_HIGH', 'HUMIDITY_LOW', 'DEW_RISK', 'REEFER_OFF', 'TEMP_SENSOR_OFFLINE']);
const needsTemp = (code: string) => TEMP_CODES.has(code);

/** The alert types with their starting values (loads Alert Configuration on demand). */
export const loadDefaultAlertTypes = (): Promise<DefaultAlertType[]> =>
  import('./AlertConfigModule').then((m) => m.defaultAlertTypes());

/**
 * For one company: a function giving the default alert rows of a new vehicle (async: the row
 * builder of Alert Configuration is loaded on demand). `existing` are alert types the vehicle
 * already has, so nothing is created twice. The Partner Portal's list is the only source of default
 * alerts: the customer app adds none of its own (15 Dec 2026).
 */
export function useNewVehicleAlerts(companyId: string) {
  const picker = useDefaultAlertPicker(companyId, DEFAULT_ALERT_PRODUCT, featureOf);
  const pick = picker.pick;
  const rowsFor = useCallback(
    async (assetNo: number, ctx: { hasFuel?: boolean; hasTemp?: boolean; existing?: Iterable<string> } = {}) => {
      const r = pick({
        applies: (c) => (!needsFuel(c) || !!ctx.hasFuel) && (!needsTemp(c) || !!ctx.hasTemp),
        existing: ctx.existing,
      });
      if (!r.picks.length) return { configs: [], settings: [], note: r.note };
      const { alertConfigRows } = await import('./AlertConfigModule');
      return { ...alertConfigRows(companyId, assetNo, r.picks), note: r.note };
    },
    [pick, companyId],
  );
  return { rowsFor, ready: picker.ready };
}
