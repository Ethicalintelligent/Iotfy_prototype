// Temperature Setup form, shared (29 Dec 2026, the developer's request: "when temperature sensor clicks
// there itself all temperature sensor configuration should be get, in separate also it can have, refer
// the fuel monitoring"). The same fields, checks and saved row are used by:
//  - Manage › Vehicle › Tracking, under the sensors when one of them is a temperature sensor, saved with
//    the vehicle (like a fuel sensor opens the Fuel monitoring block);
//  - Manage › Temperature Setup (its own drawer).
// Both write gps.vehicle_temp_settings plus asset_info.temperature (reefer mileage, compartments, probes).
//
// 30 Dec 2026 (P-0154, the developer's request): compartments and probes from the sensors.
//  - Every temperature sensor row of the tracker (1-Wire "Temperature Sensor", Bluetooth
//    "Temperature / Humidity", any catalogue sensor of a temperature category) IS a probe, in the rows'
//    order, at most 4: no separate "Number of probes" (kept only for a vehicle without such rows).
//    Each probe shows its interface, port and sensor model and whether it measures humidity.
//  - One vehicle can carry several cargos: 1–4 compartments, each with its own cargo profile, range and
//    (when one of its probes measures humidity) humidity range; every probe is assigned to a compartment.
//    Compartment 1 is the vehicle's range in gps.vehicle_temp_settings; the others and the probes'
//    compartments and sensor IDs are kept in asset_info.temperature (compartments, probes). The probes'
//    ranges (asset_info.temperature.probeRanges) are still written, from their compartment, for the
//    Temperature screens and alerts (null = compartment 1).
//  This replaces P-0152's per-probe range choice; a vehicle saved with it opens with each distinct probe
//  range as a compartment.
import type { ReactNode } from 'react';
import type { CargoProfilesRow, VehicleTempSettingsRow } from '@iotify/data';
import type { TempInfo } from '../../shared/tempSensor';
import { ioHasTempSensor } from '../../shared/tempSensor';
import { Icon } from '../../smart-track/kit';
import { FormCols, Fx, FormSection, Select } from '../ui';
import { st } from './setupLocales';

export const SOURCES = ['Digital input', 'CAN bus', 'Assume on'] as const;
export const INTERVALS = [1, 2, 5, 10, 15, 30];
export const MAX_PROBES = 4;
const num = (v: unknown) => (v == null || v === '' ? null : Number(v));
const str = (v: unknown) => (v == null ? '' : String(Number(v)));

export interface CompDraft {
  name: string;
  profile: string;
  min: string;
  max: string;
  hMin: string;
  hMax: string;
}
export interface ProbeDraft {
  name: string;
  /** compartment index as text ('0' = compartment 1) */
  comp: string;
  sensorId: string;
}
/** A probe's sensor on the tracker (a temperature sensor row of the vehicle form). */
export interface ProbeSource {
  kind: string;
  port: number;
  make: string;
  model: string;
  humidity: boolean;
}
export interface TempDraft {
  /** number of compartments, '1'–'4' */
  ncomp: string;
  comps: CompDraft[];
  /** number of probes, used only when the tracker has no temperature sensor rows */
  probes: string;
  probeList: ProbeDraft[];
  main: string;
  model: string;
  calibratedOn: string;
  calibrationDue: string;
  interval: string;
  reeferModel: string;
  source: string;
  reeferInput: string;
  fuel: string;
  door: string;
  mOn: string;
  mOff: string;
}
/** Field errors by key: the TempDraft field, c<i><field> for a compartment */
export type TempErrors = Partial<Record<string, string>>;
type Scalar = Exclude<keyof TempDraft, 'comps' | 'probeList'>;

const blankComp = (): CompDraft => ({ name: '', profile: '', min: '', max: '', hMin: '', hMax: '' });

