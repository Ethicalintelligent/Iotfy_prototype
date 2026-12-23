// Manage › Temperature Setup (Temperature Monitoring, 15 Dec 2026, dev/azeem, the developer's request:
// "complete fully whatever needed"). One row per vehicle: its cargo profile (gps.cargo_profiles), probes,
// own range / humidity, sensor and calibration, reefer unit and reefer fuel use, saved in
// gps.vehicle_temp_settings; the toolbar's "Temperature rules" edits the company's rules (gps.temp_rules).
// Migration db/migrations/core/047_vehicle_temp_settings.sql. Built from Manage's own grid / drawer.
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  useCargoProfiles,
  useDeleteRecord,
  useSaveBatch,
  useSaveRecord,
  useTempRules,
  useVehicleDetails,
  useVehicleIo,
  useVehicleTempSettings,
  type CargoProfilesRow,
  type TempRulesRow,
  type VehicleTempSettingsRow,
} from '@iotify/data';
import { fmtNum } from '@iotify/ui';
import { useFleetAssets } from '../../fleet-rows';
import { Icon } from '../../smart-track/kit';
import { fmtIsoDate } from '../../shared/time';
import { hasTempSensorAnswer, ioHasTempSensor, tempInfoOf, type TempInfo } from '../../shared/tempSensor';
import { DataGrid, type GridColumn, type GridLayout } from '../grid/DataGrid';
import { Banner, Confirm, Drawer, Fx, FormSection, Select, useToast } from '../ui';
import { ct } from './locales';
import { st } from './setupLocales';

