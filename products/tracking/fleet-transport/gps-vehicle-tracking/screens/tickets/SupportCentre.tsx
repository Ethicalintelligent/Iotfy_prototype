// Service Desk (formerly Support Centre; renamed 20 Dec 2026, Heeba's brief): the landing page of
// Ticket Management, from the approved design (SUPPORT_CENTRE_STANDALONE.html › "Support Centre
// screen"), refined since. The ticket table fills the page (Help Questions moved to the header's FAQ
// button, 20 Dec 2026); Call / Live Chat / Email and Create ticket sit in the header. Styles in support.css.
import { useEffect, useState, type ReactNode } from 'react';
import { Portal } from './dialogs';
import { StatusPill, whenLong } from './ref-ui';
import { PRIORITY, sentence, shortId } from './format';
import { type ChannelId } from './helpTopics';
import { useT } from '@iotify/ui';
import { HeaderSlot } from '@iotify/app-kit';
import { Icon, stTheme } from '../smart-track/kit';
import { NS, channel, helpTopics } from './locales';
import type { Ticket } from './useTicketData';
import { LiveChat } from './LiveChat';
import { RegionSummary } from './RegionContacts';
import { SupportTabs, type SupportTab } from './SupportTabs';
import { plainText } from './RichText';
import type { SupportContactsRow } from '@iotify/data';
import type { TicketRole } from '../../tickets';
import { Pager } from '../manage/grid/DataGrid';
import { PAGE_SIZES } from '../manage/grid/filters';
import './support.css';
import { FaqChat } from './FaqChat';

const P: Record<string, string> = {
  headset:
    '<path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M21 16v2a4 4 0 0 1-4 4h-5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  phone:
    '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/><path d="M8 9h8M8 13h5"/>',
  ticket:
    '<path d="M2 9a3 3 0 0 0 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 0 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
  chevDown: '<path d="m6 9 6 6 6-6"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  // 20 Dec 2026, Heeba: a plain question mark, no circle
  faq: '<path d="M8 8.5a4 4 0 1 1 5.6 3.7c-1 .45-1.6 1.2-1.6 2.3v.8"/><path d="M12 19.5h.01"/>',
  gps: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',
  signal: '<path d="M2 20h.01M7 20v-4M12 20v-8M17 20V8M22 4v16"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  wrench:
    '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"/>',
  truck:
    '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
};

export function ScIcon({
  name,
  size = 20,
  stroke = 2,
}: {
  name: string;
  size?: number;
  stroke?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ display: 'block' }}
      dangerouslySetInnerHTML={{ __html: P[name] ?? '' }}
    />
  );
}

interface Props {
  /** The user's own tickets (reported by or assigned to them), newest change first. */
  tickets: Ticket[];
  /** Every ticket the user can see, newest change first: the table lists them all (11 Dec 2026, Heeba). */
  allTickets: Ticket[];
  loading: boolean;
  error?: string | null;
  unread: Map<string, number>;
  updatedAt: (t: Ticket) => string | null | undefined;
  /** The ticket's feature name, as Ticket Details shows it (20 Dec 2026: Feature column). */
  featureOf: (t: Ticket) => string;
  /** Who raised the ticket, "(You)" for the user (20 Dec 2026: Created by column). */
  createdByOf: (t: Ticket) => string;
  canCreate: boolean;
  companyId: string;
  role: TicketRole;
  onOpenTicket: (id: string) => void;
  /** Edit / Delete at the end of each row (15 Dec 2026, Heeba: as the Manage and Reports tables). */
  onEditTicket?: (t: Ticket) => void;
  onDeleteTicket?: (t: Ticket) => void;
  /** The ticket bar for the card head; gets the statuses dropdown to place after Open / Resolved / All. */
  toolbar: (extra: ReactNode) => ReactNode;
  /** The bar's filter pop-up, under the card head. */
  toolbarPop: ReactNode;
  /** Reports or Settings, shown inside the card in place of the table (15 Dec 2026, Heeba); null = the table. */
  panel?: ReactNode;
  onCreate: () => void;
  /** India / Saudi Arabia support contacts (gps.support_contacts, 16 Dec 2026). */
  contacts: SupportContactsRow[];
  /** The company's products (the ticket form's Feature list): the FAQ asks for one first (21 Dec 2026). */
  features?: { id: string; name: string }[];
  /** Hide the Alert tag beside the ticket id (the From alerts view lists only alert tickets). */
  hideAlertTag?: boolean;
}

/** FAQ panel position: the topic list, one topic's questions, or one question's answer. */
type Faq = { topic: string | null; q: number | null };

