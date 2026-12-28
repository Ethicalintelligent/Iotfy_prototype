// Theme controller: light / dark / system mode and the accent colour, for the apps that offer the
// choice (the Customer Apps: <html data-theme-switch>). One place sets them on <html>
// (data-theme, data-accent, color-scheme, <meta name="theme-color">), remembers them in this
// browser (localStorage) and tells the page (a "themechange" event) so pages that draw their own
// look (GPS Vehicle Tracking's design scopes) follow at once. The colours themselves are tokens
// (styles/tokens.css: [data-theme='dark'], [data-accent='…']).
//
// The same rules run before the stylesheets load, inline in apps/customer-apps/index.html (no flash):
// keep the two in step.
import { useSyncExternalStore } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type Accent = 'green' | 'blue' | 'purple' | 'orange' | 'teal' | 'pink';
export const ACCENTS: readonly Accent[] = ['green', 'blue', 'purple', 'orange', 'teal', 'pink'];

/** Mode and accent when nothing is stored yet: the Customer Apps open dark, in the EIT green. */
export const DEFAULT_THEME: { mode: ThemeMode; accent: Accent } = { mode: 'dark', accent: 'green' };

const KEY_MODE = 'app-theme';
const KEY_ACCENT = 'app-primary';
const EVENT = 'themechange';

const isMode = (v: unknown): v is ThemeMode => v === 'light' || v === 'dark' || v === 'system';
const isAccent = (v: unknown): v is Accent => ACCENTS.includes(v as Accent);

/** True in an app that lets the user choose (its <html> has data-theme-switch). */
export function themeSwitchable(): boolean {
  return (
    typeof document !== 'undefined' && document.documentElement.hasAttribute('data-theme-switch')
  );
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private window or blocked storage: the defaults apply
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* not kept in this browser; the page still switches */
  }
}

const systemDark = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;

export interface ThemeState {
  /** What the user chose. */
  mode: ThemeMode;
  /** What is shown ('system' resolved). */
  theme: 'light' | 'dark';
  accent: Accent;
}

let state: ThemeState = {
  mode: DEFAULT_THEME.mode,
  theme: 'dark',
  accent: DEFAULT_THEME.accent,
};

/** The stored choice (or the defaults). */
export function storedTheme(): { mode: ThemeMode; accent: Accent } {
  const m = read(KEY_MODE);
  const a = read(KEY_ACCENT);
  return {
    mode: isMode(m) ? m : DEFAULT_THEME.mode,
    accent: isAccent(a) ? a : DEFAULT_THEME.accent,
  };
}

function paint(mode: ThemeMode, accent: Accent) {
  const theme: 'light' | 'dark' = mode === 'system' ? (systemDark() ? 'dark' : 'light') : mode;
  const root = document.documentElement;
  // 28 Dec 2026 (Heeba): switch at once, no colour animation (buttons looked empty mid-switch)
  root.setAttribute('data-theme-switching', '');
  requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute('data-theme-switching')));
  root.dataset.theme = theme;
  root.dataset.themeMode = mode;
  if (accent === 'green') delete root.dataset.accent;
  else root.dataset.accent = accent;
  root.style.colorScheme = theme;
  const page = getComputedStyle(root).getPropertyValue('--page').trim();
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta && page) meta.content = page;
  const changed = theme !== state.theme || mode !== state.mode || accent !== state.accent;
  state = { mode, theme, accent };
  if (changed) window.dispatchEvent(new CustomEvent(EVENT, { detail: state }));
}

/**
 * Show a mode and accent now. `remember` (default true) also keeps them in this browser.
 * Does nothing in apps without the choice.
 */
export function applyTheme(
  mode: ThemeMode,
  accent: Accent = state.accent,
  { remember = true }: { remember?: boolean } = {},
) {
  if (!themeSwitchable()) return;
  if (remember) {
    write(KEY_MODE, mode);
    write(KEY_ACCENT, accent);
  }
  paint(mode, accent);
}

export function currentTheme(): ThemeState {
  return state;
}

let started = false;
/** Once per page: take over what the inline head script applied and follow the computer's setting. */
export function startTheme() {
  if (started || !themeSwitchable()) return;
  started = true;
  const s = storedTheme();
  paint(s.mode, s.accent);
  if (typeof matchMedia !== 'undefined') {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (state.mode === 'system') paint('system', state.accent);
    });
  }
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};
/** The current mode, shown theme and accent; re-renders on every change. */
export function useTheme(): ThemeState {
  return useSyncExternalStore(subscribe, currentTheme, currentTheme);
}

/** Database values (gps.user_settings) ↔ controller values. */
export const modeFromSetting = (v: string | null | undefined): ThemeMode =>
  v === 'Light' ? 'light' : v === 'System' ? 'system' : 'dark';
export const modeToSetting = (m: ThemeMode): 'Light' | 'Dark' | 'System' =>
  m === 'light' ? 'Light' : m === 'system' ? 'System' : 'Dark';
export const accentFromSetting = (v: string | null | undefined): Accent =>
  isAccent(v?.toLowerCase()) ? (v!.toLowerCase() as Accent) : 'green';
export const accentToSetting = (a: Accent) =>
  (a[0]!.toUpperCase() + a.slice(1)) as 'Green' | 'Blue' | 'Purple' | 'Orange' | 'Teal' | 'Pink';
