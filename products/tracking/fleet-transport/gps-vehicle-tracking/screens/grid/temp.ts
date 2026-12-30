// Temperature Monitoring add-on (N006) on Grid View (11 Dec 2026, the developer's request): each
// vehicle's temperature record and today's temperature / humidity alerts from the shared demo
// generator (screens/shared/temp.ts, the Dashboard Temperature tab's data), built from the whole
// company list so every vehicle keeps the same figures whatever the search or filter. Demo, labelled.
import { fleetTemp, type TempInput, type TempRec } from '../shared/temp';
import type { GridVehicle, SensorReading } from './model';

const HEAVY = /bus|truck|tanker|heavy|lorry|trailer|mixer|dumper|tipper|loader|excavator|compactor|roller|crane|lift|sweeper/i;

const inputOf = (r: GridVehicle): TempInput => ({
  id: r.id,
  plate: r.plate,
  heavy: HEAVY.test(r.typeLabel || ''),
  status: r.status === 'No Transmit' ? 'notrans' : r.status === 'Yet to Transmit' ? 'ytt' : null,
  loc: r.location && r.location !== '—' ? r.location : null,
});

const one = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const isTempSensor = (s: SensorReading) => /temp/i.test(s.name) && !/^bt\s*\d/i.test(s.source);

/** 29 Dec 2026 (P-0152): a vehicle with 2–4 probes shows every probe on the card (front sensor chips, back
 *  Temperature tiles, max 4) with its own range, from the shared temperature record, instead of the design's
 *  single "Temp 1" reading. One-probe vehicles keep their card as before. */
function probeSensors(r: GridVehicle, rec: TempRec): SensorReading[] {
  if (!rec.hasSensor || rec.probeList.length < 2) return r.sensors;
  const probes: SensorReading[] = rec.probeList.map((p) => ({
    name: 'Temperature',
    value: p.now == null ? '—' : one(p.now) + ' °C',
    source: p.name || 'Probe ' + p.n,
    range: one(p.profile.min) + ' – ' + one(p.profile.max) + ' °C',
  }));
  const at = r.sensors.findIndex(isTempSensor);
  const rest = r.sensors.filter((s) => !isTempSensor(s));
  rest.splice(at < 0 ? 0 : at, 0, ...probes);
  return rest;
}

/** The company's Grid View records with today's temperature record and alerts. */
export function withTemp(records: GridVehicle[]): GridVehicle[] {
  const fleet = fleetTemp(records.map(inputOf));
  const alerts = fleet.alerts();
  return records.map((r) => ({
    ...r,
    sensors: probeSensors(r, fleet.get(r.id, 0)),
    temp: fleet.get(r.id, 0),
    tempAlerts: alerts.filter((a) => a.id === r.id),
    tempDay: (n: number) => fleet.get(r.id, n),
    tempFleet: fleet,
  }));
}
