// The Reports and Settings views of Ticket Management. IT-0086 refinement: Reports in the theme
// gradients, Settings laid out like Grid View's Vehicle Settings popup, Back inside each header.
import { useState, type FormEvent } from 'react';
import type { SettingsLike } from '../../tickets';
import { TkIcon } from './icons';
import { Dropdown, RIcon } from './ref-ui';
import { AGENTS, PRIORITY, STATUS, fmtCsv, isActive, sentence, shortId } from './format';
import type { TicketAction, TicketData } from './useTicketData';

/**
 * Settings › Escalate to (9 Dec 2026, Heeba: no browser list): the screens' own Dropdown, sized as the
 * card's other fields (`tr-dd--sin`, ref.css). It lives inside the keyed form, so Edit / Cancel start it
 * again from the saved value; the form reads it as `escalate_to` (hidden input).
 */
function EscalateTo({ initial, disabled }: { initial: string; disabled: boolean }) {
  const [v, setV] = useState(initial);
  return (
    <Dropdown
      className="tr-dd--sin"
      name="escalate_to"
      label="Escalate to"
      placeholder="Select"
      value={v}
      onChange={setV}
      disabled={disabled}
      options={AGENTS.map((a) => ({ value: a, label: a }))}
    />
  );
}

/** Back to the ticket list, inside the section's own header (IT-0086 refinement). */
function BackBtn({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" className="tr-ibtn tr-back" aria-label="Back to tickets" title="Back to tickets" onClick={onBack}>
      <RIcon name="back" size={14} />
    </button>
  );
}

