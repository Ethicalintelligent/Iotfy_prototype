// IT-0053 (Heeba's approved prototype IT-0051): Grid View's filter options that the Map View
// "Vehicle Filters" panel lacked, drawn in the panel's own style (toggle bars, dropdown rows).
// Values, defaults and matching are Grid View's (screens/shared/gridExtras.ts); the panel keeps a
// draft while it is open, like its other options.
import type { ReactNode } from 'react';
import { Dropdown } from '../smart-track/kit';
import {
  EXTBAT_CHOICES,
  GEOFENCE_WHERE_CHOICES,
  GPS_CHOICES,
  GSM_CHOICES,
  INSTALLED_CHOICES,
  INTBAT_CHOICES,
  NO_EXTRAS,
  ON_OFF,
  WATCH_CHOICES,
  type Extras,
} from '../shared/gridExtras';
import { activeLanguage, tr } from '@iotify/ui';
import { NS, word } from './locales';

/* the prototype's lucide icons, 14px */
const svg = (children: ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ display: 'block' }}
  >
    {children}
  </svg>
);
const ICONS = {
  user: svg(
    <>
      <circle cx="12" cy="8" r="5" />
      <path d="M20 21a8 8 0 0 0-16 0" />
    </>,
  ),
  sensor: svg(
    <>
      <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" />
      <path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5" />
      <circle cx="12" cy="12" r="2" />
      <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5" />
      <path d="M19.1 4.9C23 8.8 23 15.1 19.1 19" />
    </>,
  ),
  range: svg(
    <>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </>,
  ),
  gps: svg(
    <>
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle cx="12" cy="10" r="3" />
    </>,
  ),
  plug: svg(
    <>
      <path d="M12 22v-5" />
      <path d="M9 8V2" />
      <path d="M15 8V2" />
      <path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z" />
    </>,
  ),
  watch: svg(
    <>
      <circle cx="12" cy="12" r="6" />
      <polyline points="12 10 12 12 13 13" />
      <path d="m16.13 7.66-.81-4.05a2 2 0 0 0-2-1.61h-2.68a2 2 0 0 0-2 1.61l-.78 4.05" />
      <path d="m7.88 16.36.8 4a2 2 0 0 0 2 1.61h2.72a2 2 0 0 0 2-1.61l.81-4.05" />
    </>,
  ),
  gsm: svg(
    <>
      <path d="M2 20h.01" />
      <path d="M7 20v-4" />
      <path d="M12 20v-8" />
      <path d="M17 20V8" />
      <path d="M22 4v16" />
    </>,
  ),
  battery: svg(
    <>
      <rect width="16" height="10" x="2" y="7" rx="2" ry="2" />
      <line x1="22" x2="22" y1="11" y2="13" />
      <line x1="6" x2="6" y1="11" y2="13" />
      <line x1="10" x2="10" y1="11" y2="13" />
    </>,
  ),
  fuel: svg(
    <>
      <path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18" />
      <path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5" />
    </>,
  ),
  fence: svg(
    <>
      <path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z" />
      <path d="M15 5.764v15" />
      <path d="M9 3.236v15" />
    </>,
  ),
};

type Set = (next: Extras) => void;

