// IT-0036. One list module of Manage (original `IH` for Vehicle, Device, SIM Card, Operator): the
// grid with its columns, add / edit drawer, Multi-Edit (vehicles), delete confirmation and toasts.
import { useMemo, useState, type ReactNode } from 'react';
import { Icon } from '../../smart-track/kit';
import { fmtIsoDate } from '../../shared/time';
import { DataGrid, type GridColumn, type GridLayout } from '../grid/DataGrid';
import { ModuleForm } from '../form/ModuleForm';
import {
  lowerNoun,
  moduleById,
  type ColumnDef,
  type ModuleDef,
  type ModuleSource,
  type Row,
} from '../form/types';
import { Confirm, Pill, Toast, ViewOnly, errText } from '../ui';
import { choice, t } from '../locales';
import { useManageViewLog } from '../activity';

const STATUS_TONE: Record<string, string> = {
  Active: 'green',
  Maintenance: 'amber',
  Inactive: 'gray',
};
const showDate = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? fmtIsoDate(s) : s;
};
const cellText = (c: ColumnDef, r: Row) => {
  const v = r[c.key];
  return v == null || v === '' ? '' : c.kind === 'date' ? showDate(v) : String(v);
};
/** The shown text: a status or category is a fixed choice, translated for display only. */
const shownText = (c: ColumnDef, r: Row) => {
  const v = cellText(c, r);
  return c.kind === 'status' || c.image ? choice(v) : v;
};
/** The delete popup names what the record is linked to (bug sheet #49). */
function inUse(m: ModuleDef, r: Row) {
  const links = m.links?.(r) ?? [];
  if (!links.length) return null;
  const list =
    links.length > 1
      ? `${links.slice(0, -1).join(t('list.comma'))}${t('list.and')}${links[links.length - 1]}`
      : links[0];
  return (
    <span className="td-confirm__links">
      <Icon name="Link" size={13} />
      <span>
        <strong>{t('list.inUse')}</strong> {t('list.linkedTo', { list })}
      </span>
    </span>
  );
}
const done = (noun: string, what: 'added' | 'updated' | 'deleted') =>
  t(`list.${what}`, { noun: `${noun.charAt(0).toUpperCase()}${noun.slice(1)}` });

function toColumn(c: ColumnDef): GridColumn<Row> {
  return {
    key: c.key,
    label: c.label,
    width: c.width,
    strong: c.strong,
    noServerFilter: c.noServerFilter,
    prefixFilter: c.kind === 'status',
    value: (r) => shownText(c, r),
    sortValue: (r) =>
      c.kind === 'date' ? String(r[c.key] ?? '') : cellText(c, r).replace(/,/g, ''),
    render:
      c.kind === 'status'
        ? (r) => {
            const v = cellText(c, r);
            return v ? (
              <Pill tone={STATUS_TONE[v] || 'gray'}>{choice(v)}</Pill>
            ) : (
              <span className="td-mg__text">—</span>
            );
          }
        : c.image
          ? (r) => {
              const v = shownText(c, r);
              if (!v) return <span className="td-mg__text">—</span>;
              const src = r[c.image!] as string | undefined;
              return (
                <span className="td-entity">
                  {src ? (
                    <img
                      className="td-img td-tl__img"
                      src={src}
                      alt={v}
                      width={34}
                      height={22}
                      decoding="async"
                    />
                  ) : (
                    <span className="td-vthumb" style={{ width: 28, height: 20 }}>
                      <Icon name="Truck" size={12.4} strokeWidth={1.6} />
                    </span>
                  )}
                  <span>{c.key === 'category' ? choice(v) : v}</span>
                </span>
              );
            }
          : undefined,
  };
}

