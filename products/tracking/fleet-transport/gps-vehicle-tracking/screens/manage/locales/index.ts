// Manage's own texts (namespace 'vts-manage'): the module switcher, the grid, the add / edit
// drawers and their fields, bulk upload, the User module and the zone maps. English is exactly
// what the page showed before; Arabic is right-to-left (the drawer slides in from the left).
import { addTranslations, tr, type TFn } from '@iotify/ui';
import { en } from './en';
import { ar } from './ar';

export const NS = 'vts-manage';
addTranslations(NS, en, ar);

/** A Manage text at render time (never at module load). */
export const t: TFn = (key, opts) => tr(NS, key, opts);

/** camelCase key of an English choice value: "Light Duty" → "lightDuty", "1 week before" → "1WeekBefore". */
export const keyOf = (v: string) =>
  v
    .replace(/[^A-Za-z0-9]+(.)?/g, (_, c: string | undefined) => (c ? c.toUpperCase() : ''))
    .replace(/^[A-Z]+(?![a-z])/, (c) => c.toLowerCase())
    .replace(/^[A-Z]/, (c) => c.toLowerCase());

/**
 * The shown label of a choice value saved as text (vehicle type, colour, status, tracker I/O…).
 * The value itself is stored and compared unchanged; unknown values show as they are.
 */
export const choice = (v: string) => {
  const k = v ? keyOf(v) : '';
  return k ? t(`choice.${k}`, { defaultValue: v }) : v;
};
