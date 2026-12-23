// IT-0036. The add / edit / Multi-Edit drawer of the Manage modules (original `mD` with its field
// renderer `MH`): sections, stepper, required / pattern checks, "+ Add" choices, nested forms
// (e.g. Add Operator from the vehicle form), Reset, and Neon's exact error text on a failed save.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Icon } from '../../smart-track/kit';
import {
  AddLink,
  Banner,
  Drawer,
  Fieldset,
  FileInput,
  Files,
  FormSection,
  Fx,
  MultiSelect,
  Radios,
  Select,
  Stepper,
  Tree,
  errText,
  treeOrder,
  type FileRef,
} from '../ui';
import {
  FieldProblem,
  fieldsOf,
  lowerNoun,
  moduleById,
  strList,
  type FieldDef,
  type FormContext,
  type ListItem,
  type Lists,
  type ModuleDef,
  type ModuleSource,
  type Values,
} from './types';

import { choice, t } from '../locales';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/**
 * Lists of fixed choices saved as text: their values stay as stored, only the shown label is
 * translated (makes, models, groups, people and places from the data are shown as they are).
 */
const FIXED_LISTS = new Set([
  'vehicleTypes',
  'colors',
  'ownership',
  'fuelTypes',
  'trackingTypes',
  'assetStatus',
  'reminders',
  'designations',
  'countries',
  'licenseCategories',
  'deviceTypes',
  'categories',
]);
const shownLabel = (f: FieldDef, label: string) =>
  f.list && FIXED_LISTS.has(f.list) ? choice(label) : label;
/** A grouped multiselect's tree: options under their `parent` (group name), A–Z, Ungrouped last. */
const groupsOf = (items: ListItem[]) => {
  const by = new Map<string, string[]>();
  for (const o of items) by.set(o.parent ?? '', [...(by.get(o.parent ?? '') ?? []), o.id]);
  return [...by.entries()]
    .sort(([a], [b]) => (!a ? 1 : !b ? -1 : a.localeCompare(b)))
    .map(([g, values]) => ({ label: g || t('ui.ungrouped'), values }));
};
const DEFAULT_LISTS: Record<string, (string | ListItem)[]> = {
  years: Array.from({ length: 30 }, (_, i) => String(new Date().getFullYear() - i)),
  assetStatus: ['Active', 'Maintenance', 'Inactive'],
  reminders: [
    { id: '1-weekbefore', label: '1 week before' },
    { id: '2-weekbefore', label: '2 weeks before' },
    { id: '1-monthbefore', label: '1 month before' },
    { id: '2-monthbefore', label: '2 months before' },
  ],
};
const asItems = (l: (string | ListItem)[]) =>
  l.map((x) => (typeof x === 'string' ? { id: x, label: x } : x));

/** Half-width fields are paired in one grid cell (original `TH`). */
function pairUp(fields: FieldDef[]): (FieldDef | FieldDef[])[] {
  const out: (FieldDef | FieldDef[])[] = [];
  for (const f of fields) {
    const last = out[out.length - 1];
    if (f.half && Array.isArray(last) && last.length < 2) last.push(f);
    else out.push(f.half ? [f] : f);
  }
  return out;
}

