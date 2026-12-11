// Fleet Management's Manage screens (Expense Management, Documents & Compliance, Incident
// Management), built with the Vehicle Tracking Manage kit so they look and work exactly like
// Vehicle Tracking's Manage: module picker, grid (search, freeze, columns, export, filters,
// grouping), add / edit / view drawer, delete confirmation and toasts. The kit is loaded with the
// screen (`loadManageKit`), so its large stylesheet never loads for other pages.
import { useCallback, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { useReloadData } from '@iotify/data';
import type { ScreenContext } from '@iotify/app-kit';
import {
  loadManageKit,
  type GridColumn,
  type GridLayout,
  type ManageKit,
  type ModuleDef,
  type ModuleSource,
  type Row,
} from '../../../gps-vehicle-tracking';
import { makeCalendar } from './calendar';
import { FLEET_MODULES, GROUPS, type GroupId } from './defs';
import { MORE_MODULES } from './modules-more';
import { TONES, showDate } from './format';
import { useFleetManageSource, useFleetRecords } from './source';

const done = (noun: string, what: string) =>
  `${noun.replace(/\b\w/g, (x) => x.toUpperCase())} ${what} Successfully`;
const lower = (noun: string) => noun.toLowerCase();

function makeScreen(kit: ManageKit, group: GroupId): ComponentType<ScreenContext> {
  const {
    DataGrid,
    EMPTY_LAYOUT,
    ModuleForm,
    ModulePicker,
    SmartTrackPage,
    Confirm,
    Pill,
    Toast,
    ViewOnly,
    Icon,
    errText,
  } = kit;
  const ALL = [...FLEET_MODULES, ...MORE_MODULES];
  const modules = ALL.filter((m) =>
    (GROUPS[group] as readonly string[]).includes(m.id),
  ).sort((a, b) => GROUPS[group].indexOf(a.id as never) - GROUPS[group].indexOf(b.id as never));

  /** Forms open over every module (the calendar opens the Service Plan form). */
  const forms = ALL.filter((m) => m.sections.length > 0);
  const Calendar = makeCalendar(kit, forms);

  function toColumn(c: ModuleDef['columns'][number]): GridColumn<Row> {
    const value = (r: Row) => {
      const v = r[c.key];
      return v == null || v === '' ? '' : String(v);
    };
    return {
      key: c.key,
      label: c.label,
      width: c.width,
      strong: c.strong,
      prefixFilter: c.kind === 'status',
      value: (r) => (c.kind === 'date' ? showDate(value(r)) : value(r)),
      sortValue: (r) => (c.kind === 'date' ? value(r) : value(r).replace(/,/g, '')),
      render:
        c.kind === 'status'
          ? (r) => {
              const v = value(r);
              return v ? (
                <Pill tone={TONES[v] ?? 'gray'}>{v}</Pill>
              ) : (
                <span className="td-mg__text">—</span>
              );
            }
          : c.image
            ? (r) => {
                const v = value(r);
                if (!v) return <span className="td-mg__text">—</span>;
                const src = r[c.image!] as string | undefined;
                return (
                  <span className="td-entity">
                    {src ? (
                      <img
                        className="td-img td-tl__img"
                        src={src}
                        alt=""
                        width={34}
                        height={22}
                        decoding="async"
                      />
                    ) : (
                      <span className="td-vthumb" style={{ width: 28, height: 20 }}>
                        <Icon name="Truck" size={12.4} strokeWidth={1.6} />
                      </span>
                    )}
                    <span>{v}</span>
                  </span>
                );
              }
            : undefined,
    };
  }

  function FleetList({
    m,
    source,
    picker,
    layout,
    onLayout,
  }: {
    m: ModuleDef;
    source: ModuleSource;
    picker: ReactNode;
    layout: GridLayout;
    onLayout: (l: GridLayout) => void;
  }) {
    const canEdit = source.canEdit(m.id);
    const [form, setForm] = useState<{ id: string | null; view?: boolean } | null>(null);
    const [deleting, setDeleting] = useState<{
      row: Row;
      busy?: boolean;
      error?: string | null;
    } | null>(null);
    const [toast, setToast] = useState<string | null>(null);
    const flash = (t: string) => {
      setToast(t);
      setTimeout(() => setToast((x) => (x === t ? null : x)), 3500);
    };
    const columns = useMemo(() => m.columns.map(toColumn), [m]);
    const data = source.rows(m.id);
    const blocked = deleting ? m.blockDelete?.(deleting.row) : null;
    const remove = async () => {
      if (!deleting) return;
      setDeleting((d) => d && { ...d, busy: true, error: null });
      try {
        await source.remove(m.id, deleting.row.id);
        setDeleting(null);
        flash(done(m.noun, 'Deleted'));
      } catch (e) {
        setDeleting((d) => d && { ...d, busy: false, error: errText(e) });
      }
    };
    return (
      <DataGrid
        picker={picker}
        rows={data.rows}
        rowKey={(r) => r.id}
        rowLabel={(r) => m.name(r) || r.id}
        columns={columns}
        plural={m.plural}
        searchPlaceholder={m.search}
        addLabel={m.addLabel}
        onAdd={canEdit ? () => setForm({ id: null }) : undefined}
        onView={(r) => setForm({ id: r.id, view: true })}
        onEdit={canEdit ? (r) => setForm({ id: r.id }) : undefined}
        onDelete={canEdit ? (r) => setDeleting({ row: r }) : undefined}
        loading={data.loading}
        error={data.error}
        onRetry={source.refresh}
        layout={layout}
        onLayout={onLayout}
      >
        {form && (
          <ViewOnly title={form.view ? `View ${m.noun}` : null}>
            <ModuleForm
              key={`${m.id}:${form.id}:${form.view ? 'view' : 'edit'}`}
              modules={forms}
              module={m.id}
              id={form.id}
              source={source}
              readOnly={!canEdit || form.view}
              onClose={() => setForm(null)}
              onSaved={(_, added) => {
                setForm(null);
                flash(done(m.noun, added ? 'Added' : 'Updated'));
              }}
            />
          </ViewOnly>
        )}
        {deleting && (
          <Confirm
            title={
              blocked ? `This ${lower(m.noun)} cannot be deleted` : `Delete this ${lower(m.noun)}?`
            }
            blocked={!!blocked}
            message={
              blocked ??
              `This will permanently remove ${m.name(deleting.row) || 'this record'} from ${m.removeFrom ?? lower(m.plural)}. This action cannot be undone.`
            }
            busy={deleting.busy}
            error={deleting.error}
            onConfirm={() => void remove()}
            onCancel={() => setDeleting(null)}
          />
        )}
        {toast && <Toast>{toast}</Toast>}
      </DataGrid>
    );
  }

  return function FleetManageScreen({ companyId, readOnly }: ScreenContext) {
    const reload = useReloadData();
    const refresh = useCallback(() => void reload(), [reload]);
    const rec = useFleetRecords(companyId);
    const source = useFleetManageSource(rec, !!readOnly, refresh);
    // The chosen module survives a page refresh (per browser tab), as in Vehicle Tracking's Manage.
    const memo = `iotify.fleet.manage.${group}.${companyId}`;
    const [moduleId, setRaw] = useState(() => {
      try {
        const kept = sessionStorage.getItem(memo);
        return modules.some((m) => m.id === kept) ? kept! : modules[0]!.id;
      } catch {
        return modules[0]!.id;
      }
    });
    const setModuleId = (id: string) => {
      setRaw(id);
      try {
        sessionStorage.setItem(memo, id);
      } catch {
        /* storage off: the choice is just not remembered */
      }
    };
    const [layouts, setLayouts] = useState<Record<string, GridLayout>>({});
    const m = modules.find((x) => x.id === moduleId) ?? modules[0]!;
    const picker = (
      <ModulePicker
        modules={modules.map((x) => ({ id: x.id, label: x.label, icon: x.icon }))}
        value={m.id}
        onChange={setModuleId}
      />
    );
    return (
      <SmartTrackPage scope="st-manage">
        {m.id === 'calendar' ? (
          <Calendar rec={rec} source={source} picker={picker} />
        ) : (
        <FleetList
          key={m.id}
          m={m}
          source={source}
          picker={picker}
          layout={layouts[m.id] ?? EMPTY_LAYOUT}
          onLayout={(l) => setLayouts((all) => ({ ...all, [m.id]: l }))}
        />
        )}
      </SmartTrackPage>
    );
  };
}

/** Lazy screen loaders for spec.ts: the kit and this screen load together on first open. */
export const loadManageScreen = (group: GroupId) => () =>
  loadManageKit().then((kit) => ({ default: makeScreen(kit, group) }));
