// Header language switcher (English / العربية), shown by AppShell beside the bell while the product
// on screen offers languages (i18n.ts). `onChange` lets the app save the choice for the user.
import { useState } from 'react';
import { LANGUAGES, setLanguage, useLanguage, useT, type Language } from '../i18n';
import { Popover, PopoverHeader, PopoverItem } from './overlays';

export function LanguageSwitch({ onChange }: { onChange?: (lang: Language) => void }) {
  const { lang } = useLanguage();
  const t = useT('shell');
  const [open, setOpen] = useState(false);
  const pick = (l: Language) => {
    setOpen(false);
    if (l === lang) return;
    setLanguage(l);
    onChange?.(l);
  };
  const current = LANGUAGES.find((l) => l.id === lang)!;
  return (
    <span className="ui-lang">
      <button
        type="button"
        className="ui-lang__btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('language.label')}
        title={t('language.label')}
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
        <span>{current.id === 'en' ? 'EN' : 'AR'}</span>
      </button>
      <Popover open={open} onClose={() => setOpen(false)} label={t('language.label')} width={200}>
        <PopoverHeader label={t('language.label')} />
        {LANGUAGES.map((l) => (
          <PopoverItem
            key={l.id}
            title={<span lang={l.id}>{l.label}</span>}
            selected={l.id === lang}
            onClick={() => pick(l.id)}
          />
        ))}
      </Popover>
    </span>
  );
}
