import { useId, type ReactNode, type SelectHTMLAttributes } from 'react';
import { cx } from '../cx';
import { Icon } from './basics';

// Every field follows the editing model: pass `readOnly` until the user presses Edit.
// Read-only fields look like plain text (no box), as in the legacy "locked" page.

interface BaseFieldProps {
  label: ReactNode;
  /** Small grey text under the field. */
  hint?: ReactNode;
  /** Validation message: red 1.5px ring and red helper text (replaces the hint). */
  error?: ReactNode;
  /** Read-only until Edit (shows as plain text). */
  readOnly?: boolean;
  /** Greyed out and not editable even in Edit mode. */
  disabled?: boolean;
  required?: boolean;
  /** Small link beside the label, e.g. <FieldAction onClick={…}>Add</FieldAction>. */
  action?: ReactNode;
  name?: string;
  className?: string;
}

/** Label + control + hint. Use directly only to wrap a custom control. */
export function Field({
  label,
  hint,
  error,
  htmlFor,
  className,
  required,
  action,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  /** Red helper text under the control (replaces the hint). */
  error?: ReactNode;
  htmlFor?: string;
  className?: string;
  /** Shows a red * after the label. */
  required?: boolean;
  /** Small link beside the label ("+ Add"). */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cx('ui-field', className)}>
      <span className="ui-field__top">
        <label htmlFor={htmlFor}>{label}</label>
        {/* outside the label, so the field's name stays "Company", not "Company *" */}
        {required && (
          <span className="ui-field__req" aria-hidden="true">
            *
          </span>
        )}
        {action}
      </span>
      {children}
      {error ? (
        <span className="ui-field__error" id={htmlFor ? `${htmlFor}-err` : undefined} role="alert">
          {error}
        </span>
      ) : (
        hint && <span className="ui-field__hint">{hint}</span>
      )}
    </div>
  );
}

/** "+ Add" link beside a field label: adds a new choice (a button action, saves at once). */
export function FieldAction({
  onClick,
  children = 'Add',
}: {
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button type="button" className="ui-field__action" onClick={onClick}>
      + {children}
    </button>
  );
}

/** Two-column grid of fields (one column on phones). */
export function FieldGrid({ children }: { children: ReactNode }) {
  return <div className="ui-fieldgrid">{children}</div>;
}

const inputClass = (readOnly?: boolean, extra?: string, error?: ReactNode) =>
  cx('ui-input', readOnly && 'ui-input--locked', !readOnly && !!error && 'ui-input--error', extra);
