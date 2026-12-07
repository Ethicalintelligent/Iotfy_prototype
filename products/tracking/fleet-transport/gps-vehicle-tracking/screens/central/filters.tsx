// IT-0036. The two filter pop-ups of the original page: "Vehicle Filters" (live, original: HH) and
// "History Filter" (replay; IT-0077: rebuilt in the Vehicle Filters panel's layout).
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Icon } from '../smart-track/kit';
import { isoDay, MAX_DAYS } from './analysis';
import {
  choiceOk,
  DateBlock,
  modeOf,
  presetChoice,
  StatusChips,
  type DateChoice,
} from './historyPanels';
import type { Row } from './fleet';
import { CheckTree, inFloating, MultiSelect, type TreeGroup } from './parts';
import { MAX_PICKED } from './tiles';

/* ------------------------------------------------------------------ vehicle filters (live) */

type FieldId = 'manager' | 'supervisor' | 'operator' | 'type';
const FIELDS: { id: FieldId; label: string; icon: string; placeholder: string }[] = [
  { id: 'manager', label: 'Fleet Manager', icon: 'Network', placeholder: 'Select Fleet Manager' },
  { id: 'supervisor', label: 'Supervisor', icon: 'Users', placeholder: 'Select Supervisor' },
  {
    id: 'operator',
    label: 'Vehicle Operator',
    icon: 'UserRound',
    placeholder: 'Select Vehicle Operator',
  },
  { id: 'type', label: 'Vehicle Type', icon: 'Box', placeholder: 'Select Vehicle Type' },
];
export type FieldValues = Partial<Record<FieldId, string[]>>;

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
      const g = (hasGroups ? r.vehicle.group || 'Ungrouped' : '') || 'All vehicles';
      m.set(g, [...(m.get(g) ?? []), { id: r.id, label: r.vehicle.code || r.name }]);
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
        <h3 id="mt-vf-title">Vehicle Filters</h3>
        <button type="button" className="mt-vf__close" aria-label="Close filters" onClick={onClose}>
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
              <label htmlFor={`mt-vf-${f.id}`}>{f.label}</label>
              <MultiSelect
                id={`mt-vf-${f.id}`}
                value={fields[f.id] ?? []}
                placeholder={f.placeholder}
                searchPlaceholder={`Search ${f.label.toLowerCase()}...`}
                aria-label={f.label}
                disabled={!options[f.id].length}
                title={
                  options[f.id].length ? undefined : `No ${f.label.toLowerCase()} recorded yet`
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
          label="Vehicles"
          placeholder="Search vehicles..."
          groups={groups}
          selected={selected}
          max={MAX_PICKED}
          onChange={setPicked}
        />
        <div className="mt-vf__foot">
          <p className="mt-vf__note" role="status">
            {chosen.length
              ? `${chosen.length} of ${MAX_PICKED} vehicles selected`
              : anyField
                ? `Select up to ${MAX_PICKED} vehicles`
                : `All vehicles · select up to ${MAX_PICKED}`}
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
              Reset
            </button>
            <button
              type="submit"
              className="td-btn td-btn--primary"
              disabled={anyField && !chosen.length}
            >
              Submit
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
}

const H_FIELDS: { id: FieldId; label: string; icon: string; placeholder: string }[] = [
  { id: 'manager', label: 'Fleet Manager', icon: 'Network', placeholder: 'Select Fleet Manager' },
  { id: 'supervisor', label: 'Supervisor', icon: 'Users', placeholder: 'Select Supervisor' },
  { id: 'operator', label: 'Operator', icon: 'UserRound', placeholder: 'Select Operator' },
  { id: 'type', label: 'Vehicle Type', icon: 'Box', placeholder: 'Select Vehicle Type' },
];

