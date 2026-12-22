// The Reports and Settings views of Ticket Management. IT-0086 refinement: Reports in the theme
// gradients, Settings laid out like Grid View's Vehicle Settings popup, Back inside each header.
// 14 Dec 2026 (Heeba): no SLA figures, SLA hours or escalation; Settings keeps only auto-close.
import { useState, type FormEvent } from 'react';
import { TkIcon } from './icons';
import { PRIORITIES, PRIORITY, STATUS, STATUSES, fmtCsv, sentence, shortId } from './format';
import { ANY_DATE, DateFilter, LOOK, MultiSelect, RIcon, dayOf, rangeOf, useOutside, type DateRange } from './ref-ui';
import { report } from '../../tickets';
import { FilterCount } from '../shared/FilterCount';
import type { TicketAction, TicketData } from './useTicketData';
import { REGIONS, RegionEditor, blankContact, contactProblem } from './RegionContacts';
import { useT } from '@iotify/ui';
import { NS, tt } from './locales';
import { exportExcel } from '../manage/grid/export';

// 17 Dec 2026, Heeba: no Back button in Reports and Settings: the ticket bar's icon tabs (Tickets
// table, Reports, Settings) switch the views; Esc still goes back to the table.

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
    'assignee',
    'reporter',
    'created',
    'reopened',
    'resolved',
    'resolution',
  ].map((k) => tt(`csv.${k}`));
}

/** 16 Dec 2026: the ticket columns and rows as an Excel (.xlsx) file (17 Dec: the only export). */
function exportXlsx(data: TicketData, rows = data.tickets) {
  const cols = ticketCols();
  exportExcel(
    tt('reports.title'),
    cols.map((label, i) => ({ label, value: (r: string[]) => r[i] ?? '' })),
    ticketRows(rows),
    `tickets-${new Date().toISOString().slice(0, 10)}`,
  );
}

function ticketRows(tickets: TicketData['tickets']): string[][] {
  return tickets.map((t) =>
    [
      shortId(t.id),
      t.subject,
      t.plate,
      t.category,
      t.priority,
      t.status,
      t.assignee,
      t.reporter,
      fmtCsv(t.created_at),
      t.reopen_count || 0,
      t.resolved_at ? fmtCsv(t.resolved_at) : '',
      t.resolution,
    ].map((v) => (v == null ? '' : String(v))),
  );
}

interface RFilters {
  created: DateRange;
  status: string[];
  prio: string[];
  cat: string[];
  veh: string[];
}
const NO_RFILTERS: RFilters = { created: ANY_DATE, status: [], prio: [], cat: [], veh: [] };

