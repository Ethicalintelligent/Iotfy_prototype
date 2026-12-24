// Temperature Monitoring reports (15 Dec 2026, dev/azeem). Demo figures (root CLAUDE.md §8: the page
// labels them "Demo data"), from the same shared demo generator as the Dashboard's Temperature tab and
// Grid View's Temperature Details (screens/shared/temp.ts, `fleetTemp`), run on the company's vehicles:
// the same vehicles, profiles, readings, excursions and reefer-off periods per day. Day 0 is today (up to
// now), 1 yesterday, … on the company clock, like the generator.
import { fleetTemp, REEFER_USE_DEFAULT, SLOT, SLOTS_PER_DAY, hsh, nowSlot, type TempInput, type TempRecord } from '../shared/temp';
import { FUEL_TYPE, fuelCost, loadRates } from '../shared/fuel';
import { startPosition } from '../dash/demo';
import { noTransmitMs } from '../shared/noTransmit';
import { addDays, startOfDay, todayIn } from './dates';
import type { ReportVehicle } from './demo';

/* eslint-disable @typescript-eslint/no-explicit-any */
type DemoRow = Record<string, any>;
const DAY = 864e5;
const SLOT_MS = SLOT * 6e4;
const SLOT_H = SLOT / 60;
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

export const TEMP_CODES = new Set([
  'VEHICLE_TEMPERATURE',
  'TEMP_LOG',
  'TEMP_EXCURSION',
  'TEMP_IN_RANGE',
  'TEMP_HUMIDITY',
  'REEFER_RUNNING',
  'REEFER_OFF',
  'TEMP_SENSOR_HEALTH',
  'TEMP_OPERATOR',
]);

/** The Dashboard's demo status of a vehicle: no tracker → yet to transmit, an old first position → no
 *  transmit (dash/demo.ts `startPosition`, `statusOf`), so the generator gives each vehicle the same case. */
function inputOf(v: ReportVehicle, now: number): TempInput {
  if (v.hasTracker === false) return { id: v.id, plate: v.name, heavy: false, status: 'ytt', loc: '' };
  const p = startPosition(v.id, now);
  const off = now - Date.parse(p.ts) > noTransmitMs();
  return { id: v.id, plate: v.name, heavy: false, status: off ? 'notrans' : null, loc: p.locationName };
}

/** The report's days (company dates) with the generator's day number (0 = today), newest last. */
function daysOf(from: number, to: number) {
  const today = todayIn();
  const out: { iso: string; n: number; midnight: number }[] = [];
  for (let d = todayIn(new Date(from + 12 * 36e5)); ; d = addDays(d, 1)) {
    const midnight = startOfDay(d).getTime();
    if (midnight >= to || d > today) break;
    const n = Math.round((startOfDay(today).getTime() - midnight) / DAY);
    out.push({ iso: d, n, midnight });
  }
  return out;
}

/* The Reefer Expense Monitor's rule (dash/temp/cards/CoolingExpense.tsx; keep in step): the reefer runs
   while the vehicle is on, from 05:00–08:00 for 9–14 h a day; km = the day's driving (150–260 km). */
const onWindow = (plate: string, n: number) => {
  const h = hsh(plate + '|on|' + n);
  return { s: 60 + (h % 37), len: 108 + ((h >>> 3) % 61) };
};
const dayKm = (plate: string, n: number) => 150 + (hsh(plate + '|km|' + n) % 111);
function reeferDay(t: TempRecord, n: number) {
  const w = onWindow(t.plate, n);
  const end = Math.min(w.s + w.len - 1, t.last);
  let on = 0;
  let from: number | null = null;
  let to: number | null = null;
  for (let i = w.s; i <= end; i++) {
    if (t.series[i] == null) continue;
    on++;
    if (from == null) from = i;
    to = i;
  }
  const frac = n === 0 ? Math.max(0, Math.min(1, (end - w.s + 1) / w.len)) : 1;
  return { onH: on * SLOT_H, km: on ? dayKm(t.plate, n) * frac : 0, from, to };
}

const range = (min: number, max: number) => ({ low: min, high: max });
const sumMin = (xs: { min: number }[]) => xs.reduce((a, x) => a + x.min, 0);
/** The Overview's safety-score words, for time in range (as the Dashboard's Top Operators). */
const ratingOf = (p: number) => (p >= 95 ? 'Excellent' : p >= 90 ? 'Very good' : p >= 80 ? 'Good' : 'Needs review');
const rangeStatus = (p: number | null) => (p == null ? 'No data' : p >= 95 ? 'Good' : p >= 80 ? 'Fair' : 'Poor');

