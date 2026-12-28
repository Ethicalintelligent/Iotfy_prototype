// IT-0077: Application Settings, from the account menu, as the approved reference. Stored per user
// in gps.user_settings (one row per user, an upsert on user_id). Save Changes writes the row; Reset
// goes back to the saved values (or the defaults), on the page too; a failed save shows a plain
// message with Try again, and Neon's exact error under Details (and in the console in development).
// Theme mode (Light / Dark / System) and the primary colour apply at once in
// the Customer Apps (theme controller in @iotify/ui; dev/britney, 10 Dec 2026); elsewhere the
// Appearance card is hidden. Landing page, map type and units are stored only (applying them is a
// later step).
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useSaveRecord, useUserSettings, type UserSettingsRow } from '@iotify/data';
import {
  accentFromSetting,
  accentToSetting,
  applyTheme,
  LANGUAGES,
  chosenLanguage,
  currentTheme,
  languagesOffered,
  modeFromSetting,
  modeToSetting,
  setLanguage,
  themeSwitchable,
  tr,
  useLanguage,
  useT,
  useToast,
} from '@iotify/ui';
import { CloseButton, RefList, RefPanel, S } from './refShell';
import { NS } from '../locales';

type Settings = Required<
  Pick<
    UserSettingsRow,
    | 'theme_mode'
    | 'theme_color'
    | 'landing_page'
    | 'map_type'
    | 'currency'
    | 'time_zone'
    | 'distance_unit'
    | 'speed_unit'
    | 'temperature_unit'
    | 'language'
  >
>;

/** The reference's first option of each list (also the table's defaults, migration 024). */
export const DEFAULT_SETTINGS: Settings = {
  theme_mode: 'Light',
  theme_color: 'Green',
  landing_page: 'Dashboard',
  map_type: 'Standard',
  currency: 'SAR — Saudi Riyal',
  time_zone: '(UTC +05:30) Chennai, Kolkata, Mumbai, New Delhi',
  distance_unit: 'km',
  speed_unit: 'kmh',
  temperature_unit: 'c',
  language: 'en',
};

/** Stored option values (unchanged, English) and the key of their label in the 'auth' texts. */
type Opts = readonly (readonly [value: string, key: string])[];
/** The options with their labels in the language shown (called at render time). */
const opts = (group: string, list: Opts) =>
  list.map(([value, key]) => ({ value, label: tr(NS, `settings.${group}.${key}`) }));
const LANDING: Opts = [
  ['Dashboard', 'dashboard'],
  ['Map View', 'mapView'],
  ['Grid View', 'gridView'],
  ['Live Monitoring', 'liveMonitoring'],
  ['Track Playback', 'trackPlayback'],
  ['Alerts', 'alerts'],
  ['Reports', 'reports'],
  ['Manage', 'manage'],
];
const MAP_TYPES: Opts = [
  ['Standard', 'standard'],
  ['Satellite', 'satellite'],
  ['Hybrid', 'hybrid'],
  ['Terrain', 'terrain'],
];
const CURRENCIES: Opts = [
  ['SAR — Saudi Riyal', 'sar'],
  ['USD — US Dollar', 'usd'],
  ['EUR — Euro', 'eur'],
  ['AED — UAE Dirham', 'aed'],
  ['GBP — British Pound', 'gbp'],
  ['INR — Indian Rupee', 'inr'],
];
const TIME_ZONES: Opts = [
  ['(UTC +05:30) Chennai, Kolkata, Mumbai, New Delhi', 'kolkata'],
  ['(UTC +03:00) Riyadh, Kuwait', 'riyadh'],
  ['(UTC +04:00) Abu Dhabi, Dubai, Muscat', 'dubai'],
  ['(UTC +00:00) London, Dublin, Lisbon', 'london'],
  ['(UTC +01:00) Berlin, Paris, Rome', 'berlin'],
  ['(UTC -05:00) Eastern Time (US & Canada)', 'eastern'],
];
const DISTANCE: Opts = [
  ['km', 'km'],
  ['mi', 'mi'],
];
const SPEED: Opts = [
  ['kmh', 'kmh'],
  ['mph', 'mph'],
];
const TEMPERATURE: Opts = [
  ['c', 'c'],
  ['f', 'f'],
];
/** Theme modes and colours (stored values) and their label keys. */
const MODE_KEYS = { Light: 'light', Dark: 'dark', System: 'system' } as const;
const COLOR_KEYS: Record<string, string> = {
  Green: 'green',
  Blue: 'blue',
  Purple: 'purple',
  Orange: 'orange',
  Teal: 'teal',
  Pink: 'pink',
};

