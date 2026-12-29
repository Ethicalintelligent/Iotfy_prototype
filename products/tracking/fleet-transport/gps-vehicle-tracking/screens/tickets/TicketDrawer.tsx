// Create ticket in the approved design's "Create Support Ticket" drawer (IT-0086).
// Fields: Plate Number (one ticket per vehicle), Category, Priority, Subject, Description and
// Attachments; required Subject, Plate Number and Category. Since 14 Dec 2026 (Heeba's request) there
// is no Source / Alert choice and no Assign To (EIT Support Team handles every ticket), and the drawer
// only creates: Ticket Details edits one field at a time. Files picked here are attached right after
// the ticket is created (1 MB each, the live attachment rule).
import { useEffect, useState } from 'react';
import type React from 'react';
import { Portal } from './dialogs';
import { PRIORITIES, categoriesOf, featureName, sentence, size } from './format';
import { Dropdown, MultiSelect, RIcon } from './ref-ui';
import { RichTextArea } from './RichText';
import { useT } from '@iotify/ui';
import { NS } from './locales';
import {
  MAX_VEHICLES,
  type Fields,
  type TicketAction,
  type TicketData,
} from './useTicketData';

const MAX_FILE = 1048576;
/** Marker of the "Please fill in" message (shown with the fields still missing). */
const FILL_IN = '\u0000fill-in';
const MAX_FILES = 5;
type Apply = (action: TicketAction) => Promise<{ id?: string; ids?: string[] }>;
interface Draft {
  asset_id: string;
  /** Create: the picked vehicles (one ticket each). */
  asset_ids: string[];
  /** The company product the ticket is about (16 Dec 2026, the brief): picked before the Category. */
  feature: string;
  category: string;
  priority: string;
  subject: string;
  description: string;
}
interface Picked {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
}