export function ListModule({
  modules,
  moduleId,
  source,
  picker,
  upload,
  layout,
  onLayout,
}: {
  modules: ModuleDef[];
  moduleId: string;
  source: ModuleSource;
  picker: ReactNode;
  upload?: ReactNode;
  layout: GridLayout;
  onLayout: (l: GridLayout) => void;
}) {
  const m = moduleById(modules, moduleId);
  const canEdit = source.canEdit(m.id);
  const multiEdit = canEdit && m.multiEdit === true;
  // view: opened from the row's View action (IT-0041): the same form, read-only.
  const [form, setForm] = useState<{ id: string | null; view?: boolean } | null>(null);
  const [deleting, setDeleting] = useState<{
    row: Row;
    busy?: boolean;
    error?: string | null;
  } | null>(null);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [multi, setMulti] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const flash = (t: string) => {
    setToast(t);
    setTimeout(() => setToast((x) => (x === t ? null : x)), 3500);
  };
  const columns = useMemo(() => m.columns.map(toColumn), [m]);
  // Reports › User Activity Report: which record was viewed (bug sheet Report #11).
  const viewed = useManageViewLog();
  const data = source.rows(m.id);
  const remove = async () => {
    if (!deleting) return;
    const { row } = deleting;
    setDeleting((d) => d && { ...d, busy: true, error: null });
    try {
      await source.remove(m.id, row.id);
      setSelected((s) => new Set([...s].filter((k) => k !== row.id)));
      setDeleting(null);
      flash(done(m.noun, 'deleted'));
    } catch (e) {
      setDeleting((d) => d && { ...d, busy: false, error: errText(e) });
    }
  };
  return (
    <DataGrid
      picker={picker}
      upload={upload}
      selection={multiEdit ? { selected, onChange: setSelected } : undefined}
      actions={
        multiEdit ? (
          <button
            type="button"
            className={`td-manage__icon ${selected.size ? 'is-on' : ''}`}
            disabled={selected.size < 2}
            onClick={() => setMulti(true)}
            aria-label={
              selected.size
                ? t('list.multiEditSelected', { n: selected.size })
                : t('list.multiEdit')
            }
            title={
              selected.size < 2
                ? t('list.multiEditHint', { plural: lowerNoun(m.plural) })
                : t('list.multiEdit')
            }
          >
            <Icon name="MultiEdit" size={17} />
            {selected.size > 0 && <em aria-hidden="true">{selected.size}</em>}
          </button>
        ) : undefined
      }
      rows={data.rows}
      rowKey={(r) => r.id}
      rowLabel={(r) => m.name(r) || r.id}
      columns={columns}
      plural={m.plural}
      searchPlaceholder={m.search}
      addLabel={m.addLabel}
      onAdd={canEdit ? () => setForm({ id: null }) : undefined}
      onView={(r) => {
        setForm({ id: r.id, view: true });
        viewed(m.id, r.id, m.name(r) || r.id);
      }}
      onEdit={canEdit ? (r) => setForm({ id: r.id }) : undefined}
      onDelete={canEdit && !m.noDelete ? (r) => setDeleting({ row: r }) : undefined}
      loading={data.loading}
      error={data.error}
      onRetry={source.refresh}
      layout={layout}
      onLayout={onLayout}
    >
      {form && (
        <ViewOnly title={form.view ? t('list.viewTitle', { label: m.label }) : null}>
          <ModuleForm
            key={`${m.id}:${form.id}:${form.view ? 'view' : 'edit'}`}
            modules={modules}
            module={m.id}
            id={form.id}
            source={source}
            readOnly={!canEdit || form.view}
            onClose={() => setForm(null)}
            onSaved={(saved, added) => {
              setForm(null);
              const msg = done(m.noun, added ? 'added' : 'updated');
              flash(saved.note ? msg + ' · ' + saved.note : msg);
            }}
          />
        </ViewOnly>
      )}
      {multi && (
        <ModuleForm
          modules={modules}
          module={m.id}
          id={null}
          source={source}
          onClose={() => setMulti(false)}
          onSaved={() => {}}
          multi={{
            ids: [...selected],
            onPartial: source.refresh,
            onSaved: (n) => {
              setMulti(false);
              setSelected(new Set());
              flash(t('list.manyUpdated', { n, plural: lowerNoun(m.plural) }));
            },
          }}
        />
      )}
      {deleting && (
        <Confirm
          title={
            m.blockDelete?.(deleting.row)
              ? t('list.cannotDeleteTitle', { noun: lowerNoun(m.noun) })
              : t('list.deleteTitle', { noun: lowerNoun(m.noun) })
          }
          blocked={!!m.blockDelete?.(deleting.row)}
          confirmLabel={m.deleteLabel?.(deleting.row) ?? undefined}
          message={
            <>
              {m.blockDelete?.(deleting.row) ??
                t('list.deleteMessage', {
                  name: m.name(deleting.row) || t('list.thisRecord'),
                  from: m.removeFrom ?? lowerNoun(m.plural),
                })}
              {inUse(m, deleting.row)}
            </>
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