/** Primary theme colour swatches: fill, inner ring, selected ring, soft ring (reference values). */
const SWATCHES: {
  name: Settings['theme_color'];
  bg: string;
  inset: string;
  ring: string;
  soft: string;
}[] = [
  {
    name: 'Green',
    // the swatch shows its own colour, whatever accent is in use
    bg: 'linear-gradient(90deg, #009863 0%, #005965 100%)',
    inset: 'inset 0 0 0 1.5px #03AD86',
    ring: '#0B9467',
    soft: 'rgba(11,148,103,.25)',
  },
  {
    name: 'Blue',
    bg: 'linear-gradient(90deg, #3F78E0 0%, #12317E 100%)',
    inset: '#6B9AF0 0px 0px 0px 1.5px inset',
    ring: '#3F78E0',
    soft: 'rgba(63, 120, 224, 0.25)',
  },
  {
    name: 'Orange',
    bg: 'linear-gradient(90deg, rgb(249, 115, 22) 0%, #A8380C 100%)',
    inset: 'rgb(250, 137, 56) 0px 0px 0px 1.5px inset',
    ring: 'rgb(249,115,22)',
    soft: 'rgba(249, 115, 22, 0.25)',
  },
  {
    name: 'Purple',
    bg: 'linear-gradient(90deg, #F45A3A 0%, #9E1B1B 100%)',
    inset: '#F66B60 0px 0px 0px 1.5px inset',
    ring: '#F45A3A',
    soft: 'rgba(244, 90, 58, 0.25)',
  },
  {
    name: 'Teal',
    bg: 'linear-gradient(90deg, #3F8DBD 0%, #1D4157 100%)',
    inset: '#5FA8D6 0px 0px 0px 1.5px inset',
    ring: '#3F8DBD',
    soft: 'rgba(63, 141, 189, 0.25)',
  },
  {
    name: 'Pink',
    bg: 'linear-gradient(90deg, #F08080 0%, #B85C6A 100%)',
    inset: '#EFA3A3 0px 0px 0px 1.5px inset',
    ring: '#F08080',
    soft: 'rgba(240, 128, 128, 0.25)',
  },
];

const hint: CSSProperties = {
  display: 'block',
  marginTop: 6,
  fontSize: 10,
  fontWeight: 400,
  color: 'var(--text-muted)',
};
const card: CSSProperties = { ...S.card, padding: 16 };
const twoCols: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0px, 1fr))',
  gap: '16px 18px',
};
const selectStyle: CSSProperties = {
  width: '100%',
  height: 32,
  padding: '0px 34px 0px 12px',
  fontSize: 13,
  appearance: 'none',
  border: 'none',
  borderRadius: 8,
  backgroundColor: 'var(--eit-surface-sub)',
  boxShadow: 'var(--border-inset-control)',
  fontFamily: 'inherit',
  fontWeight: 600,
  color: 'var(--text-primary)',
  cursor: 'pointer',
  outline: 'none',
};

function CardHead({
  tile,
  shadow,
  title,
  subtitle,
  children,
}: {
  tile: string;
  shadow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        paddingBottom: 8,
        borderBottom: '1px solid var(--eit-border-soft)',
        marginBottom: 6,
      }}
    >
      <span
        style={{
          width: 30,
          height: 30,
          flexShrink: 0,
          boxSizing: 'border-box',
          borderRadius: 8,
          background: tile,
          boxShadow: shadow,
          color: 'rgb(255, 255, 255)',
          display: 'grid',
          placeItems: 'center',
          textShadow: 'rgba(1, 29, 50, 0.35) 0px 1px 2px',
        }}
      >
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ display: 'block' }}
          aria-hidden="true"
        >
          {children}
        </svg>
      </span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>{title}</span>
        <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--text-muted)' }}>
          {subtitle}
        </span>
      </div>
    </div>
  );
}

