// "Report Filters" side drawer: vehicles by group, period (day or date range with quick ranges),
// the report's own conditions and the time format. Same checks and texts as the original.
import { useMemo, useState, type FormEvent } from 'react';
import { Dropdown, ErrorState, Loading } from '../smart-track/kit';
import { addDays } from './dates';
import { ampmText } from '../shared/time';
import { useT } from '@iotify/ui';
import {
  initialParams,
  optionLabel,
  paramError,
  paramLabel,
  paramPlaceholder,
  paramUnit,
  type Param,
} from './definitions';
import { NS } from './locales';
import { Check, Drawer, FormField, FormSection, SearchBox, Segmented } from './ui';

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

/** The Quick range choices of a report: without "Today" when the report has none (bug sheet Report #20). */
export const quickRangesOf = (noToday?: boolean) =>
  noToday ? QUICK_RANGES.filter((r) => r.id !== 'today') : QUICK_RANGES;

const NO_GROUP = '__none';

/** Groups as a tree, in name order (as the original). */
function tree(groups: Scope['groups']) {
  const ids = new Set(groups.map((g) => g.id));
  const children = new Map<string | null, Scope['groups']>();
  for (const g of groups) {
    const parent = g.parentId && ids.has(g.parentId) ? g.parentId : null;
    children.set(parent, [...(children.get(parent) ?? []), g]);
  }
  const out: { g: Scope['groups'][number]; depth: number }[] = [];
  const walk = (parent: string | null, depth: number) =>
    [...(children.get(parent) ?? [])]
      .sort((a, b) => a.name.localeCompare(b.name))
      .forEach((g) => {
        out.push({ g, depth });
        walk(g.id, depth + 1);
      });
  walk(null, 0);
  return out;
}

