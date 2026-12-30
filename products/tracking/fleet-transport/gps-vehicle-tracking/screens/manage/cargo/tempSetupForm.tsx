// Temperature Setup form, shared (29 Dec 2026, the developer's request: "when temperature sensor clicks
// there itself all temperature sensor configuration should be get, in separate also it can have, refer
// the fuel monitoring"). The same fields, checks and saved row are used by:
//  - Manage › Vehicle › Temperature Monitoring (shown under "Temperature sensor installed" when Yes,
//    like Tracking › Analog › Fuel Level Sensor shows the Fuel monitoring block), saved with the vehicle;
//  - Manage › Temperature Setup (its own drawer, unchanged for the user).
// Both write gps.vehicle_temp_settings plus the reefer mileage in tracked_asset.asset_info.temperature.
import type { ReactNode } from 'react';
import type { CargoProfilesRow, VehicleTempSettingsRow } from '@iotify/data';
import type { TempInfo } from '../../shared/tempSensor';
import { Icon } from '../../smart-track/kit';
import { FormCols, Fx, FormSection, Select } from '../ui';
import { st } from './setupLocales';

export const SOURCES = ['Digital input', 'CAN bus', 'Assume on'] as const;
export const INTERVALS = [1, 2, 5, 10, 15, 30];
const num = (v: unknown) => (v == null || v === '' ? null : Number(v));
const str = (v: unknown) => (v == null ? '' : String(Number(v)));

