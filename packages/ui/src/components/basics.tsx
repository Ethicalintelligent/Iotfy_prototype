import { useEffect, useRef } from 'react';
import type {
  ButtonHTMLAttributes,
  CSSProperties,
  HTMLAttributes,
  KeyboardEvent,
  ReactNode,
} from 'react';
import { ICONS, type IconName } from '../icons';
import { cx } from '../cx';
import { useT } from '../i18n';

// ---------------------------------------------------------------- Icon
export interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
}
/** Stroke icon from the IoTIFY set. Inherits the text colour. */
export function Icon({ name, size = 18, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: 'none' }}
      className={className}
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

// ---------------------------------------------------------------- Stack
export interface StackProps extends HTMLAttributes<HTMLDivElement> {
  /** 'row' (default) or 'col'. */
  dir?: 'row' | 'col';
  /** Gap in px (default 10). */
  gap?: number;
  wrap?: boolean;
  align?: CSSProperties['alignItems'];
  justify?: CSSProperties['justifyContent'];
}
/** Flex row or column with a gap. The only layout helper products need. */
export function Stack({
  dir = 'row',
  gap = 10,
  wrap = dir === 'row',
  align = dir === 'row' ? 'center' : undefined,
  justify,
  className,
  style,
  ...rest
}: StackProps) {
  return (
    <div
      className={cx('ui-stack', className)}
      style={{
        flexDirection: dir === 'row' ? 'row' : 'column',
        gap,
        flexWrap: wrap ? 'wrap' : 'nowrap',
        alignItems: align,
        justifyContent: justify,
        ...style,
      }}
      {...rest}
    />
  );
}

// ---------------------------------------------------------------- Button
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary: one per surface. secondary (= default): Cancel / Back. danger: only inside a confirmation. */
  variant?: 'default' | 'secondary' | 'primary' | 'danger' | 'ghost';
  /** sm 28 px · md 34 px · lg 40 px */
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
}
export function Button({
  variant = 'default',
  size = 'md',
  icon,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'ui-btn',
        variant !== 'default' && variant !== 'secondary' && `ui-btn--${variant}`,
        size !== 'md' && `ui-btn--${size}`,
        className,
      )}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 14 : 16} />}
      {children}
    </button>
  );
}

/** Red text button, used for "Delete" inside a record in Edit mode. */
export function LinkButtonDanger({
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={cx('ui-linkdanger', className)} {...rest} />;
}

// ---------------------------------------------------------------- IconButton
export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** Accessible name; also shown as the tooltip. */
  label: string;
  /** Number shown in a red badge (hidden when 0 or missing). */
  badge?: number;
  badgeTone?: 'red' | 'amber';
  active?: boolean;
  outlined?: boolean;
}
export function IconButton({
  icon,
  label,
  badge,
  badgeTone = 'red',
  active,
  outlined,
  type = 'button',
  className,
  children,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        'ui-iconbtn',
        active && 'ui-iconbtn--active',
        outlined && 'ui-iconbtn--outlined',
        className,
      )}
      {...rest}
    >
      {children ?? <Icon name={icon} />}
      {badge ? (
        <span className={cx('ui-badge', badgeTone === 'amber' && 'ui-badge--amber')}>{badge}</span>
      ) : null}
    </button>
  );
}

// ---------------------------------------------------------------- Hue and IconTile
/** A colour from the --hue-* tokens (status tiles, map markers, timelines, icon tiles). */
export type Hue =
  'slate' | 'green' | 'red' | 'blue' | 'black' | 'orange' | 'teal' | 'grey' | 'purple' | 'amber';

export interface IconTileProps {
  icon: IconName;
  hue?: Hue;
  /** 28, 36 (default) or 44 px. */
  size?: 'sm' | 'md' | 'lg';
  /** `soft`: tinted square, coloured icon (default). `solid`: filled square, white icon. */
  variant?: 'soft' | 'solid';
  className?: string;
}
/** A rounded square with an icon: panel headings, status tiles, list leads. */
export function IconTile({
  icon,
  hue = 'green',
  size = 'md',
  variant = 'soft',
  className,
}: IconTileProps) {
  return (
    <span
      className={cx(
        'ui-itile',
        `ui-hue--${hue}`,
        `ui-itile--${size}`,
        variant === 'solid' && 'ui-itile--solid',
        className,
      )}
      aria-hidden="true"
    >
      <Icon name={icon} size={size === 'lg' ? 22 : size === 'sm' ? 15 : 18} />
    </span>
  );
}