function Bars({
  title,
  rows,
  toneOf,
  names,
}: {
  title: string;
  rows: [string, number][];
  toneOf: (k: string) => string;
  /** The rows are people's names: shown as they are (else stored values in sentence case). */
  names?: boolean;
}) {
  const max = Math.max(...rows.map((r) => r[1]), 1);
  return (
    <section className="td-card">
      <header className="td-card__head">
        <div className="td-card__titles">
          <h2 className="td-card__title">{title}</h2>
        </div>
      </header>
      <div className="td-card__body">
        <ul className="tk-bars">
          {rows.map(([label, n]) => (
            <li key={label} className={`tone-${toneOf(label)}`}>
              <span>{names ? label : sentence(label)}</span>
              <span className="tk-track">
                <i style={{ width: `${Math.round((n / max) * 100)}%` }} />
              </span>
              <b>{n}</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function exportCsv(data: TicketData) {
  const cols = [
    'Ticket ID',
    'Subject',
    'Plate number',
    'Category',
    'Priority',
    'Status',
    'Source',
    'Alert',
    'Assigned to',
    'Reported by',
    'Created',
    'SLA due',
    'Overdue',
    'Escalation level',
    'Reopened',
    'Resolved',
    'Resolution',
  ];
  const q = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cols.join(',')].concat(
    data.tickets.map((t) =>
      [
        shortId(t.id),
        t.subject,
        t.plate,
        t.category,
        t.priority,
        t.status,
        t.source,
        t.alert_type,
        t.assignee,
        t.reporter,
        fmtCsv(t.created_at),
        isActive(t) ? fmtCsv(t.due_at) : '',
        t.overdue ? 'Yes' : 'No',
        t.escalation_level || 0,
        t.reopen_count || 0,
        t.resolved_at ? fmtCsv(t.resolved_at) : '',
        t.resolution,
      ]
        .map(q)
        .join(','),
    ),
  );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv' }));
  a.download = `tickets-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function ReportsView({
  data,
  toast,
  onBack,
}: {
  data: TicketData;
  toast: (text: string) => void;
  onBack: () => void;
}) {
  const r = data.report;
  const tiles: [string, string | number, string, string, string][] = [
    ['Total tickets', r.total, 'brand', 'ticket', 'In your view'],
    ['Still open', r.open, 'blue', 'open', 'Not resolved yet'],
    [
      'SLA met',
      r.slaMetPct == null ? '—' : `${r.slaMetPct}%`,
      'green',
      'done',
      'Within the deadline',
    ],
    [
      'Avg resolution',
      r.avgResolutionH == null ? '—' : `${r.avgResolutionH} h`,
      'purple',
      'clock',
      'Created → resolved',
    ],
    ['Escalated', r.escalated, 'red', 'up', 'SLA breached once or more'],
    ['Reopened', r.reopened, 'orange', 'reopen', 'Fix did not hold'],
    ['From alerts', r.fromAlerts, 'teal', 'siren', 'Raised from an alert'],
  ];
  return (
    <div id="view-reports">
      <section className="td-card" style={{ marginBottom: 10 }}>
        <header className="td-card__head">
          <BackBtn onBack={onBack} />
          <span className="td-badge td-badge--solid tone-brand">
            <TkIcon name="chart" />
          </span>
          <div className="td-card__titles">
            <h2 className="td-card__title">Ticket Reports</h2>
            <p className="td-card__sub">
              Figures for the tickets you can see, using the current SLA settings.
            </p>
          </div>
          <div className="td-card__right">
            <button
              type="button"
              className="td-btn td-btn--ghost"
              id="btn-export"
              onClick={() => {
                exportCsv(data);
                toast(`Exported ${data.tickets.length} tickets`);
              }}
            >
              <TkIcon name="download" size={15} />
              Export CSV
            </button>
          </div>
        </header>
        <div className="td-card__body">
          <div className="td-tiles tk-tiles">
            {tiles.map(([label, value, tone, icon, cap]) => (
              <div key={label} className={`td-tile tone-${tone}`}>
                <span className="td-badge td-badge--lg td-badge--solid">
                  <TkIcon name={icon} size={18} />
                </span>
                <span className="td-tile__label">{label}</span>
                <span className="td-tile__value">{value}</span>
                <span className="td-tile__caption">{cap}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
      <div className="tk-report">
        <Bars title="By Status" rows={r.byStatus} toneOf={(s) => STATUS[s]?.tone ?? 'gray'} />
        <Bars title="By Priority" rows={r.byPriority} toneOf={(p) => PRIORITY[p] ?? 'gray'} />
        <Bars title="By Category" rows={r.byCategory} toneOf={() => 'brand'} />
        <Bars title="By Assignee" rows={r.byAssignee} toneOf={() => 'teal'} names />
      </div>
    </div>
  );
}

const SLA_FIELDS: [keyof SettingsLike, string][] = [
  ['sla_critical_h', 'Critical'],
  ['sla_high_h', 'High'],
  ['sla_medium_h', 'Medium'],
  ['sla_low_h', 'Low'],
];

/**
 * Support team only; read-only until Edit, Save writes, Cancel reverts. Laid out like Grid View's
 * Vehicle Settings popup (header with icon tile, white cards with green icon titles, switch rows).
 */
export function SettingsView({
  data,
  editing,
  setEditing,
  apply,
  toast,
  onBack,
}: {
  data: TicketData;
  editing: boolean;
  setEditing: (on: boolean) => void;
  apply: (a: TicketAction) => Promise<{ id?: string }>;
  toast: (text: string) => void;
  onBack: () => void;
}) {
  const s = data.settings;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [escOn, setEscOn] = useState(!!s.escalation_enabled);
  const ro = !editing;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const num = (k: string) => Number(f.get(k));
    const next = {
      sla_critical_h: num('sla_critical_h'),
      sla_high_h: num('sla_high_h'),
      sla_medium_h: num('sla_medium_h'),
      sla_low_h: num('sla_low_h'),
      escalation_enabled: f.get('escalation_enabled') === 'on',
      escalate_to: String(f.get('escalate_to') ?? ''),
      auto_close_days: num('auto_close_days'),
    };
    if (SLA_FIELDS.some(([k]) => !((next[k as keyof typeof next] as number) > 0)))
      return setError('SLA hours must be more than 0.');
    setBusy(true);
    apply({ kind: 'settings', settings: next }).then(
      () => {
        setBusy(false);
        setError(null);
        setEditing(false);
        toast('Ticket settings saved');
      },
      (msg: string) => {
        setBusy(false);
        setError(msg);
      },
    );
  };

  return (
    <div id="view-settings" className="tr-set">
      {/* key: Edit and Cancel show the saved values again, as the original re-renders the form. */}
      <form
        className="tr-set__form"
        id="settings-form"
        noValidate
        onSubmit={submit}
        key={editing ? 'edit' : `view-${JSON.stringify(s)}`}
      >
        <header className="tr-set__head">
          <BackBtn onBack={onBack} />
          <span className="tr-set__icon">
            <TkIcon name="sliders" size={16} />
          </span>
          <div className="tr-set__titles">
            <h2>Ticket Settings</h2>
            <p>Response deadlines (SLA), automatic escalation and auto-close for your company.</p>
          </div>
          <div className="tr-set__acts">
            {editing ? (
              <>
                <button
                  type="button"
                  className="tr-btn tr-btn--ghost"
                  id="s-cancel"
                  onClick={() => {
                    setError(null);
                    setEscOn(!!s.escalation_enabled);
                    setEditing(false);
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="tr-btn" disabled={busy}>
                  <TkIcon name="done" size={14} />
                  Save
                </button>
              </>
            ) : (
              <button
                type="button"
                className="tr-btn"
                id="s-edit"
                onClick={() => {
                  setEscOn(!!s.escalation_enabled);
                  setEditing(true);
                }}
              >
                <TkIcon name="edit" size={14} />
                Edit
              </button>
            )}
          </div>
        </header>
        <div className="tr-set__body">
          {error && (
            <p className="tr-banner" id="s-error" role="alert">
              {error}
            </p>
          )}
          <div className="tr-sgrid">
            <section className="tr-scard">
              <div className="tr-scard__head">
                <TkIcon name="clock" size={16} />
                SLA: Hours to Resolve, per Priority
              </div>
              <div className="tr-sfields">
                {SLA_FIELDS.map(([name, label]) => (
                  <label key={name} className="tr-sfield">
                    <span className="tr-slbl">
                      {label} <i>*</i>
                    </span>
                    <span className="tr-sin-wrap">
                      <input
                        className="tr-sin"
                        type="number"
                        min={1}
                        step={1}
                        name={name}
                        defaultValue={String(s[name] ?? '')}
                        disabled={ro}
                        aria-label={`${label} in hours`}
                      />
                      <em>hours</em>
                    </span>
                  </label>
                ))}
              </div>
            </section>
            <section className="tr-scard">
              <label className="tr-scard__head tr-swhead">
                <TkIcon name="up" size={16} />
                Automatic Escalation
                <input
                  type="checkbox"
                  name="escalation_enabled"
                  className="tr-swbox"
                  defaultChecked={!!s.escalation_enabled}
                  disabled={ro}
                  onChange={(e) => setEscOn(e.target.checked)}
                />
                <span className="tr-sw" aria-hidden="true" />
              </label>
              <p className="tr-snote">
                Overdue tickets go one priority up and are reassigned to the person below, up to 3 times.
                {!escOn && ' Off: overdue tickets stay as they are.'}
              </p>
              <div className="tr-sfield">
                <span className="tr-slbl">Escalate to</span>
                <EscalateTo
                  initial={AGENTS.includes(s.escalate_to) ? s.escalate_to : AGENTS[0]!}
                  disabled={ro}
                />
              </div>
            </section>
            <section className="tr-scard">
              <div className="tr-scard__head">
                <TkIcon name="done" size={16} />
                Auto-Close
              </div>
              <label className="tr-sfield">
                <span className="tr-slbl">Close resolved tickets after (days, 0 = never)</span>
                <span className="tr-sin-wrap">
                  <input
                    className="tr-sin"
                    type="number"
                    min={0}
                    max={90}
                    step={1}
                    name="auto_close_days"
                    defaultValue={String(s.auto_close_days ?? '')}
                    disabled={ro}
                  />
                  <em>days</em>
                </span>
              </label>
              <p className="tr-snote">A resolved ticket the requester has not confirmed closes by itself after this time.</p>
            </section>
          </div>
        </div>
      </form>
    </div>
  );
}