/** Runs a Temperature Monitoring report on the picked vehicles for [from, to). `all` = every vehicle of the
 *  company (the generator gives each vehicle its case by its place in the whole fleet). */
export function runTempReport(code: string, picked: ReportVehicle[], from: number, to: number, all: ReportVehicle[]): DemoRow[] {
  const now = Date.now();
  const fleet = fleetTemp((all.length ? all : picked).map((v) => inputOf(v, now)), nowSlot());
  const rates = loadRates();
  const days = daysOf(from, to);
  const rows: DemoRow[] = [];
  const ops = new Map<string, DemoRow>();
  for (const v of picked) {
    const base = { assetId: v.id, asset: v.name, group: v.group ?? undefined, vehicleType: v.vehicleType ?? undefined, operator: v.operator?.name || undefined };
    const loc = inputOf(v, now).loc || '';
    const rate = fuelCost({ id: v.id, plate: v.name, ownRate: v.ownRate ?? null }, FUEL_TYPE, rates).rate || 1.7;
    for (const d of days) {
      const t = fleet.get(v.id, d.n);
      if (!t.hasSensor) continue;
      const p = t.profile;
      const at = (i: number) => new Date(d.midnight + i * SLOT_MS).toISOString();
      const day = { ...base, day: d.iso, profile: p.name, ...range(p.min, p.max) };
      switch (code) {
        case 'VEHICLE_TEMPERATURE': {
          if (!t.stats.readings) break;
          const probes: [string, (number | null)[]][] = [['Probe 1', t.series]];
          if (t.probes > 1) probes.push(['Probe 2', t.series2]);
          for (const [sensor, s] of probes) {
            const vals = s.filter((x): x is number => x != null);
            if (!vals.length) continue;
            const first = s.findIndex((x) => x != null);
            let last = -1;
            for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) { last = i; break; }
            const out = vals.filter((x) => x > p.max || x < p.min).length;
            rows.push({
              ...day,
              sensor,
              minTemp: Math.min(...vals),
              meanTemp: r1(vals.reduce((a, b) => a + b, 0) / vals.length),
              maxTemp: Math.max(...vals),
              outOfRangeSeconds: out * SLOT * 60,
              begin: at(first),
              end: at(last),
              beginLocation: loc,
              endLocation: loc,
            });
          }
          break;
        }
        case 'TEMP_LOG':
          for (let i = 0; i <= t.last; i++) {
            const v1 = t.series[i] ?? null;
            const reef = t.reefer[i];
            const others = [t.series2[i]].filter((x): x is number => x != null);
            rows.push({
              ...day,
              at: at(i),
              probe1: v1,
              otherProbes: others.map((x, k) => `P${k + 2} ${x.toFixed(1)} °C`).join(' · ') || '—',
              humidity: t.hum[i] ?? null,
              dew: t.dew[i] == null ? null : r1(t.dew[i] as number),
              reefer: reef == null ? 'No reading' : reef === 0 ? 'Off' : 'On',
              state: v1 == null ? 'No reading' : reef === 0 ? 'Reefer off' : v1 > p.max ? 'High range' : v1 < p.min ? 'Low range' : 'In range',
              location: loc,
            });
          }
          break;
        case 'TEMP_EXCURSION':
          for (const x of t.exc)
            rows.push({
              ...day,
              side: x.type === 'high' ? 'High range' : 'Low range',
              start: at(x.s),
              end: x.ongoing ? null : at(x.e + 1),
              durationSeconds: x.min * 60,
              peak: x.peak ?? null,
              limit: x.limit ?? null,
              overBy: x.peak == null || x.limit == null ? null : r1(Math.abs(x.peak - x.limit)),
              location: loc,
            });
          break;
        case 'TEMP_IN_RANGE': {
          if (!t.stats.readings) break;
          const high = t.exc.filter((x) => x.type === 'high');
          const low = t.exc.filter((x) => x.type === 'low');
          rows.push({
            ...day,
            monitoredSeconds: t.stats.readings * SLOT * 60,
            inRangePct: t.stats.inRangePct,
            aboveSeconds: sumMin(high) * 60,
            belowSeconds: sumMin(low) * 60,
            excursions: t.exc.length,
            status: rangeStatus(t.stats.inRangePct),
          });
          break;
        }
        case 'TEMP_HUMIDITY': {
          const h = t.humStats;
          if (h.avg == null) break;
          rows.push({
            ...day,
            hMin: h.min,
            hMean: h.avg,
            hMax: h.max,
            hRange: `${t.humRange.min} – ${t.humRange.max} %`,
            hInRangePct: h.inRangePct,
            hOutSeconds: h.outMin * 60,
            dewRiskSeconds: sumMin(t.dewRisk) * 60,
          });
          break;
        }
        case 'REEFER_RUNNING': {
          const r = reeferDay(t, d.n);
          if (!r.onH) break;
          const cs = fleet.cool(v.id, rate);
          const use = cs.use || REEFER_USE_DEFAULT;
          // 22 Dec 2026: both mileages set in Temperature Setup → the extra fuel for the km driven
          const L = cs.mileageOwn ? r.km * (1 / cs.mOn - 1 / cs.mOff) : r.onH * use;
          rows.push({
            ...day,
            from: r.from == null ? null : at(r.from),
            to: r.to == null ? null : at(r.to + 1),
            runningH: r1(r.onH),
            runningKm: Math.round(r.km),
            use,
            fuelL: r1(L),
            rate: r2(rate),
            cost: r2(L * rate),
          });
          break;
        }
        case 'REEFER_OFF':
          for (const x of t.reeferOff) {
            const end = x.ongoing ? null : x.e + 1;
            rows.push({
              ...day,
              start: at(x.s),
              end: end == null ? null : at(end),
              durationSeconds: x.min * 60,
              before: x.before ?? null,
              peak: x.peak ?? null,
              after: end == null ? null : t.series[Math.min(end, t.last)] ?? null,
              location: loc,
            });
          }
          break;
        case 'TEMP_SENSOR_HEALTH': {
          const expected = t.last + 1;
          let gaps = 0;
          let longest = 0;
          let run = 0;
          for (let i = 0; i <= t.last; i++) {
            if (t.series[i] == null) {
              if (!run) gaps++;
              run++;
              longest = Math.max(longest, run);
            } else run = 0;
          }
          rows.push({
            ...day,
            sensorId: t.sensorId,
            sensorModel: t.sensorModel,
            probes: t.probes,
            received: t.stats.readings,
            expected,
            missingPct: r1(((expected - t.stats.readings) / expected) * 100),
            gaps,
            longestGapSeconds: longest * SLOT * 60,
            battery: t.battery,
            calibration: t.calibration,
            status: t.noData ? 'No data' : t.offline && d.n === 0 ? 'Sensor offline' : gaps ? 'Gaps' : 'Online',
          });
          break;
        }
        case 'TEMP_OPERATOR': {
          const name = v.operator?.name?.trim();
          if (!name || !t.stats.readings || t.stats.inRangePct == null) break;
          const key = name.toLowerCase();
          const o = ops.get(key) ?? { operator: name, tagId: v.operator?.tagId ?? null, plates: [] as string[], readings: 0, inRange: 0, high: 0, low: 0, reeferOff: 0, reeferSeconds: 0, outSeconds: 0 };
          if (!o.plates.includes(v.name)) o.plates.push(v.name);
          o.readings += t.stats.readings;
          o.inRange += (t.stats.inRangePct / 100) * t.stats.readings;
          o.high += t.exc.filter((x) => x.type === 'high').length;
          o.low += t.exc.filter((x) => x.type === 'low').length;
          o.reeferOff += t.reeferOff.length;
          o.reeferSeconds += sumMin(t.reeferOff) * 60;
          o.outSeconds += t.stats.outMin * 60;
          ops.set(key, o);
          break;
        }
      }
    }
  }
  if (code === 'TEMP_OPERATOR')
    return [...ops.values()]
      .map((o) => {
        const pct = r1((o.inRange / o.readings) * 100);
        return {
          asset: o.operator,
          operator: o.operator,
          tagId: o.tagId,
          vehicles: o.plates.join(', '),
          monitoredSeconds: o.readings * SLOT * 60,
          high: o.high,
          low: o.low,
          reeferOff: o.reeferOff,
          reeferSeconds: o.reeferSeconds,
          outSeconds: o.outSeconds,
          inRangePct: pct,
          rating: ratingOf(pct),
        };
      })
      .sort((a, b) => b.inRangePct - a.inRangePct || a.outSeconds - b.outSeconds || a.operator.localeCompare(b.operator))
      .map((o, i) => ({ rank: i + 1, ...o }));
  return rows;
}

/** Readings per day (for the Temperature log's size note). */
export const READINGS_PER_DAY = SLOTS_PER_DAY;