/** The tracker's temperature sensors, in order: each one is a probe (at most 4). */
export function tempSourcesOf(
  rows: readonly { kind: string; port?: number; category?: string; make?: string; model?: string; signal?: string }[],
): ProbeSource[] {
  return rows
    .filter(
      (r) =>
        (/temp/i.test(r.category ?? '') && r.kind !== 'Digital input' && r.kind !== 'Digital output') ||
        ioHasTempSensor([{ kind: r.kind, signal: r.signal }]),
    )
    .slice(0, MAX_PROBES)
    .map((r) => ({
      kind: r.kind,
      port: Number(r.port) || 1,
      make: r.make ?? '',
      model: r.model ?? '',
      // the catalogue model says it ("BLE temperature/humidity sensor"); a Bluetooth input saved
      // before the catalogue as "Temperature / Humidity" counts as one with humidity
      humidity:
        /humid/i.test(`${r.model ?? ''} ${r.category ?? ''}`) ||
        (r.kind === 'Bluetooth' && !r.model && r.signal === 'Temperature / Humidity'),
    }));
}

/** How many probes: one per temperature sensor row, else the form's own number. */
export const probeCount = (v: TempDraft, sources: readonly ProbeSource[]) =>
  sources.length ? sources.length : Math.max(1, Math.min(MAX_PROBES, Number(v.probes) || 1));
/** The number of compartments in use (never more than the probes: each compartment needs one). */
const compCount = (v: TempDraft, sources: readonly ProbeSource[]) =>
  Math.max(1, Math.min(Number(v.ncomp) || 1, probeCount(v, sources)));
/** A probe's compartment (a compartment beyond the number in use counts as compartment 1). */
const compOf = (v: TempDraft, sources: readonly ProbeSource[], i: number) => {
  const c = Number(v.probeList[i]?.comp) || 0;
  return c < compCount(v, sources) ? c : 0;
};
/** Whether a compartment shows the humidity range: one of its probes measures humidity (no sensor rows: always). */
export const compHasHumidity = (v: TempDraft, sources: readonly ProbeSource[], c: number) =>
  !sources.length || sources.some((s, i) => s.humidity && compOf(v, sources, i) === c);

/** The form's starting values from the saved setup row and the vehicle's temperature info. */
// 29 Dec 2026 (the developer's request): picking a cargo profile fills the minimum / maximum temperature
// (and humidity) from it; the temperatures are required and the user may change them for the vehicle.
// A saved setup without its own range opens with its profile's values filled in.
export function tempDraftOf(s: VehicleTempSettingsRow | undefined, info: TempInfo, profile?: CargoProfilesRow): TempDraft {
  const own = s?.temp_min_c != null && s?.temp_max_c != null;
  const ownH = s?.humidity_min_pct != null || s?.humidity_max_pct != null;
  const first: CompDraft = {
    name: info.compartments?.[0]?.name ?? '',
    profile: s?.cargo_profile_id ?? '',
    min: str(own ? s?.temp_min_c : profile?.min_temp_c),
    max: str(own ? s?.temp_max_c : profile?.max_temp_c),
    hMin: str(ownH ? s?.humidity_min_pct : profile?.humidity_min_pct),
    hMax: str(ownH ? s?.humidity_max_pct : profile?.humidity_max_pct),
  };
  const comps: CompDraft[] = [first];
  const probeComp: number[] = [];
  if (info.compartments?.length) {
    for (const c of info.compartments.slice(1, MAX_PROBES))
      comps.push({ name: c.name, profile: c.profile ?? '', min: str(c.min), max: str(c.max), hMin: str(c.hMin), hMax: str(c.hMax) });
    (info.probes ?? []).forEach((p, i) => (probeComp[i] = p.comp < comps.length ? p.comp : 0));
  } else {
    // saved with P-0152's per-probe ranges: each distinct range becomes a compartment
    (info.probeRanges ?? []).slice(0, MAX_PROBES).forEach((r, i) => {
      if (!r) {
        probeComp[i] = 0;
        return;
      }
      const at = comps.findIndex((c, k) => k > 0 && c.profile === (r.profile ?? '') && c.min === str(r.min) && c.max === str(r.max));
      if (at > 0) {
        probeComp[i] = at;
        return;
      }
      comps.push({ name: '', profile: r.profile ?? '', min: str(r.min), max: str(r.max), hMin: '', hMax: '' });
      probeComp[i] = comps.length - 1;
    });
  }
  const ncomp = comps.length;
  while (comps.length < MAX_PROBES) comps.push(blankComp());
  return {
    ncomp: String(ncomp),
    comps,
    probes: String(s?.probes ?? 1),
    probeList: [0, 1, 2, 3].map((i) => ({
      name: s?.probe_names?.[i] ?? '',
      comp: String(probeComp[i] ?? 0),
      sensorId: info.probes?.[i]?.sensorId ?? (i === 0 ? (s?.sensor_id ?? '') : ''),
    })),
    main: String(s?.main_probe ?? 1),
    model: s?.sensor_model ?? '',
    calibratedOn: s?.calibrated_on?.slice(0, 10) ?? '',
    calibrationDue: s?.calibration_due?.slice(0, 10) ?? '',
    interval: String(s?.reading_interval_min ?? 5),
    reeferModel: s?.reefer_model ?? '',
    source: s?.reefer_source ?? 'Digital input',
    reeferInput: s?.reefer_input ?? '',
    fuel: s ? String(Number(s.reefer_fuel_lph ?? 2)) : '2',
    door: s?.door_input ?? '',
    mOn: info.mileageOn != null ? String(info.mileageOn) : '',
    mOff: info.mileageOff != null ? String(info.mileageOff) : '',
  };
}

