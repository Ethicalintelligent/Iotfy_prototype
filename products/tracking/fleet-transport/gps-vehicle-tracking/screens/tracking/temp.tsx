// Tracking temperature (Temperature Monitoring add-on N006; 22 Dec 2026, dev/azeem, the developer's request:
// "Map View shows the temperature feature; Tracking and Centralized Tracking need it too"). Built like
// tracking/fuel.tsx and on Map View's own temperature pieces (map/temp.ts), so all three pages show the same
// readings: the vehicle list's temperature tag, the "Out of range" chip, and the info card's Temperature
// figure. Each vehicle's record is today's record of its Grid View record (grid/temp.ts withTemp on the
// shared demo generator), the same as Grid View, Map View and the Dashboard Temperature tab. Vehicles without
// a temperature sensor show nothing. Demo, labelled on the page.
import { createContext, useContext } from 'react';
import { tr } from '@iotify/ui';
import type { TempRec } from '../shared/temp';
import { isTempAlert, tempChip, tempLine, tempTag } from '../map/temp';
import { NS } from '../map/locales';

/** Each company vehicle's temperature record (today), by vehicle id, set by Screen.tsx. */
export const TrackTempContext = createContext<Map<string, TempRec>>(new Map());
export const useFleetTemp = () => useContext(TrackTempContext);

/** The thermometer icon of the tag and chip. */
export function ThermoIcon({ size = 11 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0 }}>
      <path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" />
    </svg>
  );
}

/** The list card's temperature tag ("+5.2°C", coloured by its state), like the fuel tag; none without a sensor. */
export function TempTag({ t }: { t: TempRec | undefined }) {
  const g = tempTag(t);
  if (!g) return null;
  return (
    <span
      title={g.tip}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        height: 17,
        boxSizing: 'border-box',
        padding: '0 7px',
        borderRadius: 999,
        background: g.bg,
        color: g.fg,
        fontSize: 10,
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      <ThermoIcon />
      <bdi>{g.text}</bdi>
    </span>
  );
}

/** The "Out of range" chip beside "Low fuel": keeps the vehicles out of range or with the reefer off now. */
export function TempOutChip({ on, count, onToggle }: { on: boolean; count: number; onToggle: () => void }) {
  const look = tempChip(on);
  return (
    <button
      type="button"
      onClick={onToggle}
      title={look.title}
      aria-pressed={on}
      style={{
        height: 24,
        border: 'none',
        borderRadius: 6,
        background: look.background,
        boxShadow: look.boxShadow,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '0 7px',
        cursor: 'pointer',
        color: look.color,
        fontFamily: 'inherit',
        fontSize: 10.5,
        fontWeight: 700,
        whiteSpace: 'nowrap',
      }}
    >
      <ThermoIcon size={12} />
      {tr(NS, 'page.tempAlert', { n: count })}
    </button>
  );
}

/** The info card's Temperature figure ("+5.2°C · In range"), or null without a sensor. */
export function tempFigure(t: TempRec | undefined): string | null {
  const l = tempLine(t);
  return l ? `${l.text} · ${l.state}` : null;
}

export { isTempAlert };