/** A toggle bar (the panel's td-trkf__seg). `full` spans both columns. */
function Seg<V extends string | boolean>({
  id,
  label,
  icon,
  options,
  isOn,
  onPick,
  full,
  multi,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  options: [V, string][];
  isOn: (v: V) => boolean;
  onPick: (v: V) => void;
  full?: boolean;
  multi?: boolean;
}) {
  return (
    <div className="td-trkf__toggle" style={full ? { gridColumn: '1/-1' } : undefined}>
      <span className="td-trkf__tlabel" id={id}>
        <span className="td-trkf__ticon tone-brand" aria-hidden="true">
          {icon}
        </span>
        {word(label)}
      </span>
      <div className="td-trkf__seg" role={multi ? 'group' : 'radiogroup'} aria-labelledby={id}>
        {options.map(([v, text]) => {
          const on = isOn(v);
          return (
            <button
              key={String(v)}
              type="button"
              role={multi ? 'checkbox' : 'radio'}
              aria-checked={on}
              className={on ? 'is-on' : ''}
              onClick={() => onPick(v)}
            >
              {word(text)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A single-choice dropdown row (the panel's td-trkf__row, with Grid View's texts), in the page's own dropdown
 *  (bug sheet 4 Dec 2026, #10: it was a browser select). */
function Select({
  id,
  label,
  icon,
  value,
  placeholder,
  options,
  onPick,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  value: string;
  placeholder: string;
  options: [string, string][];
  onPick: (v: string) => void;
}) {
  return (
    <div className="td-trkf__row">
      <span className="td-badge tone-brand" aria-hidden="true">
        {icon}
      </span>
      <label htmlFor={id}>{word(label)}</label>
      <Dropdown
        id={id}
        block
        className={value === placeholder ? 'is-placeholder' : ''}
        aria-label={word(label)}
        value={value}
        onChange={onPick}
        options={options.map(([v, text]) => ({ value: v, label: word(text) }))}
      />
    </div>
  );
}

const pickInstalled = (x: Extras, v: string): Extras['installed'] =>
  v === ''
    ? []
    : x.installed.includes(v as Extras['installed'][number])
      ? x.installed.filter((s) => s !== v)
      : [...x.installed, v as Extras['installed'][number]];

/** People section: "Unassigned operator only" (half width). */
export function PeopleExtras({ id, x, set }: { id: string; x: Extras; set: Set }) {
  return (
    <div className="td-trkf__toggles">
      <Seg
        id={`${id}-unassigned`}
        label="Unassigned operator only"
        icon={ICONS.user}
        options={ON_OFF}
        isOn={(v) => x.unassigned === v}
        onPick={(v) => set({ ...x, unassigned: v })}
      />
    </div>
  );
}

/**
 * Sensors section (inside its toggle grid): installed sensors (several, All = none) and out-of-range. `fuel` (Grid
 * View, fuel design 8 Dec 2026): Fuel among the installed sensors and the design's "Fuel level" chips.
 */
export function SensorExtras({
  id,
  x,
  set,
  fuel,
}: {
  id: string;
  x: Extras;
  set: Set;
  fuel?: boolean;
}) {
  const installed: string[] = fuel ? [...INSTALLED_CHOICES, 'Fuel'] : INSTALLED_CHOICES;
  return (
    <>
      <Seg
        id={`${id}-installed`}
        label="Installed sensors"
        icon={ICONS.sensor}
        options={[['', tr(NS, 'filter.all')], ...installed.map((s): [string, string] => [s, s])]}
        isOn={(v) => (v === '' ? !x.installed.length : x.installed.includes(v as never))}
        onPick={(v) => set({ ...x, installed: pickInstalled(x, v) })}
        full
        multi
      />
      <Seg
        id={`${id}-outOfRange`}
        label="Out-of-range readings only"
        icon={ICONS.range}
        options={ON_OFF}
        isOn={(v) => x.outOfRange === v}
        onPick={(v) => set({ ...x, outOfRange: v })}
      />
      {fuel && <FuelLevelChips id={`${id}-fuel`} x={x} set={set} />}
    </>
  );
}

/** The fuel design's "Fuel level" filter (Grid View's filter panel): several chips, none = every level. */
const FUEL_LEVELS: [string, string, string][] = [
  ['low', 'Low fuel', '#E1181B'],
  ['theft', 'Theft detected', '#B42318'],
  ['leak', 'Fuel leakage', '#BE185D'],
  ['drain', 'Fuel drain', '#E8590C'],
  ['0-25', '0–25%', '#E8590C'],
  ['25-50', '25–50%', '#F59E0B'],
  ['50-75', '50–75%', '#3AA7B5'],
  ['75-100', '75–100%', '#0B9467'],
];
function FuelLevelChips({ id, x, set }: { id: string; x: Extras; set: Set }) {
  const on = x.fuel ?? [];
  return (
    <div className="td-trkf__toggle" style={{ gridColumn: '1/-1' }}>
      <span className="td-trkf__tlabel" id={id}>
        <span className="td-trkf__ticon tone-brand" aria-hidden="true">
          {ICONS.fuel}
        </span>
        {word('Fuel level')}
      </span>
      <div role="group" aria-labelledby={id} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {FUEL_LEVELS.map(([k, label, dot]) => {
          const picked = on.includes(k);
          return (
            <button
              key={k}
              type="button"
              aria-pressed={picked}
              onClick={() => set({ ...x, fuel: picked ? on.filter((b) => b !== k) : [...on, k] })}
              style={{
                height: 28,
                padding: '0 11px',
                border: 'none',
                borderRadius: 999,
                background: picked ? 'var(--st-a-sel, #E6F5EF)' : '#fff',
                boxShadow: picked ? 'inset 0 0 0 1.5px var(--st-a-mint, #03AD86)' : 'inset 0 0 0 1px #D5DAE0',
                color: picked ? 'var(--st-a-link, #0B9467)' : '#0B1B2B',
                fontFamily: 'inherit',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: dot }} />
              {word(label)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** New sections after Sensors: Device and Location. */
export function DeviceLocationExtras({
  id,
  x,
  set,
  geofences,
}: {
  id: string;
  x: Extras;
  set: Set;
  geofences: [string, string][];
}) {
  return (
    <>
      <section className="td-trkf__sec" aria-label={word('Device')}>
        <h4 className="td-trkf__sechead">{word('Device')}</h4>
        <div className="td-trkf__toggles">
          <Seg
            id={`${id}-gps`}
            label="GPS"
            icon={ICONS.gps}
            options={GPS_CHOICES}
            isOn={(v) => x.gps === v}
            onPick={(v) => set({ ...x, gps: v })}
            full
          />
          <Seg
            id={`${id}-extBat`}
            label="External battery"
            icon={ICONS.plug}
            options={EXTBAT_CHOICES}
            isOn={(v) => x.extBat === v}
            onPick={(v) => set({ ...x, extBat: v })}
            full
          />
          <Seg
            id={`${id}-watch`}
            label="Watch mode"
            icon={ICONS.watch}
            options={WATCH_CHOICES}
            isOn={(v) => x.watch === v}
            onPick={(v) => set({ ...x, watch: v })}
          />
        </div>
        <Select
          id={`${id}-gsm`}
          label="GSM"
          icon={ICONS.gsm}
          value={x.gsm}
          placeholder={NO_EXTRAS.gsm}
          options={GSM_CHOICES}
          onPick={(v) => set({ ...x, gsm: v })}
        />
        <Select
          id={`${id}-intBat`}
          label="Internal battery"
          icon={ICONS.battery}
          value={x.intBat}
          placeholder={NO_EXTRAS.intBat}
          options={INTBAT_CHOICES}
          onPick={(v) => set({ ...x, intBat: v })}
        />
      </section>
      <section className="td-trkf__sec" aria-label={word('Location')}>
        <h4 className="td-trkf__sechead">{word('Location')}</h4>
        <Select
          id={`${id}-geofence`}
          label="Geofence"
          icon={ICONS.fence}
          value={x.geofence}
          placeholder={NO_EXTRAS.geofence}
          options={geofences}
          onPick={(v) => set({ ...x, geofence: v })}
        />
        {/* Bug sheet 4 Dec 2026, #20: assigned to the geofence, or inside / outside it now. */}
        {x.geofence !== NO_EXTRAS.geofence && (
          <div className="td-trkf__toggles">
            <Seg
              id={`${id}-geofenceWhere`}
              label="Geofence match"
              icon={ICONS.fence}
              options={GEOFENCE_WHERE_CHOICES}
              isOn={(v) => x.geofenceWhere === v}
              onPick={(v) => set({ ...x, geofenceWhere: v })}
              full
            />
          </div>
        )}
      </section>
    </>
  );
}

/** "Inside North Depot", "Outside North Depot" or just the geofence (assigned). */
const geofenceWord = (x: Extras, name: string) =>
  x.geofenceWhere === 'inside'
    ? tr(NS, 'filter.extras.inside', { name })
    : x.geofenceWhere === 'outside'
      ? tr(NS, 'filter.extras.outside', { name })
      : name;

/** The added options in words, for the list's "Filtered:" line. */
export function extrasWords(x: Extras, geofences: [string, string][]): string[] {
  const label = (list: [string, string][], v: string) => list.find(([k]) => k === v)?.[1] ?? v;
  // English keeps the stored value where it showed it before ("Watch Mode On", "Internal Battery Very High").
  const ar = activeLanguage() === 'ar';
  return [
    ...(x.unassigned ? [tr(NS, 'filter.extras.unassigned')] : []),
    ...x.installed.map((s) => tr(NS, 'filter.extras.sensor', { name: word(s) })),
    ...(x.outOfRange ? [tr(NS, 'filter.extras.outOfRange')] : []),
    ...(x.gps !== NO_EXTRAS.gps ? [tr(NS, 'filter.extras.gps', { v: label(GPS_CHOICES, x.gps) })] : []),
    ...(x.extBat !== NO_EXTRAS.extBat
      ? [tr(NS, 'filter.extras.extBat', { v: label(EXTBAT_CHOICES, x.extBat) })]
      : []),
    ...(x.watch !== NO_EXTRAS.watch ? [tr(NS, 'filter.extras.watch', { v: ar ? label(WATCH_CHOICES, x.watch) : x.watch })] : []),
    ...(x.gsm !== NO_EXTRAS.gsm ? [tr(NS, 'filter.extras.gsm', { v: label(GSM_CHOICES, x.gsm) })] : []),
    ...(x.intBat !== NO_EXTRAS.intBat ? [tr(NS, 'filter.extras.intBat', { v: ar ? label(INTBAT_CHOICES, x.intBat) : x.intBat })] : []),
    ...(x.geofence !== NO_EXTRAS.geofence ? [geofenceWord(x, label(geofences, x.geofence))] : []),
  ];
}