/** The checks of Temperature Setup (only the fields with a problem are returned). */
export function tempDraftErrors(v: TempDraft, sources: readonly ProbeSource[] = []): TempErrors {
  const fuel = num(v.fuel.trim());
  const mOn = num(v.mOn.trim());
  const mOff = num(v.mOff.trim());
  const badM = (x: number | null) => x != null && (Number.isNaN(x) || x <= 0 || x > 100);
  const inT = (x: number | null) => x == null || (x >= -50 && x <= 60);
  const inH = (x: number | null) => x == null || (x >= 0 && x <= 100);
  const all: TempErrors = {
    fuel: fuel == null || Number.isNaN(fuel) || fuel < 0 || fuel > 20 ? st('err.fuel') : undefined,
    calibrationDue: v.calibratedOn && v.calibrationDue && v.calibrationDue < v.calibratedOn ? st('err.dates') : undefined,
    mOn: badM(mOn) ? st('err.mileage') : undefined,
    mOff: badM(mOff) ? st('err.mileage') : mOn != null && mOff != null && mOn >= mOff ? st('err.mOrder') : undefined,
  };
  // every compartment: its range required, −50 to 60 °C, max above min; humidity 0–100 when shown;
  // with 2+ compartments, at least one probe in each
  const probes = probeCount(v, sources);
  const ncomp = compCount(v, sources);
  for (let c = 0; c < ncomp; c++) {
    const k = v.comps[c]!;
    const a = num(k.min.trim());
    const b = num(k.max.trim());
    all[`c${c}min`] = a == null ? st('err.required') : !inT(a) ? st('err.limits') : undefined;
    all[`c${c}max`] = b == null ? st('err.required') : !inT(b) ? st('err.limits') : a != null && b <= a ? st('err.order') : undefined;
    if (compHasHumidity(v, sources, c)) {
      const h1 = num(k.hMin.trim());
      const h2 = num(k.hMax.trim());
      all[`c${c}hMin`] = !inH(h1) ? st('err.hLimits') : undefined;
      all[`c${c}hMax`] = !inH(h2) ? st('err.hLimits') : h1 != null && h2 != null && h2 <= h1 ? st('err.order') : undefined;
    }
    if (ncomp > 1 && !Array.from({ length: probes }, (_, i) => compOf(v, sources, i)).includes(c)) all[`c${c}profile`] = st('err.noProbe');
  }
  return Object.fromEntries(Object.entries(all).filter(([, m]) => m)) as TempErrors;
}

