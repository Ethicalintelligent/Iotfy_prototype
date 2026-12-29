// The Alerts page's filter pop-up (Date, Operator, Vehicle and Alert Name).
// IT-0085 (Heeba's request, 7 Dec 2026): the Date filter is the Track History one (Today / Yesterday /
// Last 7 Days / Last 30 Days / Custom Date toggle above one date field that shows the period and is
// disabled unless Custom Date, which opens its calendar), reusing HistoryDateField; Vehicle and Alert
// Name use the Tracking filter's tree checklist (vehicles grouped by fleet group).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Dropdown, Icon } from '../smart-track/kit';
import { HistoryDateField } from '../tracking/ported/date-field';
import { TreeChecklist } from '../tracking/ported/kit';
import { addDays, localStamp, startOfDay, today } from './time';
import { useT } from '@iotify/ui';
import { NS, typeText } from './locales';

/* ------------------------------------------------------------------ filter value */

export const CUSTOM = 'custom';
/** The Operator choice for vehicles without an assigned operator (23 Dec 2026). */
export const NO_OPERATOR = '__none__';
export const LONGEST_DAYS = 31;

export interface AlertFilter {
  range: string;
  from: string;
  to: string;
  /** Custom Date only: start / end time (HH:mm); no end time means "until now" on today. */
  ft?: string;
  tt?: string;
  operator: string;
  vins: Set<string> | null;
  types: Set<string> | null;
}
export const DEFAULT_FILTER: AlertFilter = {
  range: 'TODAY',
  from: '',
  to: '',
  operator: '',
  vins: null,
  types: null,
};

/** The Date toggle, in this order (IT-0085). `key`: its text under 'filter.' (translated where shown). */
export const PRESETS = [
  { id: 'TODAY', label: 'Today', key: 'today' },
  { id: 'YESTERDAY', label: 'Yesterday', key: 'yesterday' },
  { id: 'WEEK', label: 'Last 7 days', key: 'week' },
  { id: 'MONTH', label: 'Last 30 days', key: 'month' },
  { id: CUSTOM, label: 'Custom date', key: 'custom' },
];
const PRESET_DAYS: Record<string, [number, number]> = {
  TODAY: [0, 0],
  YESTERDAY: [-1, -1],
  WEEK: [-6, 0],
  MONTH: [-29, 0],
};

function presetDays(id: string, day = today()) {
  const d = PRESET_DAYS[id] ?? PRESET_DAYS.TODAY!;
  return { from: addDays(day, d[0]), to: addDays(day, d[1]) };
}

/** The current time (HH:mm) in the company zone. */
const nowClock = () => localStamp(new Date()).slice(11, 16);
const minutes = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const at = (day: string, hm: string) => new Date(startOfDay(day).getTime() + minutes(hm) * 60_000);

/** The time window a filter asks for. */
export function windowOf(f: AlertFilter): { from: Date; to: Date } {
  if (f.range === CUSTOM) {
    const from = f.ft ? at(f.from, f.ft) : startOfDay(f.from);
    // An end time includes its whole minute; without one the window runs to the end of the day.
    const to = f.tt ? new Date(at(f.to, f.tt).getTime() + 60_000) : startOfDay(addDays(f.to, 1));
    return { from, to: new Date(Math.min(to.getTime(), Date.now())) };
  }
  const t = today();
  const back = (n: number) => startOfDay(addDays(t, -n));
  const now = new Date();
  switch (f.range) {
    case 'YESTERDAY':
      return { from: back(1), to: back(0) };
    case 'WEEK':
      return { from: back(6), to: now };
    case 'MONTH':
      return { from: back(29), to: now };
    default:
      return { from: back(0), to: now };
  }
}

/** The pop-up closes on outside clicks, but not on clicks in its floating menus (dropdown). */
const FLOAT = 'td-pop__menu--float';
const inFloatingMenu = (t: EventTarget | null) =>
  t instanceof Element && t.closest(`.${FLOAT}`) !== null;

/* ------------------------------------------------------------------ small parts */

export function SearchBox({
  id,
  value,
  onChange,
  placeholder,
  label = placeholder,
  children,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  /** What the field searches (title and screen readers), when the placeholder is short. */
  label?: string;
  /** Shown inside the field after the text (Tracking's "Demo data" badge). */
  children?: ReactNode;
}) {
  return (
    <label className="td-gv__search">
      <Icon name="Search" size={14} />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        title={label}
        aria-label={label}
      />
      {children}
    </label>
  );
}

interface Item {
  id: string;
  label: string;
}
/** One branch of the Vehicle tree: a fleet group and its vehicles. */
export interface VehicleGroup {
  id: string;
  label: string;
  items: Item[];
}

/* ------------------------------------------------------------------ date */

type Range = Pick<AlertFilter, 'range' | 'from' | 'to' | 'ft' | 'tt'>;

