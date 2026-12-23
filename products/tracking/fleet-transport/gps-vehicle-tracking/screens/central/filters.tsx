// IT-0036. The two filter pop-ups of the original page: "Vehicle Filters" (live, original: HH) and
// "History Filter" (replay; IT-0077: rebuilt in the Vehicle Filters panel's layout).
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Dropdown, Icon } from '../smart-track/kit';
import { isoDay, MAX_DAYS } from './analysis';
import {
  choiceOk,
  DateBlock,
  modeOf,
  presetChoice,
  StatusChips,
  StopLimitIcon,
  type DateChoice,
} from './historyPanels';
import type { Row } from './fleet';
import { CheckTree, inFloating, MultiSelect, type TreeGroup } from './parts';
import { MAX_PICKED } from './tiles';
import { ct, minText } from './locales';

/* ------------------------------------------------------------------ vehicle filters (live) */

type FieldId = 'manager' | 'supervisor' | 'operator' | 'type';
// k: the field's text keys (filters.field / placeholder / searchField / noneRecorded), read at render
const FIELDS: { id: FieldId; k: string; icon: string }[] = [
  { id: 'manager', k: 'manager', icon: 'Network' },
  { id: 'supervisor', k: 'supervisor', icon: 'Users' },
  { id: 'operator', k: 'vehicleOperator', icon: 'UserRound' },
  { id: 'type', k: 'type', icon: 'Box' },
];
export type FieldValues = Partial<Record<FieldId, string[]>>;
/** P-0079: "plate · Tag ID" (only the plate without a Tag ID), so the search finds either; never the call sign. */
const vehLabel = (r: Row) => {
  const plate = r.vehicle.code || r.name;
  return r.vehicle.tag ? `${plate} · ${r.vehicle.tag}` : plate;
};

const attrsOf = (r: Row): Record<FieldId, string> => ({
  manager: r.vehicle.manager,
  supervisor: r.vehicle.supervisor,
  operator: r.vehicle.operator?.name.trim() ?? '',
  type: r.vehicle.typeLabel,
});
const sorted = (v: string[]) =>
  [...new Set(v.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

/** Closes on Escape and on clicks outside the panel and its anchor (not inside floating menus). */
function useDismiss(panel: RefObject<HTMLDivElement | null>, onClose: () => void) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const down = (e: MouseEvent) => {
      if (
        panel.current &&
        !panel.current.parentNode?.contains(e.target as Node) &&
        !inFloating(e.target)
      )
        onClose();
    };
    window.addEventListener('keydown', key);
    document.addEventListener('mousedown', down);
    return () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('mousedown', down);
    };
  }, [panel, onClose]);
}