/** A reference select: the native look, opening the reference's list with search. */
function RefSelect({
  label,
  value,
  options,
  onChange,
  help,
  nowrap,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  help?: string;
  nowrap?: boolean;
}) {
  const ref = useRef<HTMLSelectElement>(null);
  const rtl = useLanguage().dir === 'rtl';
  const [open, setOpen] = useState(false);
  const all = options.some((o) => o.value === value)
    ? options
    : [{ value, label: value }, ...options];
  return (
    <div>
      <label style={S.label}>{label}</label>
      <div style={{ position: 'relative' }}>
        <select
          ref={ref}
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onMouseDown={(e) => {
            e.preventDefault();
            setOpen((o) => !o);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpen((o) => !o);
            }
          }}
          style={{
            ...selectStyle,
            ...(rtl ? { padding: '0px 12px 0px 34px' } : null),
            ...(nowrap
              ? { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }
              : null),
          }}
        >
          {all.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--eit-muted)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          style={{
            position: 'absolute',
            ...(rtl ? { left: 12 } : { right: 12 }),
            top: 16,
            transform: 'translateY(-50%)',
            pointerEvents: 'none',
          }}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
        {open && ref.current && (
          <RefList
            anchor={ref.current}
            options={all}
            current={value}
            onPick={onChange}
            onClose={() => setOpen(false)}
          />
        )}
      </div>
      {help && <span style={hint}>{help}</span>}
    </div>
  );
}

export function SettingsPanel({ userId, onClose }: { userId: number; onClose: () => void }) {
  const q = useUserSettings({ user_id: userId });
  const row = q.data?.[0];
  const saved: Settings = useMemo(() => {
    const s = { ...DEFAULT_SETTINGS };
    if (row)
      (Object.keys(s) as (keyof Settings)[]).forEach((k) => {
        if (row[k] != null) (s as Record<string, string>)[k] = row[k] as string;
      });
    else if (themeSwitchable()) {
      // nothing saved yet: the form shows the theme in use (this browser's choice)
      const t = currentTheme();
      s.theme_mode = modeToSetting(t.mode);
      s.theme_color = accentToSetting(t.accent);
    }
    // nothing saved yet: the language in use (this browser's choice)
    if (!row?.language) s.language = chosenLanguage();
    return s;
  }, [row]);
  return (
    <RefPanel label={tr(NS, 'settings.title')} onClose={onClose}>
      <SettingsForm
        key={JSON.stringify(saved)}
        userId={userId}
        saved={saved}
        hasRow={!!row}
        loadError={q.error ?? null}
        onRetryLoad={() => void q.refetch()}
        onClose={onClose}
      />
    </RefPanel>
  );
}

/** A failed load or save, in plain words; `raw` is Neon's exact text (root CLAUDE.md §4), shown
 *  only under Details. */
type Problem = { kind: 'unavailable' | 'offline' | 'other'; text: string; raw: string };

/** The database is behind the code: table or column missing (42P01, 42703), or the theme_mode
 *  rule without System (migration 032 not run). */
const BEHIND = new Set(['42P01', '42703']);

function explain(err: unknown, loading = false): Problem {
  const e = (err ?? {}) as { message?: string; code?: string; constraint?: string };
  const raw = String(e.message ?? err);
  if (e.code === 'offline' || (typeof navigator !== 'undefined' && navigator.onLine === false))
    return {
      kind: 'offline',
      raw,
      text: tr(NS, 'settings.errors.offline'),
    };
  if (BEHIND.has(e.code ?? '') || e.constraint === 'user_settings_theme_mode_check')
    return {
      kind: 'unavailable',
      raw,
      text: loading
        ? tr(NS, 'settings.errors.loadUnavailable')
        : tr(NS, 'settings.errors.saveUnavailable'),
    };
  return {
    kind: 'other',
    raw,
    text: loading ? tr(NS, 'settings.errors.loadOther') : tr(NS, 'settings.errors.saveOther'),
  };
}

/** Technical details in the console, in development only. */
function logDev(what: string, err: unknown) {
  if (import.meta.env.DEV) console.error(`[Application Settings] ${what}:`, err);
}

/** Arrow keys, Home and End move the choice in a radio group (WAI-ARIA radio group pattern). */
function radioKeys<T extends string>(
  e: KeyboardEvent<HTMLElement>,
  options: readonly T[],
  value: T,
  pick: (v: T) => void,
) {
  const i = Math.max(0, options.indexOf(value));
  const last = options.length - 1;
  const next =
    e.key === 'ArrowRight' || e.key === 'ArrowDown'
      ? i >= last
        ? 0
        : i + 1
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
        ? i <= 0
          ? last
          : i - 1
        : e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? last
            : -1;
  if (next < 0) return;
  e.preventDefault();
  pick(options[next]!);
  e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
}

const MODES = ['Light', 'Dark', 'System'] as const;

