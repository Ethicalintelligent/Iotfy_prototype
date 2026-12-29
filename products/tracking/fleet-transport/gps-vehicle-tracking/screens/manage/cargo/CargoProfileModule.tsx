// Manage › Cargo Profile (Temperature Monitoring, 15 Dec 2026, dev/azeem, the developer's request:
// "start with cargo profiles"). Each company's list of cargo types and their allowed temperature and
// humidity range, saved in gps.cargo_profiles (migration db/migrations/core/046_cargo_profiles.sql).
// Built from Manage's own grid, drawer and confirm, like the other Manage modules. The Temperature
// screens still use the demo profiles until vehicles are linked to a profile (next step).
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useCargoProfiles, useDeleteRecord, useSaveRecord, type CargoProfilesRow } from '@iotify/data';
import { fmtNum } from '@iotify/ui';
import { Icon } from '../../smart-track/kit';
import { DataGrid, type GridColumn, type GridLayout } from '../grid/DataGrid';
import { Banner, Confirm, Drawer, Fx, FormSection, Select, useToast } from '../ui';
import { ct } from './locales';

/** Colour choices for a profile (used for its dot in lists and charts). */
const COLORS: [string, string][] = [
  ['blue', '#025EFE'],
  ['teal', '#07B1B4'],
  ['violet', '#7C4DFF'],
  ['green', '#009863'],
  ['amber', '#E3940E'],
  ['red', '#E5191C'],
  ['grey', '#5B6572'],
];
const num = (v: unknown) => (v == null || v === '' ? null : Number(v));
const t1 = (v: number) => fmtNum(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const rangeText = (r: CargoProfilesRow) => ct('rangeText', { a: t1(Number(r.min_temp_c)), b: t1(Number(r.max_temp_c)) });
const humText = (r: CargoProfilesRow) =>
  r.humidity_min_pct == null && r.humidity_max_pct == null
    ? '—'
    : ct('humText', { a: r.humidity_min_pct == null ? '—' : fmtNum(Number(r.humidity_min_pct)), b: r.humidity_max_pct == null ? '—' : fmtNum(Number(r.humidity_max_pct)) });

function Dot({ color }: { color?: string | null }) {
  return <span style={{ width: 9, height: 9, borderRadius: '50%', background: color || '#5B6572', flexShrink: 0, display: 'inline-block' }} />;
}

export function CargoProfileModule({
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
  const q = useCargoProfiles({ company_id: Number(companyId) });
  const del = useDeleteRecord();
  const toast = useToast(2500);
  const [open, setOpen] = useState<{ mode: Mode; id: string | null } | null>(null);
  const [deleting, setDeleting] = useState<CargoProfilesRow | null>(null);
  const rows = useMemo(() => (q.data ?? []).slice().sort((a, b) => a.code.localeCompare(b.code)), [q.data]);

  const columns = useMemo<GridColumn<CargoProfilesRow>[]>(
    () => [
      { key: 'code', label: ct('col.code'), width: 120, value: (r) => r.code },
      {
        key: 'name',
        label: ct('col.name'),
        width: 170,
        strong: true,
        value: (r) => r.name,
        render: (r) => (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Dot color={r.color} />
            {r.name}
          </span>
        ),
      },
      { key: 'cargo', label: ct('col.cargo'), width: 200, value: (r) => r.cargo ?? '' },
      {
        key: 'range',
        label: ct('col.range'),
        width: 170,
        value: (r) => rangeText(r),
        sortValue: (r) => Number(r.min_temp_c),
        render: (r) => <b dir="auto">{rangeText(r)}</b>,
      },
      {
        key: 'setpoint',
        label: ct('col.setpoint'),
        width: 120,
        value: (r) => (r.setpoint_c == null ? '—' : ct('tempText', { v: t1(Number(r.setpoint_c)) })),
        sortValue: (r) => num(r.setpoint_c) ?? -999,
      },
      {
        key: 'delay',
        label: ct('col.delay'),
        width: 120,
        value: (r) => ct('minutes', { n: r.alarm_delay_min ?? 0 }),
        sortValue: (r) => r.alarm_delay_min ?? 0,
      },
      { key: 'humidity', label: ct('col.humidity'), width: 150, value: (r) => humText(r) },
      {
        key: 'status',
        label: ct('col.status'),
        width: 110,
        value: (r) => (r.active === false ? ct('inactive') : ct('active')),
        render: (r) => (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              height: 22,
              padding: '0 9px',
              borderRadius: 999,
              fontSize: 11.5,
              fontWeight: 700,
              background: r.active === false ? '#EEF1F4' : '#E7F8EF',
              color: r.active === false ? '#5B6572' : '#0E7F5E',
            }}
          >
            {r.active === false ? ct('inactive') : ct('active')}
          </span>
        ),
      },
    ],
    [],
  );

  const remove = (r: CargoProfilesRow) =>
    del.mutate(
      'cargo_profiles',
      { id: r.id },
      {
        onSuccess: () => {
          setDeleting(null);
          toast.show(ct('deleted', { name: r.name }));
        },
      },
    );

  return (
    <>
      <DataGrid
        picker={picker}
        rows={rows}
        rowKey={(r) => r.id}
        rowLabel={(r) => `${r.code} · ${r.name}`}
        columns={columns}
        plural={ct('plural')}
        searchPlaceholder={ct('search')}
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#748093' }}>
            <Icon name="Thermometer" size={14} />
            {ct('note')}
          </span>
        }
        addLabel={readOnly ? undefined : ct('add')}
        onAdd={readOnly ? undefined : () => setOpen({ mode: 'add', id: null })}
        onView={(r) => setOpen({ mode: 'view', id: r.id })}
        viewTitle={ct('viewTitle')}
        onEdit={readOnly ? undefined : (r) => setOpen({ mode: 'edit', id: r.id })}
        onDelete={readOnly ? undefined : (r) => setDeleting(r)}
        loading={q.isLoading}
        error={q.error}
        onRetry={() => void q.refetch()}
        emptyText={ct('empty')}
        layout={layout}
        onLayout={onLayout}
      />
      {open && (
        <ProfileDrawer
          key={`${open.mode}-${open.id ?? 'new'}`}
          mode={open.mode}
          row={open.id ? rows.find((r) => r.id === open.id) : undefined}
          all={rows}
          companyId={companyId}
          readOnly={readOnly}
          onClose={() => setOpen(null)}
          onEdit={() => setOpen({ mode: 'edit', id: open.id })}
          onSaved={(msg) => {
            setOpen(null);
            toast.show(msg);
          }}
        />
      )}
      {deleting && (
        <Confirm
          title={ct('confirmTitle')}
          busy={del.isPending}
          error={del.error ? del.error.message : null}
          message={ct('confirmMessage', { label: `${deleting.code} · ${deleting.name}` })}
          onCancel={() => {
            setDeleting(null);
            del.reset();
          }}
          onConfirm={() => remove(deleting)}
        />
      )}
      {toast.node}
    </>
  );
}