export function ReportsView({
  data,
  toast,
}: {
  data: TicketData;
  toast: (text: string) => void;
  /** No longer used (no Back button); kept so the callers need no change. */
  onBack?: () => void;
}) {
  const t = useT(NS);
  // 20 Dec 2026, Heeba: a filter for the report (created date, status, priority, category, source,
  // vehicle; Apply / Reset as the ticket filter); the figures, charts and Excel export follow it.
  const [filters, setFilters] = useState<RFilters>(NO_RFILTERS);
  const [draft, setDraft] = useState<RFilters | null>(null);
  const box = useOutside(!!draft, () => setDraft(null));
  const rows = data.tickets.filter((tk) => {
    const [from, to] = rangeOf(filters.created);
    const day = dayOf(tk.created_at);
    if (from && day < from) return false;
    if (to && day > to) return false;
    if (filters.status.length && !filters.status.includes(tk.status ?? 'Open')) return false;
    if (filters.prio.length && !filters.prio.includes(tk.priority ?? 'Medium')) return false;
    if (filters.cat.length && !filters.cat.includes(tk.category ?? 'Other')) return false;
    if (filters.veh.length && !filters.veh.includes(tk.plate ?? '')) return false;
    return true;
  });
  const active =
    (filters.created.mode !== 'any' ? 1 : 0) +
    (['status', 'prio', 'cat', 'veh'] as const).filter((k) => filters[k].length).length;
  const r = active ? report(rows) : data.report;
  const uniq = (list: (string | null | undefined)[]) => [...new Set(list.filter(Boolean) as string[])].sort();
  const opts = {
    status: STATUSES.map((s) => ({ value: s, label: sentence(s) })),
    prio: PRIORITIES.map((p) => ({ value: p, label: sentence(p) })),
    cat: uniq(data.tickets.map((tk) => tk.category)).map((c) => ({ value: c, label: sentence(c) })),
    veh: uniq(data.tickets.map((tk) => tk.plate)).map((p) => ({ value: p, label: p })),
  };
  // 20 Dec 2026, Heeba: the KPIs show the tickets per status (each status's own colour and icon)
  const count = new Map(r.byStatus);
  const statusTiles = STATUSES.map((s) => [s, count.get(s) ?? 0] as const);
  const tiles: [string, string | number, string, string, string][] = [
    [t('reports.total'), r.total, 'brand', 'ticket', t('reports.totalCap')],
    // 20 Dec 2026, Heeba: Avg resolution removed from the report
    [t('reports.reopened'), r.reopened, 'orange', 'reopen', t('reports.reopenedCap')],
    // 21 Dec 2026, Heeba: no From alerts tile and no Source filter (tickets and alerts are kept separate)
  ];
  return (
    <div id="view-reports">
      <section className="td-card" style={{ marginBottom: 10 }}>
        <header className="td-card__head">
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
              className={`tr-btn tr-btn--ghost tk-rfbtn${draft || active ? ' is-on' : ''}`}
              aria-expanded={!!draft}
              aria-haspopup="dialog"
              title={t('filter.reportTitle')}
              onClick={() => setDraft(draft ? null : filters)}
            >
              <RIcon name="funnel" size={14} />
              {t('filter.label')}
              <FilterCount n={active} />
            </button>
            {/* 17 Dec 2026, Heeba: the export is Excel only (the CSV button was removed). */}
            <button
              type="button"
              className="td-btn td-btn--ghost"
              id="btn-export-xlsx"
              onClick={() => {
                exportXlsx(data, rows);
                toast(t('toast.exported', { n: rows.length }));
              }}
            >
              <TkIcon name="download" size={15} />
              {t('reports.exportXlsx')}
            </button>
          </div>
        </header>
        {draft && (
          <div className="tr-filter tk-rfilter">
            <div className="tr-filter__box" role="dialog" aria-label={t('filter.reportTitle')} ref={box}>
              <div className="tr-filter__head">
                <span>{t('filter.reportTitle')}</span>
                <button type="button" className="tr-x" title={t('common.close')} aria-label={t('common.close')} onClick={() => setDraft(null)}>
                  <RIcon name="x" size={14} />
                </button>
              </div>
              <div className="tr-filter__grid">
                <div className="tr-filter__col">
                  <DateFilter icon="calendar" title={t('filter.created')} value={draft.created} onChange={(c) => setDraft({ ...draft, created: c })} />
                </div>
                <div className="tr-filter__col">
                  {(
                    [
                      ['status', 'status'],
                      ['prio', 'flag'],
                      ['cat', 'tag'],
                      ['veh', 'truck'],
                    ] as const
                  ).map(([k, icon]) => (
                    <div key={k} className="tr-frow">
                      <span className="tr-ficon">
                        <RIcon name={icon} size={14} />
                      </span>
                      <span className="tr-flabel">{t(`filter.${k}`)}</span>
                      <MultiSelect
                        label={t(`filter.${k}`)}
                        allText={t(`filter.${k}All`)}
                        search={t(`filter.${k}Search`)}
                        options={opts[k]}
                        value={draft[k]}
                        onChange={(val) => setDraft({ ...draft, [k]: val })}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="tr-filter__foot">
                <button type="button" className="tr-btn tr-btn--ghost" onClick={() => setDraft(NO_RFILTERS)}>
                  {t('common.reset')}
                </button>
                <button
                  type="button"
                  className="tr-btn"
                  onClick={() => {
                    setFilters(draft);
                    setDraft(null);
                  }}
                >
                  {t('common.apply')}
                </button>
              </div>
            </div>
          </div>
        )}
        <div className="td-card__body">
          <div className="tk-stiles" role="list" aria-label={t('reports.byStatus')}>
            {statusTiles.map(([s, n]) => (
              <div key={s} role="listitem" className={`tk-stile is-${LOOK[s] ?? 'open'}`}>
                <span className={`tk-stile__ico tr-pill is-${LOOK[s] ?? 'open'}`}>
                  <RIcon name={`s_${LOOK[s] ?? 'open'}`} size={15} stroke={2.4} />
                </span>
                <span className="tk-stile__txt">
                  <span className="tk-stile__lbl">{sentence(s)}</span>
                  <b className="tk-stile__val">{n}</b>
                </span>
              </div>
            ))}
          </div>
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
}: {
  data: TicketData;
  editing: boolean;
  setEditing: (on: boolean) => void;
  apply: (a: TicketAction) => Promise<{ id?: string }>;
  toast: (text: string) => void;
  /** No longer used (no Back button); kept so the callers need no change. */
  onBack?: () => void;
}) {
  const t = useT(NS);
  const s = data.settings;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ro = !editing;
  // India / Saudi Arabia contacts (16 Dec 2026, the brief): a saved row, else a blank one
  const savedContacts = () =>
    REGIONS.map((r) => data.contacts.find((c) => c.region === r.region) ?? blankContact(r.region));
  const [contacts, setContacts] = useState(savedContacts);
  // Edit / Cancel / a save show the saved values again
  const contactKey = editing ? 'edit' : JSON.stringify(data.contacts);
  const [shownKey, setShownKey] = useState(contactKey);
  if (shownKey !== contactKey) {
    setShownKey(contactKey);
    setContacts(savedContacts());
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const days = Number(f.get('auto_close_days'));
    if (!Number.isInteger(days) || days < 0 || days > 90) return setError(t('settings.daysRange'));
    const cleaned = contacts.map((c) => ({
      ...c,
      phone: c.phone?.trim() || null,
      email: c.email?.trim() || null,
      exceptions: (c.exceptions ?? []).map((e) => ({ ...e, note: e.note?.trim() || undefined })),
    }));
    for (const c of cleaned) {
      const p = contactProblem(c, t);
      if (p) return setError(p);
    }
    const next = {
      auto_close_days: days,
      support_email_response: s.support_email_response ?? null,
    };
    setBusy(true);
    apply({ kind: 'settings', settings: next, contacts: cleaned }).then(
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
            {/* 20 Dec 2026, Heeba: Email Support in one card to the right of Auto-close (both regions'
                addresses, the fixed reply line noted under them) */}
            <section className="tr-scard tr-scard--mail">
              <div className="tr-scard__head">
                <TkIcon name="mail" size={16} />
                {t('settings.emailGroup')}
              </div>
              <div className="tr-mailgrid">
              {contacts.map((c, i) => (
                <label key={c.region} className="tr-sfield tr-mailrow">
                  <span className="tr-slbl">
                    <span className="sc-reg__flag" aria-hidden="true">
                      {c.region}
                    </span>
                    {t(`contacts.region.${c.region}`)}
                    {c.demo && <span className="tr-demo">{t('mail.demo')}</span>}
                  </span>
                  <span className="tr-sin-wrap">
                    <input
                      className="tr-sin tr-sin--text"
                      type="email"
                      dir="ltr"
                      maxLength={120}
                      placeholder="support@company.com"
                      value={c.email ?? ''}
                      disabled={ro}
                      onChange={(e) => {
                        const email = e.target.value;
                        setContacts((list) => list.map((x, j) => (j === i ? { ...x, email, demo: false } : x)));
                      }}
                    />
                  </span>
                </label>
              ))}
              </div>
              <p className="tr-snote">{t('settings.emailGroupNote', { text: t('contacts.emailResponse') })}</p>
            </section>
            {/* 20 Dec 2026, Heeba ("edit the settings according to the current Email and Call options"): the
                regions' contacts in the order and parts the pop-ups show them: Call Support (phone, time zone,
                weekly schedule, exceptions that decide "Open now"), then Email Support (the address; the reply
                time under it is a fixed text, so the former response-time field is gone; its saved value is
                kept unchanged). Same table and checks (gps.support_contacts). */}
            <h3 className="tr-sgroup">
              <TkIcon name="phone" size={15} />
              {t('settings.callGroup')}
            </h3>
            {contacts.map((c, i) => (
              <RegionEditor
                key={`call-${c.region}`}
                part="call"
                value={c}
                disabled={ro}
                onChange={(n) => setContacts((list) => list.map((x, j) => (j === i ? n : x)))}
              />
            ))}
          </div>
        </div>
      </form>
    </div>
  );
}
