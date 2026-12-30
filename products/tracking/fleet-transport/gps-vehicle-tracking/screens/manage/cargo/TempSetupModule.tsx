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
import { Banner, Confirm, Drawer, Fx, FormSection, useToast } from '../ui';
import { rowsFromIo } from '../modules/deviceCatalogue';
import {
  TempSetupFields,
  clearTempErrors,
  tempDraftErrors,
  tempDraftOf,
  tempInfoSaved,
  tempSaveOf,
  tempSourcesOf,
  type ProbeSource,
  type TempDraft,
  type TempErrors,
} from './tempSetupForm';
import { ct } from './locales';
import { st } from './setupLocales';

export const TEMP_RULE_DEFAULTS = { caution_margin_c: 5, dew_gap_c: 2, dew_min_minutes: 30, in_range_target_pct: 80, offline_after_min: 30 };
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
  /** the tracker's temperature sensors, each one a probe (30 Dec 2026, P-0154) */
  sources: ProbeSource[];
}
const ownRange = (s?: VehicleTempSettingsRow) => s?.temp_min_c != null && s?.temp_max_c != null;
// 29 Dec 2026: the range is now always saved (filled from the profile), so "Own range" marks only a range
// that differs from the cargo profile's
const ownDiffers = (r: Row) =>
  ownRange(r.s) && (!r.profile || Number(r.s!.temp_min_c) !== Number(r.profile.min_temp_c) || Number(r.s!.temp_max_c) !== Number(r.profile.max_temp_c));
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
          sources: tempSourcesOf(
            rowsFromIo(
              ioRows.filter((r) => String(r.asset_id) === a.id),
              (a.attributes as Record<string, unknown> | null)?.trackerSensors,
            ),
          ),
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
              {(r.info.compartments?.length ?? 0) > 1 && <span style={{ color: '#748093', fontSize: 11 }}>{st('moreComps', { n: r.info.compartments!.length - 1 })}</span>}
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
            {ownDiffers(r) && <span style={{ marginInlineStart: 6, fontSize: 11, color: '#7C4DFF', fontWeight: 600 }}>{st('own')}</span>}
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
  const start: TempDraft = tempDraftOf(s, row.info, row.profile);
  const [v, setV] = useState<TempDraft>(start);
  const [err, setErr] = useState<TempErrors>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = tempDraftErrors(v, row.sources);
    setErr(next);
    if (Object.keys(next).length) return;
    const out = tempSaveOf(v, Number(row.id), companyId, row.sources);
    // The reefer mileage is kept in the vehicle's own settings (asset_info.temperature), with the rest of it unchanged.
    const attrs = row.attrs && typeof row.attrs === 'object' ? (row.attrs as Record<string, unknown>) : {};
    const temp = attrs.temperature && typeof attrs.temperature === 'object' ? (attrs.temperature as Record<string, unknown>) : {};
    const assetInfo = { ...attrs, temperature: { ...tempInfoSaved(temp, out), sensor: 'Yes' } };
    save.mutate(
      {
        upserts: [{ table: 'vehicle_temp_settings', rows: [out.row as Record<string, unknown>] }],
        updates: [{ table: 'tracked_asset', rows: [{ id: Number(row.id), asset_info: assetInfo }] }],
      },
      { onSuccess: () => onSaved(st('saved', { plate: row.plate })) },
    );
  };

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
      {/* 28 Dec 2026: scrolls inside the drawer like the other Manage forms (the bottom fields were cut off) */}
      <div className="td-form__scroll">
      <form id="ts-form" className="td-form" onSubmit={submit} noValidate>
        {save.error && <Banner>{save.error.message}</Banner>}
        <TempSetupFields
          value={v}
          view={view}
          errors={err}
          profiles={profiles}
          keepProfile={start.comps[0]?.profile}
          sources={row.sources}
          onChange={(next, k) => {
            setV(next);
            setErr((e) => clearTempErrors(e, k));
            save.reset();
          }}
        />
      </form>
      </div>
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
      {/* 28 Dec 2026: scrolls inside the drawer like the other Manage forms (the bottom fields were cut off) */}
      <div className="td-form__scroll">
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
      </div>
    </Drawer>
  );
}
