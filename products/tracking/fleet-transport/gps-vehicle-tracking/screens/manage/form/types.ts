// IT-0036. Shapes of the Manage modules (Vehicle, Device, SIM Card, Operator), as the original
// page describes them: list columns, form sections and fields, choice lists.
import type { ReactNode } from 'react';

export type Values = Record<string, unknown>;

/** A choice in a form list. `parent` links a model to its make, a group to its parent group. */
export interface ListItem {
  id: string;
  label: string;
  parent?: string;
  image?: string;
  /** Set when another record already uses it (shown "(in use)", disabled). */
  usedBy?: string;
  /** Shown but cannot be picked (e.g. an inactive operator); the current value stays pickable. */
  disabled?: boolean;
}
export type Lists = Record<string, ListItem[]>;

export interface FieldDef {
  key: string;
  label: string;
  type?:
    'text' | 'select' | 'multiselect' | 'radio' | 'date' | 'number' | 'files' | 'file' | 'tree';
  list?: string;
  required?: boolean;
  placeholder?: string;
  pattern?: string;
  hint?: string;
  keepOnEdit?: string;
  inputMode?: 'text' | 'tel' | 'numeric' | 'decimal' | 'email';
  inputType?: string;
  /** true = "+ Add" a new choice inline; a module id = open that module's form. */
  add?: true | string;
  parent?: string;
  span?: number;
  /** multiselect: show the options under their `parent` (a group name) as a tree; no parent = Ungrouped, last. */
  grouped?: boolean;
  rowSpan?: number;
  half?: boolean;
  /** Not offered in Multi-Edit (each record has its own value). */
  perRecord?: boolean;
  /** Always this value: the field shows it, can't be changed, and saves it. */
  fixed?: string;
  /**
   * Read-only in Edit mode (P-0094 IMEI, P-0106 SIM card no): shows the saved value locked like a
   * `fixed` field, with no star or checks, and this text on hover. Add mode is unchanged.
   */
  lockOnEdit?: string;
  options?: string[];
  maxMb?: number;
  images?: boolean;
  iconPicker?: { title: string; icons?: Record<string, string>; fallback: string };
  /** Shown only when this returns true (e.g. Primary Device only for a secondary device). */
  showIf?: (v: Values) => boolean;
  /** Required only when this returns true (overrides `required`). */
  requiredIf?: (v: Values) => boolean;
}

export interface FormContext {
  values: Values;
  set: (key: string, value: unknown) => void;
  lists: Lists;
  can: (key: string) => boolean;
  canNest: (module: string) => boolean;
  multi: boolean;
  /** The form is in View mode (the drawer disables the inputs itself). */
  readOnly?: boolean;
  openNested: (module: string, field: string, multi?: boolean) => void;
  /** Errors by field key (also for fields drawn by a section's own render). */
  errors?: Record<string, string | null>;
}

export interface SectionDef {
  id: string;
  title: string;
  step?: string;
  icon: string;
  cols?: number;
  fields?: FieldDef[];
  lockedUnless?: string;
  /** Not shown in Multi-Edit: only when adding or editing one record. */
  noMulti?: boolean;
  /**
   * The section's render disables only its own inputs when `lockedUnless` is not allowed, so its
   * expand buttons, search and scrolling keep working (P-0096); no fieldset lock around it.
   */
  ownLock?: boolean;
  render?: (ctx: FormContext) => ReactNode;
}

export interface ColumnDef {
  key: string;
  label: string;
  width: number;
  strong?: boolean;
  kind?: 'date' | 'status';
  image?: string;
  noServerFilter?: boolean;
}

export interface ModuleDef {
  id: string;
  label: string;
  noun: string;
  plural: string;
  icon: string;
  addLabel: string;
  formTitle?: string;
  formSubtitle?: string;
  submitLabel?: string;
  search: string;
  removeFrom?: string;
  /** What the record is linked to, named in the delete popup (bug sheet #49); empty = no links. */
  links?: (r: Row) => string[];
  multiEdit?: boolean;
  /** No Delete action on the rows (e.g. Fuel Configuration: a row is a vehicle's settings). */
  noDelete?: boolean;
  /** Multi-Edit adds to these list fields instead of replacing them (files, geofences). */
  mergeOnMulti?: string[];
  /** Multi-Edit: adjusts the changed values for one record (e.g. keeps parts Multi-Edit does not show). */
  mergeMulti?: (current: Values, patch: Values) => Values;
  /** A reason the record cannot be deleted (the popup says it and offers no Delete). */
  blockDelete?: (r: Row) => string | null;
  /** The delete button's text when deleting also unlinks things (e.g. "Unlink and Delete"). */
  deleteLabel?: (r: Row) => string | null;
  lists?: Record<string, (string | ListItem)[]>;
  name: (v: Values) => string | undefined;
  columns: ColumnDef[];
  stepper?: boolean;
  sections: SectionDef[];
  empty?: () => Values;
}

export interface Row {
  id: string;
  [key: string]: unknown;
}

/** What a module's data looks like to the grid and the form (Neon behind it). */
export interface ModuleSource {
  rows: (module: string) => { rows: Row[]; loading: boolean; error: unknown };
  get: (module: string, id: string) => Values;
  options: (module: string) => Lists;
  /** `touched`: Multi-Edit saves only these fields, so only they are checked. */
  save: (
    module: string,
    id: string | null,
    values: Values,
    opts?: { touched?: string[] },
  ) => Promise<{ id: string; note?: string }>;
  /** Checks that need the other records or several fields (duplicates, dates, ranges), by field. */
  check?: (module: string, id: string | null, values: Values) => Record<string, string>;
  remove: (module: string, id: string) => Promise<void>;
  addOption: (module: string, list: string, value: string, parent?: string) => Promise<ListItem>;
  /** Field keys that can be changed; null = all. Others are disabled. */
  editable?: (module: string) => string[] | null;
  canEdit: (module: string) => boolean;
  refresh: () => void;
}

export const fieldsOf = (m: ModuleDef) => m.sections.flatMap((s) => s.fields ?? []);
export const moduleById = (all: ModuleDef[], id: string) => all.find((m) => m.id === id) ?? all[0]!;
export const str = (v: unknown) => (v == null ? '' : String(v).trim());
export const strList = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((x) => x != null && x !== '').map(String)
    : v == null || v === ''
      ? []
      : [String(v)];

/**
 * A save error that belongs to fields (bug sheet, Manage #52 / #75): the form shows each message on
 * its field and scrolls to the first one; `message` still goes in the banner at the top.
 */
export class FieldProblem extends Error {
  fields: Record<string, string>;
  constructor(message: string, fields: Record<string, string>) {
    super(message);
    this.fields = fields;
  }
}

/** Lower-case words for use inside a sentence; acronyms keep their capitals ("SIM Cards" → "SIM cards"). */
export const lowerNoun = (noun: string) =>
  noun.replace(/\b\w+\b/g, (w) => (w.length > 1 && w === w.toUpperCase() ? w : w.toLowerCase()));
