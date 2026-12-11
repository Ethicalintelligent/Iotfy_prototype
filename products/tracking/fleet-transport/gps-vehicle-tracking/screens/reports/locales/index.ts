// Reports texts (namespace 'vts-reports'). `tx` translates a text of the report definitions by its
// English wording (column labels, conditions, fixed cell words), so the definitions keep English
// labels and ids; call it at render time.
import { addTranslations, tr, type TFn } from '@iotify/ui';
import { en } from './en';
import { ar } from './ar';

export const NS = 'vts-reports';

addTranslations(NS, en, ar);

type Section = 'col' | 'params' | 'options' | 'values';
const inverse = new Map<Section, Map<string, string>>();

/** The shown text for an English text of a section ("Distance (km)" → its translation); unknown texts as they are. */
export function tx(section: Section, text: string): string {
  let m = inverse.get(section);
  if (!m) {
    m = new Map(Object.entries(en[section]).map(([k, v]) => [v, k]));
    inverse.set(section, m);
  }
  const key = m.get(text);
  return key ? tr(NS, `${section}.${key}`) : text;
}

/** A fixed code as words ("LOGGED_OUT" → "Logged out"), translated; unknown codes humanized. */
export function codeText(code: string | null | undefined): string {
  if (!code) return '';
  const fallback = code.charAt(0) + code.slice(1).toLowerCase().replace(/_/g, ' ');
  return tr(NS, `codes.${code}`, { defaultValue: fallback });
}

/** `t` bound to this namespace outside components. */
export const rt: TFn = (key, opts) => tr(NS, key, opts);