function VehicleTree({
  scope,
  value,
  onChange,
  noun,
}: {
  scope: Scope;
  value: string[] | null;
  onChange: (v: string[] | null) => void;
  noun: { one: string; many: string };
}) {
  const t = useT(NS);
  const [q, setQ] = useState('');
  const allIds = useMemo(() => scope.assets.map((a) => a.id), [scope.assets]);
  const picked = useMemo(() => new Set(value ?? allIds), [value, allIds]);
  const query = q.trim().toLowerCase();
  const groups = useMemo(() => {
    const byGroup = new Map<string, Scope['assets']>();
    for (const a of scope.assets) {
      const key = a.groupId && scope.groups.some((g) => g.id === a.groupId) ? a.groupId : NO_GROUP;
      byGroup.set(key, [...(byGroup.get(key) ?? []), a]);
    }
    const list = tree(scope.groups).map(({ g, depth }) => ({
      id: g.id,
      name: g.name,
      depth,
      assets: byGroup.get(g.id) ?? [],
    }));
    if (byGroup.has(NO_GROUP))
      list.push({
        id: NO_GROUP,
        name: t('drawer.noGroup'),
        depth: 0,
        assets: byGroup.get(NO_GROUP)!,
      });
    return list
      .map((g) => {
        const hit = !query || g.name.toLowerCase().includes(query);
        return {
          ...g,
          shown: hit ? g.assets : g.assets.filter((a) => a.name.toLowerCase().includes(query)),
          hit,
        };
      })
      .filter((g) => (g.hit ? g.assets.length > 0 || !query : g.shown.length > 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, query]);
  const commit = (s: Set<string>) =>
    onChange(s.size === allIds.length ? null : allIds.filter((id) => s.has(id)));
  const set = (ids: string[], on: boolean) => {
    const s = new Set(picked);
    ids.forEach((id) => (on ? s.add(id) : s.delete(id)));
    commit(s);
  };
  if (!allIds.length)
    return (
      <p className="gp-rtree__empty">
        {t('drawer.noneToReport', { many: noun.many.toLowerCase() })}
      </p>
    );
  const many = noun.many.toLowerCase();
  const summary =
    value === null
      ? t('drawer.allGroups', { many })
      : t('drawer.nOfAll', { n: value.length, all: allIds.length, many });
  return (
    <div className="gp-rtree">
      <div className="gp-rtree__bar">
        <SearchBox
          value={q}
          onChange={setQ}
          placeholder={t('drawer.searchGroups', { many })}
        />
        <span className="gp-rtree__summary">{summary}</span>
      </div>
      <Check
        className="gp-rtree__all"
        checked={value === null}
        mixed={picked.size > 0}
        onChange={(on) => onChange(on ? null : [])}
      >
        {t('drawer.selectAll')}
      </Check>
      <ul className="gp-rtree__list">
        {groups.map((g) => {
          const ids = g.assets.map((a) => a.id);
          const n = ids.filter((id) => picked.has(id)).length;
          return (
            <li key={g.id} style={{ paddingInlineStart: g.depth * 16 }}>
              <Check
                className="gp-rtree__group"
                checked={ids.length > 0 && n === ids.length}
                mixed={n > 0}
                onChange={(on) => set(ids, on)}
              >
                <b>{g.name}</b>
                <em>{ids.length}</em>
              </Check>
              {g.shown.length > 0 && (
                <ul>
                  {g.shown.map((a) => (
                    <li key={a.id}>
                      <Check checked={picked.has(a.id)} onChange={(on) => set([a.id], on)}>
                        {a.name}
                      </Check>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const two = (n: number) => String(n).padStart(2, '0');
const HOURS_24 = Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: two(h) }));
const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => ({ value: String(h), label: two(h) }));
const MINUTES = Array.from({ length: 60 }, (_, m) => ({ value: two(m), label: two(m) }));

/** A From / To time condition in the report's time format (14 Dec 2026, the developer's rule): hour
 *  00–23, or 01–12 with AM / PM, and minutes. The value stays "HH:mm" (24-hour) whatever is shown;
 *  "--" in the hour clears it. Replaces the browser's time box, which ignored the chosen format. */
function TimeField({
  value,
  onChange,
  h24,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  h24: boolean;
  label: string;
}) {
  const t = useT(NS);
  const m = /^(\d{2}):(\d{2})$/.exec(value);
  const hour = m ? Number(m[1]) : null;
  const minute = m ? m[2]! : '';
  const pm = hour != null && hour >= 12;
  const set = (h: number, min: string) => onChange(`${two(h)}:${min || '00'}`);
  // The hour list's first row ("HH" / "hh") is the Dropdown's own empty choice and clears the
  // time; no second "--" row, which had the same empty value and showed a second tick
  // (bug sheet Report #15, 15 Dec 2026).
  return (
    <div className="gp-rpt__time">
      <Dropdown
        block
        fit
        className="td-ddl--field"
        menuClassName="gp-rpt__timemenu"
        aria-label={`${label}: ${t('drawer.hour')}`}
        placeholder={h24 ? 'HH' : 'hh'}
        value={hour == null ? '' : String(h24 ? hour : hour % 12 || 12)}
        options={h24 ? HOURS_24 : HOURS_12}
        onChange={(x) => {
          if (x === '') return onChange('');
          const h = Number(x);
          set(h24 ? h : (h % 12) + (pm ? 12 : 0), minute);
        }}
      />
      <Dropdown
        block
        fit
        className="td-ddl--field"
        menuClassName="gp-rpt__timemenu"
        aria-label={`${label}: ${t('drawer.minute')}`}
        placeholder="mm"
        value={minute}
        options={MINUTES}
        onChange={(x) => set(hour ?? 0, x)}
      />
      {!h24 && (
        <Dropdown
          block
          fit
          className="td-ddl--field"
          menuClassName="gp-rpt__timemenu"
          aria-label={`${label}: ${t('drawer.ampm')}`}
          value={pm ? 'PM' : 'AM'}
          options={['AM', 'PM'].map((x) => ({ value: x, label: ampmText(x) }))}
          onChange={(x) => set(((hour ?? 0) % 12) + (x === 'PM' ? 12 : 0), minute)}
        />
      )}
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
  timeFormat,
  noToday,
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
  /** Offer the 12-hour / 24-hour choice (the report shows or asks for times). */
  timeFormat: boolean;
  /** No "Today" in the Quick range (bug sheet Report #20). */
  noToday?: boolean;
}) {
  const t = useT(NS);
  const [v, setV] = useState(value);
  const patch = (p: Partial<FilterValue>) => setV((x) => ({ ...x, ...p }));
  const days = (Date.parse(v.to) - Date.parse(v.from)) / 864e5 + 1;
  const dateError = noDates
    ? null
    : singleDay
      ? v.day > today
        ? t('drawer.dayFuture')
        : null
      : v.from > v.to
        ? t('drawer.startAfterEnd')
        : days > maxDays
          ? t('drawer.atMostDays', { n: maxDays })
          : v.to > today
            ? t('drawer.endFuture')
            : null;
  const noneLeft = !noAssets && v.assets !== null && v.assets.length === 0;
  const errors = Object.fromEntries(
    paramDefs.map((p) => [p.key, paramError(p, v.params[p.key] ?? '', v.params)]),
  );
  const setParam = (key: string, val: string) =>
    setV((x) => ({ ...x, params: { ...x.params, [key]: val } }));
  const ranges = quickRangesOf(noToday);
  const quick =
    ranges.find((r) => {
      const [a, b] = r.days(today);
      return a === v.from && b === v.to;
    })?.id ?? '';
  const pickQuick = (id: string) => {
    const r = ranges.find((x) => x.id === id);
    if (r) {
      const [from, to] = r.days(today);
      patch({ from, to });
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!dateError && !noneLeft && Object.values(errors).every((x) => !x)) onApply(v);
  };

  return (
    <Drawer
      title={t('drawer.title')}
      subtitle={reportLabel}
      icon="Funnel"
      onClose={onClose}
      formId="gp-rpt-filters"
      submitLabel={t('drawer.generate')}
      onReset={() => setV({ ...value, assets: null, h24: true, params: initialParams(paramDefs) })}
    >
      <div className="td-form__scroll">
        <form id="gp-rpt-filters" className="td-form" onSubmit={submit} noValidate>
          {/* 9 Dec 2026 (Heeba: "put them in a single section"): every group in one card */}
          <FormSection title={t('drawer.filters')} icon="Funnel">
            {!noAssets && (
              <FormSection
                title={t('drawer.groupsAnd', { many: noun.many.toLowerCase() })}
                icon="Layers"
              >
                <FormField
                  label={t('drawer.pickToReport', { many: noun.many.toLowerCase() })}
                  error={
                    noneLeft ? t('drawer.pickAtLeast', { one: noun.one.toLowerCase() }) : null
                  }
                  group
                >
                  {scopeError ? (
                    <ErrorState message={scopeError.message} onRetry={onRetry} />
                  ) : scope ? (
                    <VehicleTree
                      scope={scope}
                      value={v.assets}
                      onChange={(a) => patch({ assets: a })}
                      noun={noun}
                    />
                  ) : (
                    <Loading label={t('drawer.loading', { many: noun.many.toLowerCase() })} />
                  )}
                </FormField>
              </FormSection>
            )}
            {!noDates && (
              <FormSection
                title={singleDay ? t('drawer.day') : t('drawer.dateRange')}
                icon="CalendarDays"
                cols={2}
              >
                {singleDay ? (
                  <FormField label={t('drawer.date')} error={dateError}>
                    <input
                      type="date"
                      value={v.day}
                      max={today}
                      onChange={(e) => patch({ day: e.target.value })}
                    />
                  </FormField>
                ) : (
                  <>
                    <FormField label={t('drawer.quickRange')} className="gp-rpt__quick" group>
                      <Segmented
                        label={t('drawer.quickRange')}
                        value={quick}
                        onChange={pickQuick}
                        options={ranges.map(({ id }) => ({ id, label: t(`quick.${id}`) }))}
                      />
                    </FormField>
                    <FormField label={t('drawer.fromDate')}>
                      <input
                        type="date"
                        value={v.from}
                        max={v.to}
                        onChange={(e) => patch({ from: e.target.value })}
                      />
                    </FormField>
                    <FormField label={t('drawer.toDate')} error={dateError}>
                      <input
                        type="date"
                        value={v.to}
                        min={v.from}
                        max={today}
                        onChange={(e) => patch({ to: e.target.value })}
                      />
                    </FormField>
                  </>
                )}
              </FormSection>
            )}
            {paramDefs.length > 0 && (
              <FormSection title={t('drawer.conditions')} icon="SlidersHorizontal" cols={2}>
                {paramDefs.map((p) => (
                  <FormField
                    key={p.key}
                    label={p.unit ? `${paramLabel(p)} (${paramUnit(p)})` : paramLabel(p)}
                    required={p.required}
                    error={errors[p.key]}
                  >
                    {p.type === 'select' ? (
                      <Dropdown
                        block
                        className="td-ddl--field"
                        value={v.params[p.key] ?? ''}
                        onChange={(x) => setParam(p.key, x)}
                        aria-label={paramLabel(p)}
                        placeholder={p.required ? undefined : (paramPlaceholder(p) ?? t('drawer.any'))}
                        options={(p.options ?? []).map((o) => ({ value: o.id, label: optionLabel(o) }))}
                      />
                    ) : p.type === 'time' ? (
                      <TimeField
                        value={v.params[p.key] ?? ''}
                        onChange={(x) => setParam(p.key, x)}
                        h24={timeFormat ? v.h24 : true}
                        label={paramLabel(p)}
                      />
                    ) : (
                      <input
                        type="number"
                        min={0}
                        step="any"
                        placeholder={paramPlaceholder(p)}
                        value={v.params[p.key] ?? ''}
                        onChange={(e) => setParam(p.key, e.target.value)}
                      />
                    )}
                  </FormField>
                ))}
              </FormSection>
            )}
            {timeFormat && (
              <FormSection title={t('drawer.timeFormat')} icon="Clock">
                <Segmented
                  label={t('drawer.timeFormat')}
                  value={v.h24 ? '24h' : '12h'}
                  onChange={(x) => patch({ h24: x === '24h' })}
                  options={[
                    { id: '12h', label: t('drawer.h12') },
                    { id: '24h', label: t('drawer.h24') },
                  ]}
                />
              </FormSection>
            )}
          </FormSection>
        </form>
      </div>
    </Drawer>
  );
}