export interface TempDraft {
  profile: string;
  ownMin: string;
  ownMax: string;
  hMin: string;
  hMax: string;
  probes: string;
  names: string[];
  /** Per probe (29 Dec 2026, P-0152): profile '' = same as the Cargo range, OWN = typed by hand, else a cargo profile id */
  ranges: ProbeDraft[];
  main: string;
  model: string;
  sensorId: string;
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
export interface ProbeDraft {
  profile: string;
  min: string;
  max: string;
}
export const OWN = '_own';
/** Field errors by key: the TempDraft field, or r<probe index>min / r<probe index>max for a probe's range */
export type TempErrors = Partial<Record<string, string>>;
type Scalar = Exclude<keyof TempDraft, 'names' | 'ranges'>;

/** The form's starting values from the saved setup row and the vehicle's temperature info. */
// 29 Dec 2026 (the developer's request): picking a cargo profile fills the minimum / maximum temperature
// (and humidity) from it; the temperatures are required and the user may change them for the vehicle.
// A saved setup without its own range opens with its profile's values filled in.
export function tempDraftOf(s: VehicleTempSettingsRow | undefined, info: TempInfo, profile?: CargoProfilesRow): TempDraft {
  const own = s?.temp_min_c != null && s?.temp_max_c != null;
  const ownH = s?.humidity_min_pct != null || s?.humidity_max_pct != null;
  return {
    profile: s?.cargo_profile_id ?? '',
    ownMin: str(own ? s?.temp_min_c : profile?.min_temp_c),
    ownMax: str(own ? s?.temp_max_c : profile?.max_temp_c),
    hMin: str(ownH ? s?.humidity_min_pct : profile?.humidity_min_pct),
    hMax: str(ownH ? s?.humidity_max_pct : profile?.humidity_max_pct),
    probes: String(s?.probes ?? 1),
    names: [0, 1, 2, 3].map((i) => s?.probe_names?.[i] ?? ''),
    ranges: [0, 1, 2, 3].map((i) => {
      const r = info.probeRanges?.[i];
      return r ? { profile: r.profile ?? OWN, min: str(r.min), max: str(r.max) } : { profile: '', min: '', max: '' };
    }),
    main: String(s?.main_probe ?? 1),
    model: s?.sensor_model ?? '',
    sensorId: s?.sensor_id ?? '',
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
export function tempDraftErrors(v: TempDraft): TempErrors {
  const oMin = num(v.ownMin.trim());
  const oMax = num(v.ownMax.trim());
  const hMin = num(v.hMin.trim());
  const hMax = num(v.hMax.trim());
  const fuel = num(v.fuel.trim());
  const mOn = num(v.mOn.trim());
  const mOff = num(v.mOff.trim());
  const badM = (x: number | null) => x != null && (Number.isNaN(x) || x <= 0 || x > 100);
  const inT = (x: number | null) => x == null || (x >= -50 && x <= 60);
  const inH = (x: number | null) => x == null || (x >= 0 && x <= 100);
  const all: TempErrors = {
    ownMin: oMin == null ? st('err.required') : !inT(oMin) ? st('err.limits') : undefined,
    ownMax: oMax == null ? st('err.required') : !inT(oMax) ? st('err.limits') : oMin != null && oMax != null && oMax <= oMin ? st('err.order') : undefined,
    hMin: !inH(hMin) ? st('err.hLimits') : undefined,
    hMax: !inH(hMax) ? st('err.hLimits') : hMin != null && hMax != null && hMax <= hMin ? st('err.order') : undefined,
    fuel: fuel == null || Number.isNaN(fuel) || fuel < 0 || fuel > 20 ? st('err.fuel') : undefined,
    calibrationDue: v.calibratedOn && v.calibrationDue && v.calibrationDue < v.calibratedOn ? st('err.dates') : undefined,
    mOn: badM(mOn) ? st('err.mileage') : undefined,
    mOff: badM(mOff) ? st('err.mileage') : mOn != null && mOff != null && mOn >= mOff ? st('err.mOrder') : undefined,
  };
  // each probe with its own range: both limits required, −50 to 60 °C, max above min
  const probes = Number(v.probes);
  if (probes > 1)
    v.ranges.slice(0, probes).forEach((r, i) => {
      if (!r.profile) return;
      const a = num(r.min.trim());
      const b = num(r.max.trim());
      all['r' + i + 'min'] = a == null ? st('err.required') : !inT(a) ? st('err.limits') : undefined;
      all['r' + i + 'max'] = b == null ? st('err.required') : !inT(b) ? st('err.limits') : a != null && b <= a ? st('err.order') : undefined;
    });
  return Object.fromEntries(Object.entries(all).filter(([, m]) => m)) as TempErrors;
}

/** The gps.vehicle_temp_settings row and the reefer mileage to keep in asset_info.temperature. */
export function tempSaveOf(v: TempDraft, assetId: number, companyId: number) {
  const probes = Number(v.probes);
  const names = v.names.slice(0, probes).map((n) => n.trim());
  const row: Partial<VehicleTempSettingsRow> = {
    asset_id: assetId,
    company_id: companyId,
    cargo_profile_id: v.profile || null,
    probes,
    probe_names: names.some(Boolean) ? names : null,
    main_probe: Math.min(Number(v.main), probes),
    temp_min_c: num(v.ownMin.trim()),
    temp_max_c: num(v.ownMax.trim()),
    humidity_min_pct: num(v.hMin.trim()),
    humidity_max_pct: num(v.hMax.trim()),
    sensor_model: v.model.trim() || null,
    sensor_id: v.sensorId.trim() || null,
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
  // per-probe ranges (asset_info.temperature.probeRanges); one probe = the Cargo range only
  const probeRanges =
    probes > 1
      ? v.ranges.slice(0, probes).map((r) =>
          r.profile ? { profile: r.profile === OWN ? null : r.profile, min: num(r.min.trim())!, max: num(r.max.trim())! } : null,
        )
      : [];
  return { row, mileageOn: num(v.mOn.trim()), mileageOff: num(v.mOff.trim()), probeRanges };
}

/** The four sections (Cargo, Probes, Temperature Sensor, Reefer Unit), the same in both places. */
export function TempSetupFields({
  value: v,
  onChange,
  errors: err = {},
  view = false,
  profiles,
  keepProfile,
  idPrefix = 'ts',
  wrap,
}: {
  value: TempDraft;
  onChange: (next: TempDraft, changed: keyof TempDraft) => void;
  errors?: TempErrors;
  view?: boolean;
  profiles: CargoProfilesRow[];
  /** an inactive profile the vehicle already uses stays pickable */
  keepProfile?: string;
  idPrefix?: string;
  /** Temperature Setup draws each part as a form section; the vehicle form as a sub-block */
  wrap?: (title: string, icon: string, body: ReactNode) => ReactNode;
}) {
  const set = (k: Scalar) => (val: string) => onChange({ ...v, [k]: val }, k);
  const probes = Number(v.probes);
  const activeProfiles = profiles.filter((p) => p.active !== false || p.id === keepProfile || p.id === v.profile);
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
          <Fx label={st('field.profile')} style={{ gridColumn: '1 / -1' }}>
            <Select
              value={v.profile}
              onChange={(id) => {
                // the chosen profile's range (and humidity) fills the fields below; they stay editable
                const p = profiles.find((x) => x.id === id);
                onChange(
                  p
                    ? { ...v, profile: id, ownMin: str(p.min_temp_c), ownMax: str(p.max_temp_c), hMin: str(p.humidity_min_pct), hMax: str(p.humidity_max_pct) }
                    : { ...v, profile: id },
                  'profile',
                );
              }}
              options={[{ value: '', label: st('notSet') }, ...activeProfiles.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))]}
              disabled={view}
            />
          </Fx>
          <Fx label={st('field.ownMin')} required error={err.ownMin}>
            {input('ownMin', { type: 'number', step: '0.1', ph: st('ph.temp'), ltr: true })}
          </Fx>
          <Fx label={st('field.ownMax')} required error={err.ownMax}>
            {input('ownMax', { type: 'number', step: '0.1', ph: st('ph.temp'), ltr: true })}
          </Fx>
          <Fx label={st('field.hMin')} error={err.hMin}>
            {input('hMin', { type: 'number', step: '1', ph: st('ph.optional'), ltr: true })}
          </Fx>
          <Fx label={st('field.hMax')} error={err.hMax}>
            {input('hMax', { type: 'number', step: '1', ph: st('ph.optional'), ltr: true })}
          </Fx>
        </>,
      )}
      {part(
        st('section.probes'),
        'CircleDot',
        <>
          <Fx label={st('field.probes')}>
            <Select value={v.probes} onChange={set('probes')} options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))} disabled={view} />
          </Fx>
          <Fx label={st('field.mainProbe')}>
            <Select
              value={String(Math.min(Number(v.main), probes))}
              onChange={set('main')}
              options={Array.from({ length: probes }, (_, i) => ({ value: String(i + 1), label: v.names[i]?.trim() || st('probeN', { n: i + 1 }) }))}
              disabled={view}
            />
          </Fx>
          {probes === 1 ? (
            <Fx label={st('field.probeName', { n: 1 })}>
              <input
                value={v.names[0]}
                placeholder={view ? '' : st('ph.probe')}
                onChange={(e) => onChange({ ...v, names: v.names.map((n, k) => (k === 0 ? e.target.value : n)) }, 'names')}
                disabled={view}
              />
            </Fx>
          ) : (
            // 29 Dec 2026 (P-0152): with 2–4 probes each probe has its own range (multi-compartment
            // reefer): the Cargo range above, a cargo profile (fills min / max, editable) or its own range
            Array.from({ length: probes }, (_, i) => {
              const r = v.ranges[i]!;
              const same = !r.profile;
              const setR = (p: Partial<ProbeDraft>) =>
                onChange({ ...v, ranges: v.ranges.map((x, k) => (k === i ? { ...x, ...p } : x)) }, 'ranges');
              return (
                <div key={i} className="ts-probe">
                  <Fx label={st('field.probeName', { n: i + 1 })}>
                    <input
                      value={v.names[i]}
                      placeholder={view ? '' : st('ph.probe')}
                      onChange={(e) => onChange({ ...v, names: v.names.map((n, k) => (k === i ? e.target.value : n)) }, 'names')}
                      disabled={view}
                    />
                  </Fx>
                  <Fx label={st('field.probeRange')}>
                    <Select
                      value={r.profile}
                      onChange={(id) => {
                        const p = profiles.find((x) => x.id === id);
                        if (p) setR({ profile: id, min: str(p.min_temp_c), max: str(p.max_temp_c) });
                        else if (id === OWN) setR({ profile: OWN, min: r.min || v.ownMin, max: r.max || v.ownMax });
                        else setR({ profile: '', min: '', max: '' });
                      }}
                      options={[
                        { value: '', label: st('range.same') },
                        { value: OWN, label: st('range.own') },
                        ...activeProfiles.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
                      ]}
                      disabled={view}
                    />
                  </Fx>
                  <Fx label={st('field.probeMin')} required={!same} error={err['r' + i + 'min']}>
                    <input type="number" step="0.1" dir="ltr" value={same ? v.ownMin : r.min} disabled={view || same} onChange={(e) => setR({ min: e.target.value })} />
                  </Fx>
                  <Fx label={st('field.probeMax')} required={!same} error={err['r' + i + 'max']}>
                    <input type="number" step="0.1" dir="ltr" value={same ? v.ownMax : r.max} disabled={view || same} onChange={(e) => setR({ max: e.target.value })} />
                  </Fx>
                </div>
              );
            })
          )}
        </>,
      )}
      {part(
        st('section.sensor'),
        'Satellite',
        <>
          <Fx label={st('field.model')}>{input('model', { ph: st('ph.optional') })}</Fx>
          <Fx label={st('field.sensorId')}>{input('sensorId', { ph: st('ph.optional'), ltr: true })}</Fx>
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

/**
 * Manage › Vehicle › Temperature Monitoring: under "Temperature sensor installed", when it is Yes, the
 * whole Temperature Setup as Tracking's own sub-sections (1-Wire, Bluetooth sensor look; 29 Dec 2026). The value is
 * the form's `tempSetup`; saveVehicle checks it with tempDraftErrors and saves it with the vehicle.
 * Not in Multi-Edit (each vehicle has its own probes, sensor and reefer), like the Fuel data configuration.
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