/** Track History's Date toggle and date field (IT-0085). */
function DateFilter({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const t = useT(NS);
  const now = today();
  const [openKey, setOpenKey] = useState(0);
  const custom = value.range === CUSTOM;
  const days =
    custom && value.from && value.to
      ? { from: value.from, to: value.to }
      : presetDays(value.range, now);
  const fromTime = (custom && value.ft) || '00:00';
  const toTime = (custom && value.tt) || (days.to === now ? nowClock() : '23:59');
  return (
    <div className="td-afilter__field td-afilter__date">
      <span className="td-afilter__label" id="td-afilter-date-l">
        {t('filter.date')}
      </span>
      <div className="td-afilter__seg" role="radiogroup" aria-labelledby="td-afilter-date-l">
        {PRESETS.map((p) => {
          const on = value.range === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              className={`td-seg__btn ${on ? 'is-active' : ''}`}
              onClick={() => {
                if (p.id === CUSTOM) {
                  onChange({ range: CUSTOM, from: days.from, to: days.to, ft: fromTime, tt: '' });
                  setOpenKey((k) => k + 1);
                } else onChange({ range: p.id, from: '', to: '', ft: '', tt: '' });
              }}
            >
              {t(`filter.${p.key}`)}
            </button>
          );
        })}
      </div>
      <HistoryDateField
        custom={custom}
        fromDay={days.from}
        toDay={days.to}
        fromTime={fromTime}
        toTime={toTime}
        today={now}
        maxDays={LONGEST_DAYS}
        openKey={openKey}
        onDone={(fd, ft, td, tt) =>
          onChange({
            range: CUSTOM,
            from: fd,
            to: td,
            ft,
            tt: td === now && tt >= nowClock() ? '' : tt,
          })
        }
      />
    </div>
  );
}

/* ------------------------------------------------------------------ the pop-up */

export function AlertFilters({
  value,
  vehicles,
  operators,
  alertNames,
  onApply,
  onClose,
}: {
  value: AlertFilter;
  vehicles: VehicleGroup[];
  /** The operators assigned to the company's vehicles (`NO_OPERATOR` = "Not assigned"). */
  operators: Item[];
  alertNames: Item[];
  onApply: (f: AlertFilter) => void;
  onClose: () => void;
}) {
  const t = useT(NS);
  const box = useRef<HTMLDivElement>(null);
  const vehicleIds = useMemo(() => vehicles.flatMap((g) => g.items.map((v) => v.id)), [vehicles]);
  const typeIds = useMemo(() => alertNames.map((t) => t.id), [alertNames]);
  const typeTree = useMemo(
    () => [{ id: 'types', label: '', items: alertNames.map((n) => ({ id: n.id, label: typeText(n.id, n.label) })) }],
    [alertNames],
  );
  const [draft, setDraft] = useState(value);
  const patch = (p: Partial<AlertFilter>) => setDraft((d) => ({ ...d, ...p }));
  const vins = draft.vins ?? new Set(vehicleIds);
  const types = draft.types ?? new Set(typeIds);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      // Esc in the open calendar closes only the calendar.
      if (e.key === 'Escape' && !box.current?.querySelector('.hf-pop')) onClose();
    };
    const down = (e: MouseEvent) => {
      if (
        box.current &&
        !box.current.parentNode?.contains(e.target as Node) &&
        !inFloatingMenu(e.target)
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

  const now = today();
  const span =
    draft.from && draft.to ? (Date.parse(draft.to) - Date.parse(draft.from)) / 86_400_000 : 0;
  const badDates =
    draft.range === CUSTOM &&
    (!draft.from || !draft.to || draft.from > draft.to || draft.to > now || span >= LONGEST_DAYS);
  const nothingPicked =
    (vehicleIds.length > 0 && vins.size === 0) || (typeIds.length > 0 && types.size === 0);
  const apply = () =>
    onApply({
      ...draft,
      vins: vins.size === vehicleIds.length ? null : vins,
      types: types.size === typeIds.length ? null : types,
    });

  return (
    <div ref={box} className="td-afilter" role="dialog" aria-label={t('filter.dialog')}>
      <DateFilter value={draft} onChange={patch} />
      {/* 23 Dec 2026, Heeba: Operator works (the vehicles' assigned operators, searchable) and takes one
          slim row: the label beside a 30px field */}
      <div className="td-afilter__field td-afilter__op">
        <span className="td-afilter__label">{t('filter.operator')}</span>
        <Dropdown
          id="td-afilter-op"
          icon="UserRound"
          aria-label={t('filter.operator')}
          value={draft.operator}
          onChange={(operator) => patch({ operator })}
          searchable={operators.length > 6}
          fit
          menuClassName="td-pop__menu--over"
          options={[
            { value: '', label: t('filter.allOperators') },
            ...operators.map((o) => ({
              value: o.id,
              label: o.id === NO_OPERATOR ? t('filter.noOperator') : o.label,
            })),
          ]}
        />
      </div>
      <div className="td-afilter__row">
        <div className="td-afilter__pick">
          <TreeChecklist
            id="td-afilter-veh"
            label={t('filter.vehicle')}
            placeholder={t('filter.searchVehicle')}
            groups={vehicles}
            selected={vins}
            counts
            onChange={(s: Set<string>) => patch({ vins: s })}
          />
          {vehicleIds.length > 0 && vins.size === 0 && (
            <small className="td-afilter__warn">{t('filter.pickOne')}</small>
          )}
        </div>
        <div className="td-afilter__pick">
          <TreeChecklist
            id="td-afilter-type"
            label={t('filter.alertName')}
            placeholder={t('filter.searchAlert')}
            groups={typeTree}
            selected={types}
            counts
            onChange={(s: Set<string>) => patch({ types: s })}
          />
          {typeIds.length > 0 && types.size === 0 && (
            <small className="td-afilter__warn">{t('filter.pickOne')}</small>
          )}
        </div>
      </div>
      <div className="td-afilter__actions">
        <button
          type="button"
          className="td-btn td-btn--ghost"
          // 29 Dec 2026 (Heeba): Reset only clears the form; the list changes after Submit
          onClick={() => setDraft(DEFAULT_FILTER)}
        >
          {t('filter.reset')}
        </button>
        <button
          type="button"
          className="td-btn td-btn--primary"
          disabled={badDates || nothingPicked}
          onClick={apply}
        >
          {t('filter.apply')}
        </button>
      </div>
    </div>
  );
}
