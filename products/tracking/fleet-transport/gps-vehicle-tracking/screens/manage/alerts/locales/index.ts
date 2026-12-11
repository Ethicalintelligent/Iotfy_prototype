// Manage › Alert Configuration: English / Arabic (namespace 'vts-manage-alerts').
import { activeLanguage, addTranslations, tr } from '@iotify/ui';
import { en } from './en';
import { ar } from './ar';

export const NS = 'vts-manage-alerts';
addTranslations(NS, en, ar);

/** A text of this namespace, at render time. */
export const ta = (key: string, opts?: Record<string, unknown>) => tr(NS, key, opts);

/** The catalogue key of an English catalogue text (alert names, categories, field labels…). */
export const catSlug = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 60)
    .replace(/_$/, '');

/** A catalogue text as shown: unchanged in English, translated in Arabic (falls back to English). */
export function catText(v: string | null | undefined): string {
  if (!v) return v ?? '';
  if (activeLanguage() !== 'ar') return v;
  const k = catSlug(v);
  return k ? tr(NS, `cat.${k}`, { defaultValue: v }) : v;
}