export const TEMP_RULE_DEFAULTS = { caution_margin_c: 5, dew_gap_c: 2, dew_min_minutes: 30, in_range_target_pct: 80, offline_after_min: 30 };
const SOURCES = ['Digital input', 'CAN bus', 'Assume on'] as const;
const INTERVALS = [1, 2, 5, 10, 15, 30];
const num = (v: unknown) => (v == null || v === '' ? null : Number(v));
const t1 = (v: number) => fmtNum(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const todayIso = () => new Date().toISOString().slice(0, 10);

interface Row {
  id: string;
  plate: string;
  name: string;
  s: VehicleTempSettingsRow | undefined;
  profile: CargoProfilesRow | undefined;
  /** core.tracked_asset.asset_info (kept whole when the reefer mileage is saved into it) */
  attrs: unknown;
  info: TempInfo;
}
const ownRange = (s?: VehicleTempSettingsRow) => s?.temp_min_c != null && s?.temp_max_c != null;
function rangeOf(r: Row): string {
  if (ownRange(r.s)) return ct('rangeText', { a: t1(Number(r.s!.temp_min_c)), b: t1(Number(r.s!.temp_max_c)) });
  if (r.profile) return ct('rangeText', { a: t1(Number(r.profile.min_temp_c)), b: t1(Number(r.profile.max_temp_c)) });
  return '—';
}

export function TempSetupModule({
  companyId,
  readOnly,
  picker,
  layout,
  onLayout,
}: {
  companyId: string;
  readOnly: boolean;
  picker: ReactNode;
  layout: GridLayout;
  onLayout: (l: GridLayout) => void;
}) {
  const cid = Number(companyId);
  const assets = useFleetAssets(companyId);
  // vehicles only (assets with Manage › Vehicle details), as the Vehicle module lists them
  const details = useVehicleDetails();
  const io = useVehicleIo();
  const settingsQ = useVehicleTempSettings({ company_id: cid });
  const profilesQ = useCargoProfiles({ company_id: cid });
  const rulesQ = useTempRules({ company_id: cid });
  const del = useDeleteRecord();
  const toast = useToast(2500);
  const [open, setOpen] = useState<{ mode: 'edit' | 'view'; id: string } | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [removing, setRemoving] = useState<Row | null>(null);

  const rows = useMemo<Row[]>(() => {
    const byAsset = new Map((settingsQ.data ?? []).map((s) => [String(s.asset_id), s]));
    const byProfile = new Map((profilesQ.data ?? []).map((p) => [p.id, p]));
    const vehicles = new Set((details.data ?? []).map((d) => String(d.asset_id)));
    const ioRows = io.data ?? [];
    // 22 Dec 2026: only the vehicles whose form says "Temperature sensor installed: Yes" (vehicles saved
    // before the question: those with a setup row or a temperature input on the tracker)
    return (assets.data ?? [])
      .filter((a) => vehicles.has(a.id))
      .filter((a) => hasTempSensorAnswer(a.attributes, () => byAsset.has(a.id) || ioHasTempSensor(ioRows.filter((r) => String(r.asset_id) === a.id))))
      .map((a) => {
        const s = byAsset.get(a.id);
        return {
          id: a.id,
          plate: a.plate_serial ?? a.name,
          name: a.name,
          s,
          profile: s?.cargo_profile_id ? byProfile.get(s.cargo_profile_id) : undefined,
          attrs: a.attributes,
          info: tempInfoOf(a.attributes),
        };
      })
      .sort((x, y) => x.plate.localeCompare(y.plate));
  }, [assets.data, details.data, io.data, settingsQ.data, profilesQ.data]);

  const columns = useMemo<GridColumn<Row>[]>(
    () => [
      { key: 'plate', label: st('col.plate'), width: 120, strong: true, value: (r) => r.plate },
      { key: 'name', label: st('col.name'), width: 150, value: (r) => r.name },
      {
        key: 'profile',
        label: st('col.profile'),
        width: 150,
        value: (r) => r.profile?.name ?? st('notSet'),
        render: (r) =>
          r.profile ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <span style={{ width: 9, height: 9, borderRadius: '50%', background: r.profile.color || '#5B6572' }} />
              {r.profile.name}
            </span>
          ) : (
            <span style={{ color: '#94A0AF' }}>{st('notSet')}</span>
          ),
      },
      {
        key: 'range',
        label: st('col.range'),
        width: 190,
        value: (r) => rangeOf(r),
        render: (r) => (
          <span dir="auto">
            <b>{rangeOf(r)}</b>
            {ownRange(r.s) && <span style={{ marginInlineStart: 6, fontSize: 11, color: '#7C4DFF', fontWeight: 600 }}>{st('own')}</span>}
          </span>
        ),
      },
      { key: 'probes', label: st('col.probes'), width: 90, value: (r) => (r.s ? String(r.s.probes ?? 1) : '—') },
      {
        key: 'sensor',
        label: st('col.sensor'),
        width: 170,
        value: (r) => [r.s?.sensor_model, r.s?.sensor_id].filter(Boolean).join(' · ') || '—',
      },
      {
        key: 'calibration',
        label: st('col.calibration'),
        width: 150,
        value: (r) => (r.s?.calibration_due ? fmtIsoDate(r.s.calibration_due) : '—'),
        sortValue: (r) => r.s?.calibration_due ?? '',
        render: (r) =>
          r.s?.calibration_due ? (
            <span style={{ color: r.s.calibration_due < todayIso() ? '#E5191C' : undefined, fontWeight: r.s.calibration_due < todayIso() ? 700 : 400 }}>
              {fmtIsoDate(r.s.calibration_due)}
              {r.s.calibration_due < todayIso() ? ` · ${st('overdue')}` : ''}
            </span>
          ) : (
            '—'
          ),
      },
      { key: 'reefer', label: st('col.reefer'), width: 160, value: (r) => r.s?.reefer_model || '—' },
      {
        key: 'fuel',
        label: st('col.fuel'),
        width: 130,
        value: (r) => (r.s ? st('lph', { v: fmtNum(Number(r.s.reefer_fuel_lph ?? 2)) }) : '—'),
        sortValue: (r) => Number(r.s?.reefer_fuel_lph ?? 0),
      },
      {
        key: 'mileage',
        label: st('col.mileage'),
        width: 170,
        value: (r) => (r.info.mileageOn && r.info.mileageOff ? st('kmpl', { a: fmtNum(r.info.mileageOn), b: fmtNum(r.info.mileageOff) }) : '—'),
      },
    ],
    [],
  );

  const rules: TempRulesRow = { company_id: cid, ...TEMP_RULE_DEFAULTS, ...(rulesQ.data?.[0] ?? {}) };
  const loading = assets.isLoading || details.isLoading || io.isLoading || settingsQ.isLoading || profilesQ.isLoading;
  const error = assets.error || settingsQ.error || profilesQ.error;

  return (
    <>
      <DataGrid
        picker={picker}
        rows={rows}
        rowKey={(r) => r.id}
        rowLabel={(r) => `${r.plate} · ${r.name}`}
        columns={columns}
        plural={st('plural')}
        searchPlaceholder={st('search')}
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#748093' }}>
            <Icon name="Thermometer" size={14} />
            {st('note')}
          </span>
        }
        actions={
          <button type="button" className="td-btn td-btn--ghost" onClick={() => setRulesOpen(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Icon name="SlidersHorizontal" size={14} />
            {st('rulesBtn')}
          </button>
        }
        onView={(r) => setOpen({ mode: 'view', id: r.id })}
        viewTitle={st('viewTitle')}
        onEdit={readOnly ? undefined : (r) => setOpen({ mode: 'edit', id: r.id })}
        onDelete={readOnly ? undefined : (r) => setRemoving(r)}
        deleteBlocked={(r) => (r.s ? null : st('notSet'))}
        loading={loading}
        error={error}
        onRetry={() => {
          void assets.refetch();
          void settingsQ.refetch();
          void profilesQ.refetch();
        }}
        emptyText={st('empty')}
        layout={layout}
        onLayout={onLayout}
      />
      {open && (
        <SetupDrawer
          key={`${open.mode}-${open.id}`}
          mode={open.mode}
          row={rows.find((r) => r.id === open.id)!}
          profiles={profilesQ.data ?? []}
          companyId={cid}
          readOnly={readOnly}
          onClose={() => setOpen(null)}
          onEdit={() => setOpen({ mode: 'edit', id: open.id })}
          onSaved={(msg) => {
            setOpen(null);
            toast.show(msg);
          }}
        />
      )}
      {rulesOpen && (
        <RulesDrawer
          rules={rules}
          readOnly={readOnly}
          onClose={() => setRulesOpen(false)}
          onSaved={() => {
            setRulesOpen(false);
            toast.show(st('rules.saved'));
          }}
        />
      )}
      {removing && (
        <Confirm
          title={st('confirmTitle')}
          busy={del.isPending}
          error={del.error ? del.error.message : null}
          message={st('confirmMessage', { plate: removing.plate })}
          onCancel={() => {
            setRemoving(null);
            del.reset();
          }}
          onConfirm={() =>
            del.mutate(
              'vehicle_temp_settings',
              { asset_id: Number(removing.id) },
              {
                onSuccess: () => {
                  toast.show(st('removed', { plate: removing.plate }));
                  setRemoving(null);
                },
              },
            )
          }
        />
      )}
      {toast.node}
    </>
  );
}

interface Draft {
  profile: string;
  ownMin: string;
  ownMax: string;
  hMin: string;
  hMax: string;
  probes: string;
  names: string[];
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
type Errors = Partial<Record<'ownMin' | 'ownMax' | 'hMin' | 'hMax' | 'fuel' | 'calibrationDue' | 'mOn' | 'mOff', string>>;
const str = (v: unknown) => (v == null ? '' : String(Number(v)));

function SetupDrawer({
  mode,
  row,
  profiles,
  companyId,
  readOnly,
  onClose,
  onEdit,
  onSaved,
}: {
  mode: 'edit' | 'view';
  row: Row;
  profiles: CargoProfilesRow[];
  companyId: number;
  readOnly: boolean;
  onClose: () => void;
  onEdit: () => void;
  onSaved: (msg: string) => void;
}) {
  const save = useSaveBatch();
  const view = mode === 'view';
  const s = row.s;
  const start: Draft = {
    profile: s?.cargo_profile_id ?? '',
    ownMin: str(s?.temp_min_c),
    ownMax: str(s?.temp_max_c),
    hMin: str(s?.humidity_min_pct),
    hMax: str(s?.humidity_max_pct),
    probes: String(s?.probes ?? 1),
    names: [0, 1, 2, 3].map((i) => s?.probe_names?.[i] ?? ''),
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
    mOn: row.info.mileageOn != null ? String(row.info.mileageOn) : '',
    mOff: row.info.mileageOff != null ? String(row.info.mileageOff) : '',
  };
  const [v, setV] = useState<Draft>(start);
  const [err, setErr] = useState<Errors>({});
  const set = (k: Exclude<keyof Draft, 'names'>) => (val: string) => {
    setV((d) => ({ ...d, [k]: val }));
    setErr((e) => ({ ...e, [k]: undefined }));
    save.reset();
  };
  const probes = Number(v.probes);
  const activeProfiles = profiles.filter((p) => p.active !== false || p.id === start.profile);
  const chosen = profiles.find((p) => p.id === v.profile);

  const submit = (e: FormEvent) => {
    e.preventDefault();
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
    const next: Errors = {
      ownMin: (oMin == null) !== (oMax == null) ? st('err.pair') : !inT(oMin) ? st('err.limits') : undefined,
      ownMax: !inT(oMax) ? st('err.limits') : oMin != null && oMax != null && oMax <= oMin ? st('err.order') : undefined,
      hMin: !inH(hMin) ? st('err.hLimits') : undefined,
      hMax: !inH(hMax) ? st('err.hLimits') : hMin != null && hMax != null && hMax <= hMin ? st('err.order') : undefined,
      fuel: fuel == null || Number.isNaN(fuel) || fuel < 0 || fuel > 20 ? st('err.fuel') : undefined,
      calibrationDue: v.calibratedOn && v.calibrationDue && v.calibrationDue < v.calibratedOn ? st('err.dates') : undefined,
      mOn: badM(mOn) ? st('err.mileage') : undefined,
      mOff: badM(mOff) ? st('err.mileage') : mOn != null && mOff != null && mOn >= mOff ? st('err.mOrder') : undefined,
    };
    setErr(next);
    if (Object.values(next).some(Boolean)) return;
    const names = v.names.slice(0, probes).map((n) => n.trim());
    const saved: Partial<VehicleTempSettingsRow> = {
      asset_id: Number(row.id),
      company_id: companyId,
      cargo_profile_id: v.profile || null,
      probes,
      probe_names: names.some(Boolean) ? names : null,
      main_probe: Math.min(Number(v.main), probes),
      temp_min_c: oMin,
      temp_max_c: oMax,
      humidity_min_pct: hMin,
      humidity_max_pct: hMax,
      sensor_model: v.model.trim() || null,
      sensor_id: v.sensorId.trim() || null,
      calibrated_on: v.calibratedOn || null,
      calibration_due: v.calibrationDue || null,
      reading_interval_min: Number(v.interval),
      reefer_model: v.reeferModel.trim() || null,
      reefer_source: v.source as VehicleTempSettingsRow['reefer_source'],
      reefer_input: v.reeferInput.trim() || null,
      reefer_fuel_lph: fuel!,
      door_input: v.door.trim() || null,
      updated_at: new Date().toISOString(),
    };
    // The reefer mileage is kept in the vehicle's own settings (asset_info.temperature), with the rest of it unchanged.
    const attrs = row.attrs && typeof row.attrs === 'object' ? (row.attrs as Record<string, unknown>) : {};
    const temp = attrs.temperature && typeof attrs.temperature === 'object' ? (attrs.temperature as Record<string, unknown>) : {};
    const assetInfo = { ...attrs, temperature: { ...temp, sensor: 'Yes', mileageOn: mOn, mileageOff: mOff } };
    save.mutate(
      {
        upserts: [{ table: 'vehicle_temp_settings', rows: [saved as Record<string, unknown>] }],
        updates: [{ table: 'tracked_asset', rows: [{ id: Number(row.id), asset_info: assetInfo }] }],
      },
      { onSuccess: () => onSaved(st('saved', { plate: row.plate })) },
    );
  };

  const input = (k: Exclude<keyof Draft, 'names'>, opts: { type?: string; step?: string; ph?: string; ltr?: boolean } = {}) => (
    <input
      type={opts.type ?? 'text'}
      step={opts.step}
      value={v[k]}
      placeholder={view ? '' : (opts.ph ?? '')}
      onChange={(e) => set(k)(e.target.value)}
      disabled={view}
      dir={opts.ltr ? 'ltr' : undefined}
    />
  );
  const profileHint = chosen
    ? `${ct('rangeText', { a: t1(Number(chosen.min_temp_c)), b: t1(Number(chosen.max_temp_c)) })}${chosen.cargo ? ' · ' + chosen.cargo : ''}`
    : undefined;

  return (
    <Drawer
      title={st(`title.${mode}`)}
      subtitle={`${row.plate} · ${row.name}`}
      icon={view ? 'Eye' : 'Thermometer'}
      onClose={onClose}
      outsideClose
      isDirty={() => !view && JSON.stringify(v) !== JSON.stringify(start)}
      onReset={() => {
        setV(start);
        setErr({});
        save.reset();
      }}
      formId="ts-form"
      submitting={save.isPending}
      submitLabel={st('saveChanges')}
      footer={
        view ? (
          <>
            <button type="button" className="td-btn td-btn--ghost td-drawerx__reset" onClick={onClose}>
              {st('close')}
            </button>
            {!readOnly && (
              <button type="button" className="td-btn td-btn--primary td-drawerx__submit" onClick={onEdit}>
                {st('edit')}
              </button>
            )}
          </>
        ) : undefined
      }
    >
      <form id="ts-form" className="td-form" onSubmit={submit} noValidate>
        {save.error && <Banner>{save.error.message}</Banner>}
        <FormSection title={st('section.cargo')} icon="Thermometer" cols={2}>
          <Fx label={st('field.profile')} hint={profileHint} style={{ gridColumn: '1 / -1' }}>
            <Select
              value={v.profile}
              onChange={set('profile')}
              options={[{ value: '', label: st('notSet') }, ...activeProfiles.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))]}
              disabled={view}
            />
          </Fx>
          <Fx label={st('field.ownMin')} error={err.ownMin} hint={view ? undefined : st('hint.own')}>
            {input('ownMin', { type: 'number', step: '0.1', ph: st('ph.optional'), ltr: true })}
          </Fx>
          <Fx label={st('field.ownMax')} error={err.ownMax}>
            {input('ownMax', { type: 'number', step: '0.1', ph: st('ph.optional'), ltr: true })}
          </Fx>
          <Fx label={st('field.hMin')} error={err.hMin}>
            {input('hMin', { type: 'number', step: '1', ph: st('ph.optional'), ltr: true })}
          </Fx>
          <Fx label={st('field.hMax')} error={err.hMax}>
            {input('hMax', { type: 'number', step: '1', ph: st('ph.optional'), ltr: true })}
          </Fx>
        </FormSection>
        <FormSection title={st('section.probes')} icon="CircleDot" cols={2}>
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
          {Array.from({ length: probes }, (_, i) => (
            <Fx key={i} label={st('field.probeName', { n: i + 1 })}>
              <input
                value={v.names[i]}
                placeholder={view ? '' : st('ph.probe')}
                onChange={(e) => setV((d) => ({ ...d, names: d.names.map((n, k) => (k === i ? e.target.value : n)) }))}
                disabled={view}
              />
            </Fx>
          ))}
        </FormSection>
        <FormSection title={st('section.sensor')} icon="Satellite" cols={2}>
          <Fx label={st('field.model')}>{input('model', { ph: st('ph.optional') })}</Fx>
          <Fx label={st('field.sensorId')}>{input('sensorId', { ph: st('ph.optional'), ltr: true })}</Fx>
          <Fx label={st('field.calibratedOn')}>{input('calibratedOn', { type: 'date' })}</Fx>
          <Fx label={st('field.calibrationDue')} error={err.calibrationDue}>
            {input('calibrationDue', { type: 'date' })}
          </Fx>
          <Fx label={st('field.interval')}>
            <Select value={v.interval} onChange={set('interval')} options={INTERVALS.map((n) => ({ value: String(n), label: st('interval', { n }) }))} disabled={view} />
          </Fx>
        </FormSection>
        <FormSection title={st('section.reefer')} icon="Snowflake" cols={2}>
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
        </FormSection>
      </form>
    </Drawer>
  );
}

