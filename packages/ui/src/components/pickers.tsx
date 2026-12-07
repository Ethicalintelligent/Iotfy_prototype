// Pickers from the approved GPS Vehicle Tracking design (Desktop/vs, Manage > Geo Configuration
// and Geo Association): MultiSelectField (a drop-down with a checkbox per choice, "Mon, Tue, Wed")
// and TimeRange (a from–to pair of time boxes with an optional remove button).
// The multi-select's list opens in place (not in a portal), so it also works inside a Drawer.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import '../styles/pickers.css';
import { cx } from '../cx';
import { Icon } from './basics';
import { Field } from './fields';

// ---------------------------------------------------------------- MultiSelectField
export interface MultiSelectFieldProps {
  label: string;
  /** The chosen values, in any order (shown in the options' order). */
  value: string[];
  onChange?: (value: string[]) => void;
  options: { value: string; label: string }[];
  /** Shown when nothing is chosen. */
  placeholder?: string;
  /** Shown instead of the list when every choice is ticked (e.g. "Every day"). */
  allLabel?: string;
  hint?: string;
  required?: boolean;
  /** Read-only until Edit (shows as plain text). */
  readOnly?: boolean;
  disabled?: boolean;
}

/** A drop-down with a checkbox per choice; the box lists the ticked ones ("Mon, Tue, Wed"). */
export function MultiSelectField({
  label,
  value,
  onChange,
  options,
  placeholder = 'Choose…',
  allLabel,
  hint,
  required,
  readOnly,
  disabled,
}: MultiSelectFieldProps) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const chosen = options.filter((o) => value.includes(o.value));
  const text =
    allLabel && options.length > 1 && chosen.length === options.length
      ? allLabel
      : chosen.map((o) => o.label).join(', ');

  // A click anywhere else closes the list.
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  const toggle = (v: string) => {
    const next = value.includes(v) ? value.filter((x) => x !== v) : [...value, v];
    onChange?.(options.map((o) => o.value).filter((x) => next.includes(x)));
  };
  const locked = readOnly || disabled;
  return (
    <Field label={label} hint={hint} htmlFor={id} required={required}>
      <div
        ref={box}
        className="ui-mselect"
        onKeyDown={(e) => {
          // Esc closes only the list (not a drawer or dialog around it).
          if (e.key === 'Escape' && open) {
            e.stopPropagation();
            setOpen(false);
          }
        }}
      >
        <button
          id={id}
          type="button"
          className={cx('ui-input', 'ui-mselect__btn', readOnly && 'ui-input--locked')}
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={locked}
          onClick={() => {
            const r = box.current?.getBoundingClientRect();
            setUp(!!r && r.bottom + 300 > window.innerHeight && r.top > 300);
            setOpen(!open);
          }}
        >
          <span className={cx(!text && 'ui-mselect__placeholder')}>{text || placeholder}</span>
          {!readOnly && <Icon name={open ? 'up' : 'down'} size={14} />}
        </button>
        {open && (
          <div
            className={cx('ui-mselect__panel', up && 'is-up')}
            role="listbox"
            aria-multiselectable="true"
            aria-label={label}
          >
            {options.map((o) => (
              <label key={o.value} className="ui-mselect__item">
                <input
                  type="checkbox"
                  checked={value.includes(o.value)}
                  onChange={() => toggle(o.value)}
                />
                {o.label}
              </label>
            ))}
          </div>
        )}
      </div>
    </Field>
  );
}

// ---------------------------------------------------------------- TimeRange
export interface TimeRangeProps {
  /** "HH:MM" or empty. */
  from: string;
  to: string;
  onChange?: (from: string, to: string) => void;
  /** Accessible name of the pair, e.g. "Interval 1". */
  label: string;
  /** Shows a red bin button after the pair. */
  onRemove?: () => void;
  readOnly?: boolean;
}

