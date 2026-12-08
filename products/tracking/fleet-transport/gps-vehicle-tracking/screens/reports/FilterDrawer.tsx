// "Report Filters": vehicles by group, period (day or date range with quick ranges), the report's
// own conditions and the time format. Same checks and texts as the original.
// 8 Dec 2026 (Heeba's request): shown as Centralized Tracking's "Vehicle Filters" panel (floating
// under the filter button, funnel title, icon rows on the left, the vehicle tree with "Select All",
// fleets as groups and "ticked / total" on the right, Reset / Generate Report under the rows),
// using Centralized Tracking's own components and stylesheet (`.st-central` scope) instead of the
// side drawer.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Dropdown, ErrorState, Icon, Loading } from '../smart-track/kit';
import { CheckTree, inFloating, type TreeGroup } from '../central/parts';
import { addDays } from './dates';
import { initialParams, paramError, type Param } from './definitions';
import '../central/central.css';
import '../central/central.fix.css';

export interface Scope {
  groups: { id: string; name: string; parentId: string | null }[];
  assets: { id: string; name: string; groupId: string | null }[];
}

export interface FilterValue {
  from: string;
  to: string;
  day: string;
  h24: boolean;
  /** null = all vehicles. */
  assets: string[] | null;
  params: Record<string, string>;
}

export const QUICK_RANGES = [
  { id: 'today', label: 'Today', days: (t: string) => [t, t] },
  { id: 'yesterday', label: 'Yesterday', days: (t: string) => [addDays(t, -1), addDays(t, -1)] },
  { id: '7d', label: 'Last 7 days', days: (t: string) => [addDays(t, -6), t] },
  { id: '30d', label: 'Last 30 days', days: (t: string) => [addDays(t, -29), t] },
];

const NO_GROUP = '__none';

/** Groups in name order, a sub-group shown with its path ("North fleet / Riyadh"), "No group" last. */
function treeGroups(scope: Scope): TreeGroup[] {
  const byId = new Map(scope.groups.map((g) => [g.id, g]));
  const path = (id: string): string => {
    const names: string[] = [];
    for (let g = byId.get(id), n = 0; g && n < 10; g = g.parentId ? byId.get(g.parentId) : undefined, n++)
      names.unshift(g.name);
    return names.join(' / ');
  };
  const m = new Map<string, { id: string; label: string }[]>();
  for (const a of scope.assets) {
    const key = a.groupId && byId.has(a.groupId) ? a.groupId : NO_GROUP;
    m.set(key, [...(m.get(key) ?? []), { id: a.id, label: a.name }]);
  }
  return [...m.entries()]
    .map(([id, items]) => ({ id, label: id === NO_GROUP ? 'No group' : path(id), items }))
    .sort((a, b) =>
      a.id === NO_GROUP ? 1 : b.id === NO_GROUP ? -1 : a.label.localeCompare(b.label, undefined, { numeric: true }),
    );
}

function Row({ icon, label, htmlFor, children }: { icon: string; label: string; htmlFor?: string; children?: React.ReactNode }) {
  return (
    <div className="mt-vf__row">
      <span className="mt-vf__icon" aria-hidden="true">
        <Icon name={icon} size={16} />
      </span>
      {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span className="rp-cf__lbl">{label}</span>}
      {children}
    </div>
  );
}

