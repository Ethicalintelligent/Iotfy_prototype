// Administration › Ticket Management in the approved design (IT-0086 on dev/heeba, Heeba's request,
// 8 Dec 2026): TICKET_MANAGEMENT_STANDALONE.html › "Contact Support screen" — top bar (scope, Open /
// Resolved / All, search, filters, Create Support Ticket), ticket list with All / Unread / Read,
// conversation, details with progress steps, create drawer and filter pop-up.
// The design decides the look; the live module decides functionality and data: tickets, history,
// attachments, settings, priority (the severity scale), Source and alert type, SLA, assign, resolve,
// reopen, edit, delete, notifications, Reports and Settings (useTicketData, rules in ../../tickets.ts).
// Before IT-0086 the page was IT-0036's card grid (git history).
import { useEffect, useMemo, useState } from 'react';
import { useDetailTitle, type ScreenContext } from '@iotify/app-kit';
import { SmartTrackPage } from '../smart-track/kit';
import { TkIcon } from './icons';
import { DeleteConfirm, NoteDialog, Portal } from './dialogs';
import { CATEGORIES, PRIORITIES, PRIORITY, STATUSES, eventLook, isActive, sentence, shortId } from './format';
import { useTicketData, type Ticket } from './useTicketData';
import { ReportsView, SettingsView } from './views';
import { TicketDrawer } from './TicketDrawer';
import { Chat, Info, isUnreadEvent, lastChange } from './Conversation';
import { SupportCentre } from './SupportCentre';
import {
  ANY_DATE,
  DateFilter,
  Dropdown,
  MultiSelect,
  RIcon,
  StatusPill,
  ago,
  dayOf,
  rangeOf,
  useOutside,
  whenShort,
  type DateRange,
} from './ref-ui';
import './tickets.css';
import './tickets.fix.css';
import './ref.css';
import '../shared/header-26.css';
import { FilterCount } from '../shared/FilterCount';
import '../shared/compact-spacing.css';
import { useT } from '@iotify/ui';
import { NS, authorText, historyText } from './locales';

type View = 'tickets' | 'reports' | 'settings';
type Dialog =
  | { kind: 'form'; ticket: Ticket | null; preset?: Parameters<typeof TicketDrawer>[0]['preset'] }
  | { kind: 'note'; ticket: Ticket; note: 'resolve' | 'reopen' }
  | { kind: 'delete'; ticket: Ticket }
  | null;

interface Filters {
  created: DateRange;
  updated: DateRange;
  id: string;
  req: string[];
  veh: string[];
  status: string[];
  cat: string[];
  prio: string[];
  src: string[];
  asg: string[];
}
const NO_FILTERS: Filters = {
  created: ANY_DATE,
  updated: ANY_DATE,
  id: '',
  req: [],
  veh: [],
  status: [],
  cat: [],
  prio: [],
  src: [],
  asg: [],
};
const countFilters = (f: Filters) =>
  [
    f.created.mode !== 'any',
    f.updated.mode !== 'any',
    !!f.id.trim(),
    f.req,
    f.veh,
    f.status,
    f.cat,
    f.prio,
    f.src,
    f.asg,
  ].filter((x) => (Array.isArray(x) ? x.length > 0 : x)).length;
const inRange = (day: string, r: DateRange) => {
  const [a, b] = rangeOf(r);
  return (!a || day >= a) && (!b || day <= b);
};