export function VehicleFilter({
  rows,
  value,
  onApply,
  onClose,
}: {
  rows: Row[];
  value: { fields: FieldValues; ids: string[] | null };
  onApply: (v: { fields: FieldValues; ids: string[] | null }) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [fields, setFields] = useState<FieldValues>(value.fields);
  // IT-0057: up to MAX_PICKED vehicles can be ticked; none ticked shows every vehicle.
  const [picked, setPicked] = useState<Set<string>>(
    () => new Set((value.ids ?? []).slice(0, MAX_PICKED)),
  );
  useDismiss(panel, onClose);
  const options = useMemo(() => {
    const out = {} as Record<FieldId, string[]>;
    for (const f of FIELDS) out[f.id] = sorted(rows.map((r) => attrsOf(r)[f.id]));
    return out;
  }, [rows]);
  const passing = useMemo(
    () =>
      rows.filter((r) =>
        Object.entries(fields).every(
          ([k, v]) => !v?.length || v.includes(attrsOf(r)[k as FieldId] ?? ''),
        ),
      ),
    [rows, fields],
  );
  const hasGroups = rows.some((r) => r.vehicle.group);
  const groups: TreeGroup[] = useMemo(() => {
    const m = new Map<string, { id: string; label: string }[]>();
    for (const r of passing) {
      const g = (hasGroups ? r.vehicle.group || ct('filters.ungrouped') : '') || ct('filters.allVehicles');
      m.set(g, [...(m.get(g) ?? []), { id: r.id, label: vehLabel(r) }]);
    }
    return [...m.entries()]
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([g, items]) => ({ id: g, label: g, items }));
  }, [passing, hasGroups]);
  const selected = picked;
  const chosen = passing.filter((r) => selected.has(r.id)).map((r) => r.id);
  const anyField = Object.values(fields).some((v) => v?.length);
  const submit = () => {
    onApply({ fields, ids: chosen.length ? chosen : null });
    onClose();
  };
  return (
    <div ref={panel} className="mt-vf" role="dialog" aria-labelledby="mt-vf-title">
      <div className="mt-vf__head">
        <h3 id="mt-vf-title">{ct('filters.vehicleFilters')}</h3>
        <button type="button" className="mt-vf__close" aria-label={ct('filters.closeFilters')} onClick={onClose}>
          <Icon name="X" size={15} />
        </button>
      </div>
      <form
        className="mt-vf__body"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="mt-vf__fields">
          {FIELDS.map((f) => (
            <div key={f.id} className="mt-vf__row">
              <span className="mt-vf__icon" aria-hidden="true">
                <Icon name={f.icon} size={16} />
              </span>
              <label htmlFor={`mt-vf-${f.id}`}>{ct(`filters.field.${f.k}`)}</label>
              <MultiSelect
                id={`mt-vf-${f.id}`}
                value={fields[f.id] ?? []}
                placeholder={ct(`filters.placeholder.${f.k}`)}
                searchPlaceholder={ct(`filters.searchField.${f.k}`)}
                aria-label={ct(`filters.field.${f.k}`)}
                disabled={!options[f.id].length}
                title={
                  options[f.id].length ? undefined : ct(`filters.noneRecorded.${f.k}`)
                }
                onChange={(v) => setFields((x) => ({ ...x, [f.id]: v }))}
                options={options[f.id].map((o) => ({ value: o, label: o }))}
              />
            </div>
          ))}
        </div>
        <CheckTree
          id="mt-vf-pick"
          className="mt-vf__tree"
          label={ct('filters.vehicles')}
          placeholder={ct('filters.searchVehicles')}
          groups={groups}
          selected={selected}
          max={MAX_PICKED}
          onChange={setPicked}
        />
        <div className="mt-vf__foot">
          <p className="mt-vf__note" role="status">
            {chosen.length
              ? ct('filters.noteSelected', { n: chosen.length, max: MAX_PICKED })
              : anyField
                ? ct('filters.noteUpTo', { max: MAX_PICKED })
                : ct('filters.noteAll', { max: MAX_PICKED })}
          </p>
          <div className="mt-vf__actions">
            <button
              type="button"
              className="td-btn td-btn--ghost"
              onClick={() => {
                setFields({});
                setPicked(new Set());
              }}
            >
              {ct('common.reset')}
            </button>
            <button
              type="submit"
              className="td-btn td-btn--primary"
              disabled={anyField && !chosen.length}
            >
              {ct('common.submit')}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ history filter */

export const STOP_LIMITS = [0, 3, 5, 10, 15, 20, 30, 60];
/** IT-0077: Running is on by default (the prototype's default chips: Stopped, Running, Overspeed). */
export const DEFAULT_STATUSES = ['stopped', 'running', 'overspeed'];
export interface HistoryValue {
  ids: string[];
  from: string;
  to: string;
  /** IT-0077: Custom From / To times ("HH:MM"); null = start / end of the day */
  ft: string | null;
  tt: string | null;
  stopLimit: number;
  statuses: string[];
  /** 9 Dec 2026 (Heeba's approved preview): Split: one vehicle's days side by side (1 Map: every
   *  day in its own colour; 2 / 4 / 6 Maps: one day per map). Saved false when not available. */
  split: boolean;
  /** 9 Dec 2026 (Heeba): with Split on, Individual (one date per map: 4 Maps up to 4 dates, else
   *  6 Maps) or Grouped (every date on the one map); follows the layout when the filter opens */
  splitMode: SplitMode;
}
export type SplitMode = 'individual' | 'grouped';

/** Split is offered only for ONE vehicle over several days (From and To on different days). */
export const splitHint = () => ct('filters.splitHint');
export const splitAvailable = (ids: string[], from: string, to: string) =>
  ids.length === 1 && !!from && !!to && from !== to;

/** The Split row's icon: two stacked rounded bars (the approved preview's 14px svg). */
function SplitIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="6.5" rx="2" />
      <rect x="3" y="13.5" width="18" height="6.5" rx="2" />
    </svg>
  );
}

/** 9 Dec 2026: the Split switch (36 × 20, gradient when on); Space / Enter toggle it. */
function SplitSwitch({
  on,
  disabled,
  onChange,
}: {
  on: boolean;
  disabled: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-disabled={disabled || undefined}
      aria-labelledby="mt-hf-split"
      className={`mt-split-sw ${on ? 'is-on' : ''} ${disabled ? 'is-disabled' : ''}`}
      title={disabled ? splitHint() : undefined}
      onClick={() => !disabled && onChange(!on)}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (!disabled) onChange(!on);
      }}
    >
      <i aria-hidden="true" />
    </button>
  );
}

const H_FIELDS: { id: FieldId; k: string; icon: string }[] = [
  { id: 'manager', k: 'manager', icon: 'Network' },
  { id: 'supervisor', k: 'supervisor', icon: 'Users' },
  { id: 'operator', k: 'operator', icon: 'UserRound' },
  { id: 'type', k: 'type', icon: 'Box' },
];

