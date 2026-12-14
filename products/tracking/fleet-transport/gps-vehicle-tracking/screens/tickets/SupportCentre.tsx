// Support Centre: the landing page of Ticket Management, from the approved design
// (SUPPORT_CENTRE_STANDALONE.html › "Support Centre screen"): banner with help search, the four
// contact options, Popular Help Topics (side drawer with questions and answers) and the user's
// latest support tickets (live data). Styles in support.css.
import { useEffect, useState, type ReactNode } from 'react';
import { Portal } from './dialogs';
import { StatusPill } from './ref-ui';
import { PRIORITY, sentence, shortId } from './format';
import { type ChannelId } from './helpTopics';
import { useT } from '@iotify/ui';
import { HeaderSlot } from '@iotify/app-kit';
import { stTheme } from '../smart-track/kit';
import { NS, channel, helpTopics, tt } from './locales';
import type { Ticket } from './useTicketData';
import { LiveChat } from './LiveChat';
import type { TicketRole } from '../../tickets';
import './support.css';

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

/** "10 min ago", "2 hrs ago", "3 days ago": the design's wording. */
function agoText(iso?: string | null) {
  const t = iso ? Date.parse(iso) : NaN;
  if (isNaN(t)) return '';
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return tt('ago.justNow');
  if (m < 60) return tt('ago.min', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return h === 1 ? tt('ago.hr') : tt('ago.hrs', { n: h });
  const d = Math.floor(h / 24);
  if (d < 14) return d === 1 ? tt('ago.day') : tt('ago.days', { n: d });
  const w = Math.floor(d / 7);
  return tt('ago.weeks', { n: w });
}

type QuickFilter =
  | 'all'
  | 'Open'
  | 'In Progress'
  | 'Awaiting Response'
  | 'On Hold'
  | 'Visit Scheduled'
  | 'Resolved';
// 14 Dec 2026, Heeba: Awaiting response and Visit scheduled added after their statuses were.
const QUICK: QuickFilter[] = [
  'all',
  'Open',
  'In Progress',
  'Awaiting Response',
  'On Hold',
  'Visit Scheduled',
  'Resolved',
];

interface Props {
  /** The user's own tickets (reported by or assigned to them), newest change first. */
  tickets: Ticket[];
  /** Every ticket the user can see, newest change first: the bottom card lists them all (11 Dec 2026, Heeba). */
  allTickets: Ticket[];
  loading: boolean;
  error?: string | null;
  unread: Map<string, number>;
  updatedAt: (t: Ticket) => string | null | undefined;
  canCreate: boolean;
  companyId: string;
  role: TicketRole;
  onOpenTicket: (id: string) => void;
  onViewAll: () => void;
  onCreate: () => void;
}

export function SupportCentre({
  tickets,
  allTickets,
  loading,
  error,
  unread,
  updatedAt,
  canCreate,
  companyId,
  role,
  onOpenTicket,
  onViewAll,
  onCreate,
}: Props) {
  const tx = useT(NS);
  const TOPICS = helpTopics();
  const CHANNELS = { call: channel('call'), chat: channel('chat'), email: channel('email') };
  const [q, setQ] = useState('');
  const [qOpen, setQOpen] = useState(false);
  const [topic, setTopic] = useState<string | null>(null);
  const [faqOpen, setFaqOpen] = useState<Record<string, boolean>>({});
  const [dlg, setDlg] = useState<ChannelId | null>(null);
  // Live Chat window (14 Dec 2026, Heeba: a real chat, gps.support_chat_messages)
  const [chatOpen, setChatOpen] = useState(false);
  // Quick status filter of the tickets card (14 Dec 2026, Heeba): All, Open, In Progress, On Hold, Resolved.
  const [qf, setQf] = useState<QuickFilter>('all');

  const openTopic = (id: string, qi = 0) => {
    setTopic(id);
    setFaqOpen(id === 'all' ? {} : { [`${id}:${qi}`]: true });
    setQOpen(false);
  };
  const create = () => {
    setTopic(null);
    setDlg(null);
    setQOpen(false);
    onCreate();
  };

  // Escape closes the top layer: dialog, then drawer, then search results.
  useEffect(() => {
    if (!dlg && !topic && !qOpen) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (dlg) setDlg(null);
      else if (topic) setTopic(null);
      else setQOpen(false);
    };
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, [dlg, topic, qOpen]);

  const s = q.trim().toLowerCase();
  const faqHits: { q: string; topic: string; icon: string; open: () => void }[] = [];
  const tkHits: Ticket[] = [];
  if (s) {
    TOPICS.forEach((t) =>
      t.faqs.forEach((f, i) => {
        if (`${f[0]} ${f[1]} ${t.title}`.toLowerCase().includes(s))
          faqHits.push({ q: f[0], topic: t.title, icon: t.icon, open: () => openTopic(t.id, i) });
      }),
    );
    // every ticket the user can see (14 Dec 2026: was only the user's own)
    allTickets.forEach((t) => {
      if (`${shortId(t.id)} ${t.subject} ${t.status}`.toLowerCase().includes(s)) tkHits.push(t);
    });
  }
  const res = { faq: faqHits.slice(0, 5), tk: tkHits.slice(0, 3) };
  const showResults = !!s && qOpen;
  // every ticket the user can see (11 Dec 2026, Heeba: list them all to fill the card; it scrolls inside;
  // was the user's latest 3)
  const counts = Object.fromEntries(
    QUICK.map((k) => [k, k === 'all' ? allTickets.length : allTickets.filter((t) => t.status === k).length]),
  ) as Record<QuickFilter, number>;
  const recent = qf === 'all' ? allTickets : allTickets.filter((t) => t.status === qf);

  const drawerTopics = topic === 'all' ? TOPICS : TOPICS.filter((t) => t.id === topic);
  const head =
    topic === 'all'
      ? { title: tx('sc.allTopics'), desc: tx('sc.allTopicsDesc'), icon: 'book' }
      : drawerTopics[0];
  const ch = dlg ? CHANNELS[dlg] : null;

  const ticketsCard = (
    <section aria-labelledby="sc-tk-h" className="sc-card sc-side">
      <div className="sc-card__head">
        <h2 id="sc-tk-h">{tx('sc.allTicketsTitle')}</h2>
        <div className="sc-qf" role="radiogroup" aria-label={tx('sc.quickFilters')}>
          {QUICK.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={qf === k}
              className={`sc-qf__btn tone-${k === 'all' ? 'all' : k.toLowerCase().replace(/ /g, '-')}${qf === k ? ' is-on' : ''}`}
              title={`${k === 'all' ? tx('sc.qfAll') : sentence(k)}: ${counts[k]}`}
              onClick={() => setQf(k)}
            >
              <span className="sc-qf__dot" />
              {k === 'all' ? tx('sc.qfAll') : sentence(k)}
              <span className="sc-qf__n">{counts[k]}</span>
            </button>
          ))}
        </div>
        <button type="button" className="sc-more" onClick={onViewAll}>
          {tx('sc.viewAllTickets')} <ScIcon name="chev" size={13} stroke={2.4} />
        </button>
      </div>
      {/* 14 Dec 2026, Heeba: the Reports / Manage table look (a real table: the shared mint heading row,
          30.5px rows with a light ring and rounded ends). */}
      <div className="sc-tk sc-tbl">
        <table aria-label={tx('sc.latest')}>
          <colgroup>
            <col className="sc-tc-id" />
            <col />
            <col className="sc-tc-pr" />
            <col className="sc-tc-st" />
            <col className="sc-tc-upd" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">{tx('sc.colId')}</th>
              <th scope="col">{tx('sc.colSubject')}</th>
              <th scope="col" className="sc-tk-pr">{tx('sc.colPriority')}</th>
              <th scope="col">{tx('sc.colStatus')}</th>
              <th scope="col" className="sc-tk-upd">{tx('sc.colUpdated')}</th>
            </tr>
          </thead>
          <tbody>
            {loading || error ? (
              <tr className="sc-tbl__msg">
                <td colSpan={5} className={error ? 'is-error' : undefined} role={error ? 'alert' : undefined}>
                  {error ? tx('common.couldNotLoad', { error }) : tx('common.loading')}
                </td>
              </tr>
            ) : recent.length ? (
              recent.map((t) => {
                const isNew = unread.has(t.id);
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
                    </td>
                    <td className="sc-tk-sub">{t.subject}</td>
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
                    <td className="sc-tk-upd">{agoText(updatedAt(t))}</td>
                  </tr>
                );
              })
            ) : (
              <tr className="sc-tbl__msg">
                <td colSpan={5}>{allTickets.length ? tx('sc.noneInFilter') : tx('sc.none')}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );

  return (
    <div className="sc">
      {/* 14 Dec 2026, Heeba: Call, Live chat and Email as icon buttons and Create ticket as the main
          button in the IoTIFY header (the recorded header exception); the row of four tiles is gone and the
          tickets table starts level with Popular Help Topics. */}
      <HeaderSlot side="right">
        <section className="st-tickets sc-hdr" data-st="" data-theme={stTheme()} aria-label={tx('sc.contact')}>
          {(['call', 'chat', 'email'] as const).map((id) => (
            <button
              key={id}
              type="button"
              className="sc-hdr__icon"
              onClick={() => (id === 'chat' ? setChatOpen(true) : setDlg(id))}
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
      {/* 14 Dec 2026, Heeba: Contact Support full width on top (four options in one row, help search in
          its heading), then Support Tickets (75%) beside Popular Help Topics (25%, a slim list). */}
      <div className="sc-root sc-stack">
        {/* Contact options */}
        <div className="sc-body">
        {/* 14 Dec 2026, Heeba: the four options sit over the tickets table, as wide as it; Help Topics
            takes the whole right column from the top. */}
        <div className="sc-left">
        {ticketsCard}
        </div>
          <section aria-labelledby="sc-topics-h" className="sc-card sc-topics-card">
            <div className="sc-card__head">
              <h2 id="sc-topics-h">{tx('sc.topics')}</h2>
              <button type="button" className="sc-more" onClick={() => openTopic('all')}>
                {tx('sc.viewAllTopics')} <ScIcon name="chev" size={13} stroke={2.4} />
              </button>
            </div>
            {/* 14 Dec 2026, Heeba: the Support Centre help search moved here from Contact Support */}
            <div className="sc-searchbox" role="search" aria-label={tx('sc.label')}>
              <div className="sc-search">
                <span className="sc-search__icon">
                  <ScIcon name="search" size={14} />
                </span>
                <input
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setQOpen(true);
                  }}
                  onFocus={() => setQOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    if (res.faq[0]) res.faq[0].open();
                    else if (res.tk[0]) onOpenTicket(res.tk[0].id);
                  }}
                  placeholder={tx('sc.search')}
                  aria-label={tx('sc.searchAria')}
                  role="combobox"
                  aria-expanded={showResults}
                />
                {q && (
                  <button
                    type="button"
                    className="sc-search__x"
                    title={tx('sc.clearSearch')}
                    aria-label={tx('sc.clearSearch')}
                    onClick={() => {
                      setQ('');
                      setQOpen(false);
                    }}
                  >
                    <ScIcon name="x" size={12} stroke={2.2} />
                  </button>
                )}
              </div>
              {showResults && (
                <>
                  <div className="sc-results__scrim" onClick={() => setQOpen(false)} />
                  <div className="sc-results" role="listbox" aria-label={tx('sc.results')}>
                    {res.faq.length > 0 && (
                      <>
                        <div className="sc-results__head">{tx('sc.articles')}</div>
                        {res.faq.map((r) => (
                          <button
                            key={r.q}
                            type="button"
                            role="option"
                            aria-selected={false}
                            className="sc-result"
                            onClick={r.open}
                          >
                            <span className="sc-result__icon">
                              <ScIcon name={r.icon} size={15} />
                            </span>
                            <span className="sc-result__text">
                              <b>{r.q}</b>
                              <small>{r.topic}</small>
                            </span>
                          </button>
                        ))}
                      </>
                    )}
                    {res.tk.length > 0 && (
                      <>
                        <div className="sc-results__head">{tx('sc.allTicketsTitle')}</div>
                        {res.tk.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            role="option"
                            aria-selected={false}
                            className="sc-result"
                            onClick={() => onOpenTicket(t.id)}
                          >
                            <span className="sc-result__icon is-ticket">
                              <ScIcon name="ticket" size={15} />
                            </span>
                            <span className="sc-result__text">
                              <b>{t.subject}</b>
                              <small>
                                {shortId(t.id)} · {sentence(t.status)}
                              </small>
                            </span>
                          </button>
                        ))}
                      </>
                    )}
                    {!res.faq.length && !res.tk.length && (
                      <div className="sc-results__none">
                        <span>{tx('sc.noResults', { q })}</span>
                        {canCreate && (
                          <button type="button" onClick={create}>
                            {tx('sc.createInstead')}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
            <div className="sc-topics">
              {TOPICS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="sc-topic"
                  onClick={() => openTopic(t.id)}
                >
                  <span className="sc-topic__icon">
                    <ScIcon name={t.icon} size={16} />
                  </span>
                  <span className="sc-topic__title" title={t.title}>
                    {t.title}
                  </span>
                  <span className="sc-topic__chev">
                    <ScIcon name="chev" size={13} stroke={2.4} />
                  </span>
                </button>
              ))}
            </div>
          </section>

        </div>
      </div>

      {/* Topic drawer */}
      {head && topic && (
        <Portal>
          <div className="sc-scrim" onClick={() => setTopic(null)} />
          <aside className="sc-drawer" role="dialog" aria-modal="true" aria-label={head.title}>
            <div className="sc-drawer__head">
              <span className="sc-tile">
                <ScIcon name={head.icon} />
              </span>
              <div className="sc-drawer__titles">
                <div>{head.title}</div>
                <div>{head.desc}</div>
              </div>
              <button
                type="button"
                className="sc-x"
                title={tx('common.close')}
                aria-label={tx('common.close')}
                onClick={() => setTopic(null)}
              >
                <ScIcon name="x" size={14} stroke={2.2} />
              </button>
            </div>
            <div className="sc-drawer__body">
              {drawerTopics.map((t, gi) => (
                <div key={t.id} className="sc-drawer__group">
                  {topic === 'all' && (
                    <button
                      type="button"
                      className="sc-group"
                      style={{ marginTop: gi ? 10 : 0 }}
                      onClick={() => openTopic(t.id)}
                    >
                      <span>
                        <ScIcon name={t.icon} size={14} />
                      </span>
                      <span>{t.title}</span>
                    </button>
                  )}
                  {t.faqs.map((f, i) => {
                    const key = `${t.id}:${i}`;
                    const o = !!faqOpen[key];
                    return (
                      <div key={key} className={`sc-faq${o ? ' is-open' : ''}`}>
                        <button
                          type="button"
                          aria-expanded={o}
                          onClick={() => setFaqOpen((p) => ({ ...p, [key]: !p[key] }))}
                        >
                          <span>{f[0]}</span>
                          <span className="sc-faq__chev">
                            <ScIcon name="chevDown" size={16} />
                          </span>
                        </button>
                        {o && <p>{f[1]}</p>}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="sc-drawer__foot">
              <span>{tx('sc.noAnswer')}</span>
              {canCreate && (
                <button type="button" className="sc-primary" onClick={create}>
                  <ScIcon name="plus" size={15} stroke={2.6} /> {tx('sc.createSupport')}
                </button>
              )}
            </div>
          </aside>
        </Portal>
      )}

      {/* Channel dialog (Call / Chat / Email) */}
      {ch && (
        <Portal>
          <div className="sc-scrim is-dark" onClick={() => setDlg(null)} />
          <div className="sc-dlg" role="dialog" aria-modal="true" aria-label={ch.title}>
            <div className="sc-dlg__head">
              <span className="sc-tile is-44">
                <ScIcon name={ch.icon} />
              </span>
              <div className="sc-dlg__titles">
                <div>{ch.title}</div>
                <div>{ch.sub}</div>
              </div>
              <button
                type="button"
                className="sc-x"
                title={tx('common.close')}
                aria-label={tx('common.close')}
                onClick={() => setDlg(null)}
              >
                <ScIcon name="x" size={14} stroke={2.2} />
              </button>
            </div>
            <div className="sc-dlg__rows">
              {ch.rows.map(([k, v]) => (
                <div key={k} className="sc-dlg__row">
                  <span>{k}</span>
                  <span>{v}</span>
                  <span className="sc-cfg">{tx('sc.configurable')}</span>
                </div>
              ))}
            </div>
            <div className="sc-dlg__note">
              <span>
                <ScIcon name="info" size={15} />
              </span>
              <span>{ch.note}</span>
            </div>
            <div className="sc-dlg__foot">
              {canCreate && (
                <button type="button" className="sc-ghost" onClick={create}>
                  {tx('sc.createTicketInstead')}
                </button>
              )}
              <button
                type="button"
                className="sc-primary"
                disabled
                title={tx('sc.available')}
              >
                <ScIcon name={ch.icon} size={15} stroke={2.2} />
                {ch.action}
              </button>
            </div>
          </div>
        </Portal>
      )}
      {chatOpen && <LiveChat companyId={companyId} role={role} onClose={() => setChatOpen(false)} />}
    </div>
  );
}