const errorAttrs = (id: string, error?: ReactNode) =>
  error ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-err` } : {};

// ---------------------------------------------------------------- text / number / email
export interface TextFieldProps extends BaseFieldProps {
  value: string | number | null | undefined;
  onChange?: (value: string) => void;
  type?: 'text' | 'number' | 'email' | 'tel' | 'url' | 'password' | 'search';
  placeholder?: string;
}
export function TextField({
  label,
  hint,
  error,
  value,
  onChange,
  type = 'text',
  placeholder,
  readOnly,
  disabled,
  required,
  name,
  className,
  action,
}: TextFieldProps) {
  const id = useId();
  return (
    <Field
      label={label}
      hint={hint}
      error={readOnly ? undefined : error}
      htmlFor={id}
      className={className}
      required={required}
      action={action}
    >
      <input
        id={id}
        name={name}
        type={type}
        className={inputClass(readOnly, undefined, error)}
        {...errorAttrs(id, readOnly ? undefined : error)}
        value={value ?? ''}
        placeholder={readOnly ? undefined : placeholder}
        readOnly={readOnly}
        disabled={disabled}
        required={required}
        onChange={(e) => onChange?.(e.target.value)}
      />
    </Field>
  );
}

// ---------------------------------------------------------------- select
export interface SelectOption {
  value: string;
  label: string;
}
export interface SelectFieldProps extends BaseFieldProps {
  value: string | null | undefined;
  onChange?: (value: string) => void;
  options: SelectOption[];
  /** Label of the empty choice (e.g. "—"). Leave out for no empty choice. */
  placeholder?: string;
}
export function SelectField({
  label,
  hint,
  error,
  value,
  onChange,
  options,
  placeholder,
  readOnly,
  disabled,
  required,
  name,
  className,
  action,
}: SelectFieldProps) {
  const id = useId();
  return (
    <Field
      label={label}
      hint={hint}
      error={readOnly ? undefined : error}
      htmlFor={id}
      className={className}
      required={required}
      action={action}
    >
      <Select
        locked={readOnly}
        id={id}
        name={name}
        className={inputClass(readOnly, undefined, error)}
        {...errorAttrs(id, readOnly ? undefined : error)}
        value={value ?? ''}
        // a <select> has no readOnly; disable it but keep the plain-text look
        disabled={readOnly || disabled}
        required={required}
        onChange={(e) => onChange?.(e.target.value)}
      >
        {placeholder != null && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}

/**
 * A plain <select> with the IoTIFY chevron instead of the browser's arrow (same place in every
 * browser). Use it for every drop-down that isn't a SelectField. `size="sm"`: compact (pagers).
 */
export function Select({
  size = 'md',
  locked,
  wrapClassName,
  ...rest
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & {
  size?: 'md' | 'sm';
  /** Read-only look (no chevron), as SelectField before Edit. */
  locked?: boolean;
  /** Class on the wrapper (layout: flex, width). */
  wrapClassName?: string;
}) {
  return (
    <span
      className={cx(
        'ui-select',
        size === 'sm' && 'ui-select--sm',
        locked && 'ui-select--locked',
        wrapClassName,
      )}
    >
      <select {...rest} />
      {!locked && <Icon name="down" size={size === 'sm' ? 14 : 16} className="ui-select__chev" />}
    </span>
  );
}

// ---------------------------------------------------------------- checkbox
export interface CheckboxFieldProps extends Omit<BaseFieldProps, 'hint'> {
  checked: boolean;
  onChange?: (checked: boolean) => void;
}
export function CheckboxField({
  label,
  checked,
  onChange,
  readOnly,
  disabled,
  name,
  className,
}: CheckboxFieldProps) {
  return (
    <label className={cx('ui-check', readOnly && 'ui-check--locked', className)}>
      <input
        type="checkbox"
        name={name}
        checked={checked}
        disabled={readOnly || disabled}
        onChange={(e) => onChange?.(e.target.checked)}
      />
      {label}
    </label>
  );
}

// ---------------------------------------------------------------- date
export interface DateFieldProps extends BaseFieldProps {
  /** ISO date, yyyy-mm-dd. */
  value: string | null | undefined;
  onChange?: (value: string) => void;
  min?: string;
  max?: string;
}
export function DateField({
  label,
  hint,
  error,
  value,
  onChange,
  min,
  max,
  readOnly,
  disabled,
  required,
  name,
  className,
  action,
}: DateFieldProps) {
  const id = useId();
  return (
    <Field
      label={label}
      hint={hint}
      error={readOnly ? undefined : error}
      htmlFor={id}
      className={className}
      required={required}
      action={action}
    >
      <input
        id={id}
        name={name}
        type="date"
        className={inputClass(readOnly, undefined, error)}
        {...errorAttrs(id, readOnly ? undefined : error)}
        value={value ?? ''}
        min={min}
        max={max}
        readOnly={readOnly}
        disabled={disabled}
        required={required}
        onChange={(e) => onChange?.(e.target.value)}
      />
    </Field>
  );
}

// ---------------------------------------------------------------- colour
export interface ColorFieldProps extends BaseFieldProps {
  /** Hex colour, #rrggbb. */
  value: string | null | undefined;
  onChange?: (value: string) => void;
}
export function ColorField({
  label,
  hint,
  value,
  onChange,
  readOnly,
  disabled,
  required,
  name,
  className,
  action,
}: ColorFieldProps) {
  const id = useId();
  // <input type="color"> only accepts a hex value; this is the Design System --eit-mint.
  const v = value || '#03ad86';
  return (
    <Field
      label={label}
      hint={hint}
      htmlFor={id}
      className={className}
      required={required}
      action={action}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          id={id}
          name={name}
          type="color"
          className={inputClass(false, 'ui-input--color')}
          value={v}
          disabled={readOnly || disabled}
          onChange={(e) => onChange?.(e.target.value)}
        />
        <span className="ui-muted">{v.toUpperCase()}</span>
      </span>
    </Field>
  );
}

// ---------------------------------------------------------------- file
export interface FileFieldProps extends BaseFieldProps {
  accept?: string;
  multiple?: boolean;
  onFiles?: (files: File[]) => void;
  /** Name of the file already stored, shown when read-only. */
  current?: string;
}
export function FileField({
  label,
  hint,
  accept,
  multiple,
  onFiles,
  current,
  readOnly,
  disabled,
  required,
  name,
  className,
  action,
}: FileFieldProps) {
  const id = useId();
  return (
    <Field
      label={label}
      hint={hint}
      htmlFor={id}
      className={className}
      required={required}
      action={action}
    >
      {readOnly ? (
        <span className={inputClass(true)} style={{ display: 'flex', alignItems: 'center' }}>
          {current || '—'}
        </span>
      ) : (
        <input
          id={id}
          name={name}
          type="file"
          className={inputClass(false, 'ui-input--file')}
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={(e) => onFiles?.(Array.from(e.target.files ?? []))}
        />
      )}
    </Field>
  );
}

// ---------------------------------------------------------------- search box
/** Search box beside a list (no label line; the placeholder names it for screen readers too). */
export function SearchInput({
  value,
  onChange,
  placeholder = 'Search',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <span className="ui-searchinput">
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.4-4.4" />
      </svg>
      <input
        className="ui-input"
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </span>
  );
}
