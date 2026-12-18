// Map View temperature (Temperature Monitoring add-on N006; 16 Dec 2026, dev/azeem, the developer's request: "show the
// temperature data in Map View the way fuel data is shown"). Built like map/fuel.ts: the list card's temperature tag,
// the "Out of range" chip, the marker label's temperature badge, the marker's hover words and a Temperature line on
// the details card. Each vehicle's record is today's record of its Grid View record (grid/temp.ts withTemp on the
// shared demo generator, screens/shared/temp.ts), so Map View shows the same readings as Grid View and the Dashboard
// Temperature tab. Vehicles without a temperature sensor show nothing. Demo, labelled.
import { useMemo } from 'react';
import { tr } from '@iotify/ui';
import { DEW_GAP, fmtT, useTempSettingsVersion, type TempRec, type TempRecord } from '../shared/temp';
import { withTemp } from '../grid/temp';
import type { GridVehicle } from '../grid/model';
import { tt } from '../dash/temp/locales';
import { NS } from './locales';

/** Today's temperature record of every company vehicle, by vehicle id (the whole list, as Grid View). */
export function useTempRecords(records: Map<string, GridVehicle>): Map<string, TempRec> {
  // Manage › Temperature Setup / Cargo Profile changes rebuild the records (useTempSetupSync in Screen.tsx).
  const version = useTempSettingsVersion();
  return useMemo(() => {
    void version;
    return new Map(
      withTemp([...records.values()]).flatMap((r) => (r.temp ? [[String(r.id), r.temp] as [string, TempRec]] : [])),
    );
  }, [records, version]);
}

/** A vehicle with a temperature sensor that has sent readings. */
const live = (t: TempRec | undefined): t is TempRecord => !!t && t.hasSensor && !t.noData;

type Look = 'ok' | 'high' | 'low' | 'crit' | 'reefer' | 'dew' | 'hum' | 'off';
const LOOK: Record<Look, { color: string; tint: string; fg: string }> = {
  ok: { color: '#009863', tint: '#E9F7F0', fg: '#05703A' },
  high: { color: '#C3161A', tint: '#FDECEC', fg: '#B4232A' },
  low: { color: '#025EFE', tint: '#E8F1FF', fg: '#2B4FA8' },
  // Critical (more than the critical margin outside the range, too warm or too cold): dark red (16 Dec 2026).
  crit: { color: '#9B1C1C', tint: '#F9E3E3', fg: '#9B1C1C' },
  reefer: { color: '#2B98A5', tint: '#E6F4F6', fg: '#1F7A85' },
  dew: { color: '#D97706', tint: '#FEF3E2', fg: '#B45309' },
  hum: { color: '#D97706', tint: '#FEF3E2', fg: '#B45309' },
  off: { color: '#5B6572', tint: '#EEF1F4', fg: '#5B6572' },
};

/** The vehicle's state now, in the Temperature Status Summary's order of importance. */
function lookOf(t: TempRecord): Look {
  if (t.offline) return 'off';
  if (t.state === 'high' || t.state === 'low') return t.cautionNow ? 'crit' : t.state;
  if (t.reeferNow === 0) return 'reefer';
  if (t.dewGapNow != null && t.dewGapNow < DEW_GAP) return 'dew';
  if (t.hState === 'high' || t.hState === 'low') return 'hum';
  return 'ok';
}

/** The state in words ("High range", "Caution required", "Reefer off"…). */
function stateText(t: TempRecord, look: Look) {
  if (look === 'crit') return tt('common.state.caution');
  if (look === 'reefer') return tt('common.state.cooling');
  if (look === 'dew') return tt('common.alert.Condensation Risk');
  if (look === 'hum') return tr(NS, 'temp.humRisk');
  if (look === 'off') return tt('common.state.off');
  return tt(`common.state.${look}`);
}

/** A temperature kept left to right inside Arabic text ("+2.3°C", not "2.3°C+"). */
const iso = (s: string) => '⁦' + s + '⁩';

const profileText = (t: TempRecord) =>
  tr(NS, 'temp.range', {
    p: tt('common.profile.' + t.profile.name, { defaultValue: t.profile.name }),
    min: iso(fmtT(t.profile.min)),
    max: iso(fmtT(t.profile.max)),
  });

