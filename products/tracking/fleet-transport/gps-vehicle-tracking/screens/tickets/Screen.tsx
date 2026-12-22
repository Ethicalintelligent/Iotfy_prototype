// Administration › Ticket Management in the approved design (IT-0086 on dev/heeba, Heeba's request,
// 8 Dec 2026): TICKET_MANAGEMENT_STANDALONE.html › "Contact Support screen" — top bar (scope, Open /
// Resolved / All, search, filters, Create Support Ticket), ticket list with All / Unread / Read,
// conversation, details with progress steps, create drawer and filter pop-up.
// The design decides the look; the live module decides functionality and data: tickets, history,
// attachments, settings (auto-close), priority (the severity scale), resolve, reopen, field-level edit
// in Ticket Details, delete (no SLA, Source or Assign To since 14 Dec 2026), notifications, Reports and Settings (useTicketData, rules in ../../tickets.ts).
// Before IT-0086 the page was IT-0036's card grid (git history).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useDetailTitle, type ScreenContext } from '@iotify/app-kit';
import { SmartTrackPage } from '../smart-track/kit';
import { TkIcon } from './icons';
import { DeleteConfirm, Portal, VisitDialog } from './dialogs';
import { ActionConfirm } from './ActionDialog';
import { ALL_CATEGORIES, DEFAULT_FEATURE, PRIORITIES, PRIORITY, STATUSES, featureName, isActive, sentence, shortId } from './format';
import { OPEN_TICKET_KEY, useTicketData, type Ticket } from './useTicketData';
import { ReportsView, SettingsView } from './views';
import { TicketDrawer } from './TicketDrawer';
import { EditDrawer } from './EditDrawer';
import { Chat, Info, LastEdited, StatusMenu, ViewTicketMeta, isUnreadEvent, lastChange } from './Conversation';
import { ActivityHistory } from './Activity';
import { SupportCentre } from './SupportCentre';
import { TicketVehiclePopup } from './VehiclePopup';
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
  type DateRange,
} from './ref-ui';
import './tickets.css';
import './tickets.fix.css';
import './ref.css';
import '../shared/header-26.css';
import { FilterCount } from '../shared/FilterCount';
import '../shared/compact-spacing.css';
import { useT } from '@iotify/ui';
import { NS } from './locales';