/** "Try again" under a failed save: a text button in the accent colour. */
const linkBtn: CSSProperties = {
  padding: 0,
  border: 'none',
  background: 'none',
  fontFamily: 'inherit',
  fontSize: 12,
  fontWeight: 700,
  color: 'var(--eit-mint)',
  textDecoration: 'underline',
  cursor: 'pointer',
};

function SettingsForm({
  userId,
  saved,
  hasRow,
  loadError,
  onRetryLoad,
  onClose,
}: {
  userId: number;
  saved: Settings;
  hasRow: boolean;
  loadError: Error | null;
  onRetryLoad: () => void;
  onClose: () => void;
}) {
  // The theme picked here applies at once and stays in this browser even when the panel is closed
  // without saving, so on reopening the form shows the theme in use, not the saved one (11 Dec 2026,
  // Heeba: the wrong theme showed as active). Save stays available while it differs from the saved row.
  const [s, setS] = useState<Settings>(() => {
    if (!themeSwitchable()) return saved;
    const t = currentTheme();
    return { ...saved, theme_mode: modeToSetting(t.mode), theme_color: accentToSetting(t.accent) };
  });
  const [error, setError] = useState<Problem | null>(null);
  const save = useSaveRecord();
  const toast = useToast();
  // Light / dark / system and the accent apply at once in the apps that offer them (Customer Apps);
  // elsewhere the Appearance card is hidden (nothing there can change).
  const switchable = themeSwitchable();
  // Language (English / Arabic) only in products that offer it; applies at once, like the theme.
  const languages = languagesOffered();
  const tShell = useT('shell');
  const t = useT(NS);
  const set =
    <K extends keyof Settings>(k: K) =>
    (v: string) =>
      setS((x) => ({ ...x, [k]: v as Settings[K] }));
  const pickMode = (m: Settings['theme_mode']) => {
    set('theme_mode')(m);
    applyTheme(modeFromSetting(m), accentFromSetting(s.theme_color));
  };
  const pickLanguage = (l: string) => {
    set('language')(l);
    setLanguage(l as Settings['language']);
  };
  const pickColor = (c: Settings['theme_color']) => {
    set('theme_color')(c);
    applyTheme(modeFromSetting(s.theme_mode), accentFromSetting(c));
  };
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);
  // the look in use is only in this browser until it is saved
  const unsynced =
    switchable &&
    (!hasRow || s.theme_mode !== saved.theme_mode || s.theme_color !== saved.theme_color);

  const modeBtn = (m: Settings['theme_mode']): CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 26,
    padding: '0px 12px',
    border: 'none',
    borderRadius: 8,
    fontFamily: 'inherit',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
    ...(s.theme_mode === m
      ? {
          // the accent in use (green unless another colour is chosen)
          background: 'var(--eit-grad-brand)',
          boxShadow: 'inset 0 0 0 1.5px var(--eit-mint)',
          color: 'rgb(255, 255, 255)',
        }
      : { background: 'transparent', boxShadow: 'none', color: 'var(--text-muted)' }),
  });

  const submit = async () => {
    setError(null);
    try {
      // one row per user: an upsert on user_id, so saving again updates the same row
      // language only where it is offered (databases without change request 018 lack the column)
      const { language, ...rest } = s;
      await save.mutateAsync('user_settings', {
        user_id: userId,
        ...rest,
        ...(languages ? { language } : {}),
      });
      toast(t('settings.saved'));
      onClose();
    } catch (e) {
      logDev('save failed', e);
      setError(explain(e));
    }
  };

  // Offline: save by itself once the connection is back.
  const submitRef = useRef(submit);
  submitRef.current = submit;
  useEffect(() => {
    if (error?.kind !== 'offline') return;
    const retry = () => void submitRef.current();
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [error]);
  useEffect(() => {
    if (loadError) logDev('load failed', loadError);
  }, [loadError]);

  const shownError = error ?? (loadError ? explain(loadError, true) : null);
  return (
    <>
      {/* 24 Dec 2026 (Heeba): the shared 56px header (S.head), as the Manage drawers' */}
      <div style={S.head}>
        <span style={{ ...S.headTile, textShadow: undefined }}>
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ display: 'block' }}
            aria-hidden="true"
          >
            <line x1="4" x2="4" y1="21" y2="14" />
            <line x1="4" x2="4" y1="10" y2="3" />
            <line x1="12" x2="12" y1="21" y2="12" />
            <line x1="12" x2="12" y1="8" y2="3" />
            <line x1="20" x2="20" y1="21" y2="16" />
            <line x1="20" x2="20" y1="12" y2="3" />
            <line x1="2" x2="6" y1="14" y2="14" />
            <line x1="10" x2="14" y1="8" y2="8" />
            <line x1="18" x2="22" y1="16" y2="16" />
          </svg>
        </span>
        <div style={{ minWidth: 0 }}>
          <div style={{ ...S.headTitle, fontSize: 16 }}>{t('settings.title')}</div>
          <div style={S.headSub}>{t('settings.subtitle')}</div>
        </div>
        <div style={{ flex: '1 1 0%' }} />
        <CloseButton onClick={onClose} size={14} />
      </div>

      <div
        style={{
          flex: '1 1 0%',
          minHeight: 0,
          overflowY: 'auto',
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        {switchable && (
          <div style={card}>
            <CardHead
              tile="linear-gradient(90deg, rgb(185, 108, 224) 0%, rgb(124, 77, 255) 100%)"
              shadow="rgba(255, 255, 255, 0.35) 0px 0px 0px 1.5px inset"
              title={t('settings.appearance')}
              subtitle={t('settings.appearanceSub')}
            >
              <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
              <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
              <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
              <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
              <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
            </CardHead>
            <div style={twoCols}>
              <div>
                <label style={S.label}>{t('settings.themeMode')}</label>
                <div
                  role="radiogroup"
                  aria-label={t('settings.themeMode')}
                  onKeyDown={(e) => radioKeys(e, MODES, s.theme_mode, pickMode)}
                  style={{
                    display: 'flex',
                    gap: 2,
                    padding: 3,
                    borderRadius: 10,
                    background: 'var(--eit-surface-sub)',
                    boxShadow: 'var(--acc-ring-tile) 0px 0px 0px 1px inset',
                    width: 'max-content',
                  }}
                >
                  {MODES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={s.theme_mode === m}
                      tabIndex={s.theme_mode === m ? 0 : -1}
                      title={m === 'System' ? t('settings.systemHint') : undefined}
                      style={modeBtn(m)}
                      onClick={() => pickMode(m)}
                    >
                      {t(`settings.modes.${MODE_KEYS[m]}`)}
                    </button>
                  ))}
                </div>
                <span style={{ ...hint, textWrap: 'pretty' } as CSSProperties}>
                  {t('settings.modeHelp')}
                </span>
              </div>
              <div>
                <label style={S.label}>{t('settings.primaryColor')}</label>
                <div
                  role="radiogroup"
                  aria-label={t('settings.primaryColor')}
                  onKeyDown={(e) =>
                    radioKeys(
                      e,
                      SWATCHES.map((w) => w.name),
                      s.theme_color,
                      pickColor,
                    )
                  }
                  style={{
                    display: 'flex',
                    gap: 8,
                    height: 32,
                    alignItems: 'center',
                    padding: '0px 3px',
                  }}
                >
                  {SWATCHES.map((w) => {
                    const on = s.theme_color === w.name;
                    const colorName = t(`settings.colors.${COLOR_KEYS[w.name] ?? ''}`, {
                      defaultValue: w.name,
                    });
                    return (
                      <button
                        key={w.name}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={colorName}
                        title={colorName}
                        tabIndex={on ? 0 : -1}
                        onClick={() => pickColor(w.name)}
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          border: 'none',
                          padding: 0,
                          background: w.bg,
                          boxShadow: `${w.inset}, 0 0 0 2px var(--acc-solid), 0 0 0 ${on ? `4px ${w.ring}` : `3px ${w.soft}`}`,
                          cursor: 'pointer',
                        }}
                      />
                    );
                  })}
                </div>
                <span style={hint}>{t('settings.colorHelp')}</span>
              </div>
            </div>
            {unsynced && (
              <span role="status" style={{ ...hint, marginTop: 10 }}>
                {t('settings.unsynced')}
              </span>
            )}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={card}>
            <CardHead
              tile="linear-gradient(135deg, rgb(45, 212, 232), rgb(8, 145, 178))"
              shadow="rgba(255, 255, 255, 0.5) 0px 0px 0px 1.5px inset"
              title={t('settings.display')}
              subtitle={t('settings.displaySub')}
            >
              <rect width="18" height="18" x="3" y="3" rx="2" />
              <path d="M3 9h18" />
              <path d="M9 21V9" />
            </CardHead>
            <div style={twoCols}>
              <RefSelect
                label={t('settings.landing')}
                value={s.landing_page}
                options={opts('pages', LANDING)}
                onChange={set('landing_page')}
                help={t('settings.landingHelp')}
              />
              <RefSelect
                label={t('settings.mapType')}
                value={s.map_type}
                options={opts('maps', MAP_TYPES)}
                onChange={set('map_type')}
                help={t('settings.mapTypeHelp')}
              />
            </div>
          </div>

          <div style={card}>
            <CardHead
              tile="linear-gradient(135deg, rgb(79, 139, 247), rgb(29, 78, 216))"
              shadow="rgba(255, 255, 255, 0.5) 0px 0px 0px 1.5px inset"
              title={t('settings.region')}
              subtitle={t('settings.regionSub')}
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M2 12h20" />
              <path d="M12 2a15.3 15.3 0 0 1 0 20" />
              <path d="M12 2a15.3 15.3 0 0 0 0 20" />
            </CardHead>
            <div style={twoCols}>
              <RefSelect
                label={t('settings.currency')}
                value={s.currency}
                options={opts('currencies', CURRENCIES)}
                onChange={set('currency')}
                help={t('settings.currencyHelp')}
              />
              <RefSelect
                label={t('settings.timeZone')}
                value={s.time_zone}
                options={opts('zones', TIME_ZONES)}
                onChange={set('time_zone')}
                help={t('settings.timeZoneHelp')}
                nowrap
              />
              {languages && (
                <RefSelect
                  label={tShell('language.label')}
                  value={s.language}
                  options={LANGUAGES.map((l) => ({ value: l.id, label: l.label }))}
                  onChange={pickLanguage}
                  help={tShell('language.help')}
                />
              )}
            </div>
          </div>

          <div style={card}>
            <CardHead
              tile="linear-gradient(135deg, rgb(253, 186, 59), rgb(249, 115, 22))"
              shadow="rgba(255, 255, 255, 0.5) 0px 0px 0px 1.5px inset"
              title={t('settings.units')}
              subtitle={t('settings.unitsSub')}
            >
              <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
              <circle cx="12" cy="12" r="3" />
            </CardHead>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0px, 1fr))',
                gap: '16px 18px',
                paddingTop: 6,
              }}
            >
              <RefSelect
                label={t('settings.distance')}
                value={s.distance_unit}
                options={opts('unitNames', DISTANCE)}
                onChange={set('distance_unit')}
              />
              <RefSelect
                label={t('settings.speed')}
                value={s.speed_unit}
                options={opts('unitNames', SPEED)}
                onChange={set('speed_unit')}
              />
              <RefSelect
                label={t('settings.temperature')}
                value={s.temperature_unit}
                options={opts('unitNames', TEMPERATURE)}
                onChange={set('temperature_unit')}
              />
            </div>
          </div>
        </div>
      </div>

      <div style={S.foot}>
        {shownError && (
          <div
            role="alert"
            style={{ ...S.error, display: 'flex', flexDirection: 'column', gap: 4 }}
          >
            <span>{shownError.text}</span>
            <span style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
              {shownError.kind !== 'offline' && (
                <button
                  type="button"
                  style={linkBtn}
                  disabled={save.isPending}
                  onClick={() => (error ? void submit() : onRetryLoad())}
                >
                  {t('settings.tryAgain')}
                </button>
              )}
              <details style={{ fontWeight: 400, color: 'var(--text-muted)' }}>
                <summary style={{ cursor: 'pointer' }}>{t('settings.details')}</summary>
                {shownError.raw}
              </details>
            </span>
          </div>
        )}
        <div style={S.footGrid}>
          <button
            type="button"
            style={{ ...S.btnSecondary, boxShadow: 'inset 0 0 0 1.5px var(--eit-border)' }}
            onClick={() => {
              setError(null);
              setS(saved);
              // the live look goes back too
              applyTheme(modeFromSetting(saved.theme_mode), accentFromSetting(saved.theme_color));
              if (languages) setLanguage(saved.language);
            }}
          >
            {t('settings.reset')}
          </button>
          <button
            type="button"
            // nothing to save: unchanged and already stored (a first save stores the defaults too)
            disabled={save.isPending || (!dirty && hasRow)}
            style={{
              ...S.btnPrimary,
              letterSpacing: '0.02em',
              opacity: save.isPending || (!dirty && hasRow) ? 0.6 : 1,
              cursor: save.isPending || (!dirty && hasRow) ? 'default' : 'pointer',
            }}
            onClick={() => void submit()}
          >
            {save.isPending ? t('common.saving') : t('common.saveChanges')}
          </button>
        </div>
      </div>
    </>
  );
}