export default function TicketsScreen({ companyId, readOnly }: ScreenContext) {
  const t = useT(NS);
  const tx = t;
  const { data, apply } = useTicketData(companyId, readOnly);
  // The page opens on the Support Centre landing page; its links open the ticket screen.
  const [landing, setLanding] = useState(true);
  const [view, setView] = useState<View>('tickets');
  const [scope, setScope] = useState<'mine' | 'all' | null>(null);
  const [tab, setTab] = useState<'open' | 'resolved' | 'all'>('all');
  const [read, setRead] = useState<'all' | 'unread' | 'read'>('all');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [draft, setDraft] = useState<Filters | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [bell, setBell] = useState(false);
  const [editSettings, setEditSettings] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; error: boolean; n: number } | null>(
    null,
  );
  const bellBox = useOutside(bell, () => setBell(false));
  const filterBox = useOutside(!!draft, () => setDraft(null));

  // Support team starts on everyone's tickets, requesters on their own (the reference's default).
  const sc = scope ?? (data.role === 'agent' ? 'all' : 'mine');
  const toast = (text: string, error = false) =>
    setToastMsg((p) => ({ text, error, n: (p?.n ?? 0) + 1 }));
  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), toastMsg.error ? 6000 : 2800);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  const unread = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of data.events)
      if (isUnreadEvent(e, data)) m.set(e.ticket_id, (m.get(e.ticket_id) ?? 0) + 1);
    return m;
  }, [data]);
  // Opening a ticket (its card or a notification) marks its new messages read for this user.
  const open = (id: string) => {
    setSelected(id);
    if (unread.has(id) && !data.readOnly)
      apply({ kind: 'read', id }).catch((msg: string) => toast(String(msg), true));
  };
  const isMine = (t: Ticket) =>
    (t.reporter_id != null && t.reporter_id === data.userId) || t.assignee === data.user;
  const updatedAt = (t: Ticket) => lastChange(t, data).at;

  // Scope + search + filters (the tab counts), then the tab and read choice (the list).
  const base = useMemo(() => {
    const s = q.trim().toLowerCase();
    const f = filters;
    return data.tickets
      .filter((t) => {
        if (sc === 'mine' && !isMine(t)) return false;
        if (
          s &&
          ![shortId(t.id), t.subject, t.plate, t.category, t.assignee, t.alert_type]
            .join(' ')
            .toLowerCase()
            .includes(s)
        )
          return false;
        if (f.id.trim() && !shortId(t.id).toLowerCase().includes(f.id.trim().toLowerCase()))
          return false;
        if (f.req.length && !f.req.includes(t.reporter || '—')) return false;
        if (f.veh.length && !f.veh.includes(t.asset_id ?? '')) return false;
        if (
          f.status.length &&
          !f.status.some((x) => (x === 'Overdue' ? t.overdue : t.status === x))
        )
          return false;
        if (f.cat.length && !f.cat.includes(t.category)) return false;
        if (f.prio.length && !f.prio.includes(t.priority ?? '')) return false;
        if (f.src.length && !f.src.includes(t.source ?? 'Manual')) return false;
        if (f.asg.length && !f.asg.includes(t.assignee || 'Unassigned')) return false;
        if (f.created.mode !== 'any' && !inRange(dayOf(t.created_at), f.created)) return false;
        if (f.updated.mode !== 'any' && !inRange(dayOf(updatedAt(t)), f.updated)) return false;
        return true;
      })
      .sort((a, b) => Date.parse(updatedAt(b) ?? '') - Date.parse(updatedAt(a) ?? ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, sc, q, filters]);
  const counts = {
    open: base.filter((t) => isActive(t)).length,
    resolved: base.filter((t) => !isActive(t)).length,
    all: base.length,
  };
  const list = base.filter(
    (t) =>
      (tab === 'all' || (tab === 'open' ? isActive(t) : !isActive(t))) &&
      (read === 'all' || (read === 'unread' ? unread.has(t.id) : !unread.has(t.id))),
  );
  const cur = data.tickets.find((t) => t.id === selected) ?? null;

  // Keep the selection while it is listed, else the first ticket of the list.
  useEffect(() => {
    if (!list.some((t) => t.id === selected)) setSelected(list[0]?.id ?? null);
    if (view === 'settings' && !data.can.settings) setView('tickets');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, sc, tab, read, q, filters]);

  // Support Centre: the user's own tickets, newest change first; a ticket opens on the ticket screen.
  const mine = useMemo(
    () =>
      data.tickets
        .filter(isMine)
        .sort((a, b) => Date.parse(updatedAt(b) ?? '') - Date.parse(updatedAt(a) ?? '')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );
  // every ticket the user can see, newest change first (the Support Centre card lists them all)
  const allSorted = useMemo(
    () => [...data.tickets].sort((a, b) => Date.parse(updatedAt(b) ?? '') - Date.parse(updatedAt(a) ?? '')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );
  const showTicket = (id: string) => {
    setLanding(false);
    setView('tickets');
    // a ticket that is not the user's own opens in All Users' Tickets, so it is in the list
    const tk = data.tickets.find((t) => t.id === id);
    setScope(tk && !isMine(tk) ? 'all' : 'mine');
    setTab('all');
    setRead('all');
    setQ('');
    setFilters(NO_FILTERS);
    open(id);
  };
  const toLanding = () => {
    setDraft(null);
    setBell(false);
    setDialog(null);
    setEditSettings(false);
    setView('tickets');
    setLanding(true);
  };
  // The ticket screen shows the shell's own breadcrumb: "← Support Centre › Support Tickets"
  // (Heeba's choice). The shell's back link re-opens this same page address, so the click is
  // caught here and brings the landing page back.
  useDetailTitle(landing ? null : t('page.tickets'));
  useEffect(() => {
    if (landing) return;
    const click = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('.ui-ph__back')) toLanding();
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, [landing]);
  // Escape on the ticket screen goes back to the Support Centre (the design), unless a pop-up is
  // open (it closes first) or the user is typing.
  useEffect(() => {
    if (landing || dialog || draft || bell) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const el = document.activeElement as HTMLElement | null;
      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT' ||
          el.isContentEditable)
      )
        return;
      if (document.querySelector('.st-tickets [role="listbox"], .st-tickets [role="dialog"]'))
        return;
      toLanding();
    };
    // Capture on the window runs before any pop-up's own Escape handler, and a listener added
    // while that Escape is still being handled (a drawer just closed) does not see it.
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [landing, dialog, draft, bell]);

  const fCount = countFilters(filters);
  const opts = useMemo(() => {
    const uniq = (xs: string[]) =>
      [...new Set(xs)].sort((a, b) => a.localeCompare(b)).map((x) => ({ value: x, label: x }));
    return {
      req: uniq(data.tickets.map((t) => t.reporter || '—')),
      veh: data.vehicles.map((v) => ({ value: v.id, label: v.plate })),
      status: [...STATUSES, 'Overdue'].map((s) => ({ value: s, label: sentence(s) })),
      cat: CATEGORIES.map((c) => ({ value: c, label: sentence(c) })),
      prio: PRIORITIES.map((p) => ({ value: p, label: sentence(p) })),
      src: ['Manual', 'Alert'].map((s) => ({ value: s, label: sentence(s) })),
      asg: uniq(data.tickets.map((t) => t.assignee || 'Unassigned')).map((o) => ({
        ...o,
        label: o.value === 'Unassigned' ? sentence(o.value) : o.label,
      })),
    };
  }, [data.tickets, data.vehicles]);
  const n = data.notifications.length;
  const closeDialog = () => setDialog(null);
  const fd = draft ?? filters;
  const setFd = (patch: Partial<Filters>) => setDraft((p) => ({ ...(p ?? filters), ...patch }));

  const bar = (
    <div className="tr-card tr-bar">
      <div className="tr-bar__left">
        <Dropdown
          className="tr-dd--scope"
          value={sc}
          label={t('bar.scope')}
          placeholder={t('bar.mine')}
          options={[
            { value: 'mine', label: t('bar.mine') },
            { value: 'all', label: t('bar.all') },
          ]}
          onChange={(v) => setScope(v as 'mine' | 'all')}
        />
        <div className="tr-tabs" role="tablist" aria-label={t('bar.statusTabs')}>
          {(
            [
              ['open', t('bar.tabOpen')],
              ['resolved', t('bar.tabResolved')],
              ['all', t('bar.tabAll')],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              className={`tr-tab${tab === k ? ' is-on' : ''}`}
              onClick={() => {
                setTab(k);
                setView('tickets');
              }}
            >
              {label}
              <em>{data.loading ? '–' : counts[k]}</em>
            </button>
          ))}
        </div>
        <span className="tr-demo" title={t('common.demoTitle')}>
          {t('common.demo')}
        </span>
      </div>
      <div className="tr-bar__right">
        <div className="tr-bar__tools">
          <label className="tr-search">
            <RIcon name="search" size={14} />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('bar.search')}
              aria-label={t('bar.searchAria')}
            />
            {q && (
              <button
                type="button"
                className="tr-search__x"
                aria-label={t('bar.clearSearch')}
                onClick={() => setQ('')}
              >
                <RIcon name="x" size={12} />
              </button>
            )}
          </label>
          <button
            type="button"
            className={`tr-fbtn${fCount || draft ? ' is-on' : ''}`}
            title={fCount ? t('bar.filtersOn', { n: fCount }) : t('bar.filters')}
            aria-label={fCount ? t('bar.filtersOn', { n: fCount }) : t('bar.filters')}
            aria-expanded={!!draft}
            onClick={() => setDraft(draft ? null : filters)}
          >
            <RIcon name="funnel" size={14} />
            <FilterCount n={fCount} />
          </button>
          <button
            type="button"
            className={`tr-ibtn${view === 'reports' ? ' is-on' : ''}`}
            title={t('bar.reports')}
            aria-label={t('bar.reports')}
            aria-pressed={view === 'reports'}
            onClick={() => setView(view === 'reports' ? 'tickets' : 'reports')}
          >
            <RIcon name="chart" size={14} />
          </button>
          {data.can.settings && (
            <button
              type="button"
              className={`tr-ibtn${view === 'settings' ? ' is-on' : ''}`}
              title={t('bar.settings')}
              aria-label={t('bar.settings')}
              aria-pressed={view === 'settings'}
              onClick={() => {
                setView(view === 'settings' ? 'tickets' : 'settings');
                setEditSettings(false);
              }}
            >
              <RIcon name="gear" size={14} />
            </button>
          )}
          <div className="tr-bell" ref={bellBox}>
            <button
              type="button"
              className={`tr-ibtn${bell ? ' is-on' : ''}`}
              title={t('bar.notifications')}
              aria-haspopup="true"
              aria-expanded={bell}
              aria-label={t('bar.notificationsNew', { n })}
              onClick={() => setBell((b) => !b)}
            >
              <RIcon name="bell" size={14} />
              {n > 0 && <em>{n > 9 ? '9+' : n}</em>}
            </button>
            {bell && (
              <div className="tr-bellpop" role="dialog" aria-label={t('bar.notifications')}>
                <div className="tr-bellpop__head">
                  <b>{t('bar.notificationsN', { n })}</b>
                  {n > 0 && !data.readOnly && (
                    <button
                      type="button"
                      className="tr-link"
                      onClick={() =>
                        apply({ kind: 'seen' }).then(
                          () => {
                            setBell(false);
                            toast(t('bar.allRead'));
                          },
                          (msg: string) => toast(msg, true),
                        )
                      }
                    >
                      {t('bar.markAllRead')}
                    </button>
                  )}
                </div>
                {n ? (
                  <ul className="tr-bellpop__list">
                    {data.notifications.map((e) => {
                      const [icon, tone] = eventLook(e);
                      return (
                        <li key={e.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setView('tickets');
                              setTab('all');
                              setRead('all');
                              setScope('all');
                              setBell(false);
                              open(e.ticket_id);
                            }}
                          >
                            <span className={`tr-bellpop__icon tone-${tone}`}>
                              <TkIcon name={icon} size={12} />
                            </span>
                            <span>
                              <b>
                                {shortId(e.ticket_id)} · {authorText(e.author)}
                              </b>
                              <span>{historyText(e.body)}</span>
                              <small>{whenShort(e.created_at)}</small>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="tr-empty">
                    <span className="tr-empty__icon">
                      <RIcon name="inbox" size={18} />
                    </span>
                    {t('bar.upToDate')}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        {data.can.create && (
          <button
            type="button"
            className="tr-create"
            onClick={() => setDialog({ kind: 'form', ticket: null })}
          >
            <RIcon name="plus" size={14} />
            <span>{t('bar.create')}</span>
          </button>
        )}
      </div>
    </div>
  );

  const filterPop = draft && (
    <div className="tr-filter">
      <div className="tr-filter__box" role="dialog" aria-label={t('filter.title')} ref={filterBox}>
        <div className="tr-filter__head">
          <span>{t('filter.title')}</span>
          <button
            type="button"
            className="tr-x"
            title={t('common.close')}
            aria-label={t('common.close')}
            onClick={() => setDraft(null)}
          >
            <RIcon name="x" size={14} />
          </button>
        </div>
        <div className="tr-filter__grid">
          <div className="tr-filter__col">
            <DateFilter
              icon="calendar"
              title={t('filter.created')}
              value={fd.created}
              onChange={(r) => setFd({ created: r })}
            />
            <DateFilter
              icon="calendar"
              title={t('filter.updated')}
              value={fd.updated}
              onChange={(r) => setFd({ updated: r })}
            />
          </div>
          <div className="tr-filter__col">
            <div className="tr-frow">
              <span className="tr-ficon">
                <RIcon name="hash" size={14} />
              </span>
              <span className="tr-flabel">{t('filter.ticketId')}</span>
              <input
                value={fd.id}
                onChange={(e) => setFd({ id: e.target.value })}
                placeholder={t('filter.idPlaceholder')}
                aria-label={t('filter.ticketId')}
              />
            </div>
            {(
              [
                ['req', 'user'],
                ['veh', 'truck'],
                ['status', 'status'],
                ['cat', 'tag'],
                ['prio', 'flag'],
                ['src', 'siren'],
                ['asg', 'user'],
              ] as const
            )
              .map(
                ([k, icon]) =>
                  [k, icon, t(`filter.${k}`), t(`filter.${k}All`), t(`filter.${k}Search`)] as const,
              )
              .map(([k, icon, label, all, search]) => (
              <div key={k} className="tr-frow">
                <span className="tr-ficon">
                  <RIcon name={icon} size={14} />
                </span>
                <span className="tr-flabel">{label}</span>
                <MultiSelect
                  label={label}
                  allText={all}
                  search={search}
                  options={opts[k]}
                  value={fd[k]}
                  onChange={(v) => setFd({ [k]: v } as Partial<Filters>)}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="tr-filter__foot">
          <button
            type="button"
            className="tr-btn tr-btn--ghost"
            onClick={() => setDraft(NO_FILTERS)}
          >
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
  );

  const side = (
    <section className="tr-card tr-side" aria-label={t('list.label')}>
      <div className="tr-side__head">
        <div className="tr-reads" role="tablist" aria-label={t('list.readStatus')}>
          {(
            [
              ['all', t('list.all')],
              ['unread', t('list.unread')],
              ['read', t('list.read')],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={read === k}
              className={`tr-read${read === k ? ' is-on' : ''}`}
              onClick={() => setRead(k)}
            >
              {label}
            </button>
          ))}
        </div>
        {sc === 'all' && !data.loading && !base.some((t) => !isMine(t)) && (
          <span className="tr-note">{t('list.noOthers')}</span>
        )}
      </div>
      <div className="tr-list" role="list">
        {data.loading || data.error ? (
          <div
            className={`tr-empty${data.error ? ' is-error' : ''}`}
            role={data.error ? 'alert' : undefined}
          >
            {data.error
              ? t('common.couldNotLoad', { error: data.error })
              : t('common.loading')}
          </div>
        ) : list.length ? (
          list.map((t) => {
            const nNew = unread.get(t.id) ?? 0;
            const pt = PRIORITY[t.priority ?? ''] ?? 'amber';
            return (
              <div key={t.id} role="listitem">
                <div
                  role="button"
                  tabIndex={0}
                  aria-current={selected === t.id}
                  aria-label={`${shortId(t.id)} · ${t.subject}`}
                  className={`tr-item${selected === t.id ? ' is-on' : sc === 'all' && isMine(t) ? ' is-mine' : ''}${nNew ? ' is-unread' : ''}`}
                  onClick={() => open(t.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      open(t.id);
                    }
                  }}
                >
                  <div className="tr-item__row">
                    {nNew > 0 && <span className="tr-dot" role="img" aria-label={tx('list.unreadTicket')} />}
                    <span className="tr-item__id">{shortId(t.id)}</span>
                    {sc === 'all' && isMine(t) && <span className="tr-own">{tx('list.myTicket')}</span>}
                    {nNew > 0 && (
                      <span
                        className="tr-replies"
                        title={nNew === 1 ? tx('list.newUpdate') : tx('list.newUpdates', { n: nNew })}
                      >
                        <RIcon name="msg" size={10} stroke={2.4} />
                        {nNew}
                      </span>
                    )}
                    <span className="tr-item__time">{ago(updatedAt(t))}</span>
                  </div>
                  <span className="tr-item__subj" title={t.subject}>
                    {t.subject}
                  </span>
                  <div className="tr-item__row tr-item__row--foot">
                    <span className="tr-item__meta">
                      <span className={`tr-prio tone-${pt}`}>{sentence(t.priority)}</span>
                      <span>
                        · <bdi>{t.plate}</bdi>
                      </span>
                      {t.source === 'Alert' && <RIcon name="siren" size={11} />}
                      {t.overdue && <span className="tr-late">{tx('list.overdue')}</span>}
                    </span>
                    <StatusPill status={t.status} small />
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="tr-empty">
            <span className="tr-empty__icon">
              <RIcon name="inbox" size={18} />
            </span>
            <b>{t('list.noneTitle')}</b>
            {q || fCount || read !== 'all' || tab !== 'all'
              ? t('list.tryAnother')
              : t('list.willShow')}
          </div>
        )}
      </div>
    </section>
  );

  return (
    <SmartTrackPage scope="st-tickets">
      {landing ? (
        <SupportCentre
          tickets={mine}
          allTickets={allSorted}
          loading={data.loading}
          error={data.error}
          unread={unread}
          updatedAt={updatedAt}
          canCreate={data.can.create}
          onOpenTicket={showTicket}
          onViewAll={() => setLanding(false)}
          onCreate={() => {
            setLanding(false);
            setDialog({ kind: 'form', ticket: null });
          }}
        />
      ) : (
        <div className="tr">
          {bar}
          {filterPop}
          {view === 'tickets' ? (
            <div className="tr-cols">
              {side}
              {cur ? (
                <>
                  <Chat
                    key={cur.id}
                    data={data}
                    ticket={cur}
                    apply={apply}
                    toast={toast}
                    onEdit={(t) => setDialog({ kind: 'form', ticket: t })}
                    onDelete={(t) => setDialog({ kind: 'delete', ticket: t })}
                    onReopen={(t) => setDialog({ kind: 'note', ticket: t, note: 'reopen' })}
                    onFollowUp={(t) =>
                      setDialog({
                        kind: 'form',
                        ticket: null,
                        preset: {
                          subject: tx('followUp.subject', { subject: t.subject }).slice(0, 120),
                          asset_id: t.asset_id ?? '',
                          category: t.category,
                          priority: t.priority ?? 'Medium',
                          description: tx('followUp.description', { id: shortId(t.id) }),
                        },
                      })
                    }
                  />
                  <Info
                    data={data}
                    ticket={cur}
                    apply={apply}
                    toast={toast}
                    onResolve={(t) => setDialog({ kind: 'note', ticket: t, note: 'resolve' })}
                  />
                </>
              ) : (
                <div
                  className="tr-card tr-empty"
                  style={{ gridColumn: '2 / -1', justifyContent: 'center' }}
                >
                  <span className="tr-empty__icon">
                    <RIcon name="msg" size={18} />
                  </span>
                  <b>{t('list.selectTitle')}</b>
                  {t('list.selectText')}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="tr-panel">
                {view === 'reports' && (
                  <ReportsView data={data} toast={toast} onBack={() => setView('tickets')} />
                )}
                {view === 'settings' && (
                  <SettingsView
                    data={data}
                    editing={editSettings}
                    setEditing={setEditSettings}
                    apply={apply}
                    toast={toast}
                    onBack={() => {
                      setEditSettings(false);
                      setView('tickets');
                    }}
                  />
                )}
              </div>
            </>
          )}
        </div>
      )}

      {dialog?.kind === 'form' && (
        <TicketDrawer
          key={dialog.ticket?.id ?? 'new'}
          data={data}
          ticket={dialog.ticket}
          preset={dialog.preset}
          apply={apply}
          toast={toast}
          onClose={closeDialog}
          onCreated={(id, ids) => {
            closeDialog();
            setTab('all');
            setRead('all');
            setQ('');
            setFilters(NO_FILTERS);
            setView('tickets');
            setSelected(id);
            toast(
              ids.length > 1
                ? t('toast.createdMany', { n: ids.length, ids: ids.map(shortId).join(', ') })
                : t('toast.created', { id: shortId(id) }),
            );
          }}
          onSaved={(t) => {
            closeDialog();
            toast(tx('toast.saved', { id: shortId(t.id) }));
          }}
        />
      )}
      {dialog?.kind === 'note' && (
        <NoteDialog
          ticket={dialog.ticket}
          kind={dialog.note}
          apply={apply}
          onClose={closeDialog}
          onDone={() => {
            closeDialog();
            toast(
              t(dialog.note === 'resolve' ? 'toast.resolved' : 'toast.reopened', {
                id: shortId(dialog.ticket.id),
              }),
            );
          }}
        />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteConfirm
          ticket={dialog.ticket}
          apply={apply}
          onClose={closeDialog}
          onDone={() => {
            if (selected === dialog.ticket.id) setSelected(null);
            closeDialog();
            toast(t('toast.deleted', { id: shortId(dialog.ticket.id) }));
          }}
        />
      )}
      {toastMsg && (
        <Portal>
          <div className="td-toast" role={toastMsg.error ? 'alert' : 'status'} key={toastMsg.n}>
            <TkIcon name={toastMsg.error ? 'warn' : 'done'} size={18} />
            <span>{toastMsg.text}</span>
          </div>
        </Portal>
      )}
    </SmartTrackPage>
  );
}
