// The Reports and Settings views of Ticket Management. IT-0086 refinement: Reports in the theme
// gradients, Settings laid out like Grid View's Vehicle Settings popup, Back inside each header.
// 14 Dec 2026 (Heeba): no SLA figures, SLA hours or escalation; Settings keeps only auto-close.
import { useState, type FormEvent } from 'react';
import { TkIcon } from './icons';
import { RIcon } from './ref-ui';
import { PRIORITY, STATUS, fmtCsv, sentence, shortId } from './format';
import type { TicketAction, TicketData } from './useTicketData';
import { useT } from '@iotify/ui';
import { NS, tt } from './locales';
import { exportExcel } from '../manage/grid/export';

/** Back to the ticket list, inside the section's own header (IT-0086 refinement). */
function BackBtn({ onBack }: { onBack: () => void }) {
  const t = useT(NS);
  return (
    <button
      type="button"
      className="tr-ibtn tr-back"
      aria-label={t('reports.back')}
      title={t('reports.back')}
      onClick={onBack}
    >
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
              <span>
                {names ? (label === 'Unassigned' ? sentence(label) : label) : sentence(label)}
              </span>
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

function ticketCols() {
  // Headers in the language shown; the values stay as stored.
  return [
    'id',
    'subject',
    'plate',
    'category',
    'priority',
    'status',
    'source',
    'alert',
    'assignee',
    'reporter',
    'created',
    'reopened',
    'resolved',
    'resolution',
  ].map((k) => tt(`csv.${k}`));
}

function exportCsv(data: TicketData) {
  const cols = ticketCols();
  const q = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cols.join(',')].concat(ticketRows(data).map((r) => r.map(q).join(',')));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv' }));
  a.download = `tickets-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** 16 Dec 2026: the same columns and rows as the CSV, as an Excel (.xlsx) file. */
function exportXlsx(data: TicketData) {
  const cols = ticketCols();
  exportExcel(
    tt('reports.title'),
    cols.map((label, i) => ({ label, value: (r: string[]) => r[i] ?? '' })),
    ticketRows(data),
    `tickets-${new Date().toISOString().slice(0, 10)}`,
  );
}

function ticketRows(data: TicketData): string[][] {
  return data.tickets.map((t) =>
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
      t.reopen_count || 0,
      t.resolved_at ? fmtCsv(t.resolved_at) : '',
      t.resolution,
    ].map((v) => (v == null ? '' : String(v))),
  );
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
  const t = useT(NS);
  const r = data.report;
  const tiles: [string, string | number, string, string, string][] = [
    [t('reports.total'), r.total, 'brand', 'ticket', t('reports.totalCap')],
    [t('reports.open'), r.open, 'blue', 'open', t('reports.openCap')],
    [
      t('reports.avg'),
      r.avgResolutionH == null ? '—' : t('reports.hours', { n: r.avgResolutionH }),
      'purple',
      'clock',
      t('reports.avgCap'),
    ],
    [t('reports.reopened'), r.reopened, 'orange', 'reopen', t('reports.reopenedCap')],
    [t('reports.fromAlerts'), r.fromAlerts, 'teal', 'siren', t('reports.fromAlertsCap')],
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
            <h2 className="td-card__title">{t('reports.title')}</h2>
            <p className="td-card__sub">{t('reports.sub')}</p>
          </div>
          <div className="td-card__right">
            <button
              type="button"
              className="td-btn td-btn--ghost"
              id="btn-export"
              onClick={() => {
                exportCsv(data);
                toast(t('toast.exported', { n: data.tickets.length }));
              }}
            >
              <TkIcon name="download" size={15} />
              {t('reports.export')}
            </button>
            <button
              type="button"
              className="td-btn td-btn--ghost"
              id="btn-export-xlsx"
              onClick={() => {
                exportXlsx(data);
                toast(t('toast.exported', { n: data.tickets.length }));
              }}
            >
              <TkIcon name="download" size={15} />
              {t('reports.exportXlsx')}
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
        <Bars
          title={t('reports.byStatus')}
          rows={r.byStatus}
          toneOf={(s) => STATUS[s]?.tone ?? 'gray'}
        />
        <Bars
          title={t('reports.byPriority')}
          rows={r.byPriority}
          toneOf={(p) => PRIORITY[p] ?? 'gray'}
        />
        <Bars title={t('reports.byCategory')} rows={r.byCategory} toneOf={() => 'brand'} />
      </div>
    </div>
  );
}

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
  const t = useT(NS);
  const s = data.settings;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ro = !editing;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const days = Number(f.get('auto_close_days'));
    if (!Number.isInteger(days) || days < 0 || days > 90) return setError(t('settings.daysRange'));
    const phone = String(f.get('support_phone') ?? '').trim();
    const hours = String(f.get('support_hours') ?? '').trim();
    if (phone && !/^\+?[0-9 ()-]{4,30}$/.test(phone)) return setError(t('settings.phoneInvalid'));
    if (hours.length > 100) return setError(t('settings.hoursLong'));
    const reply = String(f.get('support_email_response') ?? '').trim();
    if (reply.length > 100) return setError(t('settings.replyLong'));
    const next = {
      auto_close_days: days,
      support_phone: phone || null,
      support_hours: hours || null,
      support_email_response: reply || null,
    };
    setBusy(true);
    apply({ kind: 'settings', settings: next }).then(
      () => {
        setBusy(false);
        setError(null);
        setEditing(false);
        toast(t('toast.settingsSaved'));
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
            <h2>{t('settings.title')}</h2>
            <p>{t('settings.sub')}</p>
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
                    setEditing(false);
                  }}
                >
                  {t('common.cancel')}
                </button>
                <button type="submit" className="tr-btn" disabled={busy}>
                  <TkIcon name="done" size={14} />
                  {t('common.save')}
                </button>
              </>
            ) : (
              <button type="button" className="tr-btn" id="s-edit" onClick={() => setEditing(true)}>
                <TkIcon name="edit" size={14} />
                {t('common.edit')}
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
                <TkIcon name="done" size={16} />
                {t('settings.autoClose')}
              </div>
              <label className="tr-sfield">
                <span className="tr-slbl">{t('settings.closeAfter')}</span>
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
                  <em>{t('settings.days')}</em>
                </span>
              </label>
              <p className="tr-snote">{t('settings.autoNote')}</p>
            </section>
            {/* 15 Dec 2026, Heeba: the Call Support number and hours (Support Centre › Call drawer). */}
            <section className="tr-scard">
              <div className="tr-scard__head">
                <TkIcon name="phone" size={16} />
                {t('settings.call')}
              </div>
              <label className="tr-sfield">
                <span className="tr-slbl">{t('settings.phone')}</span>
                <span className="tr-sin-wrap">
                  <input
                    className="tr-sin tr-sin--text"
                    type="tel"
                    name="support_phone"
                    maxLength={30}
                    placeholder={t('settings.phonePh')}
                    defaultValue={s.support_phone ?? ''}
                    disabled={ro}
                  />
                </span>
              </label>
              <label className="tr-sfield">
                <span className="tr-slbl">{t('settings.hours')}</span>
                <span className="tr-sin-wrap">
                  <input
                    className="tr-sin tr-sin--text"
                    type="text"
                    name="support_hours"
                    maxLength={100}
                    placeholder={t('settings.hoursPh')}
                    defaultValue={s.support_hours ?? ''}
                    disabled={ro}
                  />
                </span>
              </label>
              <p className="tr-snote">{t('settings.callNote')}</p>
            </section>
            {/* 16 Dec 2026, Heeba: the Email Support response time (Support Centre › Email Support). */}
            <section className="tr-scard">
              <div className="tr-scard__head">
                <TkIcon name="mail" size={16} />
                {t('settings.email')}
              </div>
              <label className="tr-sfield">
                <span className="tr-slbl">{t('settings.reply')}</span>
                <span className="tr-sin-wrap">
                  <input
                    className="tr-sin tr-sin--text"
                    type="text"
                    name="support_email_response"
                    maxLength={100}
                    placeholder={t('settings.replyPh')}
                    defaultValue={s.support_email_response ?? ''}
                    disabled={ro}
                  />
                </span>
              </label>
              <p className="tr-snote">{t('settings.emailNote')}</p>
            </section>
          </div>
        </div>
      </form>
    </div>
  );
}