const RULE_LIMITS = {
  caution_margin_c: [0.5, 30],
  dew_gap_c: [0.5, 10],
  dew_min_minutes: [5, 240],
  in_range_target_pct: [50, 100],
  offline_after_min: [5, 1440],
} as const;
type RuleKey = keyof typeof RULE_LIMITS;

function RulesDrawer({ rules, readOnly, onClose, onSaved }: { rules: TempRulesRow; readOnly: boolean; onClose: () => void; onSaved: () => void }) {
  const save = useSaveRecord();
  const keys = Object.keys(RULE_LIMITS) as RuleKey[];
  const start = Object.fromEntries(keys.map((k) => [k, String(Number(rules[k]))])) as Record<RuleKey, string>;
  const [v, setV] = useState(start);
  const [err, setErr] = useState<Partial<Record<RuleKey, string>>>({});
  const label: Record<RuleKey, [string, string?]> = {
    caution_margin_c: [st('rules.caution'), st('rules.cautionHint')],
    dew_gap_c: [st('rules.dewGap'), st('rules.dewGapHint')],
    dew_min_minutes: [st('rules.dewMin')],
    in_range_target_pct: [st('rules.target'), st('rules.targetHint')],
    offline_after_min: [st('rules.offline')],
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Partial<Record<RuleKey, string>> = {};
    for (const k of keys) {
      const n = num(v[k].trim());
      const [a, b] = RULE_LIMITS[k];
      const whole = k === 'dew_min_minutes' || k === 'in_range_target_pct' || k === 'offline_after_min';
      if (n == null || Number.isNaN(n) || n < a || n > b || (whole && !Number.isInteger(n))) next[k] = st('rules.err', { a, b });
    }
    setErr(next);
    if (Object.keys(next).length) return;
    save.mutate(
      'temp_rules',
      { company_id: rules.company_id, ...Object.fromEntries(keys.map((k) => [k, Number(v[k])])), updated_at: new Date().toISOString() },
      { onSuccess: onSaved },
    );
  };
  return (
    <Drawer
      title={st('rules.title')}
      subtitle={st('rules.sub')}
      icon="SlidersHorizontal"
      onClose={onClose}
      outsideClose
      isDirty={() => JSON.stringify(v) !== JSON.stringify(start)}
      onReset={() => {
        setV(start);
        setErr({});
        save.reset();
      }}
      formId="tr-form"
      submitting={save.isPending}
      submitLabel={st('saveChanges')}
      footer={readOnly ? null : undefined}
    >
      <form id="tr-form" className="td-form" onSubmit={submit} noValidate>
        {save.error && <Banner>{save.error.message}</Banner>}
        <FormSection title={st('rules.section')} icon="SlidersHorizontal" cols={2}>
          {keys.map((k) => (
            <Fx key={k} label={label[k][0]} hint={label[k][1]} error={err[k]}>
              <input
                type="number"
                step={k === 'caution_margin_c' || k === 'dew_gap_c' ? '0.5' : '1'}
                value={v[k]}
                onChange={(e) => {
                  setV((d) => ({ ...d, [k]: e.target.value }));
                  setErr((x) => ({ ...x, [k]: undefined }));
                }}
                disabled={readOnly}
                dir="ltr"
              />
            </Fx>
          ))}
        </FormSection>
      </form>
    </Drawer>
  );
}