export function ModuleForm({
  modules,
  module: moduleId,
  id,
  source,
  onClose,
  onSaved,
  level = 0,
  readOnly,
  multi,
}: {
  modules: ModuleDef[];
  module: string;
  id: string | null;
  source: ModuleSource;
  onClose: () => void;
  /** `note`: extra text for the saved message (e.g. default alerts left out). */
  onSaved: (saved: { id: string; note?: string }, added: boolean) => void;
  level?: number;
  readOnly?: boolean;
  multi?: { ids: string[]; onSaved: (n: number) => void; onPartial: () => void };
}) {
  const m = moduleById(modules, moduleId);
  const formId = `td-form-${m.id}-${level}`;
  // The record as it was when the form opened (Reset goes back to it).
  // Fields with a fixed value (e.g. Type of Fuel = Diesel) always start on it, new or edited.
  const readInitial = (): Values => ({
    ...m.empty?.(),
    ...(id ? source.get(m.id, id) : {}),
    ...(multi
      ? {}
      : Object.fromEntries(fieldsOf(m).filter((f) => f.fixed).map((f) => [f.key, f.fixed]))),
  });
  const [initial, setInitial] = useState<Values>(readInitial);
  const [values, setValues] = useState<Values>(initial);
  // P-0096: a record opened while its data was still loading (e.g. the vehicle's geofence links)
  // is read again once everything has loaded, as long as nothing was changed yet.
  const loadingNow = !!id && !multi && source.rows(m.id).loading;
  const openedLoading = useRef(loadingNow);
  useEffect(() => {
    if (!openedLoading.current || loadingNow) return;
    openedLoading.current = false;
    if (touched.current.size) return;
    const fresh = readInitial();
    setInitial(fresh);
    setValues(fresh);
  }, [loadingNow]); // eslint-disable-line react-hooks/exhaustive-deps
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [nested, setNested] = useState<{ module: string; field: string; multi?: boolean } | null>(
    null,
  );
  const [added, setAdded] = useState<Lists>({});
  const touched = useRef(new Set<string>());
  const [ids, setIds] = useState(multi?.ids ?? []);
  const body = useRef<HTMLDivElement>(null);
  // Reset re-creates the fields: a half-typed date or a lone "-" in a number box is not in `values`
  // (the browser keeps it), and open "+ Add" boxes close (bug sheet, Manage).
  const [resetKey, setResetKey] = useState(0);
  const isDirty = () => {
    if (readOnly) return false;
    const keys = new Set([...Object.keys(initial), ...Object.keys(values)]);
    const same = (a: unknown, b: unknown) =>
      (a ?? '') === (b ?? '') || JSON.stringify(a ?? '') === JSON.stringify(b ?? '');
    if ([...keys].some((k) => !same(initial[k], values[k]))) return true;
    const inputs = body.current?.querySelectorAll<HTMLInputElement>('input') ?? [];
    return [...inputs].some(
      (el) => el.validity?.badInput || (!!el.closest('.td-addlink__pop') && !!el.value.trim()),
    );
  };

  const lists: Lists = useMemo(() => {
    const base = source.options(m.id);
    const out: Lists = { ...base };
    for (const [k, extra] of Object.entries(added)) {
      const have = out[k] ?? asItems(m.lists?.[k] ?? DEFAULT_LISTS[k] ?? []);
      out[k] = [...have.filter((x) => !extra.some((e) => e.id === x.id)), ...extra];
    }
    return out;
  }, [source, m, added]);

  const editable = readOnly ? [] : (source.editable?.(m.id) ?? null);
  const can = (k: string) => editable === null || editable.includes(k);
  const shown = (f: FieldDef) => !f.showIf || f.showIf(values);
  // P-0094 / P-0106: locked in Edit mode (no star, no checks, the saved value is kept).
  const lockedOnEdit = (f: FieldDef) => !!(id && f.lockOnEdit);
  const lockedKeys = new Set(fieldsOf(m).filter(lockedOnEdit).map((f) => f.key));
  const isRequired = (f: FieldDef) =>
    can(f.key) &&
    shown(f) &&
    !lockedOnEdit(f) &&
    !(id && f.keepOnEdit) &&
    (!multi || touched.current.has(f.key)) &&
    (f.requiredIf ? f.requiredIf(values) : !!f.required);

  const set = (k: string, v: unknown) => {
    touched.current.add(k);
    setValues((old) => {
      const next = { ...old, [k]: v };
      // A child list (e.g. model under make) is cleared when its parent changes.
      fieldsOf(m)
        .filter((f) => f.parent === k)
        .forEach((f) => {
          if (!(lists[f.list!] ?? []).some((o) => o.id === next[f.key] && o.parent === v))
            next[f.key] = '';
        });
      return next;
    });
    // Changing a field clears its error (and its parts', e.g. dashcam.make).
    setErrors((e) =>
      Object.keys(e).some((x) => (x === k || x.startsWith(`${k}.`)) && e[x])
        ? Object.fromEntries(
            Object.entries(e).map(([x, m]) => [x, x === k || x.startsWith(`${k}.`) ? null : m]),
          )
        : e,
    );
  };
  const optionsFor = (f: FieldDef): ListItem[] => {
    const all = lists[f.list!] ?? asItems(m.lists?.[f.list!] ?? DEFAULT_LISTS[f.list!] ?? []);
    return f.parent ? all.filter((o) => !values[f.parent!] || o.parent === values[f.parent!]) : all;
  };
  const addChoice = async (f: FieldDef, text: string, under?: string) => {
    const parent = f.parent
      ? String(values[f.parent] ?? '')
      : f.type === 'tree'
        ? under
        : undefined;
    if (f.parent && !parent) {
      const p = fieldsOf(m).find((x) => x.key === f.parent);
      throw new Error(t('form.pickFirst', { label: (p?.label ?? f.parent).toLowerCase() }));
    }
    const item = await source.addOption(m.id, f.list!, text, parent);
    setAdded((a) => ({
      ...a,
      [f.list!]: [...(a[f.list!] ?? []).filter((x) => x.id !== item.id), item],
    }));
    set(f.key, item.id);
  };
  const canNest = (mod: string) => modules.some((x) => x.id === mod) && source.canEdit(mod);

  const validate = () => {
    const out: Record<string, string> = {};
    fieldsOf(m)
      .filter(
        (f) =>
          can(f.key) && shown(f) && !lockedOnEdit(f) && (!multi || touched.current.has(f.key)),
      )
      .forEach((f) => {
        const v = values[f.key];
        // Only spaces count as empty too (bug sheet #42).
        const empty =
          v == null ||
          (typeof v === 'string' && !v.trim()) ||
          (Array.isArray(v) && !v.length);
        if (isRequired(f) && empty) out[f.key] = t('form.required', { label: f.label });
        else if (
          !empty &&
          f.pattern &&
          !new RegExp(`^${f.pattern}$`).test(String(v).replace(/\s+/g, ''))
        )
          out[f.key] = t('form.mustBe', { label: f.label, hint: f.hint || t('form.valid') });
        else if (!empty && f.type === 'number' && !(Number(v) >= 0))
          out[f.key] = t('form.mustBeNumber', { label: f.label });
        else if (!empty && f.inputType === 'email' && !EMAIL.test(String(v)))
          out[f.key] = t('form.validEmail');
      });
    // Checks that need other records or several fields (duplicates, dates, ranges: bug sheet
    // #35–#47); in Multi-Edit only for the changed fields.
    if (!readOnly)
      for (const [k, msg] of Object.entries(source.check?.(m.id, multi ? null : id, values) ?? {}))
        if (!out[k] && !lockedKeys.has(k) && (!multi || touched.current.has(k))) out[k] = msg;
    return out;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const found = validate();
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      // Errors without a field of their own (e.g. analog Min / Max) go in the banner.
      const loose = Object.entries(found)
        .filter(([k]) => !body.current?.querySelector(`[data-field="${k}"]`))
        .map(([, msg]) => msg);
      setBanner(loose.length ? loose.join(' ') : null);
      const el = body.current?.querySelector(`[data-field="${first}"]`);
      if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      else body.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (multi && !touched.current.size) {
      setBanner(t('form.changeOne'));
      return;
    }
    setSaving(true);
    setBanner(null);
    try {
      if (multi) {
        const patch = Object.fromEntries([...touched.current].map((k) => [k, values[k]]));
        const merged = (current: Values) => {
          // Files and geofences are added to each record's own, not replacing them (#10, #11).
          const out: Values = { ...patch };
          for (const k of m.mergeOnMulti ?? []) {
            if (!(k in patch)) continue;
            const mine = Array.isArray(current[k]) ? (current[k] as unknown[]) : [];
            const extra = Array.isArray(patch[k]) ? (patch[k] as unknown[]) : [];
            const key = (x: unknown) =>
              typeof x === 'object' && x ? JSON.stringify([(x as { id?: string }).id, (x as { name?: string }).name]) : String(x);
            const have = new Set(mine.map(key));
            out[k] = [...mine, ...extra.filter((x) => !have.has(key(x)))];
          }
          return m.mergeMulti ? m.mergeMulti(current, out) : out;
        };
        let saved = 0;
        const failed: { id: string; message: string }[] = [];
        for (const rid of ids) {
          let label = rid;
          try {
            const current = source.get(m.id, rid);
            label = m.name(current) || rid;
            await source.save(m.id, rid, { ...current, ...merged(current) }, {
              touched: [...touched.current],
            });
            saved++;
          } catch (err) {
            failed.push({ id: rid, message: `${label}: ${errText(err)}` });
          }
        }
        if (!failed.length) return multi.onSaved(saved);
        setIds(failed.map((f) => f.id));
        setBanner(
          `${t('form.partlySaved', { saved, failed: failed.length })} ${failed
            .slice(0, 5)
            .map((f) => f.message)
            .join(' · ')}`,
        );
        body.current?.scrollTo({ top: 0, behavior: 'smooth' });
        if (saved) multi.onPartial();
        return;
      }
      const res = await source.save(m.id, id, values);
      onSaved(res, !id);
    } catch (err) {
      setBanner(errText(err));
      if (err instanceof FieldProblem && Object.keys(err.fields).length) {
        // The error shows on its field too, and the form scrolls to it (after the field's tab
        // has had a moment to open).
        setErrors((e) => ({ ...e, ...err.fields }));
        const first = Object.keys(err.fields)[0];
        setTimeout(() => {
          const el = body.current?.querySelector(`[data-field="${first}"]`);
          if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          else body.current?.scrollTo({ top: 0, behavior: 'smooth' });
        }, 60);
      } else body.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  const ctx: FormContext = {
    values,
    set,
    lists,
    can,
    canNest,
    multi: !!multi,
    readOnly: !!readOnly,
    errors,
    openNested: (module, field, many) => setNested({ module, field, multi: many }),
  };
  // Sections marked noMulti (e.g. the vehicle's Fuel section) are left out of Multi-Edit.
  const sections = useMemo(
    () => m.sections.filter((s) => !(multi && s.noMulti)),
    [m, multi],
  );
  const steps = useMemo(() => sections.map((s) => ({ id: s.id, label: s.step ?? s.title })), [sections]);
  const title = multi
    ? t('form.editMany', { n: ids.length, plural: m.plural })
    : readOnly
      ? m.label
      : id
        ? t('form.editOne', { label: m.label })
        : (m.formTitle ?? m.addLabel);
  const submitLabel = multi
    ? t('form.saveMany', { n: ids.length, plural: lowerNoun(m.plural) })
    : id
      ? t('form.saveChanges')
      : m.submitLabel || m.addLabel;
  const subtitle = multi
    ? t('form.multiSubtitle')
    : id
      ? readOnly
        ? `${m.label.charAt(0)}${lowerNoun(m.label).slice(1)} ${m.name(values) || ''}`.trim()
        : t('form.updateSubtitle', { label: lowerNoun(m.label), name: m.name(values) || '' }).trim()
      : m.formSubtitle;

  return (
    <>
      <Drawer
        title={title}
        subtitle={subtitle}
        icon={multi ? 'Pencil' : id ? (readOnly ? m.icon : 'Pencil') : 'Plus'}
        onClose={onClose}
        outsideClose
        isDirty={isDirty}
        // Editing a record: Cancel closes the form (the developer's request); adding keeps Reset.
        cancelInstead={!!id && !multi}
        onReset={() => {
          touched.current.clear();
          setValues(initial);
          setErrors({});
          setBanner(null);
          setResetKey((k) => k + 1);
        }}
        submitLabel={submitLabel}
        submitting={saving}
        formId={formId}
        level={level}
        footer={readOnly ? null : undefined}
        nav={m.stepper ? <Stepper sections={steps} body={body} /> : null}
      >
        <div ref={body} className="td-form__scroll">
          <form key={resetKey} id={formId} className="td-form" onSubmit={(e) => void submit(e)} noValidate>
            {banner && <Banner>{banner}</Banner>}
            {sections.map((s) => (
              <FormSection
                key={s.id}
                id={`${formId}-${s.id}`}
                step={s.id}
                title={s.title}
                icon={s.icon}
                cols={s.cols || 3}
                after={
                  s.render && (
                    <Fieldset
                      // In View the drawer itself disables the inputs but keeps tabs and group
                      // headers usable (bug sheet #34, #54), so no fieldset lock there.
                      disabled={
                        !readOnly &&
                        !s.ownLock &&
                        s.lockedUnless !== undefined &&
                        !can(s.lockedUnless)
                      }
                    >
                      {s.render(ctx)}
                    </Fieldset>
                  )
                }
              >
                {s.fields &&
                  pairUp(s.fields.filter((f) => (!multi || !f.perRecord) && shown(f))).map((f) => {
                    const one = (x: FieldDef) => (
                      <FieldInput
                        key={x.key}
                        field={x}
                        value={values[x.key]}
                        error={errors[x.key]}
                        recordId={id}
                        disabled={!can(x.key) || !!readOnly || !!x.fixed || lockedOnEdit(x)}
                        lockedHint={lockedOnEdit(x) ? x.lockOnEdit : undefined}
                        required={isRequired(x)}
                        options={x.list ? optionsFor(x) : null}
                        onChange={(v) => set(x.key, v)}
                        onAdd={
                          can(x.key) && !readOnly
                            ? x.add === true
                              ? (t, under) => addChoice(x, t, under)
                              : x.add && canNest(x.add)
                                ? () => setNested({ module: x.add as string, field: x.key })
                                : null
                            : null
                        }
                      />
                    );
                    return Array.isArray(f) ? (
                      <div key={f[0]!.key} className="td-form__pair">
                        {f.map(one)}
                      </div>
                    ) : (
                      one(f)
                    );
                  })}
              </FormSection>
            ))}
          </form>
        </div>
      </Drawer>
      {nested && (
        <ModuleForm
          modules={modules}
          module={nested.module}
          id={null}
          source={source}
          level={level + 1}
          onClose={() => setNested(null)}
          onSaved={(saved) => {
            const { field, multi: many } = nested;
            setNested(null);
            set(field, many ? [...strList(values[field]), saved.id] : saved.id);
          }}
        />
      )}
    </>
  );
}

/** One form field by type (original `MH`). */
function FieldInput({
  field: f,
  value,
  error,
  options,
  onChange,
  onAdd,
  recordId,
  disabled,
  required,
  lockedHint,
}: {
  lockedHint?: string;
  field: FieldDef;
  value: unknown;
  error?: string | null;
  options: ListItem[] | null;
  onChange: (v: unknown) => void;
  onAdd: ((text: string, under?: string) => Promise<void>) | (() => void) | null;
  recordId: string | null;
  disabled: boolean;
  required: boolean;
}) {
  const id = `td-f-${f.key}`;
  const style = {
    gridColumn: f.span ? `span ${f.span}` : undefined,
    gridRow: f.rowSpan ? `span ${f.rowSpan}` : undefined,
  };
  const text = value == null ? '' : String(value);
  const extra =
    onAdd &&
    (f.add === true ? (
      <AddLink
        name={f.label}
        onAdd={onAdd as (t: string, u?: string) => Promise<void>}
        parents={f.type === 'tree' ? treeOrder(options ?? []) : undefined}
      />
    ) : (
      <AddLink name={f.label} onOpen={onAdd as () => void} />
    ));
  let input;
  switch (f.type) {
    case 'select': {
      const opts = (options ?? []).map((o) => {
        const used = !!o.usedBy && o.usedBy !== recordId;
        return {
          value: o.id,
          label: `${shownLabel(f, o.label)}${used ? t('form.inUse') : ''}`,
          disabled: used || (!!o.disabled && o.id !== text),
        };
      });
      if (text && typeof f.add !== 'string' && !opts.some((o) => o.value === text))
        opts.unshift({ value: text, label: shownLabel(f, text), disabled: false });
      const ph =
        f.parent && !opts.length
          ? f.add && !disabled
            ? t('form.noneYetAdd')
            : t('form.noneYet')
          : f.placeholder || '';
      const select = (
        <Select
          id={id}
          value={text}
          onChange={onChange}
          options={opts}
          placeholder={ph}
          disabled={disabled}
        />
      );
      if (f.iconPicker) {
        const image = options?.find((o) => o.id === text)?.image;
        input = (
          <div className="td-fx__row">
            {select}
            <span className="td-fx__icon" title={f.iconPicker.title}>
              {image ? (
                <img
                  className="td-img "
                  src={image}
                  alt=""
                  width={28}
                  height={28}
                  decoding="async"
                />
              ) : (
                <Icon name={f.iconPicker.icons?.[text] || f.iconPicker.fallback} size={16} />
              )}
            </span>
          </div>
        );
      } else input = select;
      break;
    }
    case 'multiselect':
      input = (
        <MultiSelect
          id={id}
          value={strList(value)}
          onChange={onChange}
          options={(options ?? []).map((o) => ({ value: o.id, label: shownLabel(f, o.label) }))}
          groups={f.grouped ? groupsOf(options ?? []) : undefined}
          placeholder={f.placeholder}
          disabled={disabled}
          aria-label={f.label}
        />
      );
      break;
    case 'radio':
      input = (
        <Radios
          name={id}
          value={text}
          onChange={onChange}
          options={(f.options ?? []).map((o) => ({ value: o, label: choice(o) }))}
          disabled={disabled}
          aria-label={f.label}
        />
      );
      break;
    case 'files':
      input = (
        <Files
          value={(value as FileRef[]) || []}
          onChange={onChange}
          disabled={disabled}
          maxMb={f.maxMb}
          images={f.images}
        />
      );
      break;
    case 'file':
      input = (
        <FileInput value={(value as FileRef) || null} onChange={onChange} disabled={disabled} />
      );
      break;
    case 'tree':
      input = (
        <Tree
          id={id}
          options={options ?? []}
          value={text}
          onChange={onChange}
          disabled={disabled}
        />
      );
      break;
    default:
      input = (
        <input
          type={f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : f.inputType || 'text'}
          value={text}
          placeholder={recordId && f.keepOnEdit ? f.keepOnEdit : f.placeholder}
          inputMode={f.inputMode}
          step={f.type === 'number' ? 'any' : undefined}
          min={f.type === 'number' ? 0 : undefined}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
        />
      );
  }
  return (
    <Fx
      label={f.label}
      required={required}
      error={error}
      extra={extra}
      id={id}
      group={f.type === 'radio' || f.type === 'tree'}
      className={`td-fx--${f.type || 'text'}`}
      style={style}
      field={f.key}
      title={lockedHint}
    >
      {input}
    </Fx>
  );
}