type View = 'tickets' | 'reports' | 'settings';
type Dialog =
  | { kind: 'form'; preset?: Parameters<typeof TicketDrawer>[0]['preset'] }
  | { kind: 'edit'; ticket: Ticket }
  | { kind: 'note'; ticket: Ticket; note: 'resolve' | 'reopen' }
  /** A status change from the details panel or Confirm resolution (comment and files, 16 Dec 2026). */
  | { kind: 'status'; ticket: Ticket; status: string }
  | { kind: 'visit'; ticket: Ticket; reschedule: boolean }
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
  // 15 Dec 2026 (Heeba's brief): a ticket row on the landing page opens the ticket's existing details
  // (conversation + details panel) in a large right-hand drawer over the table; closing it keeps the
  // table's scope, tabs, status, search and filters.
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [view, setView] = useState<View>('tickets');
  // 16 Dec 2026 (the brief): personal views All / My tickets (created by me) / Assigned to me, and
  // single Status and Priority dropdowns in the bar ('' = all), working with the tabs, search and filters.
  const [scope, setScope] = useState<'all' | 'created' | 'assigned' | 'alerts'>('all');
  const [statusSel, setStatusSel] = useState('');
  const [prioSel, setPrioSel] = useState('');
  const [tab, setTab] = useState<'open' | 'resolved' | 'all'>('all');
  const [read, setRead] = useState<'all' | 'unread' | 'read'>('all');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [draft, setDraft] = useState<Filters | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [editSettings, setEditSettings] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  // the vehicle whose Grid View popup is open (Ticket Details › plate, 15 Dec 2026)
  const [vehiclePopup, setVehiclePopup] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; error: boolean; n: number } | null>(
    null,
  );
  const filterBox = useOutside(!!draft, () => setDraft(null));

  // Starts on everyone's tickets (one design for every user, the Company Admin's; 14 Dec 2026).
  const sc = scope;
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
  // My tickets = Created By (the reporter) is the user; Assigned to me = Assigned To is the user.
  const createdByMe = (t: Ticket) => t.reporter_id != null && t.reporter_id === data.userId;
  const assignedToMe = (t: Ticket) => !!t.assignee && t.assignee === data.user;
  const updatedAt = (t: Ticket) => lastChange(t, data).at;

  // Scope + search + filters (the tab counts), then the tab and read choice (the list).
  const base = useMemo(() => {
    const s = q.trim().toLowerCase();
    const f = filters;
    return data.tickets
      .filter((t) => {
        if (sc === 'created' && !createdByMe(t)) return false;
        if (sc === 'assigned' && !assignedToMe(t)) return false;
        // 21 Dec 2026, Heeba: tickets raised from the Alerts page's Create ticket
        if (sc === 'alerts' && t.source !== 'Alert') return false;
        if (statusSel && t.status !== statusSel) return false;
        if (prioSel && t.priority !== prioSel) return false;
        if (
          s &&
          ![shortId(t.id), t.subject, t.plate, t.category]
            .join(' ')
            .toLowerCase()
            .includes(s)
        )
          return false;
        if (f.id.trim() && !shortId(t.id).toLowerCase().includes(f.id.trim().toLowerCase()))
          return false;
        if (f.req.length && !f.req.includes(t.reporter || '—')) return false;
        if (f.veh.length && !f.veh.includes(t.asset_id ?? '')) return false;
        if (f.status.length && !f.status.includes(t.status ?? '')) return false;
        if (f.cat.length && !f.cat.includes(t.category)) return false;
        if (f.prio.length && !f.prio.includes(t.priority ?? '')) return false;
        if (f.created.mode !== 'any' && !inRange(dayOf(t.created_at), f.created)) return false;
        if (f.updated.mode !== 'any' && !inRange(dayOf(updatedAt(t)), f.updated)) return false;
        return true;
      })
      .sort((a, b) => Date.parse(updatedAt(b) ?? '') - Date.parse(updatedAt(a) ?? ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, sc, q, filters, statusSel, prioSel]);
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
  // The Support Centre landing page's table follows the bar (15 Dec 2026, Heeba: the bar lives on the landing page).
  const landingList = base.filter((t) => tab === 'all' || (tab === 'open' ? isActive(t) : !isActive(t)));
  const cur = data.tickets.find((t) => t.id === selected) ?? null;

  // Keep the selection while it is listed, else the first ticket of the list.
  useEffect(() => {
    if (!list.some((t) => t.id === selected)) setSelected(list[0]?.id ?? null);
    if (view === 'settings' && !data.can.settings) setView('tickets');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, sc, tab, read, q, filters, statusSel, prioSel]);

  // Support Centre: the user's own tickets, newest change first; a ticket opens on the ticket screen.
  const mine = useMemo(
    () =>
      data.tickets
        .filter(isMine)
        .sort((a, b) => Date.parse(updatedAt(b) ?? '') - Date.parse(updatedAt(a) ?? '')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );
  const showTicket = (id: string) => {
    setLanding(false);
    setView('tickets');
    // a ticket that is not the user's own opens in All Users' Tickets, so it is in the list
    const tk = data.tickets.find((t) => t.id === id);
    setRead('all');
    if (!landingList.some((t) => t.id === id)) {
      setScope('all');
      setTab('all');
      setQ('');
      setFilters(NO_FILTERS);
      setStatusSel('');
      setPrioSel('');
    }
    open(id);
  };
  const toLanding = () => {
    setDraft(null);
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
    if (landing || dialog || draft) return;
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
  }, [landing, dialog, draft]);

  useEffect(() => {
    if (!drawerId || dialog || vehiclePopup) return;
    // an Escape that just closed a dialog on top (still being dispatched) must not close the drawer too
    const since = performance.now();
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.timeStamp < since) return;
      if (document.querySelector('.st-tickets [role="listbox"], .st-tickets [role="menu"]')) return;
      if (document.querySelectorAll('.st-tickets [role="dialog"]').length > 1) return;
      setDrawerId(null);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [drawerId, dialog, vehiclePopup]);
  const openDrawer = (id: string) => {
    setDrawerId(id);
    if (unread.has(id) && !data.readOnly)
      apply({ kind: 'read', id }).catch((msg: string) => toast(String(msg), true));
  };
  // 21 Dec 2026, Heeba: the Alerts page's ticket button opens that ticket here (From alerts list + its drawer).
  useEffect(() => {
    let id: string | null = null;
    try {
      id = sessionStorage.getItem(OPEN_TICKET_KEY);
    } catch {
      /* storage blocked */
    }
    if (!id || !data.tickets.some((x) => x.id === id)) return;
    try {
      sessionStorage.removeItem(OPEN_TICKET_KEY);
    } catch {
      /* storage blocked */
    }
    setScope('alerts');
    setTab('all');
    openDrawer(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.tickets]);
  const drawerTicket = drawerId ? (data.tickets.find((x) => x.id === drawerId) ?? null) : null;

  // The existing Ticket Details (conversation + details panel) for a ticket: the ticket screen and the
  // landing page's drawer show the same components.
  const details = (tk: Ticket, inDrawer = false) => (
    <>
      <Chat
        key={tk.id}
        activity={inDrawer ? (
            <ActivityHistory
              data={data}
              ticket={tk}
              apply={apply}
              toast={toast}
              headTools={
                // 20 Dec 2026 (Service Desk brief #7): the current status beside Change status (shown only here)
                <>
                  <StatusPill status={tk.status} small />
                  <StatusMenu
                    ticket={tk}
                    onResolve={(t) => setDialog({ kind: 'note', ticket: t, note: 'resolve' })}
                    onVisit={(t, reschedule) => setDialog({ kind: 'visit', ticket: t, reschedule })}
                    onStatus={(t, status) => setDialog({ kind: 'status', ticket: t, status })}
                  />
                </>
              }
            />
          ) : undefined}
        data={data}
        ticket={tk}
        apply={apply}
        toast={toast}
        onReopen={(t) => setDialog({ kind: 'note', ticket: t, note: 'reopen' })}
        onStatus={(t, status) => setDialog({ kind: 'status', ticket: t, status })}
        onFollowUp={(t) =>
          setDialog({
            kind: 'form',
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
        ticket={tk}
        apply={apply}
        toast={toast}
        onResolve={(t) => setDialog({ kind: 'note', ticket: t, note: 'resolve' })}
        onStatus={(t, status) => setDialog({ kind: 'status', ticket: t, status })}
        onVisit={(t, reschedule) => setDialog({ kind: 'visit', ticket: t, reschedule })}
        onEdit={(t) => setDialog({ kind: 'edit', ticket: t })}
        onDelete={(t) => setDialog({ kind: 'delete', ticket: t })}
        onVehicle={setVehiclePopup}
        showDescription={inDrawer}
      />
    </>
  );

  const fCount = countFilters(filters);
  const opts = useMemo(() => {
    const uniq = (xs: string[]) =>
      [...new Set(xs)].sort((a, b) => a.localeCompare(b)).map((x) => ({ value: x, label: x }));
    return {
      req: uniq(data.tickets.map((t) => t.reporter || '—')),
      veh: data.vehicles.map((v) => ({ value: v.id, label: v.plate })),
      status: STATUSES.map((s) => ({ value: s, label: sentence(s) })),
      cat: ALL_CATEGORIES.map((c) => ({ value: c, label: sentence(c) })),
      prio: PRIORITIES.map((p) => ({ value: p, label: sentence(p) })),
    };
  }, [data.tickets, data.vehicles]);
  const closeDialog = () => setDialog(null);
  const fd = draft ?? filters;
  const setFd = (patch: Partial<Filters>) => setDraft((p) => ({ ...(p ?? filters), ...patch }));

  // 15 Dec 2026, Heeba: the bar sits in the Support Centre's Support Tickets card head (inline), with the
  // card's status dropdown after Open / Resolved / All.
  const renderBar = (extra?: ReactNode, inline = false) => (
    <div className={inline ? 'tr-bar tr-bar--inline' : 'tr-card tr-bar'}>
      <div className="tr-bar__left">
        <Dropdown
          className="tr-dd--scope"
          value={sc}
          label={t('bar.scope')}
          placeholder={t('bar.all')}
          options={[
            { value: 'all', label: t('bar.all') },
            { value: 'created', label: t('bar.mine') },
            { value: 'assigned', label: t('bar.assigned') },
            { value: 'alerts', label: t('bar.fromAlerts') },
          ]}
          onChange={(v) => setScope(v as 'all' | 'created' | 'assigned' | 'alerts')}
        />
        {/* 16 Dec 2026, Heeba: All / Open / Resolved as a dropdown (counts in the options) so the bar fits one line */}
        <Dropdown
          className="tr-dd--tabs"
          value={tab}
          label={t('bar.statusTabs')}
          placeholder={t('bar.tabAll')}
          options={(
            [
              ['all', t('bar.tabAll')],
              ['open', t('bar.tabOpen')],
              ['resolved', t('bar.tabResolved')],
            ] as const
          ).map(([k, label]) => ({ value: k, label: `${label} (${data.loading ? '–' : counts[k]})` }))}
          onChange={(v) => {
            setTab(v as typeof tab);
            setView('tickets');
          }}
        />
        {extra}
      </div>
      <div className="tr-bar__right">
        <div className="tr-bar__tools">
          <Dropdown
            className="tr-dd--bar"
            value={statusSel}
            label={t('bar.statusDd')}
            placeholder={t('bar.allStatuses')}
            options={[{ value: '', label: t('bar.allStatuses') }, ...STATUSES.map((s) => ({ value: s, label: sentence(s) }))]}
            onChange={setStatusSel}
          />
          <Dropdown
            className="tr-dd--bar"
            value={prioSel}
            label={t('bar.prioDd')}
            placeholder={t('bar.allPriorities')}
            options={[{ value: '', label: t('bar.allPriorities') }, ...[...PRIORITIES].reverse().map((p) => ({ value: p, label: sentence(p) }))]}
            onChange={setPrioSel}
          />
          {(statusSel || prioSel || sc !== 'all') && (
            <button
              type="button"
              className="tr-bar__clear"
              title={t('bar.clearTitle')}
              onClick={() => {
                setStatusSel('');
                setPrioSel('');
                setScope('all');
              }}
            >
              {t('bar.clear')}
            </button>
          )}
          <label className="tr-search">
            <RIcon name="search" size={14} />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('bar.search')}
              aria-label={t('bar.searchAria')}
            />
            {/* 15 Dec 2026, Heeba: the Demo data tag inside the search box (Tracking's list search), no longer floating in the bar */}
            <span className="tr-demo" title={t('common.demoTitle')}>
              {t('common.demo')}
            </span>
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
          {/* Table view beside Reports and Settings (15 Dec 2026, Heeba): lit while the tickets table shows */}
          <button
            type="button"
            className={`tr-ibtn${view === 'tickets' ? ' is-on' : ''}`}
            title={t('bar.table')}
            aria-label={t('bar.table')}
            aria-pressed={view === 'tickets'}
            onClick={() => {
              setView('tickets');
              setEditSettings(false);
            }}
          >
            <RIcon name="table" size={14} />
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
        </div>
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
      {vehiclePopup && (
        <TicketVehiclePopup
          companyId={companyId}
          vehicleId={vehiclePopup}
          onClose={() => setVehiclePopup(null)}
        />
      )}
      {landing ? (
        <div className="tr tr--landing">
          <SupportCentre
            tickets={mine}
            allTickets={landingList}
            hideAlertTag={sc === 'alerts'}
            loading={data.loading}
            error={data.error}
            unread={unread}
            updatedAt={updatedAt}
            canCreate={data.can.create}
            companyId={companyId}
            role={data.role}
            onOpenTicket={openDrawer}
            onEditTicket={(t) => setDialog({ kind: 'edit', ticket: t })}
            onDeleteTicket={(t) => setDialog({ kind: 'delete', ticket: t })}
            panel={
              view === 'tickets' ? null : (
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
              )
            }
            contacts={data.contacts}
            features={data.features}
            featureOf={(tk) =>
              featureName(tk.feature, data.features.find((f) => f.id === (tk.feature || DEFAULT_FEATURE))?.name)
            }
            createdByOf={(tk) =>
              `${tk.reporter || '—'}${tk.reporter_id != null && tk.reporter_id === data.userId ? t('common.youSuffix') : ''}`
            }
            toolbar={(dd) => renderBar(dd, true)}
            toolbarPop={filterPop || null}
            onCreate={() => {
              setDialog({ kind: 'form' });
            }}
          />
        </div>
      ) : (
        <div className="tr">
            <div className="tr-cols">
              {side}
              {cur ? (
                details(cur)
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
        </div>
      )}

      {landing && drawerTicket && (
        <Portal>
          <div className="tr-drawer__scrim tr-tkdrawer__scrim" onClick={() => setDrawerId(null)} />
          <div
            className="tr-drawer tr-tkdrawer"
            role="dialog"
            aria-modal="true"
            aria-label={t('drawerView.title', { id: shortId(drawerTicket.id) })}
          >
            {/* header in the other Support drawers' style (15 Dec 2026, Heeba): which ticket (ID · subject) and its status; priority, vehicle and the rest only in the details panel (no repeats) */}
            <div className="tr-drawer__head tr-tkdrawer__head">
              <span className="tr-drawer__icon">
                <RIcon name="tag" size={17} />
              </span>
              <div className="tr-tkdrawer__titles">
                <div className="tr-drawer__title">{t('drawerView.heading')}</div>
                {/* 21 Dec 2026, Heeba's View Ticket redesign: ID, priority badge and Created on (the subject
                    is the details panel's green band) */}
                <ViewTicketMeta ticket={drawerTicket} />
              </div>
              <div className="tr-tkdrawer__meta">
                {/* 20 Dec 2026, Heeba: last edited by / on moved here from the details list */}
                <LastEdited t={drawerTicket} data={data} />
                {/* 16 Dec 2026, Heeba: invented demo tickets carry a Demo tag (gps.tickets.demo, core 044) instead of "Demo ticket:" in the description */}
                {drawerTicket.demo && (
                  <span className="tr-demo tr-tkdemo" title={t('common.demoTitle')}>
                    {t('mail.demo')}
                  </span>
                )}
                {/* 20 Dec 2026 (Service Desk brief #7): the status shows once, beside Change status in
                    the Ticket Activity History heading, not here */}
              </div>
              <button
                type="button"
                className="tr-x"
                title={tx('common.close')}
                aria-label={tx('common.close')}
                onClick={() => setDrawerId(null)}
              >
                <RIcon name="x" size={14} />
              </button>
            </div>
            <div className="tr tr--drawer">
              <div className="tr-cols tr-cols--drawer">{details(drawerTicket, true)}</div>
            </div>
          </div>
        </Portal>
      )}
      {dialog?.kind === 'form' && (
        <TicketDrawer
          data={data}
          preset={dialog.preset}
          apply={apply}
          toast={toast}
          onClose={closeDialog}
          onCreated={(id, ids) => {
            closeDialog();
            if (landing) setDrawerId(id);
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
        />
      )}
      {dialog?.kind === 'edit' && (
        <EditDrawer
          data={data}
          ticket={data.tickets.find((x) => x.id === dialog.ticket.id) ?? dialog.ticket}
          apply={apply}
          toast={toast}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'note' && (
        <ActionConfirm
          title={t(dialog.note === 'resolve' ? 'note.resolveTitle' : 'note.reopenTitle', {
            id: shortId(dialog.ticket.id),
          })}
          icon={dialog.note === 'resolve' ? 'done' : 'reopen'}
          text={t(dialog.note === 'resolve' ? 'axn.resolveText' : 'axn.reopenText')}
          // 22 Dec 2026, Heeba: "Status [old] → [new]" on one line (was Action / Previous value / New value)
          changes={[{ field: t('axn.status'), from: sentence(dialog.ticket.status ?? 'Open'), to: sentence(dialog.note === 'resolve' ? 'Resolved' : 'Open') }]}
          comment={{
            required: true,
            label: t(dialog.note === 'resolve' ? 'note.resolveQ' : 'note.reopenQ'),
            placeholder: t(dialog.note === 'resolve' ? 'note.resolvePh' : 'note.reopenPh'),
            need: t(dialog.note === 'resolve' ? 'note.resolveNeed' : 'note.reopenNeed'),
          }}
          confirmLabel={t(dialog.note === 'resolve' ? 'note.resolve' : 'note.reopen')}
          onClose={closeDialog}
          onConfirm={(text, extra) =>
            // The comment is the resolution / reason itself (one entry, no duplicate): only files go as extra.
            apply(
              dialog.note === 'resolve'
                ? { kind: 'status', id: dialog.ticket.id, status: 'Resolved', resolution: text, extra: { files: extra.files } }
                : { kind: 'reopen', id: dialog.ticket.id, reason: text, extra: { files: extra.files } },
            ).then(() => {
              closeDialog();
              toast(
                t(dialog.note === 'resolve' ? 'toast.resolved' : 'toast.reopened', {
                  id: shortId(dialog.ticket.id),
                }),
              );
            })
          }
        />
      )}
      {dialog?.kind === 'status' && (
        <ActionConfirm
          title={t('axn.statusTitle', { id: shortId(dialog.ticket.id) })}
          icon="progress"
          text={t('axn.statusText')}
          changes={[{ field: t('axn.status'), from: sentence(dialog.ticket.status ?? 'Open'), to: sentence(dialog.status) }]}
          onClose={closeDialog}
          onConfirm={(_text, extra) =>
            apply({ kind: 'status', id: dialog.ticket.id, status: dialog.status as never, extra }).then(() => {
              closeDialog();
              toast(
                dialog.status === 'Closed'
                  ? t('toast.nowClosed', { id: shortId(dialog.ticket.id) })
                  : t('toast.nowStatus', { id: shortId(dialog.ticket.id), status: sentence(dialog.status, true) }),
              );
            })
          }
        />
      )}
      {dialog?.kind === 'visit' && (
        <VisitDialog
          ticket={dialog.ticket}
          reschedule={dialog.reschedule}
          apply={apply}
          onClose={closeDialog}
          onDone={() => {
            closeDialog();
            toast(
              t(dialog.reschedule ? 'toast.visitMoved' : 'toast.visitBooked', {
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
