// Manage › Fuel Configuration (18 Dec 2026, dev/irfan, the developer's request; prompt P-0027 in
// docs/PROTOTYPE_PROMPTS.md). One place to set the fuel settings of one or more vehicles.
//
// No data of its own: each row IS a vehicle, and the form shows exactly the Vehicle form's fuel parts
// (the Fuel section's fields and the Fuel monitoring block with its Fuel data configuration), read
// from and saved to the same vehicle records (`gps.vehicle_details` fuel columns and
// `asset_info.fuelMonitoring`) through the vehicle's own save. So a change here is in Manage › Vehicle ›
// Edit Vehicle at once, and the other way round: there is only one copy of the values.
//
// Saving: one vehicle opened with Edit = that vehicle's fuel settings as shown (an emptied field is
// cleared, as in Edit Vehicle). Add, or several vehicles = the filled fields are applied to every
// picked vehicle; an empty field keeps each vehicle's own value (no vehicle loses a setting it has).
import { Icon } from '../../smart-track/kit';
import { DEFAULT_FILL_CONFIRM_WAIT_MIN } from '../../shared/fuelFill';
import { DEFAULT_THEFT_THRESHOLD_L, THEFT_STABLE_MIN } from '../../shared/fuelTheft';
import { litres2 } from '../../shared/fuel';
import { CONS_LIMIT, DRAIN_MIN_L, DRAIN_WINDOW_MIN } from '../../dash/fuel/model';
import { fuelMarket } from '../../shared/fuelMarket';
import type { ListItem, Lists, ModuleDef, ModuleSource, Row, SectionDef, Values } from '../form/types';
import { str, strList } from '../form/types';
import { choice, t } from '../locales';
import { FuelMonitoring } from './vehicleSections';
import { isFuelRow, type SensorRow } from './deviceCatalogue';

export const FUEL_CONFIG = 'fuelconfig';
/** The Vehicle form's Fuel section fields saved from here (Type of fuel is always Diesel). */
const FUEL_FIELDS = ['fuelCapacity', 'mileage', 'oilTankCapacity', 'costPerLiter'] as const;
/** What the vehicle save checks and writes for a Fuel Configuration save. */
const TOUCHED = ['fuelType', ...FUEL_FIELDS, 'fuelMonitoring'];

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const filled = (v: unknown) =>
  v === true || (Array.isArray(v) ? v.length > 0 : v != null && v !== false && str(v) !== '');
const num = (v: unknown) => (str(v) === '' ? null : Number(v));

/** The fuel part of a vehicle's form values. */
function fuelValues(v: Values): Values {
  return {
    fuelType: 'Diesel',
    ...Object.fromEntries(FUEL_FIELDS.map((k) => [k, v[k] ?? ''])),
    fuelMonitoring: { ...obj(v.fuelMonitoring) },
  };
}
/** The vehicle's fuel sensor: its input unit (the calibration matrix's reading unit), make and model. */
const fuelSensorOf = (v: Values) =>
  (Array.isArray(v.sensors) ? (v.sensors as SensorRow[]) : []).find(isFuelRow);

/** One vehicle picked: the catalogue sensor chosen in its Tracking options (shown read-only). */
function sensorOf(lists: Lists, ids: string[]) {
  const s = ids.length === 1 ? (lists.fuelSensors ?? []).find((o) => o.id === ids[0]) : undefined;
  return s ? { make: s.parent ?? '', model: s.label } : undefined;
}