export function SupportCentre({
  allTickets,
  loading,
  error,
  unread,
  updatedAt,
  featureOf,
  createdByOf,
  canCreate,
  companyId,
  role,
  onOpenTicket,
  onEditTicket,
  onDeleteTicket,
  toolbar,
  toolbarPop,
  panel,
  onCreate,
  contacts,
  features = [],
  hideAlertTag = false,
}: Props) {
  const tx = useT(NS);
  const TOPICS = helpTopics();
  const CHANNELS = { call: channel('call'), chat: channel('chat'), email: channel('email') };
  // 20 Dec 2026 (Service Desk brief #5): Help Questions left the landing page for the header's FAQ
  // button; the panel walks topics → questions → answer with its related questions, Back returns.
  const [faq, setFaq] = useState<Faq | null>(null);
  const [dlg, setDlg] = useState<ChannelId | null>(null);
  // Live Chat window (14 Dec 2026, Heeba: a real chat, gps.support_chat_messages)
  const [chatOpen, setChatOpen] = useState(false);
  // a tab switch shows the other pop-up in place (no slide-in, no scrim fade)
  const [swapped, setSwapped] = useState(false);
  const pickTab = (id: SupportTab) => {
    setSwapped(true);
    if (id === 'chat') {
      setDlg(null);
      setChatOpen(true);
    } else {
      setChatOpen(false);
      setDlg(id);
    }
  };

  const create = () => {
    setFaq(null);
    setDlg(null);
    onCreate();
  };

  // Escape closes the top layer: dialog, then the FAQ panel (one step back first, then closed).
  useEffect(() => {
    if (!dlg && !faq) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (dlg) setDlg(null);
      else if (faq) setFaq(null);
    };
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, [dlg, faq]);

  const recent = allTickets;
  // 17 Dec 2026, Heeba: the table is paged with the Alerts list's pager (Manage's `Pager`); a new
  // filter, search or page size goes back to page 1.
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(PAGE_SIZES[1]!);
  const listKey = recent.map((t) => t.id).join(',');
  useEffect(() => setPage(0), [listKey, size]);
  const pages = Math.max(1, Math.ceil(recent.length / size));
  const at = Math.min(page, pages - 1);
  const pageRows = recent.slice(at * size, at * size + size);


  const ch = dlg ? CHANNELS[dlg] : null;
  const COLS = 10;

  const ticketsCard = (
    <section aria-labelledby="sc-tk-h" className="sc-card sc-side">
      <div className="sc-card__head">
        <h2 id="sc-tk-h" className="sc-vh">{tx('sc.allTicketsTitle')}</h2>
        {/* 15 Dec 2026, Heeba: the ticket bar (scope, Open / Resolved / All, search, filter, Reports,
            Settings) sits here; Status is in the filter pop-up. */}
        {toolbar(null)}
      </div>
      {toolbarPop}
      {panel ? <div className="sc-panel">{panel}</div> : (
      <div className="sc-tk sc-tbl sc-tbl--wide">
        {/* 20 Dec 2026 (Service Desk brief #6): the table takes the page's width and shows Ticket ID,
            Feature, Subject, Description, Created by, Created on, Priority, Status, Last updated and
            Actions (View · Edit · Delete); dates in the app's own date and time format. */}
        <table aria-label={tx('sc.latest')}>
          <colgroup>
            <col className="sc-tc-id" />
            <col className="sc-tc-feat" />
            <col className="sc-tc-sub" />
            <col className="sc-tc-desc" />
            <col className="sc-tc-by" />
            <col className="sc-tc-on" />
            <col className="sc-tc-pr" />
            <col className="sc-tc-st" />
            <col className="sc-tc-upd" />
            <col className="sc-tc-act" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">{tx('sc.colId')}</th>
              <th scope="col">{tx('sc.colFeature')}</th>
              <th scope="col">{tx('sc.colSubject')}</th>
              <th scope="col">{tx('sc.colDescription')}</th>
              <th scope="col">{tx('sc.colCreatedBy')}</th>
              <th scope="col">{tx('sc.colCreatedOn')}</th>
              <th scope="col" className="sc-tk-pr">{tx('sc.colPriority')}</th>
              <th scope="col">{tx('sc.colStatus')}</th>
              <th scope="col" className="sc-tk-upd">{tx('sc.colUpdated')}</th>
              <th scope="col" className="sc-tk-act">{tx('sc.colActions')}</th>
            </tr>
          </thead>
          <tbody>
            {loading || error ? (
              <tr className="sc-tbl__msg">
                <td colSpan={COLS} className={error ? 'is-error' : undefined} role={error ? 'alert' : undefined}>
                  {error ? tx('common.couldNotLoad', { error }) : tx('common.loading')}
                </td>
              </tr>
            ) : recent.length ? (
              pageRows.map((t) => {
                const isNew = unread.has(t.id);
                const desc = plainText(t.description).replace(/\s+/g, ' ').trim();
                const feat = featureOf(t);
                const by = createdByOf(t);
                const on = whenLong(t.created_at);
                const upd = whenLong(updatedAt(t));
                return (
                  <tr
                    key={t.id}
                    tabIndex={0}
                    className={`sc-tbl__row${isNew ? ' is-unread' : ''}`}
                    title={tx('sc.open', { id: shortId(t.id) })}
                    onClick={() => onOpenTicket(t.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenTicket(t.id);
                      }
                    }}
                  >
                    <td className="sc-tk-id">
                      {isNew && <span className="tr-dot" title={tx('sc.unreadReply')} />}
                      {shortId(t.id)}
                      {/* 22 Dec 2026, Heeba: alert tickets marked in the mixed lists (not in From alerts) */}
                      {t.source === 'Alert' && !hideAlertTag && (
                        <span className="sc-alert-tag" title={tx('sc.alertTagTitle')}>
                          <Icon name="Bell" size={10} />
                          {tx('sc.alertTag')}
                        </span>
                      )}
                    </td>
                    <td className="sc-tk-feat" title={feat}>{feat}</td>
                    <td className="sc-tk-sub" dir="auto" title={t.subject}>{t.subject}</td>
                    <td className="sc-tk-desc" dir="auto" title={desc || undefined}>{desc || '—'}</td>
                    <td className="sc-tk-by" dir="auto" title={by}>{by}</td>
                    <td className="sc-tk-on" title={on}>{on}</td>
                    <td className="sc-tk-pr">
                      {t.priority ? (
                        <span className={`tr-prio tone-${PRIORITY[t.priority] ?? 'amber'}`}>
                          {sentence(t.priority)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="sc-tk-st">
                      <StatusPill status={t.status} />
                    </td>
                    <td className="sc-tk-upd" title={upd}>{upd}</td>
                    <td className="sc-tk-act" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => {
                        // only the keys that would open the ticket; Esc must still reach the drawers
                        if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
                      }}>
                      <span className="sc-acts">
                        {/* 20 Dec 2026: View opens the existing View Ticket pop-up (as the row click) */}
                        <button
                          type="button"
                          className="sc-act"
                          title={tx('sc.view')}
                          aria-label={`${tx('sc.view')}: ${shortId(t.id)}`}
                          onClick={() => onOpenTicket(t.id)}
                        >
                          <Icon name="RowView" size={15} />
                        </button>
                        {t.can.edit && onEditTicket && (
                          <button
                            type="button"
                            className="sc-act"
                            title={tx('chat.edit')}
                            aria-label={`${tx('chat.edit')}: ${shortId(t.id)}`}
                            onClick={() => onEditTicket(t)}
                          >
                            <Icon name="RowEdit" size={15} />
                          </button>
                        )}
                        {t.can.delete && onDeleteTicket && (
                          <button
                            type="button"
                            className="sc-act is-danger"
                            title={tx('chat.delete')}
                            aria-label={`${tx('chat.delete')}: ${shortId(t.id)}`}
                            onClick={() => onDeleteTicket(t)}
                          >
                            <Icon name="RowDelete" size={15} />
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr className="sc-tbl__msg">
                <td colSpan={COLS}>{tx('sc.none')}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      )}
      {!panel && !loading && !error && recent.length > 0 && (
        <Pager
          page={at}
          pages={pages}
          total={recent.length}
          entries={recent.length}
          size={size}
          onPage={setPage}
          onSize={setSize}
        />
      )}
    </section>
  );

  return (
    <div className="sc">
      {/* 14 Dec 2026, Heeba: Call, Live chat and Email as icon buttons and Create ticket as the main
          button in the IoTIFY header (the recorded header exception); 20 Dec 2026: FAQ first. */}
      <HeaderSlot side="right">
        <section className="st-tickets sc-hdr" data-st="" data-theme={stTheme()} aria-label={tx('sc.contact')}>
          <button
            type="button"
            className={`sc-hdr__icon${faq ? ' is-on' : ''}`}
            onClick={() => {
              setDlg(null);
              setChatOpen(false);
              setFaq((f) => (f ? null : { topic: null, q: null }));
            }}
            title={tx('sc.faq')}
            aria-label={tx('sc.faq')}
            aria-expanded={!!faq}
          >
            <ScIcon name="faq" size={15} />
          </button>
          {(['call', 'chat', 'email'] as const).map((id) => (
            <button
              key={id}
              type="button"
              className="sc-hdr__icon"
              onClick={() => {
                setSwapped(false);
                setFaq(null);
                if (id === 'chat') {
                  setDlg(null);
                  setChatOpen(true);
                } else {
                  setChatOpen(false);
                  setDlg(id);
                }
              }}
              title={CHANNELS[id].title}
              aria-label={CHANNELS[id].title}
            >
              <ScIcon name={CHANNELS[id].icon} size={14} />
            </button>
          ))}
          <button
            type="button"
            className="sc-hdr__create"
            onClick={create}
            disabled={!canCreate}
            title={canCreate ? tx('sc.createDesc') : tx('sc.viewOnly')}
          >
            <ScIcon name="plus" size={13} stroke={2.4} />
            {tx('sc.createTicket')}
          </button>
        </section>
      </HeaderSlot>
      <div className="sc-root sc-stack">
        <div className="sc-body sc-body--full">
          <div className="sc-left">{ticketsCard}</div>
        </div>
      </div>

      {/* FAQ: the app's side drawer frame (as Call / Email Support), topics → questions → answer */}
      {faq && (
        <Portal>
          <div className="tr-drawer__scrim" onClick={() => setFaq(null)} />
          <aside className="tr-drawer lc-drawer sc-helpdrawer sc-faqdrawer" role="dialog" aria-modal="true" aria-label={tx('sc.faqTitle')}>
            <div className="tr-drawer__head">
              <span className="tr-drawer__icon">
                <ScIcon name="faq" />
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="tr-drawer__title">{tx('sc.faqTitle')}</div>
                <div className="tr-drawer__sub">{tx('sc.faqDesc')}</div>
              </div>
              <button
                type="button"
                className="tr-x"
                title={tx('common.close')}
                aria-label={tx('common.close')}
                onClick={() => setFaq(null)}
              >
                <ScIcon name="x" size={14} stroke={2.2} />
              </button>
            </div>
            {/* 20 Dec 2026, Heeba: the FAQ as a chat in the Live Chat look (FaqChat) */}
            <div className="tr-drawer__body">
              <FaqChat topics={TOPICS} features={features} canCreate={canCreate} onCreate={create} />
            </div>
            <div className="tr-drawer__foot sc-helpfoot">
              <span>{tx('sc.noAnswer')}</span>
              {canCreate && (
                <button type="button" className="tr-btn tr-btn--lg" onClick={create}>
                  <ScIcon name="plus" size={15} stroke={2.6} /> {tx('sc.createSupport')}
                </button>
              )}
            </div>
          </aside>
        </Portal>
      )}

      {/* Call / Email Support: the Create Support Ticket drawer's frame (15 Dec 2026, Heeba) */}
      {ch && (
        <Portal>
          <div className={`tr-drawer__scrim${swapped ? ' is-swap' : ''}`} onClick={() => setDlg(null)} />
          <div className={`tr-drawer sc-calldrawer${swapped ? ' is-swap' : ''}`} role="dialog" aria-modal="true" aria-label={ch.title}>
            <div className="tr-drawer__head">
              <span className="tr-drawer__icon">
                <ScIcon name={ch.icon} />
              </span>
              <div className="sc-swapin" key={dlg} style={{ minWidth: 0, flex: 1 }}>
                <div className="tr-drawer__title">{ch.title}</div>
                <div className="tr-drawer__sub">{ch.sub}</div>
              </div>
              <SupportTabs active={dlg === 'email' ? 'email' : 'call'} onPick={pickTab} />
              <button
                type="button"
                className="tr-x"
                title={tx('common.close')}
                aria-label={tx('common.close')}
                onClick={() => setDlg(null)}
              >
                <ScIcon name="x" size={14} stroke={2.2} />
              </button>
            </div>
            <div className="tr-drawer__body sc-swapin" key={dlg}>
              {/* 20 Dec 2026 (Service Desk brief #1, #2): no India / Saudi Arabia switch; both regions
                  as separate sections. Call: phone (Call), weekly working / off days and hours from
                  the configured schedule. Email: address (Write email, Gmail) and one response note. */}
              <RegionSummary kind={dlg === 'email' ? 'email' : 'call'} contacts={contacts} />
              <div className="sc-dlg__note sc-rs__note">
                <span>
                  <ScIcon name="info" size={15} />
                </span>
                <span>{dlg === 'email' ? tx('contacts.emailResponse') : tx('contacts.callNote')}</span>
              </div>
            </div>
            {canCreate && (
              <div className="tr-drawer__foot sc-regfoot">
                <button type="button" className="tr-btn tr-btn--ghost tr-btn--lg" onClick={create}>
                  {tx('sc.createTicketInstead')}
                </button>
              </div>
            )}
          </div>
        </Portal>
      )}
      {chatOpen && (
        <LiveChat
          companyId={companyId}
          role={role}
          swapped={swapped}
          tabs={<SupportTabs active="chat" onPick={pickTab} />}
          onClose={() => setChatOpen(false)}
        />
      )}
    </div>
  );
}