/**
 * IT-0077 (Heeba's approved prototype, rounds 7–8): the multi-track History Filter in the Live
 * "Vehicle Filters" panel's size, place and spacing (722 × 299, columns 345 | 335). Left: Fleet
 * Manager, Supervisor, Operator, Vehicle Type (they narrow the vehicle list) and Vehicles (up to 6),
 * Reset / Submit; right: Date (toggle + date line + Tracking's compact picker), Stop limit and the
 * Vehicle Status chips. No "Split" option.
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
      const g = (hasGroups ? r.vehicle.group || 'Ungrouped' : '') || 'All vehicles';
      m.set(g, [...(m.get(g) ?? []), { id: r.id, label: r.vehicle.code || r.name }]);
    }
    return [...m.entries()]
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([g, items]) => ({ id: g, label: g, items }));
  }, [passing, hasGroups]);
  const bad = !choiceOk(date, today);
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
    <div ref={panel} className="mt-vf mt-vf--hist" role="dialog" aria-labelledby="mt-hf-title">
      <div className="mt-vf__head">
        <h3 id="mt-hf-title">History Filter</h3>
        <button type="button" className="mt-vf__close" aria-label="Close filter" onClick={onClose}>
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
          });
        }}
      >
        <div className="mt-vf__fields">
          {H_FIELDS.map((f) => (
            <div key={f.id} className="mt-vf__row">
              <span className="mt-vf__icon" aria-hidden="true">
                <Icon name={f.icon} size={16} />
              </span>
              <label htmlFor={`mt-hf-${f.id}`}>{f.label}</label>
              <MultiSelect
                id={`mt-hf-${f.id}`}
                value={fields[f.id] ?? []}
                placeholder={f.placeholder}
                searchPlaceholder={`Search ${f.label.toLowerCase()}...`}
                aria-label={f.label}
                disabled={!options[f.id].length}
                title={
                  options[f.id].length ? undefined : `No ${f.label.toLowerCase()} recorded yet`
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
            <label htmlFor="mt-hf-vehicles">Vehicles</label>
            <MultiSelect
              id="mt-hf-vehicles"
              value={ids}
              placeholder="Select Vehicles"
              searchPlaceholder="Search vehicle or plate…"
              aria-label="Vehicles"
              max={MAX_PICKED}
              onChange={(v) => setIds(v.slice(0, MAX_PICKED))}
              tree={vehicleTree}
              options={passing.map((r) => ({
                value: r.id,
                label: r.vehicle.code || r.name,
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
            <span className="mt-hrow__lbl">Date</span>
          </div>
          <DateBlock value={date} today={today} onChange={setDate} />
          {bad && (
            <p className="mt-hf2__err">Choose up to {MAX_DAYS} days, ending today at the latest.</p>
          )}
          <div className="mt-hrow is-stop">
            <span className="mt-vf__icon" aria-hidden="true">
              <Icon name="Square" size={15} />
            </span>
            <span className="mt-hrow__lbl">Stop limit</span>
            <span className="mt-hf2__stop">
              <select
                aria-label="Stop limit"
                value={stopLimit}
                onChange={(e) => setStopLimit(Number(e.target.value))}
              >
                {STOP_LIMITS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <span>min</span>
              <Icon name="ChevronDown" size={11} />
            </span>
          </div>
          <div className="mt-hrow is-status">
            <span className="mt-vf__icon" aria-hidden="true">
              <Icon name="Activity" size={15} />
            </span>
            <span className="mt-hrow__lbl">Vehicle Status</span>
          </div>
          <StatusChips className="mt-hchips" value={statuses} onChange={setStatuses} />
        </div>
        <div className="mt-vf__foot">
          <p className="mt-vf__note" role="status">
            {ids.length
              ? `${ids.length} of ${MAX_PICKED} vehicles selected`
              : `Select up to ${MAX_PICKED} vehicles`}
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
              }}
            >
              Reset
            </button>
            <button
              type="submit"
              className="td-btn td-btn--primary"
              disabled={!ids.length || bad}
              title={
                ids.length
                  ? bad
                    ? `Choose up to ${MAX_DAYS} days`
                    : undefined
                  : 'Pick at least one vehicle'
              }
            >
              Submit
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