// ---------------------------------------------------------------- Card
export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: ReactNode;
  /** Grey line under the title (panel headings in the GPS Vehicle Tracking design). */
  subtitle?: ReactNode;
  /** Icon tile before the title. */
  icon?: IconName;
  iconHue?: Hue;
  /** Content shown at the right of the title line (e.g. a "View all" button). */
  actions?: ReactNode;
  /** Inner padding and column layout (default true). Set false for edge-to-edge content. */
  padded?: boolean;
}
export function Card({
  title,
  subtitle,
  icon,
  iconHue,
  actions,
  padded = true,
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <div className={cx('ui-card', padded && 'ui-card--pad', className)} {...rest}>
      {(title || actions) && (
        <div className={cx('ui-card__head', icon && 'ui-card__head--icon')}>
          {title ? (
            <div className="ui-card__heading">
              {icon && <IconTile icon={icon} hue={iconHue} />}
              <div>
                <b className="ui-card__title">{title}</b>
                {subtitle && <div className="ui-card__subtitle">{subtitle}</div>}
              </div>
            </div>
          ) : (
            <span />
          )}
          {actions && <div className="ui-card__actions">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- Chip
export type ChipTone =
  'neutral' | 'grey' | 'blue' | 'green' | 'amber' | 'red' | 'warn' | 'bad' | 'info';
export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: ChipTone;
  /** Small icon before the label (hidden from screen readers; the label carries the meaning). */
  icon?: IconName;
  /** 'pill' (default, statuses) or 'tag' (soft rectangle, for a kind or type). */
  shape?: 'pill' | 'tag';
}
export function Chip({
  tone = 'neutral',
  icon,
  shape = 'pill',
  className,
  children,
  ...rest
}: ChipProps) {
  return (
    <span
      className={cx(
        'ui-chip',
        tone !== 'neutral' && `ui-chip--${tone}`,
        shape === 'tag' && 'ui-chip--tag',
        className,
      )}
      {...rest}
    >
      {icon && <Icon name={icon} size={13} />}
      {children}
    </span>
  );
}

/** Colour a status word the way the legacy app did (Active → green, Draft → amber, Ended → red). */
export function statusTone(status: string | null | undefined): ChipTone {
  const s = status ?? '';
  if (/active|installed|accepted|issued/i.test(s) && !/inactive/i.test(s)) return 'green';
  if (/deferred|draft|pending|stock|trial/i.test(s)) return 'amber';
  if (/inactive|ended|lost|suspended|expired/i.test(s)) return 'red';
  return 'neutral';
}
/**
 * Lifecycle status → colour and icon, in one place. Used by `<StatusChip icon>` (record headers).
 * Covers every product status (core.nodes.status: Active, Deferred, Inactive); add a word here
 * when a new status appears. Unknown words fall back to a neutral pill without an icon.
 */
export const STATUS_STYLES: Record<string, { tone: ChipTone; icon: IconName }> = {
  Active: { tone: 'green', icon: 'check' },
  Deferred: { tone: 'amber', icon: 'clock' },
  Inactive: { tone: 'grey', icon: 'minus' },
};
/** The product cube: one source for every product marker and the Base tag. */
export const PRODUCT_ICON: IconName = 'assettypes';
/**
 * Product marker (cube). `brand` green (default), `onfill` white on a green button, `off` grey
 * (inactive), `optional` muted and dashed. Hidden from screen readers: the text beside it names it.
 */
export function ProductIcon({
  tone = 'brand',
  size = 16,
}: {
  tone?: 'brand' | 'onfill' | 'off' | 'optional';
  size?: number;
}) {
  return (
    <Icon name={PRODUCT_ICON} size={size} className={`ui-producticon ui-producticon--${tone}`} />
  );
}
/**
 * Kind / type → icon for the soft "tag" chip (`<KindTag>`). Covers every product kind
 * (Standalone, Base, Edition, Package, Add-on) and the Group folder. Unknown kinds: no icon.
 */
export const KIND_ICONS: Record<string, IconName> = {
  Standalone: 'stock',
  Base: PRODUCT_ICON,
  Edition: 'sliders',
  Package: 'layers',
  'Add-on': 'plus',
  Group: 'folder',
};

/**
 * Status pill. Tables: colour only (statusTone). `icon`: the header style from STATUS_STYLES,
 * with an icon so colour is never the only signal.
 */
export function StatusChip({
  status,
  icon,
}: {
  status: string | null | undefined;
  icon?: boolean;
}) {
  if (!icon) return <Chip tone={statusTone(status)}>{status || '—'}</Chip>;
  const st = STATUS_STYLES[status ?? ''];
  return (
    <Chip tone={st?.tone ?? 'neutral'} icon={st?.icon} className="ui-chip--status">
      {status || '—'}
    </Chip>
  );
}
/** Soft rectangle with an icon for what something is (Standalone, Package, Group…). */
export function KindTag({ kind }: { kind: string }) {
  return (
    <Chip shape="tag" icon={KIND_ICONS[kind]}>
      {kind}
    </Chip>
  );
}

/** ✓ Yes / ✗ No in green or red. */
export function YesNo({
  value,
  yes = 'Yes',
  no = 'No',
}: {
  value: boolean;
  yes?: string;
  no?: string;
}) {
  return <span className={value ? 'ui-yes' : 'ui-no'}>{value ? `✓ ${yes}` : `✗ ${no}`}</span>;
}

// ---------------------------------------------------------------- Avatar
export interface AvatarProps {
  name: string;
  tone?: 'violet' | 'blue' | 'green' | 'amber';
  size?: number;
  /** Colour of the small status dot (e.g. Neon connection), as a CSS colour or token. */
  status?: string;
}
export const initials = (name: string) =>
  String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
export function Avatar({ name, tone = 'green', size = 30, status }: AvatarProps) {
  return (
    <span
      className={`ui-avatar ui-avatar--${tone}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.37) }}
      title={name}
    >
      {initials(name)}
      {status && <span className="ui-avatar__dot" style={{ background: status }} />}
    </span>
  );
}

/** Small coloured dot for notification lists and statuses. */
export function Dot({ tone = 'grey' }: { tone?: 'red' | 'amber' | 'blue' | 'green' | 'grey' }) {
  return <span className={`ui-dot ui-dot--${tone}`} />;
}

// ---------------------------------------------------------------- Subhead / SmallText
/** Bold sub-heading inside a card, form or panel. Sizes follow the type scale: 13 (default) · 14 · 16 · 18 px. */
export function Subhead({
  size = 13,
  className,
  ...rest
}: HTMLAttributes<HTMLElement> & { size?: 13 | 14 | 16 | 18 }) {
  return (
    <b className={cx('ui-subhead', size !== 13 && `ui-subhead--${size}`, className)} {...rest} />
  );
}
/** Small grey text (12 px, or 11 px with `xs`). */
export function SmallText({
  xs,
  className,
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { xs?: boolean }) {
  return <span className={cx('ui-small', xs && 'ui-small--xs', className)} {...rest} />;
}

// ---------------------------------------------------------------- Note
export function Note({
  tone = 'amber',
  className,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { tone?: 'amber' | 'green' | 'grey' | 'red' }) {
  return (
    <div className={cx('ui-note', tone !== 'amber' && `ui-note--${tone}`, className)} {...rest} />
  );
}

// ---------------------------------------------------------------- Tabs
export interface TabsProps<K extends string> {
  /**
   * `icon`: small icon before the label. `count`: muted number chip after it ("App Features 3";
   * a 0 is shown quieter).
   */
  tabs: { key: K; label: ReactNode; count?: number | string; icon?: IconName }[];
  value: K;
  onChange: (key: K) => void;
  label?: string;
  /**
   * Full width: the tabs share the whole row and adapt to its width: icon + label + count →
   * label + count → icon + count (the selected tab keeps its label; hidden names stay in the
   * tooltip and for screen readers). Still too narrow: the bar scrolls sideways and keeps the
   * selected tab in view.
   */
  fill?: boolean;
}
/** Segmented tabs. Arrow keys, Home and End move between them (WAI-ARIA tabs pattern). */
export function Tabs<K extends string>({ tabs, value, onChange, label, fill }: TabsProps<K>) {
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const on = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!fill || !list || !on || list.scrollWidth <= list.clientWidth) return;
    const left = on.offsetLeft;
    const right = left + on.offsetWidth;
    if (left < list.scrollLeft) list.scrollLeft = left;
    else if (right > list.scrollLeft + list.clientWidth) list.scrollLeft = right - list.clientWidth;
  }, [value, fill]);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.key === value);
    const last = tabs.length - 1;
    const next =
      e.key === 'ArrowRight'
        ? i >= last
          ? 0
          : i + 1
        : e.key === 'ArrowLeft'
          ? i <= 0
            ? last
            : i - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : -1;
    if (next < 0 || !tabs[next]) return;
    e.preventDefault();
    onChange(tabs[next].key);
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };
  const list = (
    <div
      ref={listRef}
      className={cx('ui-tabs', fill && 'ui-tabs--fill')}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            title={t.icon && typeof t.label === 'string' ? t.label : undefined}
            className={cx('ui-tab', on && 'ui-tab--on', t.icon && 'ui-tab--icon')}
            onClick={() => onChange(t.key)}
          >
            {t.icon && <Icon name={t.icon} size={15} className="ui-tab__icon" />}
            <span className="ui-tab__label">{t.label}</span>
            {t.count !== undefined && (
              <span
                className={cx(
                  'ui-tab__count',
                  (t.count === 0 || t.count === '0') && 'ui-tab__count--zero',
                )}
              >
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
  return fill ? <div className="ui-tabs-wrap">{list}</div> : list;
}

// ---------------------------------------------------------------- EmptyState / Loading
export interface EmptyStateProps {
  title?: ReactNode;
  children?: ReactNode;
  icon?: IconName;
  action?: ReactNode;
}
export function EmptyState({ title, children, icon, action }: EmptyStateProps) {
  return (
    <div className="ui-empty">
      {icon && <Icon name={icon} size={24} />}
      {title && <b className="ui-empty__title">{title}</b>}
      {children && <span>{children}</span>}
      {action}
    </div>
  );
}
export function Loading({ children }: { children?: ReactNode }) {
  const t = useT('shell');
  return (
    <div className="ui-loading" role="status">
      <span className="ui-spin" />
      {children === undefined ? t('common.loading') : children}
    </div>
  );
}
