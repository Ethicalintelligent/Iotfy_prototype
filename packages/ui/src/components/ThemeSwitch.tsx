// Header light / dark theme button (24 Dec 2026, Heeba): a round sun / moon button beside the language
// switch. One click (or Alt+Shift+D anywhere) switches between light and dark, kept in this browser like
// Application Settings › Theme mode; `onChange` lets the app save it for the user. Shown only in apps
// that offer the theme choice (themeSwitchable: the Customer Apps).
import { useEffect } from 'react';
import { useT } from '../i18n';
import { applyTheme, themeSwitchable, useTheme, type ThemeMode } from '../theme';

export function ThemeSwitch({ onChange }: { onChange?: (mode: ThemeMode) => void }) {
  const { theme } = useTheme();
  const t = useT('shell');
  const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
  const toggle = () => {
    applyTheme(next);
    onChange?.(next);
  };
  // keyboard shortcut Alt+Shift+D (not used by the browsers)
  useEffect(() => {
    if (!themeSwitchable()) return;
    const key = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyD') {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  if (!themeSwitchable()) return null;
  const label = t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark');
  return (
    <button type="button" className="ui-themesw" aria-label={label} title={label} onClick={toggle}>
      {theme === 'dark' ? (
        // sun: shown in dark, switches to light
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
        // moon: shown in light, switches to dark
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      )}
    </button>
  );
}
