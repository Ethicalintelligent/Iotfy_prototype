import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../cx';
import { Chip, EmptyState, Icon } from './basics';
import type { IconName } from '../icons';
import { useT } from '../i18n';

/** Calls `onEscape` when Esc is pressed while `active`. */
export function useEscape(active: boolean, onEscape: () => void) {
  const cb = useRef(onEscape);
  cb.current = onEscape;
  useEffect(() => {
    if (!active) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && cb.current();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [active]);
}

const portal = (node: ReactNode) =>
  typeof document === 'undefined' ? null : createPortal(node, document.body);

// ---------------------------------------------------------------- Modal
export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Small chip beside the title, e.g. the record ID. */
  badge?: ReactNode;
  /** Footer row. Put Cancel / Save on the right; a Delete on the left. */
  footer?: ReactNode;
  /** Left part of the footer (e.g. Delete). */
  footerStart?: ReactNode;
  maxWidth?: number;
  children?: ReactNode;
}
export function Modal({
  open,
  onClose,
  title,
  badge,
  footer,
  footerStart,
  maxWidth,
  children,
}: ModalProps) {
  const box = useRef<HTMLDivElement>(null);
  useEscape(open, onClose);
  useEffect(() => {
    if (!open) return;
    const first = box.current?.querySelector<HTMLElement>(
      'input, select, textarea, button:not([data-skipfocus])',
    );
    first?.focus();
  }, [open]);
  if (!open) return null;
  return portal(
    <div className="ui-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box}
        className="ui-modal"
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        style={{ maxWidth }}
      >
        <div className="ui-modal__head">
          <h2 className="ui-modal__title">{title}</h2>
          {badge != null && <Chip>{badge}</Chip>}
        </div>
        {children}
        {(footer || footerStart) && (
          <div className="ui-modal__foot">
            <div>{footerStart}</div>
            <div>{footer}</div>
          </div>
        )}
      </div>
    </div>,
  );
}

// ---------------------------------------------------------------- Toast
// Design System: top-right, at most 4 at once, 4 s (errors 6 s). Types add / update / delete / warning / error.
export type ToastType = 'add' | 'update' | 'delete' | 'warning' | 'error';
export interface ToastOptions {
  type?: ToastType;
  title: string;
  desc?: ReactNode;
}
type ToastFn = (message: string | ToastOptions) => void;
const ToastContext = createContext<ToastFn>(() => {});
const TOAST_ICON: Record<ToastType, IconName> = {
  add: 'plus',
  update: 'check',
  delete: 'trash',
  warning: 'info',
  error: 'close',
};
interface ToastItem extends Required<Pick<ToastOptions, 'type' | 'title'>> {
  id: number;
  desc?: ReactNode;
}

/** Wrap the app once; then call `useToast()` anywhere. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const tShell = useT('shell');
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((all) => all.filter((t) => t.id !== id));
  }, []);
  const show = useCallback<ToastFn>(
    (m) => {
      const o: ToastOptions = typeof m === 'string' ? { title: m } : m;
      const item: ToastItem = {
        id: ++seq.current,
        type: o.type ?? 'update',
        title: o.title,
        desc: o.desc,
      };
      setItems((all) => [...all, item].slice(-4));
      timers.current.set(
        item.id,
        setTimeout(() => dismiss(item.id), item.type === 'error' ? 6000 : 4000),
      );
    },
    [dismiss],
  );
  useEffect(() => {
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {items.length > 0 &&
        portal(
          <div className="ui-toasts">
            {items.map((t) => (
              <div
                key={t.id}
                className={`ui-toast ui-toast--${t.type}`}
                role={t.type === 'error' ? 'alert' : 'status'}
              >
                <span className="ui-toast__ic">
                  <Icon name={TOAST_ICON[t.type]} size={16} />
                </span>
                <span className="ui-toast__text">
                  <b>{t.title}</b>
                  {t.desc && <span>{t.desc}</span>}
                </span>
                <button
                  type="button"
                  className="ui-toast__x"
                  aria-label={tShell('common.dismiss')}
                  onClick={() => dismiss(t.id)}
                >
                  <Icon name="close" size={14} />
                </button>
              </div>
            ))}
          </div>,
        )}
    </ToastContext.Provider>
  );
}
/** `const toast = useToast(); toast('Saved');` or `toast({ type: 'add', title: 'Vehicle added', desc: '…' })` */
export const useToast = () => useContext(ToastContext);