/** The gps.vehicle_temp_settings row and what to keep in asset_info.temperature. */
export function tempSaveOf(v: TempDraft, assetId: number, companyId: number, sources: readonly ProbeSource[] = []) {
  const probes = probeCount(v, sources);
  const ncomp = compCount(v, sources);
  const names = v.probeList.slice(0, probes).map((p) => p.name.trim());
  const hum = (c: number, x: string) => (compHasHumidity(v, sources, c) ? num(x.trim()) : null);
  const compartments = v.comps.slice(0, ncomp).map((k, c) => ({
    name: k.name.trim(),
    profile: k.profile || null,
    min: num(k.min.trim()),
    max: num(k.max.trim()),
    hMin: hum(c, k.hMin),
    hMax: hum(c, k.hMax),
  }));
  const first = compartments[0]!;
  const ids = v.probeList.slice(0, probes).map((p) => p.sensorId.trim());
  // the sensor models come from the tracker rows when there are any, else the typed one
  const models = [...new Set(sources.map((s) => [s.make, s.model].filter(Boolean).join(' ')).filter(Boolean))];
  const row: Partial<VehicleTempSettingsRow> = {
    asset_id: assetId,
    company_id: companyId,
    cargo_profile_id: first.profile,
    probes,
    probe_names: names.some(Boolean) ? names : null,
    main_probe: Math.min(Number(v.main), probes),
    temp_min_c: first.min,
    temp_max_c: first.max,
    humidity_min_pct: first.hMin,
    humidity_max_pct: first.hMax,
    sensor_model: (sources.length ? models.join(', ') : v.model.trim()) || null,
    sensor_id: ids[0] || null,
    calibrated_on: v.calibratedOn || null,
    calibration_due: v.calibrationDue || null,
    reading_interval_min: Number(v.interval),
    reefer_model: v.reeferModel.trim() || null,
    reefer_source: v.source as VehicleTempSettingsRow['reefer_source'],
    reefer_input: v.reeferInput.trim() || null,
    reefer_fuel_lph: num(v.fuel.trim())!,
    door_input: v.door.trim() || null,
    updated_at: new Date().toISOString(),
  };
  const probeList = Array.from({ length: probes }, (_, i) => ({ comp: compOf(v, sources, i), sensorId: ids[i] ?? '' }));
  // each probe's range from its compartment (null = compartment 1, the vehicle's range)
  const probeRanges =
    probes > 1 && ncomp > 1
      ? probeList.map(({ comp }) => {
          const k = compartments[comp]!;
          return comp === 0 ? null : { profile: k.profile, min: k.min!, max: k.max! };
        })
      : [];
  return { row, mileageOn: num(v.mOn.trim()), mileageOff: num(v.mOff.trim()), probeRanges, compartments, probes: probeList };
}

/** asset_info.temperature with the saved setup's own parts replaced (the rest kept). */
export const tempInfoSaved = (temp: Record<string, unknown>, s: ReturnType<typeof tempSaveOf>) => ({
  ...temp,
  mileageOn: s.mileageOn,
  mileageOff: s.mileageOff,
  probeRanges: s.probeRanges,
  compartments: s.compartments,
  probes: s.probes,
});

