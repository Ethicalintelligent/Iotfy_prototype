// Create / edit ticket in the approved design's "Create Support Ticket" drawer (IT-0086).
// The live form's fields, rules and actions are kept: Source (Manual / Alert) with the alert picker
// (the former "From Alert" list), Plate Number, Category, Priority with its SLA hours, Assign To
// (support team), Subject, Description; required Subject, Plate Number and Category; create / edit
// through useTicketData. Files picked here are attached right after the ticket is created (1 MB each,
// the live attachment rule).
import { useEffect, useState } from 'react';
import type { DemoAlert } from '../../tickets';
import { Portal } from './dialogs';
import { AGENTS, CATEGORIES, PRIORITIES, fmt, fmtTime, sentence, shortId, size } from './format';
import { Dropdown, MultiSelect, RIcon } from './ref-ui';
import { useT } from '@iotify/ui';
import { NS, alertDescText, vocabAr } from './locales';
import {
  MAX_VEHICLES,
  type Fields,
  type Ticket,
  type TicketAction,
  type TicketData,
} from './useTicketData';

const MAX_FILE = 1048576;
/** Marker of the "Please fill in" message (shown with the fields still missing). */
const FILL_IN = '\u0000fill-in';
const MAX_FILES = 5;
type Apply = (action: TicketAction) => Promise<{ id?: string; ids?: string[] }>;
interface Draft {
  source: 'Manual' | 'Alert';
  alertId: string;
  asset_id: string;
  /** Create: the picked vehicles (one ticket each). */
  asset_ids: string[];
  category: string;
  priority: string;
  assignee: string;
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
  ticket,
  alert,
  preset,
  apply,
  toast,
  onClose,
  onCreated,
  onSaved,
}: {
  data: TicketData;
  ticket: Ticket | null;
  alert?: DemoAlert;
  /** Starting values for a follow-up ticket. */
  preset?: Partial<Draft>;
  apply: Apply;
  toast: (text: string, error?: boolean) => void;
  onClose: () => void;
  onCreated: (id: string, ids: string[]) => void;
  onSaved: (t: Ticket) => void;
}) {
  const tx = useT(NS);
  const agent = data.role === 'agent';
  const fromAlert = (a: DemoAlert): Partial<Draft> => ({
    source: 'Alert',
    alertId: a.id,
    subject: `${vocabAr(a.type) ?? a.type} · ${a.plate}`,
    asset_id: a.asset_id,
    asset_ids: [a.asset_id],
    category: a.category,
    priority: a.priority,
    description: tx('drawer.alertDesc', {
      description: alertDescText(a.description),
      at: fmt(a.at),
      location: a.location,
    }),
  });
  const initial: Draft = ticket
    ? {
        source: ticket.source === 'Alert' ? 'Alert' : 'Manual',
        alertId: '',
        asset_id: ticket.asset_id ?? '',
        asset_ids: [],
        category: ticket.category ?? '',
        priority: ticket.priority ?? 'Medium',
        assignee: ticket.assignee ?? 'Support Desk',
        subject: ticket.subject ?? '',
        description: ticket.description ?? '',
      }
    : {
        source: 'Manual',
        alertId: '',
        asset_id: '',
        asset_ids: [],
        category: '',
        priority: 'Medium',
        assignee: 'Support Desk',
        subject: '',
        description: '',
        ...preset,
        ...(preset?.asset_id ? { asset_ids: [preset.asset_id] } : {}),
        ...(alert ? fromAlert(alert) : {}),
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

  const s = data.settings;
  const sla: Record<string, unknown> = {
    Critical: s.sla_critical_h,
    High: s.sla_high_h,
    Medium: s.sla_medium_h,
    Low: s.sla_low_h,
  };
  const picked = data.alerts.find((a) => a.id === d.alertId);
  // New tickets (Manual or Alert) can be raised for several vehicles at once (one ticket each,
  // the picked alert's details copied to every one); an edited ticket keeps its single vehicle.
  const multi = !ticket;
  const tooMany = multi && d.asset_ids.length > MAX_VEHICLES;
  const missing = [
    !d.subject.trim() && 'Subject',
    (multi ? !d.asset_ids.length : !d.asset_id) && 'Plate number',
    !d.category && 'Category',
    d.source === 'Alert' && !ticket && !d.alertId && 'Alert',
  ].filter(Boolean) as string[];
  const bad = (k: string) => tried && missing.includes(k);
  const FIELD: Record<string, string> = {
    Subject: 'drawer.subject',
    'Plate number': 'drawer.plate',
    Category: 'drawer.category',
    Alert: 'drawer.alert',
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
      asset_id: multi ? (d.asset_ids[0] ?? '') : d.asset_id,
      category: d.category as Fields['category'],
      priority: d.priority as Fields['priority'],
      assignee: agent ? d.assignee : ticket ? (ticket.assignee ?? null) : null,
      description: d.description.trim(),
    };
    let action: TicketAction;
    if (!ticket) {
      action = {
        kind: 'create',
        fields,
        alert:
          d.source === 'Alert' && picked
            ? { type: picked.type, at: picked.at, location: picked.location }
            : undefined,
        assetIds: multi ? d.asset_ids : undefined,
      };
    } else {
      const changes = [];
      if (ticket.priority !== fields.priority) changes.push(`priority to ${fields.priority}`);
      if (ticket.assignee !== fields.assignee) changes.push(`assignee to ${fields.assignee}`);
      action = {
        kind: 'edit',
        id: ticket.id,
        fields,
        note: changes.length ? `Changed ${changes.join(', ')}` : 'Ticket details edited',
      };
    }
    setBusy(true);
    apply(action).then(
      async (r) => {
        if (ticket) {
          setBusy(false);
          return onSaved(ticket);
        }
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
  const alertOpts = data.alerts.map((a) => ({
    value: a.id,
    label: `${sentence(a.type)} · ${a.plate}`,
    hint: fmtTime(a.at),
  }));

  return (
    <Portal>
      <div className="tr-drawer__scrim" onClick={onClose} />
      <div
        className="tr-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={ticket ? tx('drawer.edit') : tx('drawer.create')}
      >
        <div className="tr-drawer__head">
          <span className="tr-drawer__icon">
            <RIcon name={ticket ? 'edit' : 'plus'} size={18} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="tr-drawer__title">
              {ticket ? tx('drawer.editTitle', { id: shortId(ticket.id) }) : tx('drawer.create')}
            </div>
            <div className="tr-drawer__sub">
              {ticket ? tx('drawer.editSub') : tx('drawer.createSub')}
            </div>
          </div>
          <button type="button" className="tr-x" aria-label={tx('common.close')} onClick={onClose}>
            <RIcon name="x" size={14} />
          </button>
        </div>
        <div className="tr-drawer__body">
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
              <div className="tr-field">
                <span className="tr-field__label">
                  {tx('drawer.source')} <em>*</em>
                </span>
                <Dropdown
                  value={d.source}
                  label={tx('drawer.source')}
                  placeholder={tx('drawer.selectSource')}
                  disabled={!!ticket}
                  options={[
                    { value: 'Manual', label: sentence('Manual') },
                    { value: 'Alert', label: sentence('Alert') },
                  ]}
                  onChange={(v) =>
                    set(v === 'Manual' ? { source: 'Manual', alertId: '' } : { source: 'Alert' })
                  }
                />
              </div>
              <div className={`tr-field${bad('Alert') ? ' is-bad' : ''}`}>
                <span className="tr-field__label">
                  {tx('drawer.alertType')}
                  {d.source === 'Alert' && !ticket && <em> *</em>}
                </span>
                {ticket ? (
                  <Dropdown
                    value="x"
                    label={tx('drawer.alertType')}
                    placeholder="—"
                    disabled
                    options={[{ value: 'x', label: sentence(ticket.alert_type) || '—' }]}
                    onChange={() => undefined}
                  />
                ) : (
                  <Dropdown
                    value={d.alertId}
                    label={tx('drawer.alertType')}
                    placeholder={
                      d.source === 'Alert'
                        ? alertOpts.length
                          ? tx('drawer.selectAlert')
                          : tx('drawer.noAlerts')
                        : tx('drawer.alertFirst')
                    }
                    disabled={d.source !== 'Alert' || !alertOpts.length}
                    options={alertOpts}
                    onChange={(v) => {
                      const a = data.alerts.find((x) => x.id === v);
                      if (a) set(fromAlert(a));
                    }}
                  />
                )}
              </div>
              <div className={`tr-field${bad('Plate number') || tooMany ? ' is-bad' : ''}`}>
                <span className="tr-field__label">
                  {tx('drawer.plate')} <em>*</em>
                  {multi && (
                    <small className="tr-field__note" title={tx('drawer.perVehicle')}>
                      {tooMany
                        ? tx('drawer.max', { n: MAX_VEHICLES })
                        : d.asset_ids.length > 1
                          ? tx('drawer.nTickets', { n: d.asset_ids.length })
                          : tx('drawer.eachMax', { n: MAX_VEHICLES })}
                    </small>
                  )}
                </span>
                {multi ? (
                  <MultiSelect
                    label={tx('drawer.plate')}
                    allText={tx('drawer.selectVehicles')}
                    search={tx('drawer.searchVehicle')}
                    options={vehicleOpts}
                    value={d.asset_ids}
                    onChange={(v) => set({ asset_ids: v })}
                  />
                ) : (
                  <Dropdown
                    value={d.asset_id}
                    label={tx('drawer.plate')}
                    placeholder={tx('drawer.selectVehicle')}
                    options={vehicleOpts}
                    onChange={(v) => set({ asset_id: v })}
                  />
                )}
              </div>
              {picked && d.source === 'Alert' && (
                <div className="tr-alertbox">
                  <RIcon name="siren" size={15} />
                  <span>
                    <b>{tx('drawer.alertBox', { type: sentence(picked.type), plate: picked.plate })}</b>
                    {fmt(picked.at)} · {picked.location} ·{' '}
                    <span className="tr-demo">{tx('common.demoAlert')}</span>
                  </span>
                </div>
              )}
              <div className={`tr-field${bad('Category') ? ' is-bad' : ''}`}>
                <span className="tr-field__label">
                  {tx('drawer.category')} <em>*</em>
                </span>
                <Dropdown
                  value={d.category}
                  label={tx('drawer.category')}
                  placeholder={tx('drawer.selectCategory')}
                  options={CATEGORIES.map((c) => ({ value: c, label: sentence(c) }))}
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
                    hint: tx('drawer.slaHint', { h: String(sla[p]) }),
                  }))}
                  onChange={(v) => set({ priority: v })}
                />
              </div>
              {agent && (
                <div className="tr-field">
                  <span className="tr-field__label">{tx('drawer.assignTo')}</span>
                  <Dropdown
                    value={AGENTS.includes(d.assignee) ? d.assignee : AGENTS[0]!}
                    label={tx('drawer.assignTo')}
                    placeholder={tx('common.select')}
                    options={AGENTS.map((a) => ({ value: a, label: a }))}
                    onChange={(v) => set({ assignee: v })}
                  />
                </div>
              )}
              <div className={`tr-field is-wide${bad('Subject') ? ' is-bad' : ''}`}>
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
                <textarea
                  id="tr-desc"
                  maxLength={2000}
                  value={d.description}
                  placeholder={tx('drawer.messagePlaceholder')}
                  onChange={(e) => set({ description: e.target.value })}
                />
                <span className="tr-field__count">
                  {d.description.length.toLocaleString('en-US')} / 2,000
                </span>
              </div>
              {!ticket && (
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
              )}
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
            {ticket ? tx('common.save') : tx('drawer.submit')}
          </button>
        </div>
      </div>
    </Portal>
  );
}
