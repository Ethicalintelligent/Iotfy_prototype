// Manage › Geo Configuration and Geo Association: English / Arabic (namespace 'vts-manage-geo').
import { addTranslations, tr } from '@iotify/ui';
import { en } from './en';
import { ar } from './ar';

export const NS = 'vts-manage-geo';
addTranslations(NS, en, ar);

/** A text of this namespace, at render time. */
export const tg = (key: string, opts?: Record<string, unknown>) => tr(NS, key, opts);

/** A zone type (GENERAL / PREFERRED / RESTRICTED) as shown; the saved value stays English. */
export const zoneTypeText = (c: string) =>
  tg(`zoneType.${c === 'RESTRICTED' || c === 'PREFERRED' ? c : 'GENERAL'}`);
/** A shape kind as shown. */
export const shapeText = (k: string) => tg(`shape.${k}`, { defaultValue: k });