/** "1-Wire · Port 1 · Maxim DS18B20" for a probe's sensor. */
const sourceText = (s: ProbeSource) =>
  [s.kind, st('port', { n: s.port }), [s.make, s.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ');

/** The four sections (Cargo compartments, Probes, Temperature Sensor, Reefer Unit), the same in both places. */
export function TempSetupFields({
  value: v,
  onChange,
  errors: err = {},
  view = false,
  profiles,
  keepProfile,
  sources = [],
  idPrefix = 'ts',
  wrap,
}: {
  value: TempDraft;
  onChange: (next: TempDraft, changed: string) => void;
  errors?: TempErrors;
  view?: boolean;
  profiles: CargoProfilesRow[];
  /** an inactive profile the vehicle already uses stays pickable */
  keepProfile?: string;
  /** the tracker's temperature sensors (each one a probe) */
  sources?: readonly ProbeSource[];
  idPrefix?: string;
  /** Temperature Setup draws each part as a form section; the vehicle form as a sub-block */
  wrap?: (title: string, icon: string, body: ReactNode) => ReactNode;
}) {
  const set = (k: Scalar) => (val: string) => onChange({ ...v, [k]: val }, k);
  const probes = probeCount(v, sources);
  const ncomp = compCount(v, sources);
  const activeProfiles = profiles.filter((p) => p.active !== false || p.id === keepProfile || v.comps.some((c) => c.profile === p.id));
  const profileOptions = [{ value: '', label: st('notSet') }, ...activeProfiles.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))];
  const compName = (c: number) => v.comps[c]?.name.trim() || st('compN', { n: c + 1 });
  const setComp = (c: number, p: Partial<CompDraft>, key: string) =>
    onChange({ ...v, comps: v.comps.map((x, k) => (k === c ? { ...x, ...p } : x)) }, key);
  const setProbe = (i: number, p: Partial<ProbeDraft>, key: string) =>
    onChange({ ...v, probeList: v.probeList.map((x, k) => (k === i ? { ...x, ...p } : x)) }, key);
  const input = (k: Scalar, opts: { type?: string; step?: string; ph?: string; ltr?: boolean } = {}) => (
    <input
      id={`${idPrefix}-${k}`}
      type={opts.type ?? 'text'}
      step={opts.step}
      value={v[k]}
      placeholder={view ? '' : (opts.ph ?? '')}
      onChange={(e) => set(k)(e.target.value)}
      disabled={view}
      dir={opts.ltr ? 'ltr' : undefined}
    />
  );
  const compInput = (c: number, k: keyof CompDraft, ph: string, step: string) => (
    <input
      id={`${idPrefix}-c${c}${k}`}
      type="number"
      step={step}
      dir="ltr"
      value={v.comps[c]![k]}
      placeholder={view ? '' : ph}
      onChange={(e) => setComp(c, { [k]: e.target.value }, `c${c}${k}`)}
      disabled={view}
    />
  );
  const part = wrap ?? ((title: string, icon: string, body: ReactNode) => (
    <FormSection title={title} icon={icon} cols={2}>
      {body}
    </FormSection>
  ));
  return (
    <>
      {part(
        st('section.cargo'),
        'Thermometer',
        <>
          <Fx label={st('field.compartments')} hint={view ? undefined : st('hint.compartments')}>
            <Select
              value={String(ncomp)}
              onChange={(n) => onChange({ ...v, ncomp: n }, 'ncomp')}
              options={Array.from({ length: probes }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))}
              disabled={view}
            />
          </Fx>
          {Array.from({ length: ncomp }, (_, c) => {
            const k = v.comps[c]!;
            return (
              <div key={c} className="ts-comp">
                {ncomp > 1 && <div className="ts-comp__title">{compName(c)}</div>}
                {ncomp > 1 && (
                  <Fx label={st('field.compName')} style={{ gridColumn: 'span 2' }}>
                    <input
                      value={k.name}
                      placeholder={view ? '' : st('ph.comp')}
                      onChange={(e) => setComp(c, { name: e.target.value }, `c${c}name`)}
                      disabled={view}
                    />
                  </Fx>
                )}
                <Fx label={st('field.profile')} error={err[`c${c}profile`]} style={{ gridColumn: 'span 2' }}>
                  <Select
                    value={k.profile}
                    onChange={(id) => {
                      // the chosen profile's range (and humidity) fills the compartment; it stays editable
                      const p = profiles.find((x) => x.id === id);
                      setComp(
                        c,
                        p
                          ? { profile: id, min: str(p.min_temp_c), max: str(p.max_temp_c), hMin: str(p.humidity_min_pct), hMax: str(p.humidity_max_pct) }
                          : { profile: id },
                        `c${c}all`,
                      );
                    }}
                    options={profileOptions}
                    disabled={view}
                  />
                </Fx>
                <Fx label={st('field.ownMin')} required error={err[`c${c}min`]}>
                  {compInput(c, 'min', st('ph.temp'), '0.1')}
                </Fx>
                <Fx label={st('field.ownMax')} required error={err[`c${c}max`]}>
                  {compInput(c, 'max', st('ph.temp'), '0.1')}
                </Fx>
                {compHasHumidity(v, sources, c) && (
                  <>
                    <Fx label={st('field.hMin')} error={err[`c${c}hMin`]}>
                      {compInput(c, 'hMin', st('ph.optional'), '1')}
                    </Fx>
                    <Fx label={st('field.hMax')} error={err[`c${c}hMax`]}>
                      {compInput(c, 'hMax', st('ph.optional'), '1')}
                    </Fx>
                  </>
                )}
              </div>
            );
          })}
        </>,
      )}
      {part(
        st('section.probes'),
        'CircleDot',
        <>
          {sources.length ? (
            <Fx label={st('field.probes')} hint={view ? undefined : st('hint.probesFromSensors')}>
              <input value={String(probes)} disabled />
            </Fx>
          ) : (
            <Fx label={st('field.probes')}>
              <Select value={String(probes)} onChange={set('probes')} options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))} disabled={view} />
            </Fx>
          )}
          <Fx label={st('field.mainProbe')}>
            <Select
              value={String(Math.min(Number(v.main), probes))}
              onChange={set('main')}
              options={Array.from({ length: probes }, (_, i) => ({ value: String(i + 1), label: v.probeList[i]?.name.trim() || st('probeN', { n: i + 1 }) }))}
              disabled={view}
            />
          </Fx>
          {Array.from({ length: probes }, (_, i) => {
            const p = v.probeList[i]!;
            const src = sources[i];
            return (
              <div key={i} className={`ts-probe${ncomp > 1 ? '' : ' ts-probe--one'}`}>
                <div className="ts-probe__head">
                  <b>{st('probeN', { n: i + 1 })}</b>
                  {src && (
                    <>
                      <span className="ts-probe__src" dir="auto">
                        {sourceText(src)}
                      </span>
                      <span className={`ts-tag${src.humidity ? ' ts-tag--hum' : ''}`}>{st(src.humidity ? 'tag.humidity' : 'tag.tempOnly')}</span>
                    </>
                  )}
                </div>
                <Fx label={st('field.probePlace')}>
                  <input
                    value={p.name}
                    placeholder={view ? '' : st('ph.probe')}
                    onChange={(e) => setProbe(i, { name: e.target.value }, `p${i}name`)}
                    disabled={view}
                  />
                </Fx>
                {ncomp > 1 && (
                  <Fx label={st('field.compartment')}>
                    <Select
                      value={String(compOf(v, sources, i))}
                      onChange={(c) => setProbe(i, { comp: c }, `p${i}comp`)}
                      options={Array.from({ length: ncomp }, (_, c) => ({ value: String(c), label: compName(c) }))}
                      disabled={view}
                    />
                  </Fx>
                )}
                <Fx label={st('field.sensorId')}>
                  <input
                    value={p.sensorId}
                    dir="ltr"
                    placeholder={view ? '' : st('ph.optional')}
                    onChange={(e) => setProbe(i, { sensorId: e.target.value }, `p${i}sensorId`)}
                    disabled={view}
                  />
                </Fx>
              </div>
            );
          })}
        </>,
      )}
      {part(
        st('section.sensor'),
        'Satellite',
        <>
          {!sources.length && <Fx label={st('field.model')}>{input('model', { ph: st('ph.optional') })}</Fx>}
          <Fx label={st('field.calibratedOn')}>{input('calibratedOn', { type: 'date' })}</Fx>
          <Fx label={st('field.calibrationDue')} error={err.calibrationDue}>
            {input('calibrationDue', { type: 'date' })}
          </Fx>
          <Fx label={st('field.interval')}>
            <Select value={v.interval} onChange={set('interval')} options={INTERVALS.map((n) => ({ value: String(n), label: st('interval', { n }) }))} disabled={view} />
          </Fx>
        </>,
      )}
      {part(
        st('section.reefer'),
        'Snowflake',
        <>
          <Fx label={st('field.reeferModel')}>{input('reeferModel', { ph: st('ph.optional') })}</Fx>
          <Fx label={st('field.reeferSource')}>
            <Select value={v.source} onChange={set('source')} options={SOURCES.map((x) => ({ value: x, label: st(`source.${x}`) }))} disabled={view} />
          </Fx>
          <Fx label={st('field.reeferInput')}>{input('reeferInput', { ph: st('ph.input') })}</Fx>
          <Fx label={st('field.door')} hint={view ? undefined : st('hint.door')}>
            {input('door', { ph: st('ph.input') })}
          </Fx>
          <Fx label={st('field.mOn')} error={err.mOn} hint={view ? undefined : st('hint.mileage')}>
            {input('mOn', { type: 'number', step: '0.1', ph: st('ph.optional'), ltr: true })}
          </Fx>
          <Fx label={st('field.mOff')} error={err.mOff}>
            {input('mOff', { type: 'number', step: '0.1', ph: st('ph.optional'), ltr: true })}
          </Fx>
          <Fx label={st('field.fuel')} required error={err.fuel} hint={view ? undefined : st('hint.fuel')}>
            {input('fuel', { type: 'number', step: '0.1', ltr: true })}
          </Fx>
        </>,
      )}
    </>
  );
}