type Mode = 'add' | 'edit' | 'view';
interface Draft {
  code: string;
  name: string;
  cargo: string;
  color: string;
  active: string;
  min: string;
  max: string;
  setpoint: string;
  delay: string;
  hMin: string;
  hMax: string;
  notes: string;
}
type Errors = Partial<Record<keyof Draft, string>>;
const str = (v: unknown) => (v == null ? '' : String(Number(v)));

/** The next free "TP-nn" code of the company. */
function nextCode(all: CargoProfilesRow[]) {
  const used = new Set(all.map((r) => r.code.toUpperCase()));
  for (let n = 1; ; n++) {
    const c = `TP-${String(n).padStart(2, '0')}`;
    if (!used.has(c)) return c;
  }
}

function ProfileDrawer({
  mode,
  row,
  all,
  companyId,
  readOnly,
  onClose,
  onEdit,
  onSaved,
}: {
  mode: Mode;
  row: CargoProfilesRow | undefined;
  all: CargoProfilesRow[];
  companyId: string;
  readOnly: boolean;
  onClose: () => void;
  onEdit: () => void;
  onSaved: (msg: string) => void;
}) {
  const save = useSaveRecord();
  const view = mode === 'view';
  const start: Draft = row
    ? {
        code: row.code,
        name: row.name,
        cargo: row.cargo ?? '',
        color: row.color ?? COLORS[0]![1],
        active: row.active === false ? 'no' : 'yes',
        min: str(row.min_temp_c),
        max: str(row.max_temp_c),
        setpoint: str(row.setpoint_c),
        delay: String(row.alarm_delay_min ?? 10),
        hMin: str(row.humidity_min_pct),
        hMax: str(row.humidity_max_pct),
        notes: row.notes ?? '',
      }
    : { code: nextCode(all), name: '', cargo: '', color: COLORS[0]![1], active: 'yes', min: '', max: '', setpoint: '', delay: '10', hMin: '', hMax: '', notes: '' };
  const [v, setV] = useState<Draft>(start);
  const [err, setErr] = useState<Errors>({});
  const set = (k: keyof Draft) => (val: string) => {
    setV((d) => ({ ...d, [k]: val }));
    setErr((e) => ({ ...e, [k]: undefined }));
    save.reset();
  };
  const others = all.filter((r) => r.id !== row?.id);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const min = num(v.min.trim());
    const max = num(v.max.trim());
    const sp = num(v.setpoint.trim());
    const delay = num(v.delay.trim());
    const hMin = num(v.hMin.trim());
    const hMax = num(v.hMax.trim());
    const inT = (x: number | null) => x == null || (x >= -50 && x <= 60);
    const inH = (x: number | null) => x == null || (x >= 0 && x <= 100);
    const code = v.code.trim().toUpperCase();
    const name = v.name.trim();
    const next: Errors = {
      code: !code ? ct('err.code') : others.some((r) => r.code.toUpperCase() === code) ? ct('err.codeTaken') : undefined,
      name: !name ? ct('err.name') : others.some((r) => r.name.toLowerCase() === name.toLowerCase()) ? ct('err.nameTaken') : undefined,
      min: min == null || Number.isNaN(min) ? ct('err.min') : !inT(min) ? ct('err.limits') : undefined,
      max: max == null || Number.isNaN(max) ? ct('err.max') : !inT(max) ? ct('err.limits') : min != null && max <= min ? ct('err.order') : undefined,
      setpoint: sp != null && (Number.isNaN(sp) || (min != null && max != null && (sp < min || sp > max))) ? ct('err.setpoint') : undefined,
      delay: delay == null || Number.isNaN(delay) || delay < 0 || delay > 240 || !Number.isInteger(delay) ? ct('err.delay') : undefined,
      hMin: !inH(hMin) || Number.isNaN(hMin ?? 0) ? ct('err.hLimits') : undefined,
      hMax: !inH(hMax) || Number.isNaN(hMax ?? 0) ? ct('err.hLimits') : hMin != null && hMax != null && hMax <= hMin ? ct('err.hOrder') : undefined,
    };
    setErr(next);
    if (Object.values(next).some(Boolean)) return;
    const saved: Partial<CargoProfilesRow> = {
      id: row?.id ?? `${companyId}-${code}`,
      company_id: Number(companyId),
      code,
      name,
      cargo: v.cargo.trim() || null,
      min_temp_c: Math.round(min! * 10) / 10,
      max_temp_c: Math.round(max! * 10) / 10,
      setpoint_c: sp == null ? null : Math.round(sp * 10) / 10,
      alarm_delay_min: delay!,
      humidity_min_pct: hMin,
      humidity_max_pct: hMax,
      color: v.color,
      active: v.active === 'yes',
      notes: v.notes.trim() || null,
      updated_at: new Date().toISOString(),
    };
    save.mutate('cargo_profiles', saved, {
      onSuccess: () => onSaved(ct(mode === 'add' ? 'added' : 'updated', { name })),
    });
  };

  const numInput = (k: keyof Draft, step = '0.1', ph = '') => (
    <input
      type="number"
      step={step}
      value={v[k]}
      placeholder={view ? '' : ph}
      onChange={(e) => set(k)(e.target.value)}
      disabled={view}
      dir="ltr"
    />
  );

  return (
    <Drawer
      title={ct(`title.${mode}`)}
      subtitle={mode === 'add' ? ct('subtitleAdd') : row ? `${row.code} · ${row.name}` : ''}
      icon={mode === 'add' ? 'Plus' : mode === 'edit' ? 'Pencil' : 'Eye'}
      onClose={onClose}
      outsideClose
      isDirty={() => !view && (Object.keys(start) as (keyof Draft)[]).some((k) => v[k] !== start[k])}
      onReset={() => {
        setV(start);
        setErr({});
        save.reset();
      }}
      formId="cp-form"
      submitting={save.isPending}
      submitLabel={mode === 'add' ? ct('add') : ct('saveChanges')}
      footer={
        view ? (
          <>
            <button type="button" className="td-btn td-btn--ghost td-drawerx__reset" onClick={onClose}>
              {ct('close')}
            </button>
            {!readOnly && (
              <button type="button" className="td-btn td-btn--primary td-drawerx__submit" onClick={onEdit}>
                {ct('edit')}
              </button>
            )}
          </>
        ) : undefined
      }
    >
      {/* 28 Dec 2026: scrolls inside the drawer like the other Manage forms (the bottom fields were cut off) */}
      <div className="td-form__scroll">
      <form id="cp-form" className="td-form" onSubmit={submit} noValidate>
        {save.error && <Banner>{save.error.message}</Banner>}
        <FormSection title={ct('section.details')} icon="Info" cols={2}>
          <Fx label={ct('field.code')} required error={err.code}>
            <input value={v.code} placeholder={view ? '' : ct('ph.code')} onChange={(e) => set('code')(e.target.value)} disabled={view || mode === 'edit'} dir="ltr" />
          </Fx>
          <Fx label={ct('field.name')} required error={err.name}>
            <input value={v.name} placeholder={view ? '' : ct('ph.name')} onChange={(e) => set('name')(e.target.value)} disabled={view} />
          </Fx>
          <Fx label={ct('field.cargo')} style={{ gridColumn: '1 / -1' }}>
            <input value={v.cargo} placeholder={view ? '' : ct('ph.cargo')} onChange={(e) => set('cargo')(e.target.value)} disabled={view} />
          </Fx>
          <Fx label={ct('field.color')}>
            <Select
              value={v.color}
              onChange={set('color')}
              options={COLORS.map(([k, hex]) => ({ value: hex, label: ct(`color.${k}`) }))}
              disabled={view}
            />
          </Fx>
          <Fx label={ct('field.status')}>
            <Select
              value={v.active}
              onChange={set('active')}
              options={[
                { value: 'yes', label: ct('active') },
                { value: 'no', label: ct('inactive') },
              ]}
              disabled={view}
            />
          </Fx>
        </FormSection>
        <FormSection title={ct('section.temp')} icon="Thermometer" cols={2}>
          <Fx label={ct('field.min')} required error={err.min}>
            {numInput('min')}
          </Fx>
          <Fx label={ct('field.max')} required error={err.max}>
            {numInput('max')}
          </Fx>
          <Fx label={ct('field.setpoint')} error={err.setpoint} hint={view ? undefined : ct('hint.setpoint')}>
            {numInput('setpoint', '0.1', ct('ph.optional'))}
          </Fx>
          <Fx label={ct('field.delay')} required error={err.delay} hint={view ? undefined : ct('hint.delay')}>
            {numInput('delay', '1')}
          </Fx>
        </FormSection>
        <FormSection title={ct('section.humidity')} icon="Droplets" cols={2}>
          <Fx label={ct('field.hMin')} error={err.hMin} hint={view ? undefined : ct('hint.humidity')}>
            {numInput('hMin', '1', ct('ph.optional'))}
          </Fx>
          <Fx label={ct('field.hMax')} error={err.hMax}>
            {numInput('hMax', '1', ct('ph.optional'))}
          </Fx>
          <Fx label={ct('field.notes')} style={{ gridColumn: '1 / -1' }}>
            <input value={v.notes} placeholder={view ? '' : ct('ph.optional')} onChange={(e) => set('notes')(e.target.value)} disabled={view} />
          </Fx>
        </FormSection>
      </form>
      </div>
    </Drawer>
  );
}