/** The module: the Vehicle form's Fuel section plus its Fuel monitoring block, and a Vehicles pick. */
export function fuelConfigModule(vehicle: ModuleDef): ModuleDef {
  const fuelSection = vehicle.sections.find((s) => s.id === 'fuel');
  const sections: SectionDef[] = [
    {
      id: 'vehicles',
      title: t('fcfg.vehicles'),
      icon: 'Truck',
      // Multi-Edit picks the vehicles with the grid's tick boxes (18 Dec 2026, the developer's request).
      noMulti: true,
      // One column wide, like the Fuel section's fields (the developer's screenshot, 18 Dec 2026).
      cols: 3,
      fields: [
        {
          key: 'vehicles',
          label: t('fcfg.vehicles'),
          type: 'multiselect',
          list: 'vehicles',
          // Grouped by fleet group as the Alerts / Tracking vehicle tree (prompt P-0030).
          grouped: true,
          required: true,
          placeholder: t('fcfg.pickVehicles'),
        },
      ],
      // The picked vehicles, each as a chip with × (the Geo Association chips).
      render: ({ values, set, lists }) => {
        const ids = strList(values.vehicles);
        if (!ids.length) return null;
        const label = (id: string) => (lists.vehicles ?? []).find((o) => o.id === id)?.label ?? id;
        return (
          <div className="vm-chips fcfg-chips" aria-label={t('fcfg.selected', { n: ids.length })}>
            {ids.map((id) => (
              <span key={id} className="vm-chip">
                {label(id)}
                <button
                  type="button"
                  aria-label={t('fcfg.remove', { name: label(id) })}
                  onClick={() =>
                    set(
                      'vehicles',
                      ids.filter((x) => x !== id),
                    )
                  }
                >
                  <Icon name="X" size={12} />
                </button>
              </span>
            ))}
          </div>
        );
      },
    },
    ...(fuelSection ? [{ ...fuelSection, noMulti: false }] : []),
    {
      id: 'fuelmon',
      title: t('veh.fuel.title'),
      icon: 'Fuel',
      cols: 1,
      render: ({ values, set, lists }) => (
        <FuelMonitoring
          value={obj(values.fuelMonitoring)}
          unit={
            (lists.fuelUnits ?? []).find((o) => o.id === strList(values.vehicles)[0])?.label ?? ''
          }
          sensor={sensorOf(lists, strList(values.vehicles))}
          capacity={num(values.fuelCapacity)}
          target={num(values.mileage)}
          tankShapes={(lists.tankShapes ?? []).map((x) => x.label)}
          onChange={(f) => set('fuelMonitoring', f)}
        />
      ),
    },
  ];
  return {
    id: FUEL_CONFIG,
    label: t('fcfg.label'),
    noun: t('fcfg.noun'),
    plural: t('fcfg.plural'),
    icon: 'Fuel',
    addLabel: t('fcfg.add'),
    formSubtitle: t('fcfg.subtitle'),
    submitLabel: t('fcfg.save'),
    search: t('fcfg.search'),
    name: (v) => str(v.plateNo) || undefined,
    columns: [
      { key: 'plateNo', label: t('defs.f.plateNumber'), width: 160, strong: true },
      { key: 'fuelType', label: t('defs.f.typeOfFuel'), width: 130 },
      { key: 'fuelCapacity', label: t('defs.f.fuelTankCapacityLitre'), width: 190 },
      { key: 'mileage', label: t('defs.f.mileageKmL'), width: 150 },
      { key: 'oilTankCapacity', label: t('defs.f.oilCapacityLitre'), width: 170 },
      {
        key: 'costPerLiter',
        label: t('defs.f.fuelPrice', { cur: fuelMarket().currency }),
        width: 160,
      },
      { key: 'tankShape', label: t('veh.fuel.tankShape'), width: 180 },
      { key: 'sensorType', label: t('veh.fuel.sensorType'), width: 160 },
      { key: 'sensorId', label: t('veh.fuel.sensorId'), width: 140 },
      { key: 'calibration', label: t('veh.fuel.calibration'), width: 200 },
      { key: 'fillConfirmWait', label: t('veh.fdet.fillConfirmWait'), width: 170 },
      { key: 'theftThreshold', label: t('veh.fdet.theftThreshold'), width: 210 },
      { key: 'theftSettleTime', label: t('veh.fdet.theftSettleTime'), width: 180 },
      { key: 'drainMinLevel', label: t('veh.fdet.drainMinLevel'), width: 190 },
      { key: 'drainDetectWindow', label: t('veh.fdet.drainDetectWindow'), width: 180 },
      { key: 'consumptionLimit', label: t('veh.fdet.consumptionLimit'), width: 200 },
    ],
    sections,
    noDelete: true,
    // Multi-Edit like the Vehicle module (18 Dec 2026, the developer's request): tick rows in the grid,
    // change some fields, Save = only those fields on every ticked vehicle. Fuel monitoring is merged
    // field by field: only the values typed are applied, each vehicle keeps its other ones.
    multiEdit: true,
    mergeMulti: (current, patch) => {
      if (!('fuelMonitoring' in patch)) return patch;
      const fm = { ...obj(current.fuelMonitoring) };
      for (const [k, x] of Object.entries(obj(patch.fuelMonitoring))) if (filled(x)) fm[k] = x;
      return { ...patch, fuelMonitoring: fm };
    },
    empty: () => ({ vehicles: [], fuelType: 'Diesel', fuelMonitoring: {} }),
  };
}