// ---------------------------------------------------------------- Popover
export interface PopoverProps {
  open: boolean;
  onClose: () => void;
  /** 'top-right' (default): under the header tools. 'rail': beside the rail, at the bottom. */
  placement?: 'top-right' | 'rail';
  label?: string;
  width?: number;
  children: ReactNode;
}
export function Popover({
  open,
  onClose,
  placement = 'top-right',
  label,
  width,
  children,
}: PopoverProps) {
  useEscape(open, onClose);
  if (!open) return null;
  return portal(
    <>
      <div className="ui-scrim" onClick={onClose} />
      <div
        className={`ui-pop ui-pop--${placement}`}
        role="menu"
        aria-label={label}
        style={{ width }}
      >
        {children}
      </div>
    </>,
  );
}
export function PopoverHeader({ label, children }: { label: ReactNode; children?: ReactNode }) {
  return (
    <div className="ui-pophead">
      <span className="ui-pophead__label">{label}</span>
      {children}
    </div>
  );
}
export function PopoverSection({ children }: { children: ReactNode }) {
  return <div className="ui-popsec">{children}</div>;
}
export function PopoverSeparator() {
  return <div className="ui-popsep" />;
}
export interface PopoverItemProps {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: IconName;
  /** Element shown before the text instead of an icon (e.g. a Dot or Avatar). */
  lead?: ReactNode;
  selected?: boolean;
  danger?: boolean;
  active?: boolean;
  onClick?: () => void;
}
export function PopoverItem({
  title,
  subtitle,
  icon,
  lead,
  selected,
  danger,
  active,
  onClick,
}: PopoverItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      className={cx(
        'ui-popitem',
        selected && 'ui-popitem--on',
        danger && 'ui-popitem--danger',
        active && 'ui-popitem--active',
      )}
      onClick={onClick}
    >
      {lead ?? (icon && <Icon name={icon} size={16} />)}
      <span className="ui-popitem__text">
        <b>{title}</b>
        {subtitle && <small>{subtitle}</small>}
      </span>
      {selected && <Icon name="check" size={16} />}
    </button>
  );
}

// ---------------------------------------------------------------- SearchPalette (Ctrl+K)
/** Calls `onOpen` on Ctrl+K / Cmd+K anywhere on the page. */
export function useCtrlK(onOpen: () => void) {
  const cb = useRef(onOpen);
  cb.current = onOpen;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        cb.current();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
}

/** The wide "Search…  Ctrl K" box in the header. Opens the palette. */
export function SearchTrigger({
  onClick,
  placeholder = 'Search…',
}: {
  onClick: () => void;
  placeholder?: string;
}) {
  return (
    <button
      type="button"
      className="ui-hsearch"
      onClick={onClick}
      title="Search everything (Ctrl+K)"
      aria-label="Search"
    >
      <Icon name="search" size={16} />
      <span>{placeholder}</span>
      <kbd>Ctrl K</kbd>
    </button>
  );
}

export interface SearchResult {
  id: string;
  title: string;
  /** Grey second line, e.g. "Page · Admin console". */
  subtitle?: string;
  icon?: IconName;
  onSelect: () => void;
}
export interface SearchPaletteProps {
  open: boolean;
  onClose: () => void;
  query: string;
  onQueryChange: (q: string) => void;
  results: SearchResult[];
  placeholder?: string;
}
export function SearchPalette({
  open,
  onClose,
  query,
  onQueryChange,
  results,
  placeholder = 'Search pages, products, assets…',
}: SearchPaletteProps) {
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEscape(open, onClose);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => setActive(0), [query]);
  if (!open) return null;
  const choose = (r: SearchResult | undefined) => {
    if (!r) return;
    r.onSelect();
    onClose();
  };
  return portal(
    <>
      <div className="ui-scrim ui-scrim--dim" onClick={onClose} />
      <div className="ui-palette" role="dialog" aria-label="Search">
        <div className="ui-palette__in">
          <Icon name="search" />
          <input
            ref={input}
            type="search"
            value={query}
            placeholder={placeholder}
            autoComplete="off"
            aria-label="Search"
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === 'Enter') choose(results[active]);
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="ui-palette__res">
          {results.length ? (
            results.map((r, i) => (
              <PopoverItem
                key={r.id}
                title={r.title}
                subtitle={r.subtitle}
                icon={r.icon ?? 'lookups'}
                active={i === active}
                onClick={() => choose(r)}
              />
            ))
          ) : (
            <EmptyState>
              {query ? 'No results' : 'Type to search. Tip: Ctrl+K opens this from anywhere.'}
            </EmptyState>
          )}
        </div>
      </div>
    </>,
  );
}