export function FilterDrawer({
  value,
  onApply,
  onClose,
  scope,
  scopeError,
  onRetry,
  noun,
  singleDay,
  today,
  maxDays,
  reportLabel,
  paramDefs = [],
  noAssets,
  noDates,
}: {
  value: FilterValue;
  onApply: (v: FilterValue) => void;
  onClose: () => void;
  scope?: Scope;
  scopeError: Error | null;
  onRetry: () => void;
  noun: { one: string; many: string };
  singleDay: boolean;
  today: string;
  maxDays: number;
  reportLabel: string;
  paramDefs?: Param[];
  noAssets: boolean;
  noDates?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [v, setV] = useState(value);
  const [custom, setCustom] = useState(false);
  const patch = (p: Partial<FilterValue>) => setV((x) => ({ ...x, ...p }));

  // Closes on Escape and on a click outside the panel and its button (not inside its drop-downs).
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.td-pop__menu--float') && onClose();
    const down = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (
        panel.current &&
        !panel.current.closest('.rp-fwrap')?.contains(t) &&
        !inFloating(t) &&
        !t?.closest?.('.td-pop__menu--float')
      )
        onClose();
    };
    window.addEventListener('keydown', key);
    document.addEventListener('mousedown', down);
    return () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('mousedown', down);
    };
  }, [onClose]);

  // Stays inside the window: moves left when the screen is too narrow for it under the button.
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    const place = () => {
      const el = panel.current;
      if (!el || !el.offsetWidth) return;
      const r = el.getBoundingClientRect();
      const zoom = r.width / el.offsetWidth || 1;
      const left0 = r.left + shift * zoom;
      const over = left0 + r.width - (window.innerWidth - 12);
      setShift(over > 0 ? Math.min(over, Math.max(0, left0 - 12)) / zoom : 0);
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const days = (Date.parse(v.to) - Date.parse(v.from)) / 864e5 + 1;
  const dateError = noDates
    ? null
    : singleDay
      ? v.day > today
        ? 'The day is in the future.'
        : null
      : v.from > v.to
        ? 'The start is after the end.'
        : days > maxDays
          ? `Pick at most ${maxDays} days.`
          : v.to > today
            ? 'The end is in the future.'
            : null;
  const noneLeft = !noAssets && v.assets !== null && v.assets.length === 0;
  const errors = Object.fromEntries(
    paramDefs.map((p) => [p.key, paramError(p, v.params[p.key] ?? '', v.params)]),
  );
  const setParam = (key: string, val: string) =>
    setV((x) => ({ ...x, params: { ...x.params, [key]: val } }));
  const matched =
    QUICK_RANGES.find((r) => {
      const [a, b] = r.days(today);
      return a === v.from && b === v.to;
    })?.id ?? '';
  const quick = custom || !matched ? 'custom' : matched;
  const pickQuick = (id: string) => {
    if (id === 'custom') return setCustom(true);
    const r = QUICK_RANGES.find((x) => x.id === id);
    if (r) {
      const [from, to] = r.days(today);
      setCustom(false);
      patch({ from, to });
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!dateError && !noneLeft && Object.values(errors).every((x) => !x)) onApply(v);
  };

  const groups = useMemo(() => (scope ? treeGroups(scope) : []), [scope]);
  const allIds = useMemo(() => scope?.assets.map((a) => a.id) ?? [], [scope]);
  const selected = useMemo(() => new Set(v.assets ?? allIds), [v.assets, allIds]);
  const pick = (s: Set<string>) =>
    patch({ assets: s.size === allIds.length ? null : allIds.filter((id) => s.has(id)) });
  const many = noun.many.toLowerCase();
  const note = noneLeft
    ? `Pick at least one ${noun.one.toLowerCase()}.`
    : noAssets
      ? ''
      : v.assets === null
        ? `All groups & ${many}`
        : `${v.assets.length} of ${allIds.length} ${many}`;
  const twoCols = !noAssets;

  return (
    <div className="st-central rp-cf">
      <div
        ref={panel}
        className={`mt-vf${twoCols ? '' : ' is-single'}`}
        role="dialog"
        aria-labelledby="rp-cf-title"
        style={shift ? { left: -shift } : undefined}
      >
        <div className="mt-vf__head">
          <h3 id="rp-cf-title">
            Report Filters <small>{reportLabel}</small>
          </h3>
          <button type="button" className="mt-vf__close" aria-label="Close filters" onClick={onClose}>
            <Icon name="X" size={15} />
          </button>
        </div>
        <form id="gp-rpt-filters" className="mt-vf__body" onSubmit={submit} noValidate>
          <div className="mt-vf__fields">
            {!noDates &&
              (singleDay ? (
                <Row icon="CalendarDays" label="Date" htmlFor="rp-cf-day">
                  <input
                    id="rp-cf-day"
                    className="rp-cf__in"
                    type="date"
                    value={v.day}
                    max={today}
                    onChange={(e) => patch({ day: e.target.value })}
                  />
                </Row>
              ) : (
                <div className="rp-cf__date">
                  <Row icon="CalendarDays" label="Date range" />
                  <div className="mt-dseg" role="radiogroup" aria-label="Quick range">
                    {[...QUICK_RANGES.map(({ id, label }) => [id, label]), ['custom', 'Custom']].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={quick === id}
                        className={quick === id ? 'is-on' : ''}
                        onClick={() => pickQuick(id!)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="rp-cf__range">
                    <label>
                      <span>From</span>
                      <input
                        className="rp-cf__in"
                        type="date"
                        value={v.from}
                        max={v.to}
                        aria-label="From date"
                        onChange={(e) => {
                          setCustom(true);
                          patch({ from: e.target.value });
                        }}
                      />
                    </label>
                    <label>
                      <span>To</span>
                      <input
                        className="rp-cf__in"
                        type="date"
                        value={v.to}
                        min={v.from}
                        max={today}
                        aria-label="To date"
                        onChange={(e) => {
                          setCustom(true);
                          patch({ to: e.target.value });
                        }}
                      />
                    </label>
                  </div>
                </div>
              ))}
            {dateError && <p className="mt-hf2__err rp-cf__err">{dateError}</p>}
            {paramDefs.map((p) => (
              <div key={p.key}>
                <Row
                  icon="SlidersHorizontal"
                  label={`${p.unit ? `${p.label} (${p.unit})` : p.label}${p.required ? ' *' : ''}`}
                  htmlFor={p.type === 'select' ? undefined : `rp-cf-${p.key}`}
                >
                  {p.type === 'select' ? (
                    <Dropdown
                      block
                      className="td-ddl--field"
                      value={v.params[p.key] ?? ''}
                      onChange={(x) => setParam(p.key, x)}
                      aria-label={p.label}
                      placeholder={p.required ? undefined : (p.placeholder ?? 'Any')}
                      options={(p.options ?? []).map((o) => ({ value: o.id, label: o.label }))}
                    />
                  ) : (
                    <input
                      id={`rp-cf-${p.key}`}
                      className="rp-cf__in"
                      type={p.type === 'time' ? 'time' : 'number'}
                      min={p.type === 'number' ? 0 : undefined}
                      step="any"
                      placeholder={p.placeholder}
                      value={v.params[p.key] ?? ''}
                      onChange={(e) => setParam(p.key, e.target.value)}
                    />
                  )}
                </Row>
                {errors[p.key] && <p className="mt-hf2__err rp-cf__err">{errors[p.key]}</p>}
              </div>
            ))}
            <Row icon="Clock" label="Time format">
              <div className="mt-dseg rp-cf__seg" role="radiogroup" aria-label="Time format">
                {(
                  [
                    ['12h', '12-hour'],
                    ['24h', '24-hour'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={(v.h24 ? '24h' : '12h') === id}
                    className={(v.h24 ? '24h' : '12h') === id ? 'is-on' : ''}
                    onClick={() => patch({ h24: id === '24h' })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </Row>
          </div>
          {twoCols &&
            (scopeError ? (
              <div className="mt-vf__tree">
                <ErrorState message={scopeError.message} onRetry={onRetry} />
              </div>
            ) : scope ? (
              allIds.length ? (
                <CheckTree
                  id="rp-cf-pick"
                  className="mt-vf__tree"
                  label={`Groups & ${noun.many}`}
                  placeholder={`Search groups or ${many}...`}
                  groups={groups}
                  selected={selected}
                  onChange={pick}
                />
              ) : (
                <p className="mt-vf__tree rp-cf__none">No {many} to report on.</p>
              )
            ) : (
              <div className="mt-vf__tree">
                <Loading label={`Loading ${many}…`} />
              </div>
            ))}
          <div className="mt-vf__foot">
            {note && (
              <p className={`mt-vf__note${noneLeft ? ' is-bad' : ''}`} role="status">
                {note}
              </p>
            )}
            <div className="mt-vf__actions">
              <button
                type="button"
                className="td-btn td-btn--ghost"
                onClick={() => {
                  setCustom(false);
                  // back to the page's start: Yesterday, all vehicles, no conditions, 12-hour
                  const y = addDays(today, -1);
                  setV({ ...value, from: y, to: y, day: y, assets: null, h24: false, params: initialParams(paramDefs) });
                }}
              >
                Reset
              </button>
              <button type="submit" className="td-btn td-btn--primary">
                Generate Report
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