/** A from–to pair of time boxes ("08:00 – 18:00"), e.g. a geofence's time intervals. */
export function TimeRange({ from, to, onChange, label, onRemove, readOnly }: TimeRangeProps) {
  const cls = cx('ui-input', readOnly && 'ui-input--locked');
  return (
    <span className="ui-trange" role="group" aria-label={label}>
      <input
        type="time"
        className={cls}
        value={from}
        readOnly={readOnly}
        aria-label={`${label} from`}
        onChange={(e) => onChange?.(e.target.value, to)}
      />
      <span aria-hidden="true">–</span>
      <input
        type="time"
        className={cls}
        value={to}
        readOnly={readOnly}
        aria-label={`${label} to`}
        onChange={(e) => onChange?.(from, e.target.value)}
      />
      {onRemove && !readOnly && (
        <button
          type="button"
          className="ui-trange__remove"
          aria-label={`Remove ${label}`}
          title={`Remove ${label}`}
          onClick={onRemove}
        >
          <Icon name="trash" size={15} />
        </button>
      )}
    </span>
  );
}

// ---------------------------------------------------------------- ComboBoxField
export interface ComboBoxFieldProps {
  label: string;
  value: string | null | undefined;
  onChange?: (value: string) => void;
  options: { value: string; label: string; detail?: string }[];
  /** Shown when nothing is chosen (also the "clear" choice when `clearable`). */
  placeholder?: string;
  /** Offers the placeholder as a choice that clears the value. */
  clearable?: boolean;
  hint?: string;
  error?: string;
  required?: boolean;
  /** Read-only until Edit (shows as plain text). */
  readOnly?: boolean;
  disabled?: boolean;
  /** Small control beside the label, e.g. <FieldAction>. */
  action?: ReactNode;
}

/**
 * A searchable drop-down: type to filter, arrow keys to move, Enter to choose, Esc to close.
 * The list opens in place (not in a portal), so it also works inside a Drawer or Modal.
 */
export function ComboBoxField({
  label,
  value,
  onChange,
  options,
  placeholder = 'Choose…',
  clearable,
  hint,
  error,
  required,
  readOnly,
  disabled,
  action,
}: ComboBoxFieldProps) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const current = options.find((o) => o.value === (value ?? ''));
  const list = [
    ...(clearable ? [{ value: '', label: placeholder, detail: undefined }] : []),
    ...options.filter(
      (o) => !q || `${o.label} ${o.detail ?? ''}`.toLowerCase().includes(q.toLowerCase()),
    ),
  ];
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  const choose = (v: string) => {
    onChange?.(v);
    setOpen(false);
    setQ('');
  };
  const locked = readOnly || disabled;
  return (
    <Field
      label={label}
      hint={hint}
      error={readOnly ? undefined : error}
      htmlFor={id}
      required={required}
      action={action}
    >
      <div className="ui-mselect">
        <div ref={box}>
          <input
            id={id}
            role="combobox"
            aria-expanded={open}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            autoComplete="off"
            className={cx(
              'ui-input',
              readOnly && 'ui-input--locked',
              error && !readOnly && 'ui-input--error',
            )}
            readOnly={readOnly}
            disabled={disabled}
            placeholder={current ? current.label : placeholder}
            value={open ? q : (current?.label ?? '')}
            onFocus={() => !locked && (setOpen(true), setHi(0))}
            onClick={() => !locked && setOpen(true)}
            onChange={(e) => {
              setQ(e.target.value);
              setHi(0);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (locked) return;
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setOpen(true);
                setHi((h) => Math.min(h + 1, list.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setHi((h) => Math.max(h - 1, 0));
              } else if (e.key === 'Enter' && open && list[hi]) {
                e.preventDefault();
                choose(list[hi]!.value);
              } else if (e.key === 'Escape' && open) {
                e.stopPropagation();
                setOpen(false);
                setQ('');
              }
            }}
          />
          {open && (
            <div id={`${id}-list`} className="ui-mselect__panel" role="listbox" aria-label={label}>
              {list.length ? (
                list.map((o, i) => (
                  <div
                    key={o.value || '-'}
                    role="option"
                    aria-selected={o.value === (value ?? '')}
                    className={cx('ui-mselect__item', i === hi && 'is-hi')}
                    onMouseEnter={() => setHi(i)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      choose(o.value);
                    }}
                  >
                    <span>{o.label}</span>
                    {o.detail && <span className="ui-mselect__placeholder">{o.detail}</span>}
                  </div>
                ))
              ) : (
                <div className="ui-mselect__item ui-mselect__placeholder">No match</div>
              )}
            </div>
          )}
        </div>
      </div>
    </Field>
  );
}