// ---------------------------------------------------------------- HeaderSearch (typed in place)
export interface HeaderSearchProps {
  query: string;
  onQueryChange: (q: string) => void;
  results: SearchResult[];
  placeholder?: string;
  /** Shown in the dropdown before anything is typed. */
  hint?: string;
}
/** Bold the first match of `q` in `text`. */
function Marked({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}
/**
 * The header search as a text field: you type in the bar itself and suggestions drop down under it
 * (↑ ↓ move, Enter opens, Esc closes). Ctrl+K puts the cursor in it. Replaces the centred
 * SearchPalette in the shell (Heeba's approved prototype IT-0055).
 */
export function HeaderSearch({
  query,
  onQueryChange,
  results,
  placeholder,
  hint,
}: HeaderSearchProps) {
  const t = useT('shell');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ left: number; top: number; width: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useCtrlK(() => input.current?.focus());
  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const r = box.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.max(r.width, 380);
      setPos({
        left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)),
        top: r.bottom + 6,
        width,
      });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);
  useEffect(() => {
    list.current?.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  const close = (clear: boolean) => {
    setOpen(false);
    if (clear) onQueryChange('');
    input.current?.blur();
  };
  const choose = (r: SearchResult | undefined) => {
    if (!r) return;
    setOpen(false);
    onQueryChange('');
    input.current?.blur();
    r.onSelect();
  };
  const q = query.trim();
  return (
    <>
      <div
        ref={box}
        className={cx('ui-hsearch', 'ui-hsearch--field', q && 'has-q')}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        title={t('search.everything')}
        onMouseDown={(e) => {
          if (e.target !== input.current && !(e.target as Element).closest('button')) {
            e.preventDefault();
            input.current?.focus();
          }
        }}
      >
        <Icon name="search" size={16} />
        <input
          ref={input}
          type="search"
          value={query}
          placeholder={placeholder ?? t('search.placeholder')}
          autoComplete="off"
          spellCheck={false}
          aria-label={t('search.label')}
          aria-autocomplete="list"
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            onQueryChange(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              if (!results.length) return;
              const step = e.key === 'ArrowDown' ? 1 : -1;
              setActive((a) => (a + step + results.length) % results.length);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              choose(results[active]);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              close(true);
            }
          }}
        />
        {q && (
          <button
            type="button"
            className="ui-hsearch__x"
            aria-label={t('search.clear')}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onQueryChange('');
              input.current?.focus();
            }}
          >
            <Icon name="close" size={11} />
          </button>
        )}
        {/* 24 Dec 2026, Heeba: no "Ctrl K" badge (room for the theme button); Ctrl+K still works and the
            box's tooltip says so */}
      </div>
      {open &&
        pos &&
        portal(
          <div
            ref={list}
            className="ui-hsearch__dd"
            role="listbox"
            aria-label={t('search.suggestionsLabel')}
            style={{ left: pos.left, top: pos.top, width: pos.width }}
            // Keep the cursor in the field while picking with the mouse.
            onMouseDown={(e) => e.preventDefault()}
          >
            {!q ? (
              <div className="ui-hsearch__empty">{hint ?? t('search.hint')}</div>
            ) : !results.length ? (
              <div className="ui-hsearch__empty">{t('search.noResults', { q })}</div>
            ) : (
              <>
                <div className="ui-hsearch__hd">{t('search.suggestions')}</div>
                {results.map((r, i) => (
                  <button
                    key={r.id}
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    className={cx('ui-hsearch__opt', i === active && 'is-on')}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(r)}
                  >
                    <span className="ui-hsearch__ic">
                      <Icon name={r.icon ?? 'lookups'} size={15} />
                    </span>
                    <span className="ui-hsearch__tx">
                      <b>
                        <Marked text={r.title} q={q} />
                      </b>
                      {r.subtitle && <small>{r.subtitle}</small>}
                    </span>
                  </button>
                ))}
                <div className="ui-hsearch__foot">
                  <span>
                    <kbd>↑</kbd> <kbd>↓</kbd> move
                  </span>
                  <span>
                    <kbd>Enter</kbd> open
                  </span>
                  <span>
                    <kbd>Esc</kbd> close
                  </span>
                </div>
              </>
            )}
          </div>,
        )}
    </>
  );
}

// ---------------------------------------------------------------- EditBar
export interface EditBarProps {
  /** Names of the things with unsaved changes. Empty: nothing changed yet. */
  changes: string[];
  /** Neon's exact error text after a failed save. */
  error?: string | null;
  saving?: boolean;
  onCancel: () => void;
  onSave: () => void;
  /** Render in the page flow instead of fixed at the bottom (used by the gallery). */
  inline?: boolean;
}
/** Bottom reminder bar while editing. Save / Cancel also sit on the record card itself. */
export function EditBar({ changes, error, saving, onCancel, onSave, inline }: EditBarProps) {
  const dirty = changes.length > 0;
  return (
    <div
      className={cx('ui-editbar', error && 'ui-editbar--error', inline && 'ui-editbar--inline')}
      role="region"
      aria-label="Editing"
    >
      <div className="ui-editbar__text">
        <b>{error ? 'Not saved' : 'Editing'}</b>
        <span>
          {error ? error : dirty ? `Unsaved changes in ${changes.join(', ')}` : 'No changes yet'}
        </span>
      </div>
      <button type="button" className="ui-btn" onClick={onCancel}>
        {dirty ? 'Cancel' : 'Done'}
      </button>
      {dirty && (
        <button type="button" className="ui-btn ui-btn--primary" onClick={onSave} disabled={saving}>
          {saving ? 'Saving…' : error ? 'Try again' : 'Save'}
        </button>
      )}
    </div>
  );
}
