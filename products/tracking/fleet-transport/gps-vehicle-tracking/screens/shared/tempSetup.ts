// Temperature Monitoring setup from Neon (16 Dec 2026, dev/azeem): the company's cargo profiles
// (gps.cargo_profiles), each vehicle's temperature setup (gps.vehicle_temp_settings) and the company's
// rules (gps.temp_rules), handed to the shared temperature generator (setTempSetup in ./temp.ts) so the
// Dashboard's Temperature tab, Grid View's Temperature Details and the Temperature reports measure
// against them. A vehicle without a setup keeps its demo profile. Readings stay demo (no readings table yet).
import { useEffect } from 'react';
import { useCargoProfiles, useTempRules, useVehicleIo, useVehicleTempSettings, type CargoProfilesRow, type VehicleTempSettingsRow } from '@iotify/data';
import { useFleetAssets } from '../fleet-rows';
import { ioHasTempSensor, tempInfoOf } from './tempSensor';
import { PROFILES, setTempSetup, TEMP_RULE_DEFAULTS, type Profile, type TempSetup } from './temp';

const n = (v: unknown) => (v == null || v === '' ? null : Number(v));

/** The generator's profile for a vehicle: its cargo profile, with the vehicle's own range if it has one. */
export function profileOf(p: CargoProfilesRow | undefined, s: VehicleTempSettingsRow): Profile | undefined {
  const own = n(s.temp_min_c) != null && n(s.temp_max_c) != null;
  if (!p && !own) return undefined;
  const min = own ? n(s.temp_min_c)! : Number(p!.min_temp_c);
  const max = own ? n(s.temp_max_c)! : Number(p!.max_temp_c);
  const set = n(p?.setpoint_c);
  const hMin = n(s.humidity_min_pct) ?? n(p?.humidity_min_pct) ?? 0;
  const hMax = n(s.humidity_max_pct) ?? n(p?.humidity_max_pct) ?? 100;
  return {
    key: p?.id ?? 'own:' + s.asset_id,
    id: p?.code ?? '—',
    name: p?.name ?? 'Own range',
    min,
    max,
    set: set != null && set >= min && set <= max ? set : Math.round(((min + max) / 2) * 10) / 10,
    delay: p?.alarm_delay_min ?? 10,
    cargo: p?.cargo ?? '',
    color: p?.color || '#5B6572',
    hMin,
    hMax,
    hBase: Math.round((hMin + hMax) / 2),
  };
}

/** Reads the company's temperature setup and keeps the shared generator up to date. */
export function useTempSetupSync(companyId: string | null | undefined) {
  const cid = companyId ? Number(companyId) : null;
  const on = { enabled: cid != null };
  const profiles = useCargoProfiles(cid != null ? { company_id: cid } : undefined, on);
  const settings = useVehicleTempSettings(cid != null ? { company_id: cid } : undefined, on);
  const rules = useTempRules(cid != null ? { company_id: cid } : undefined, on);
  // 22 Dec 2026: Manage › Vehicle "Temperature sensor installed" and the reefer mileage (asset_info.temperature)
  const assets = useFleetAssets(companyId);
  const io = useVehicleIo();
  useEffect(() => {
    if (!profiles.data || !settings.data || !rules.data || !assets.data || !io.data) return;
    const byId = new Map(profiles.data.map((p) => [p.id, p]));
    const setups = new Map<string, TempSetup>();
    for (const s of settings.data) {
      setups.set(String(s.asset_id), {
        profile: profileOf(s.cargo_profile_id ? byId.get(s.cargo_profile_id) : undefined, s),
        humMin: n(s.humidity_min_pct),
        humMax: n(s.humidity_max_pct),
        probes: s.probes ?? 1,
        sensorModel: s.sensor_model,
        sensorId: s.sensor_id,
        calibrationDue: s.calibration_due?.slice(0, 10) ?? null,
        reefer: s.reefer_model,
        fuelLph: n(s.reefer_fuel_lph),
        probeNames: (s.probe_names ?? []).map((x) => x ?? ''),
        mainProbe: s.main_probe ?? 1,
      });
    }
    for (const a of assets.data) {
      const info = tempInfoOf(a.attributes);
      // answered → that answer; not answered yet → Yes with a setup row or a temperature input, else the demo decides
      const sensor = info.sensor
        ? info.sensor === 'Yes'
        : setups.has(a.id) || ioHasTempSensor(io.data.filter((r) => String(r.asset_id) === a.id))
          ? true
          : undefined;
      if (sensor === undefined && info.mileageOn == null && info.mileageOff == null) continue;
      // 29 Dec 2026 (P-0031): each probe's own range (asset_info.temperature.probeRanges) as a generator profile
      const base = setups.get(a.id)?.profile;
      const probeRanges = (info.probeRanges ?? []).map((r) => {
        if (!r) return null;
        const cp = r.profile ? byId.get(r.profile) : undefined;
        const set = n(cp?.setpoint_c);
        return {
          ...(base ?? PROFILES.chilled),
          key: cp?.id ?? 'probe-own',
          id: cp?.code ?? '—',
          name: cp?.name ?? 'Own range',
          cargo: cp?.cargo ?? '',
          color: cp?.color || base?.color || '#5B6572',
          min: r.min,
          max: r.max,
          set: set != null && set >= r.min && set <= r.max ? set : Math.round(((r.min + r.max) / 2) * 10) / 10,
        } satisfies Profile;
      });
      setups.set(a.id, { ...(setups.get(a.id) ?? {}), sensor, mileageOn: info.mileageOn, mileageOff: info.mileageOff, probeRanges });
    }
    const r = rules.data[0];
    setTempSetup(setups, {
      caution: n(r?.caution_margin_c) ?? TEMP_RULE_DEFAULTS.caution,
      dewGap: n(r?.dew_gap_c) ?? TEMP_RULE_DEFAULTS.dewGap,
      dewMin: n(r?.dew_min_minutes) ?? TEMP_RULE_DEFAULTS.dewMin,
      target: n(r?.in_range_target_pct) ?? TEMP_RULE_DEFAULTS.target,
      offlineAfter: n(r?.offline_after_min) ?? TEMP_RULE_DEFAULTS.offlineAfter,
    });
  }, [profiles.data, settings.data, rules.data, assets.data, io.data]);
}