/** The reading shown: the latest (an offline sensor's last reading). */
const reading = (t: TempRecord) => iso(fmtT(t.offline ? t.lastT1 : t.t1));

/** High, low (incl. caution) or reefer off now: the vehicles the "Out of range" chip keeps. */
export function isTempAlert(t: TempRec | undefined) {
  if (!live(t)) return false;
  const l = lookOf(t);
  return l === 'high' || l === 'low' || l === 'crit' || l === 'reefer';
}

/** Any vehicle with a temperature sensor (the chip is shown only then). */
export const hasTempSensor = (t: TempRec | undefined) => !!t?.hasSensor;

/** The tooltip: profile and range, state, humidity and reefer. */
function tipOf(t: TempRecord, look: Look) {
  const lines = [
    `${tr(NS, 'temp.label')}: ${reading(t)} · ${stateText(t, look)}`,
    profileText(t),
  ];
  if (t.humNow != null) lines.push(tr(NS, 'temp.hum', { n: Math.round(t.humNow) }));
  if (t.reeferNow != null) lines.push(tr(NS, t.reeferNow === 0 ? 'temp.reeferOff' : 'temp.reeferOn'));
  if (t.offline) lines.push(tr(NS, 'temp.lastReading'));
  return lines.join('\n');
}

/** The list card's temperature tag (none without a sensor). */
export function tempTag(t: TempRec | undefined) {
  if (!t?.hasSensor) return null;
  if (t.noData) return { text: tr(NS, 'temp.noData'), bg: LOOK.off.tint, fg: LOOK.off.fg, tip: tr(NS, 'temp.notReported') };
  const look = lookOf(t);
  return { text: reading(t), bg: LOOK[look].tint, fg: LOOK[look].fg, tip: tipOf(t, look) };
}

/** The "Out of range" chip's look, off and on. */
export function tempChip(on: boolean) {
  return {
    title: tr(NS, on ? 'temp.chipOn' : 'temp.chipOff'),
    background: on ? 'linear-gradient(135deg,#C3161A 0%,#FF6A6A 100%)' : '#fff',
    color: on ? '#fff' : '#B4232A',
    boxShadow: on ? 'inset 0 0 0 1.5px #FF8A8A' : 'inset 0 0 0 1px #F5C2C3',
  };
}

/** The marker label's temperature badge (none without a sensor or a reading). */
export interface TempBadge {
  text: string;
  bg: string;
  fg: string;
}
export function tempBadge(t: TempRec | undefined): TempBadge | undefined {
  if (!live(t)) return undefined;
  const look = lookOf(t);
  const strong = look === 'high' || look === 'low' || look === 'crit';
  return {
    text: reading(t),
    bg: strong ? LOOK[look].color : LOOK[look].tint,
    fg: strong ? '#fff' : LOOK[look].fg,
  };
}

/** The marker tooltip's temperature words (" · Temp −18.0°C (In range)"), empty without a sensor or a reading. */
export function tempWords(t: TempRec | undefined) {
  if (!live(t)) return '';
  return tr(NS, 'temp.words', { v: reading(t), state: stateText(t, lookOf(t)) });
}

/** The details card's Temperature line: reading, state, profile range and humidity / reefer. */
export function tempLine(t: TempRec | undefined) {
  if (!t?.hasSensor) return undefined;
  if (t.noData)
    return { text: '—', state: tr(NS, 'temp.noData'), color: LOOK.off.color, sub: tr(NS, 'temp.notReported'), title: tr(NS, 'temp.notReported') };
  const look = lookOf(t);
  const sub = [profileText(t)];
  if (t.humNow != null) sub.push(tr(NS, 'temp.hum', { n: Math.round(t.humNow) }));
  if (t.reeferNow != null) sub.push(tr(NS, t.reeferNow === 0 ? 'temp.reeferOff' : 'temp.reeferOn'));
  return {
    text: reading(t),
    state: stateText(t, look),
    color: LOOK[look].color,
    sub: sub.join(' · '),
    title: tipOf(t, look),
  };
}