/**
 * The Manage source with Fuel Configuration added on top. Every other module goes to `base`
 * unchanged; Fuel Configuration reads and saves the vehicles through `base`'s vehicle module.
 */
export function withFuelConfig(base: ModuleSource): ModuleSource {
  const vehicleIds = () => base.rows('vehicle').rows.map((r) => r.id);
  const plateOf = (id: string) => str(base.get('vehicle', id).plateNo) || id;
  const rowOf = (r: Row): Row => {
    const v = base.get('vehicle', r.id);
    const fm = obj(v.fuelMonitoring);
    const or = (x: unknown, def: string | number) => (str(x) === '' ? String(def) : str(x));
    /** Litres in the grid with exactly 2 decimals ("80.00", 28 Dec 2026); the form keeps the saved value. */
    const L2 = (x: unknown) => {
      const s = str(x);
      return s !== '' && Number.isFinite(Number(s)) ? litres2(Number(s)) : s;
    };
    return {
      id: r.id,
      plateNo: v.plateNo,
      fuelType: choice(str(v.fuelType) || 'Diesel'),
      fuelCapacity: L2(v.fuelCapacity),
      mileage: v.mileage,
      oilTankCapacity: v.oilTankCapacity,
      costPerLiter: v.costPerLiter,
      tankShape: str(fm.tankShape),
      sensorType: choice(str(fm.sensorType)),
      sensorId: str(fm.sensorId),
      calibration: choice(str(fm.calibration)),
      // Detection values as used: the vehicle's own, else the default the form shows greyed.
      fillConfirmWait: or(fm.fillConfirmWait, DEFAULT_FILL_CONFIRM_WAIT_MIN),
      theftThreshold: L2(or(fm.theftThreshold, DEFAULT_THEFT_THRESHOLD_L)),
      theftSettleTime: or(fm.theftSettleTime, THEFT_STABLE_MIN),
      drainMinLevel: L2(or(fm.drainMinLevel, DRAIN_MIN_L)),
      drainDetectWindow: or(fm.drainDetectWindow, DRAIN_WINDOW_MIN),
      consumptionLimit: or(fm.consumptionLimit, CONS_LIMIT),
    };
  };
  // Each vehicle as its plate under its fleet group (sub-groups as "Parent › Child"), the tree of the
  // Alerts / Tracking vehicle filters (18 Dec 2026, the developer's screenshot; prompt P-0030).
  const vehicleList = (): ListItem[] => {
    const groups = base.options('vehicle').groups ?? [];
    const byId = new Map(groups.map((g) => [g.id, g]));
    const path = (id: string): string => {
      const names: string[] = [];
      for (let g = byId.get(id), n = 0; g && n < 10; g = g.parent ? byId.get(g.parent) : undefined, n++)
        names.unshift(g.label);
      return names.join(' › ');
    };
    return base.rows('vehicle').rows.map((r) => {
      const v = base.get('vehicle', r.id);
      return { id: r.id, label: str(v.plateNo) || r.id, parent: path(str(v.group)) || undefined };
    });
  };

  const save = async (id: string | null, v: Values) => {
    const ids = strList(v.vehicles).filter((x) => vehicleIds().includes(x));
    if (!ids.length) throw new Error(t('fcfg.noVehicles'));
    // Editing one vehicle and saving it alone: its settings exactly as shown (emptied = cleared).
    const exact = !!id && ids.length === 1 && ids[0] === id;
    const mine = fuelValues(v);
    const mineFm = obj(mine.fuelMonitoring);
    const failed: string[] = [];
    let saved = 0;
    for (const vid of ids) {
      const current = base.get('vehicle', vid);
      let patch: Values;
      if (exact) patch = mine;
      else {
        // Only filled fields are applied; an empty field keeps this vehicle's own value.
        patch = { fuelType: 'Diesel' };
        for (const k of FUEL_FIELDS) if (filled(mine[k])) patch[k] = mine[k];
        const fm = { ...obj(current.fuelMonitoring) };
        for (const [k, x] of Object.entries(mineFm)) if (filled(x)) fm[k] = x;
        patch.fuelMonitoring = fm;
      }
      try {
        await base.save('vehicle', vid, { ...current, ...patch }, { touched: TOUCHED });
        saved++;
      } catch (e) {
        failed.push(`${plateOf(vid)}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    if (failed.length)
      throw new Error(
        `${t('fcfg.partly', { saved, failed: failed.length })} ${failed.slice(0, 5).join(' · ')}`,
      );
    return {
      id: ids[0]!,
      note: ids.length > 1 ? t('fcfg.appliedTo', { n: ids.length }) : undefined,
    };
  };

  return {
    ...base,
    rows: (m) => {
      if (m !== FUEL_CONFIG) return base.rows(m);
      const r = base.rows('vehicle');
      return { ...r, rows: r.rows.map(rowOf) };
    },
    get: (m, id) => {
      if (m !== FUEL_CONFIG) return base.get(m, id);
      const v = base.get('vehicle', id);
      return { vehicles: [id], plateNo: v.plateNo, ...fuelValues(v) };
    },
    options: (m) =>
      m !== FUEL_CONFIG
        ? base.options(m)
        : {
            ...base.options('vehicle'),
            vehicles: vehicleList(),
            // The calibration matrix reads in the first picked vehicle's fuel sensor unit.
            fuelUnits: vehicleIds().map((id) => ({ id, label: fuelSensorOf(base.get('vehicle', id))?.unit ?? '' })),
            fuelSensors: vehicleIds().flatMap((id) => {
              const r = fuelSensorOf(base.get('vehicle', id));
              return r?.sensorId ? [{ id, label: r.model, parent: r.make }] : [];
            }),
          },
    save: (m, id, v, opts) => (m !== FUEL_CONFIG ? base.save(m, id, v, opts) : save(id, v)),
    check: (m, id, v) => {
      if (m !== FUEL_CONFIG) return base.check?.(m, id, v) ?? {};
      // The Vehicle form's Fuel checks: a typed tank capacity, mileage or fuel price is more than 0.
      const out: Record<string, string> = {};
      const above0 = (k: string, label: string) => {
        const x = num(v[k]);
        if (x != null && !(x > 0)) out[k] = t('fcfg.above0', { label });
      };
      above0('fuelCapacity', t('defs.f.fuelTankCapacityLitre'));
      above0('mileage', t('defs.f.mileageKmL'));
      above0('costPerLiter', t('defs.f.fuelPrice', { cur: fuelMarket().currency }));
      return out;
    },
    remove: (m, id) =>
      m !== FUEL_CONFIG ? base.remove(m, id) : Promise.reject(new Error(t('fcfg.noDelete'))),
    addOption: (m, list, value, parent) =>
      base.addOption(m === FUEL_CONFIG ? 'vehicle' : m, list, value, parent),
    editable: (m) => (m === FUEL_CONFIG ? null : (base.editable?.(m) ?? null)),
    canEdit: (m) => base.canEdit(m === FUEL_CONFIG ? 'vehicle' : m),
  };
}
