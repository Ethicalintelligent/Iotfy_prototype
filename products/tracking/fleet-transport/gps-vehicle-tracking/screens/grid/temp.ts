// Temperature Monitoring add-on (N006) on Grid View (11 Dec 2026, the developer's request): each
// vehicle's temperature record and today's temperature / humidity alerts from the shared demo
// generator (screens/shared/temp.ts, the Dashboard Temperature tab's data), built from the whole
// company list so every vehicle keeps the same figures whatever the search or filter. Demo, labelled.
import { fleetTemp, type TempInput } from '../shared/temp';
import type { GridVehicle } from './model';

const HEAVY = /bus|truck|tanker|heavy|lorry|trailer|mixer|dumper|tipper|loader|excavator|compactor|roller|crane|lift|sweeper/i;

const inputOf = (r: GridVehicle): TempInput => ({
  id: r.id,
  plate: r.plate,
  heavy: HEAVY.test(r.typeLabel || ''),
  status: r.status === 'No Transmit' ? 'notrans' : r.status === 'Yet to Transmit' ? 'ytt' : null,
  loc: r.location && r.location !== '—' ? r.location : null,
});

/** The company's Grid View records with today's temperature record and alerts. */
export function withTemp(records: GridVehicle[]): GridVehicle[] {
  const fleet = fleetTemp(records.map(inputOf));
  const alerts = fleet.alerts();
  return records.map((r) => ({
    ...r,
    temp: fleet.get(r.id, 0),
    tempAlerts: alerts.filter((a) => a.id === r.id),
    tempDay: (n: number) => fleet.get(r.id, n),
    tempFleet: fleet,
  }));
}