/** Which errors to clear after a change: a profile change re-fills its compartment, the number of
    compartments or a probe's compartment can move "no probe" errors, anything else clears its own key. */
export function clearTempErrors(e: TempErrors, changed: string): TempErrors {
  const m = /^c(\d)all$/.exec(changed);
  if (m) return Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith(`c${m[1]}`)));
  if (changed === 'ncomp' || changed === 'probes' || /^p\dcomp$/.test(changed))
    return Object.fromEntries(Object.entries(e).filter(([k]) => !/^c\dprofile$/.test(k)));
  return { ...e, [changed]: undefined };
}

/**
 * Manage › Vehicle › Tracking: under the sensors, when one of them is a temperature sensor, the whole
 * Temperature Setup as Tracking's own sub-sections (29 Dec 2026). The value is the form's `tempSetup`;
 * saveVehicle checks it with tempDraftErrors and saves it with the vehicle. Each temperature sensor
 * row is a probe (30 Dec 2026, P-0154). Not in Multi-Edit (each vehicle has its own probes, sensors and
 * reefer), like the Fuel data configuration.
 */
export function VehicleTempSetup({
  values,
  set,
  multi,
  errors,
  profiles,
}: {
  values: Record<string, unknown>;
  set: (key: string, value: unknown) => void;
  multi: boolean;
  errors?: Record<string, string | null>;
  profiles: CargoProfilesRow[];
}) {
  if (multi) return null;
  const v = (values.tempSetup as TempDraft | undefined) ?? tempDraftOf(undefined, {});
  const sources = tempSourcesOf(Array.isArray(values.sensors) ? (values.sensors as Parameters<typeof tempSourcesOf>[0]) : []);
  const err = Object.fromEntries(
    Object.entries(errors ?? {})
      .filter(([k, m]) => k.startsWith('tempSetup.') && m)
      .map(([k, m]) => [k.slice('tempSetup.'.length), m]),
  ) as TempErrors;
  return (
    <div className="vt-temp">
      <h4 className="vt-temp__title">
        <Icon name="Thermometer" size={14} />
        {st('vehicleTitle')}
      </h4>
      <TempSetupFields
        value={v}
        errors={err}
        profiles={profiles}
        sources={sources}
        idPrefix="vt-temp"
        onChange={(next) => set('tempSetup', next)}
        wrap={(title, icon, body) => (
          <div className="vt-sub">
            <h4>
              <Icon name={icon} size={14} />
              {title}
            </h4>
            <FormCols cols={3}>{body}</FormCols>
          </div>
        )}
      />
    </div>
  );
}
