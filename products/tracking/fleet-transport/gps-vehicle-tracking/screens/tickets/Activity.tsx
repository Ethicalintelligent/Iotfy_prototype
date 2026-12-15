// Ticket Activity History (15–16 Dec 2026, Heeba's request) for the Ticket Details popup: an audit trail
// built only from the ticket's own saved history (gps.ticket_events through useTicketData), newest
// first. Messages and files of the conversation are not activity (they stay in the conversation), and
// Email / Live Chat are separate tables, so nothing of those shows here. The previous status of a
// status change is worked out by replaying the ticket's earlier entries (the stored text holds only the
// new status); the previous / new value of an edited field is the one the edit stored.
import { useState } from 'react';
import { useT } from '@iotify/ui';
import { sentence } from './format';
import { NS, authorText, historyText } from './locales';
import { RIcon, whenLong } from './ref-ui';
import { eventsOf } from './Conversation';
import type { Ticket, TicketData } from './useTicketData';
import type { TicketEventsRow } from '@iotify/data';

type Kind =
  'created' | 'status' | 'priority' | 'edited' | 'resolved' | 'closed' | 'reopened' | 'visit';
interface Activity {
  id: string;
  kind: Kind;
  icon: string;
  /** Previous → new value (status, priority or a field). */
  from?: string;
  to?: string;
  /** Which field changed (Ticket details updated). */
  field?: string;
  /** A note, reason or other detail written with the change. */
  note?: string;
  author: string;
  at?: string;
}

const FIELD_KEY: Record<string, string> = {
  Subject: 'subject',
  Vehicle: 'vehicle',
  Priority: 'priority',
  Category: 'category',
  Description: 'description',
};

/** The ticket's history entries as activity records, oldest first (status replayed on the way). */
function activities(events: TicketEventsRow[]): Activity[] {
  const out: Activity[] = [];
  let status = 'Open';
  for (const e of events) {
    const base = { id: e.id, author: e.author, at: e.created_at };
    let m: RegExpExecArray | null;
    if (e.kind === 'Created') {
      status = 'Open';
      out.push({
        ...base,
        kind: 'created',
        icon: 'plus',
        note: e.body !== 'Ticket created' ? historyText(e.body) : undefined,
      });
    } else if (e.kind === 'Status') {
      const to = /^Status changed (?:from .+ )?to (.+)$/.exec(e.body)?.[1] ?? '';
      // Not a real transition (same status as before): no activity (16 Dec 2026, Heeba).
      if (to && to === status) continue;
      out.push({
        ...base,
        kind: 'status',
        icon: 'refresh',
        from: status,
        to: to || undefined,
        note: to ? undefined : historyText(e.body),
      });
      if (to) status = to;
    } else if (e.kind === 'Resolved') {
      const note = /^Resolved: ([\s\S]*)$/.exec(e.body)?.[1] ?? e.body;
      out.push({
        ...base,
        kind: 'resolved',
        icon: 'checkCircle',
        from: status,
        to: 'Resolved',
        note,
      });
      status = 'Resolved';
    } else if (e.kind === 'Closed') {
      out.push({
        ...base,
        kind: 'closed',
        icon: 's_closed',
        from: status,
        to: 'Closed',
        note: e.body === 'Ticket closed' ? undefined : historyText(e.body),
      });
      status = 'Closed';
    } else if (e.kind === 'Reopened') {
      const note = /^Reopened: ([\s\S]*)$/.exec(e.body)?.[1] ?? e.body;
      out.push({ ...base, kind: 'reopened', icon: 'rotate', from: status, to: 'Open', note });
      status = 'Open';
    } else if (e.kind === 'Visit') {
      out.push({
        ...base,
        kind: 'visit',
        icon: 'calendar',
        from: /^Visit scheduled/.test(e.body) ? status : undefined,
        to: /^Visit scheduled/.test(e.body) ? 'Visit Scheduled' : undefined,
        note: historyText(e.body),
      });
      status = 'Visit Scheduled';
    } else if (e.kind === 'Edited') {
      m =
        /^(Subject|Vehicle|Priority|Category|Description) changed from "([\s\S]*)" to "([\s\S]*)"$/.exec(
          e.body,
        );
      if (m && m[1] === 'Priority')
        out.push({ ...base, kind: 'priority', icon: 'flag', from: m[2], to: m[3] });
      else if (m)
        out.push({
          ...base,
          kind: 'edited',
          icon: 'edit',
          field: FIELD_KEY[m[1]!],
          from: m[2],
          to: m[3],
        });
      else out.push({ ...base, kind: 'edited', icon: 'edit', note: historyText(e.body) });
    }
    // Comment / Attachment: conversation, not activity. Assigned / Escalated: hidden by useTicketData.
  }
  return out;
}

export function ActivityHistory({ data, ticket: t }: { data: TicketData; ticket: Ticket }) {
  const tx = useT(NS);
  // Newest first by default; Oldest first on request (16 Dec 2026, Heeba).
  const [oldest, setOldest] = useState(false);
  const all = activities(eventsOf(data, t.id));
  const list = oldest ? all : [...all].reverse();
  const value = (a: Activity, v?: string) =>
    !v
      ? '—'
      : a.kind === 'edited' &&
          (a.field === 'subject' || a.field === 'description' || a.field === 'vehicle')
        ? v
        : sentence(v);
  return (
    <section className="tr-act" aria-label={tx('act.title')}>
      <h3 className="tr-act__head">
        <span className="tr-act__hico">
          <RIcon name="clock" size={13} />
        </span>
        {tx('act.title')}
        {list.length > 0 && <span className="tr-act__count">{list.length}</span>}
        {list.length > 1 && (
          <span className="tr-act__sort" role="group" aria-label={tx('act.sort')}>
            {([false, true] as const).map((o) => (
              <button
                key={String(o)}
                type="button"
                className={oldest === o ? 'is-on' : ''}
                aria-pressed={oldest === o}
                onClick={() => setOldest(o)}
              >
                {tx(o ? 'act.oldest' : 'act.newest')}
              </button>
            ))}
          </span>
        )}
      </h3>
      {list.length === 0 ? (
        <p className="tr-act__empty">{tx('act.empty')}</p>
      ) : (
        <ol className="tr-act__list">
          {list.map((a) => (
            <li key={a.id} className={`tr-act__item is-${a.kind}`}>
              <span className="tr-act__dot" aria-hidden="true">
                <RIcon name={a.icon} size={12} />
              </span>
              <div className="tr-act__card">
                <div className="tr-act__top">
                  <b className="tr-act__title">{tx(`act.${a.kind}`)}</b>
                </div>
                {a.field && <div className="tr-act__field">{tx(`info.${a.field}`)}</div>}
                {(a.from || a.to) && (
                  <div className="tr-act__change">
                    <span className="tr-act__val is-from" dir="auto">
                      {value(a, a.from)}
                    </span>
                    <span className="tr-act__arrow" aria-label={tx('act.to')}>
                      →
                    </span>
                    <span className="tr-act__val is-to" dir="auto">
                      {value(a, a.to)}
                    </span>
                  </div>
                )}
                {a.note && (
                  <p className="tr-act__note" dir="auto">
                    {a.kind === 'reopened' && <span>{tx('act.reason')}: </span>}
                    {a.note}
                  </p>
                )}
                <div className="tr-act__meta">
                  <span>
                    {tx('act.by')} <b>{authorText(a.author)}</b>
                    {a.author === data.user ? tx('common.youSuffix') : ''}
                  </span>
                  <time>{whenLong(a.at)}</time>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
