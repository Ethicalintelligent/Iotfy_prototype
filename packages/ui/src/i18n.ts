// Language controller: English (default) and Arabic, for products that offer the choice (GPS Vehicle
// Tracking). Built on i18next: every product or package registers its own namespace of English and
// Arabic texts (`addTranslations`), screens read them with `useT(ns)` / `tr(ns, key)`.
//
// One place sets the language on <html> (lang, dir: Arabic is right-to-left), remembers it in this
// browser (localStorage) and tells the page (a "languagechange" event). After sign-in the user's
// saved setting (gps.user_settings.language) wins, as the theme does. Apps and products that do not
// offer the choice always show English, left to right (`offerLanguages`).
//
// `?lang=ar` / `?lang=en` in the address shows a page in that language without saving anything
// (for checks).
import i18next, { type TOptions } from 'i18next';
import { useSyncExternalStore } from 'react';
import './styles/i18n.css';
import { en as shellEn, ar as shellAr } from './locales/shell';

export type Language = 'en' | 'ar';
export const LANGUAGES: readonly { id: Language; label: string; short: string }[] = [
  { id: 'en', label: 'English', short: 'EN' },
  { id: 'ar', label: 'العربية', short: 'ع' },
];

const KEY = 'app-language';
const EVENT = 'languagechange';

const isLanguage = (v: unknown): v is Language => v === 'en' || v === 'ar';

i18next.init({
  lng: 'en',
  fallbackLng: 'en',
  resources: {},
  interpolation: { escapeValue: false },
  returnNull: false,
  initAsync: false,
});

/** Make the Arabic texts the same shape as the English ones (same keys, strings). */
export type Translation<T> = {
  [K in keyof T]: T[K] extends string ? string : Translation<T[K]>;
};

/** Register a namespace's English and Arabic texts (once, at module load). */
export function addTranslations<T extends object>(ns: string, en: T, ar: Translation<T>) {
  i18next.addResourceBundle('en', ns, en, true, true);
  i18next.addResourceBundle('ar', ns, ar, true, true);
}

function read(): Language | null {
  try {
    const v = localStorage.getItem(KEY);
    return isLanguage(v) ? v : null;
  } catch {
    return null;
  }
}
function write(v: Language) {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* not kept in this browser; the page still switches */
  }
}
function fromAddress(): Language | null {
  if (typeof location === 'undefined') return null;
  const v = new URLSearchParams(location.search).get('lang');
  return isLanguage(v) ? v : null;
}

/** What the user chose (stored, or the address override), whether or not this page offers it. */
let chosen: Language = fromAddress() ?? read() ?? 'en';
/** Does the page on screen offer the choice? */
let offered = false;
let shown: Language = 'en';

function paint() {
  const lang: Language = offered ? chosen : 'en';
  const root = typeof document !== 'undefined' ? document.documentElement : null;
  if (root) {
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }
  if (lang === shown) return;
  shown = lang;
  i18next.changeLanguage(lang);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENT, { detail: lang }));
}

/** The language shown now ('en' where the choice is not offered). */
export function activeLanguage(): Language {
  return shown;
}

/** The user's choice (also on pages that show English because they do not offer it). */
export function chosenLanguage(): Language {
  return chosen;
}

/**
 * Show a language now. `remember` (default true) keeps it in this browser. An address override
 * (`?lang=`) stays in charge while it is in the address, so checks never save anything.
 */
export function setLanguage(lang: Language, { remember = true }: { remember?: boolean } = {}) {
  if (fromAddress()) return;
  chosen = lang;
  if (remember) write(lang);
  paint();
}

/** Called by the product app: does the product on screen offer the language choice? */
export function offerLanguages(on: boolean) {
  if (offered === on) return;
  offered = on;
  paint();
}

/** True while the page on screen offers the choice (the header switcher shows then). */
export function languagesOffered() {
  return offered;
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};

/** The language shown and its direction; re-renders on every change. */
export function useLanguage(): { lang: Language; dir: 'ltr' | 'rtl' } {
  const lang = useSyncExternalStore(subscribe, activeLanguage, activeLanguage);
  return { lang, dir: lang === 'ar' ? 'rtl' : 'ltr' };
}

export type TFn = (key: string, opts?: TOptions) => string;

/** A namespace's texts outside components (call it at render time, not at module load). */
export function tr(ns: string, key: string, opts?: TOptions): string {
  return i18next.t(key, { ns, ...opts }) as string;
}

/** A namespace's texts inside a component; re-renders when the language changes. */
export function useT(ns: string): TFn {
  useLanguage();
  return (key, opts) => tr(ns, key, opts);
}

/** A number in the language shown (Western digits in both, as Saudi fleet software uses). */
export function fmtNum(n: number, opts?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(shown === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US', opts).format(n);
}

/** The locale for Intl date / number formatting in the language shown. */
export function intlLocale(): string {
  return shown === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB';
}

addTranslations('shell', shellEn, shellAr);
paint();