/**
 * IT-0077 (Heeba's approved prototype, rounds 7–8): the multi-track History Filter in the Live
 * "Vehicle Filters" panel's size, place and spacing (722 × 299, columns 345 | 335). Left: Fleet
 * Manager, Supervisor, Operator, Vehicle Type (they narrow the vehicle list) and Vehicles (up to 6),
 * Reset / Submit; right: Date (toggle + date line + Tracking's compact picker), Stop limit and the
 * Vehicle Status chips; 9 Dec 2026 (Heeba's approved preview): the Split switch under them.
 */
export function HistoryFilter({
  value,
  rows,
  onApply,
  onClose,
}: {
  value: HistoryValue;
  rows: Row[];
  onApply: (v: HistoryValue) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const today = isoDay(new Date());
  const [fields, setFields] = useState<FieldValues>({});
  const [ids, setIds] = useState(value.ids.slice(0, MAX_PICKED));
  const [date, setDate] = useState<DateChoice>(() => ({
    mode: modeOf(value.from, value.to, today, !!(value.ft || value.tt)),
    from: value.from,
    to: value.to,
    ft: value.ft,
    tt: value.tt,
  }));
  const [stopLimit, setStopLimit] = useState(value.stopLimit);
  const [statuses, setStatuses] = useState(value.statuses);
  const [split, setSplit] = useState(value.split);
  const [splitMode, setSplitMode] = useState<SplitMode>(value.splitMode);
  useDismiss(panel, onClose);
  const options = useMemo(() => {
    const out = {} as Record<FieldId, string[]>;
    for (const f of H_FIELDS) out[f.id] = sorted(rows.map((r) => attrsOf(r)[f.id]));
    return out;
  }, [rows]);
  const passing = useMemo(
    () =>
      rows.filter((r) =>
        Object.entries(fields).every(
          ([k, v]) => !v?.length || v.includes(attrsOf(r)[k as FieldId] ?? ''),
        ),
      ),
    [rows, fields],
  );
  // IT-0082: the Vehicles drop-down is the Live filter's tree (fleets as groups)
  const hasGroups = rows.some((r) => r.vehicle.group);
  const vehicleTree: TreeGroup[] = useMemo(() => {
    const m = new Map<string, { id: string; label: string }[]>();
    for (const r of passing) {
      const g = (hasGroups ? r.vehicle.group || ct('filters.ungrouped') : '') || ct('filters.allVehicles');
      m.set(g, [...(m.get(g) ?? []), { id: r.id, label: vehLabel(r) }]);
    }
    return [...m.entries()]
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([g, items]) => ({ id: g, label: g, items }));
  }, [passing, hasGroups]);
  const bad = !choiceOk(date, today);
  const canSplit = splitAvailable(ids, date.from, date.to);
  const setField = (id: FieldId, v: string[]) => {
    const next = { ...fields, [id]: v };
    setFields(next);
    const ok = new Set(
      rows
        .filter((r) =>
          Object.entries(next).every(
            ([k, x]) => !x?.length || x.includes(attrsOf(r)[k as FieldId] ?? ''),
          ),
        )
        .map((r) => r.id),
    );
    setIds((x) => x.filter((id2) => ok.has(id2)));
  };
  return (
    <div
      ref={panel}
      className={`mt-vf mt-vf--hist ${canSplit && split ? 'has-split-mode' : ''}`}
      role="dialog"
      aria-labelledby="mt-hf-title"
    >
      <div className="mt-vf__head">
        <h3 id="mt-hf-title">{ct('filters.historyFilter')}</h3>
        <button type="button" className="mt-vf__close" aria-label={ct('filters.closeFilter')} onClick={onClose}>
          <Icon name="X" size={15} />
        </button>
      </div>
      <form
        className="mt-vf__body"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ids.length || bad) return;
          onApply({
            ids,
            from: date.from,
            to: date.to,
            ft: date.ft,
            tt: date.tt,
            stopLimit,
            statuses,
            split: canSplit && split,
            splitMode,
          });
        }}
      >
        <div className="mt-vf__fields">
          {H_FIELDS.map((f) => (
            <div key={f.id} className="mt-vf__row">
              <span className="mt-vf__icon" aria-hidden="true">
                <Icon name={f.icon} size={16} />
              </span>
              <label htmlFor={`mt-hf-${f.id}`}>{ct(`filters.field.${f.k}`)}</label>
              <MultiSelect
                id={`mt-hf-${f.id}`}
                value={fields[f.id] ?? []}
                placeholder={ct(`filters.placeholder.${f.k}`)}
                searchPlaceholder={ct(`filters.searchField.${f.k}`)}
                aria-label={ct(`filters.field.${f.k}`)}
                disabled={!options[f.id].length}
                title={
                  options[f.id].length ? undefined : ct(`filters.noneRecorded.${f.k}`)
                }
                onChange={(v) => setField(f.id, v)}
                options={options[f.id].map((o) => ({ value: o, label: o }))}
              />
            </div>
          ))}
          <div className="mt-vf__row">
            <span className="mt-vf__icon" aria-hidden="true">
              <Icon name="Truck" size={16} />
            </span>
            <label htmlFor="mt-hf-vehicles">{ct('filters.vehicles')}</label>
            <MultiSelect
              id="mt-hf-vehicles"
              value={ids}
              placeholder={ct('filters.selectVehicles')}
              searchPlaceholder={ct('filters.searchVehiclePlate')}
              aria-label={ct('filters.vehicles')}
              max={MAX_PICKED}
              onChange={(v) => setIds(v.slice(0, MAX_PICKED))}
              tree={vehicleTree}
              options={passing.map((r) => ({
                value: r.id,
                label: vehLabel(r),
                note: r.vehicle.group ?? undefined,
              }))}
            />
          </div>
        </div>
        <div className="mt-hf2__right">
          <div className="mt-hrow is-date">
            <span className="mt-vf__icon" aria-hidden="true">
              <Icon name="CalendarDays" size={15} />
            </span>
            <span className="mt-hrow__lbl">{ct('filters.date')}</span>
          </div>
          <DateBlock value={date} today={today} onChange={setDate} />
          {bad && (
            <p className="mt-hf2__err">{ct('filters.badDays', { max: MAX_DAYS })}</p>
          )}
          <div className="mt-hrow is-stop">
            <span className="mt-vf__icon" aria-hidden="true">
              <StopLimitIcon />
            </span>
            <span className="mt-hrow__lbl">{ct('filters.stopLimit')}</span>
            {/* The page's themed dropdown, as Fleet Manager etc. (9 Dec 2026, Heeba: no browser list) */}
            <Dropdown
              className="mt-stop-ddl"
              menuClassName="td-pop__menu--over"
              aria-label={ct('filters.stopLimit')}
              value={String(stopLimit)}
              onChange={(v) => setStopLimit(Number(v))}
              options={STOP_LIMITS.map((n) => ({ value: String(n), label: minText(n) }))}
            />
          </div>
          <div className="mt-hrow is-status">
            <span className="mt-vf__icon" aria-hidden="true">
              <Icon name="Activity" size={15} />
            </span>
            <span className="mt-hrow__lbl">{ct('filters.vehicleStatus')}</span>
          </div>
          <StatusChips className="mt-hchips" value={statuses} onChange={setStatuses} />
          {/* 9 Dec 2026 (Heeba's approved preview): Split, only for one vehicle over several days */}
          <div
            className={`mt-hrow is-split ${canSplit ? '' : 'is-disabled'}`}
            title={canSplit ? undefined : splitHint()}
          >
            <span className="mt-vf__icon" aria-hidden="true">
              <SplitIcon />
            </span>
            <span className="mt-hrow__lbl" id="mt-hf-split">
              {ct('filters.split')}
            </span>
            <SplitSwitch on={canSplit && split} disabled={!canSplit} onChange={setSplit} />
          </div>
          {/* 9 Dec 2026 (Heeba): how the dates are shown (Individual | Grouped), only while Split is on */}
          {canSplit && split && (
            <div className="mt-split-mode" role="radiogroup" aria-label={ct('filters.splitView')}>
              {(
                [
                  ['individual', 'filters.individual'],
                  ['grouped', 'filters.grouped'],
                ] as const
              ).map(([v, label]) => (
                <label key={v}>
                  <input
                    type="radio"
                    name="mt-hf-split-mode"
                    value={v}
                    checked={splitMode === v}
                    onChange={() => setSplitMode(v)}
                  />
                  {ct(label)}
                </label>
              ))}
            </div>
          )}
        </div>
        <div className="mt-vf__foot">
          <p className="mt-vf__note" role="status">
            {ids.length
              ? ct('filters.noteSelected', { n: ids.length, max: MAX_PICKED })
              : ct('filters.noteUpTo', { max: MAX_PICKED })}
          </p>
          <div className="mt-vf__actions">
            <button
              type="button"
              className="td-btn td-btn--ghost"
              onClick={() => {
                setFields({});
                setIds([]);
                setDate(presetChoice('today', today));
                setStopLimit(0);
                setStatuses(DEFAULT_STATUSES);
                setSplit(false);
                setSplitMode('individual');
              }}
            >
              {ct('common.reset')}
            </button>
            <button
              type="submit"
              className="td-btn td-btn--primary"
              disabled={!ids.length || bad}
              title={
                ids.length
                  ? bad
                    ? ct('filters.chooseDays', { max: MAX_DAYS })
                    : undefined
                  : ct('filters.pickVehicle')
              }
            >
              {ct('common.submit')}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