export function TicketDrawer({
  data,
  preset,
  apply,
  toast,
  onClose,
  onCreated,
  alert,
}: {
  data: TicketData;
  /** Raised from an alert (21 Dec 2026, Heeba): shown at the top and saved with the ticket. */
  alert?: {
    type: string;
    at: string;
    location?: string | null;
    text: string;
    /** 28 Dec 2026 (Heeba): what and why: the alert's name, what that alert means, what actually happened */
    name?: string;
    about?: string;
    detail?: string;
    plate?: string;
    when?: string;
    /** the alert's colour (page tone name: orange, red, teal…) and its icon, as on the Alerts page */
    tone?: string;
    icon?: React.ReactNode;
  };
  /** Starting values for a follow-up ticket. */
  preset?: Partial<Draft>;
  apply: Apply;
  toast: (text: string, error?: boolean) => void;
  onClose: () => void;
  onCreated: (id: string, ids: string[]) => void;
}) {
  const tx = useT(NS);
  const initial: Draft = {
    asset_id: '',
    asset_ids: [],
    feature: '',
    category: '',
    priority: 'Medium',
    subject: '',
    description: '',
    ...preset,
    ...(preset?.asset_id ? { asset_ids: [preset.asset_id] } : {}),
  };
  const [d, setD] = useState<Draft>(initial);
  const [files, setFiles] = useState<Picked[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Draft>) => setD((p) => ({ ...p, ...patch }));

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);

  // A ticket can be raised for several vehicles at once (one ticket each).
  const tooMany = d.asset_ids.length > MAX_VEHICLES;
  const missing = [
    !d.subject.trim() && 'Subject',
    !d.asset_ids.length && 'Plate number',
    !d.feature && 'Feature',
    !d.category && 'Category',
  ].filter(Boolean) as string[];
  const bad = (k: string) => tried && missing.includes(k);
  const FIELD: Record<string, string> = {
    Subject: 'drawer.subject',
    'Plate number': 'drawer.plate',
    Feature: 'drawer.feature',
    Category: 'drawer.category',
  };
  const fillIn = () =>
    tx('drawer.fillIn', { fields: missing.map((k) => tx(FIELD[k] ?? k)).join(', ') });
  // The 'Please fill in' message follows the fields as they are filled; Neon's errors stay as given.
  const shownError = error === FILL_IN ? (missing.length ? fillIn() : null) : error;

  const addFiles = (list: FileList | null) => {
    const all = [...(list ?? [])];
    for (const f of all) {
      if (files.length >= MAX_FILES) return toast(tx('toast.upToFiles', { n: MAX_FILES }), true);
      if (f.size > MAX_FILE) {
        toast(tx('toast.tooLarge', { name: f.name }), true);
        continue;
      }
      const rd = new FileReader();
      rd.onload = () =>
        setFiles((p) =>
          p.length >= MAX_FILES
            ? p
            : [...p, { name: f.name, type: f.type, size: f.size, dataUrl: String(rd.result) }],
        );
      rd.onerror = () => toast(tx('toast.unreadable', { name: f.name }), true);
      rd.readAsDataURL(f);
    }
  };

  const submit = () => {
    setTried(true);
    if (missing.length) return setError(FILL_IN);
    if (tooMany) return setError(tx('drawer.pickUpTo', { n: MAX_VEHICLES }));
    const fields: Fields = {
      subject: d.subject.trim(),
      asset_id: d.asset_ids[0] ?? '',
      category: d.category as Fields['category'],
      feature: d.feature,
      priority: d.priority as Fields['priority'],
      description: d.description.trim(),
    };
    const action: TicketAction = {
      kind: 'create',
      fields,
      assetIds: d.asset_ids,
      ...(alert ? { alert: { type: alert.type, at: alert.at, location: alert.location ?? null } } : {}),
    };
    setBusy(true);
    apply(action).then(
      async (r) => {
        const id = r.id ?? '';
        const ids = r.ids?.length ? r.ids : [id];
        // The picked files go on every ticket raised.
        for (const tid of ids)
          for (const f of files) {
            try {
              await apply({ kind: 'attach', id: tid, file: f });
            } catch (msg) {
              toast(String(msg), true);
            }
          }
        setBusy(false);
        onCreated(id, ids);
      },
      (msg: string) => {
        setBusy(false);
        setError(msg);
      },
    );
  };

  const vehicleOpts = data.vehicles.map((v) => ({ value: v.id, label: v.plate }));
  return (
    <Portal>
      <div className="tr-drawer__scrim" onClick={onClose} />
      <div
        className="tr-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={tx('drawer.create')}
      >
        <div className="tr-drawer__head">
          <span className="tr-drawer__icon">
            <RIcon name="plus" size={18} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="tr-drawer__title">
              {tx('drawer.create')}
            </div>
            <div className="tr-drawer__sub">
              {tx('drawer.createSub')}
            </div>
          </div>
          <button type="button" className="tr-x" aria-label={tx('common.close')} onClick={onClose}>
            <RIcon name="x" size={14} />
          </button>
        </div>
        <div className="tr-drawer__body">
          {alert && alert.name ? (
            // 28 Dec 2026 (Heeba): the alert as on the Alerts page: its icon in its gradient badge, its colour,
            // name and meaning, then what happened (its description), vehicle, time and place
            <div
              className="tr-fromalert tr-fromalert--card"
              role="note"
              style={{ ['--al' as string]: `var(--${alert.tone ?? 'orange'}, #f97316)` } as React.CSSProperties}
            >
              {/* 29 Dec 2026 (Heeba): "Raised from alert" as a corner tab like the Grid View cards' date tab */}
              <span className="tr-fromalert__tab">{tx('drawer.raisedFromAlert')}</span>
              <div className="tr-fromalert__head">
                <span className="tr-fromalert__badge">{alert.icon ?? <RIcon name="siren" size={16} />}</span>
                <div className="tr-fromalert__titles">
                  <b className="tr-fromalert__name">{alert.name}</b>
                  {alert.about && <span className="tr-fromalert__about">{alert.about}</span>}
                </div>
              </div>
              <dl className="tr-fromalert__grid">
                <div>
                  <dt>{tx('drawer.alertHappened')}</dt>
                  <dd className="is-strong">{alert.detail || alert.about || alert.text}</dd>
                </div>
                <div className="tr-fromalert__meta">
                  {alert.plate && <span>{tx('drawer.alertVehicle')} <b>{alert.plate}</b></span>}
                  {alert.when && (
                    <span title={tx('drawer.alertWhen')}>
                      <RIcon name="clock" size={13} /> <b>{alert.when}</b>
                    </span>
                  )}
                  {alert.location && (
                    <span title={tx('drawer.alertWhere')}>
                      <RIcon name="pin" size={13} /> <b>{alert.location}</b>
                    </span>
                  )}
                </div>
              </dl>
            </div>
          ) : alert ? (
            <div className="tr-fromalert">
              <RIcon name="siren" size={14} />
              <span>
                <b>{tx('drawer.fromAlert')}</b> {alert.text}
              </span>
            </div>
          ) : null}
          {shownError && (
            <div className="tr-banner" role="alert">
              {shownError}
            </div>
          )}
          <section className="tr-sec">
            <div className="tr-sec__head">
              <RIcon name="info" size={16} />
              {tx('drawer.details')}
            </div>
            <div className="tr-fgrid">
              <div className={`tr-field${bad('Plate number') || tooMany ? ' is-bad' : ''}`}>
                <span className="tr-field__label">
                  {tx('drawer.plate')} <em>*</em>
                  <small className="tr-field__note" title={tx('drawer.perVehicle')}>
                    {tooMany
                      ? tx('drawer.max', { n: MAX_VEHICLES })
                      : d.asset_ids.length > 1
                        ? tx('drawer.nTickets', { n: d.asset_ids.length })
                        : tx('drawer.eachMax', { n: MAX_VEHICLES })}
                  </small>
                </span>
                <MultiSelect
                  label={tx('drawer.plate')}
                  allText={tx('drawer.selectVehicles')}
                  search={tx('drawer.searchVehicle')}
                  options={vehicleOpts}
                  value={d.asset_ids}
                  onChange={(v) => set({ asset_ids: v })}
                />
              </div>
              <div className={`tr-field${bad('Feature') ? ' is-bad' : ''}`}>
                <span className="tr-field__label">
                  {tx('drawer.feature')} <em>*</em>
                </span>
                <Dropdown
                  value={d.feature}
                  label={tx('drawer.feature')}
                  placeholder={tx('drawer.selectFeature')}
                  options={data.features.map((f) => ({ value: f.id, label: featureName(f.id, f.name) }))}
                  // the categories follow the feature: a category the new feature does not have is cleared
                  onChange={(v) =>
                    set({ feature: v, category: categoriesOf(v).includes(d.category) ? d.category : '' })
                  }
                />
              </div>
              <div className={`tr-field${bad('Category') ? ' is-bad' : ''}`}>
                <span className="tr-field__label">
                  {tx('drawer.category')} <em>*</em>
                </span>
                <Dropdown
                  value={d.category}
                  label={tx('drawer.category')}
                  disabled={!d.feature}
                  placeholder={d.feature ? tx('drawer.selectCategory') : tx('drawer.featureFirst')}
                  options={categoriesOf(d.feature).map((c) => ({ value: c, label: sentence(c) }))}
                  onChange={(v) => set({ category: v })}
                />
              </div>
              <div className="tr-field">
                <span className="tr-field__label">
                  {tx('drawer.priority')} <em>*</em>
                </span>
                <Dropdown
                  value={d.priority}
                  label={tx('drawer.priority')}
                  placeholder={tx('drawer.selectPriority')}
                  options={PRIORITIES.map((p) => ({
                    value: p,
                    label: sentence(p),
                  }))}
                  onChange={(v) => set({ priority: v })}
                />
              </div>
              <div className={`tr-field is-two${bad('Subject') ? ' is-bad' : ''}`}>
                <label htmlFor="tr-subject">
                  {tx('drawer.subject')} <em>*</em>
                </label>
                <input
                  id="tr-subject"
                  maxLength={120}
                  value={d.subject}
                  placeholder={tx('drawer.subjectPlaceholder')}
                  autoFocus
                  onChange={(e) => set({ subject: e.target.value })}
                />
              </div>
              <div className="tr-field is-wide">
                <label htmlFor="tr-desc">{tx('drawer.message')}</label>
                {/* 16 Dec 2026 (the brief, #7): Email Support's formatting bar; stored as light markdown */}
                <RichTextArea
                  id="tr-desc"
                  maxLength={2000}
                  value={d.description}
                  label={tx('drawer.message')}
                  placeholder={tx('drawer.messagePlaceholder')}
                  onChange={(v) => set({ description: v })}
                />
                <span className="tr-field__count">
                  {d.description.length.toLocaleString('en-US')} / 2,000
                </span>
              </div>
              {
                <div className="tr-field is-wide">
                  <span className="tr-field__label">
                    {tx('drawer.attachments')}{' '}
                    <small className="tr-field__note">{tx('drawer.upTo', { n: MAX_FILES })}</small>
                  </span>
                  <div className="tr-upfiles">
                    <label
                      className="tr-upload"
                      title={
                        files.length >= MAX_FILES
                          ? tx('drawer.upToFiles', { n: MAX_FILES })
                          : tx('drawer.attachFiles')
                      }
                    >
                      <RIcon name="clip" size={14} />
                      {tx('drawer.attachFiles')}
                      <input
                        type="file"
                        multiple
                        hidden
                        disabled={files.length >= MAX_FILES}
                        onChange={(e) => {
                          addFiles(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {files.length ? (
                      files.map((f, i) => (
                        <span
                          key={`${f.name}-${i}`}
                          className="tr-fchip"
                          title={`${f.name} · ${size(f.size)}`}
                        >
                          <RIcon name="file" size={12} />
                          <b>{f.name}</b>
                          <button
                            type="button"
                            aria-label={tx('drawer.remove', { name: f.name })}
                            onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}
                          >
                            <RIcon name="x" size={10} />
                          </button>
                        </span>
                      ))
                    ) : (
                      <span className="tr-upfiles__none">{tx('drawer.noFiles')}</span>
                    )}
                  </div>
                </div>
              }
            </div>
          </section>
        </div>
        <div className="tr-drawer__foot">
          <button
            type="button"
            className="tr-btn tr-btn--ghost tr-btn--lg"
            onClick={() => {
              setD(initial);
              setFiles([]);
              setError(null);
              setTried(false);
            }}
          >
            {tx('common.reset')}
          </button>
          <button
            type="button"
            className={`tr-btn tr-btn--lg${missing.length ? ' is-incomplete' : ''}`}
            disabled={busy}
            onClick={submit}
          >
            {tx('drawer.submit')}
          </button>
        </div>
      </div>
    </Portal>
  );
}
