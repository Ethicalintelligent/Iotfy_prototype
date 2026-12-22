// Support Centre and Support Tickets texts (namespace 'vts-tickets'). Stored values keep their English
// words; the helpers below translate them at render time (call them while rendering, not at load).
import { activeLanguage, addTranslations, tr, type TFn } from '@iotify/ui';
import { CHANNELS, TOPICS, type Channel, type ChannelId, type HelpTopic } from '../helpTopics';
import { en } from './en';
import { ar } from './ar';

export const NS = 'vts-tickets';

addTranslations(NS, en, ar);

/** `t` of this namespace outside components. */
export const tt: TFn = (key, opts) => tr(NS, key, opts);

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
let vocabKeys: Map<string, string> | null = null;

/**
 * A stored word (status, priority, category, source, alert type) in Arabic, or null when the page is
 * English or the word is not fixed vocabulary ("In Progress" → "قيد المعالجة").
 */
export function vocabAr(v: string): string | null {
  if (activeLanguage() !== 'ar') return null;
  if (!vocabKeys) vocabKeys = new Map(Object.entries(en.vocab).map(([k, w]) => [norm(w), k]));
  const key = vocabKeys.get(norm(v));
  return key ? tt(`vocab.${key}`) : null;
}

/** A stored word as shown: Arabic when known, else the word itself. */
const word = (v: string) => vocabAr(v) ?? v;

/** An author name as shown ("System" is the app's own name for automatic steps). */
export const authorText = (name: string) => (name === 'System' ? tt('common.system') : name);

/** A demo alert's description (tickets.ts) in the language shown. */
export function alertDescText(text: string): string {
  const key = Object.entries(en.alertDesc).find(([, v]) => v === text)?.[0];
  return key ? tt(`alertDesc.${key}`) : text;
}

/**
 * A history text saved in ticket_events, in the language shown. The app's own sentences are matched
 * and rebuilt; names, notes and reasons typed by people stay as they were written.
 */
export function historyText(body: string): string {
  if (activeLanguage() !== 'ar' || !body) return body;
  let m: RegExpExecArray | null;
  if ((m = /^(.*) \(one of (\d+) raised together\)$/.exec(body)))
    return tt('history.together', { text: historyText(m[1]!), n: m[2] });
  if (body === 'Ticket created') return tt('history.created');
  if ((m = /^Ticket created automatically: escalation level (\d+) reached$/.exec(body)))
    return tt('history.createdAuto', { n: m[1] });
  if ((m = /^Ticket created from an? (.+) alert$/.exec(body)))
    return tt('history.createdFrom', { type: word(m[1]!) });
  if ((m = /^Assigned to (.+) automatically$/.exec(body)))
    return tt('history.assignedAuto', { who: m[1] });
  if ((m = /^Assigned to (.+)$/.exec(body))) return tt('history.assigned', { who: m[1] });
  if ((m = /^Closed automatically (\d+) days after it was resolved$/.exec(body)))
    return tt('history.autoClosed', { n: m[1] });
  if ((m = /^SLA breached: escalated \(level (\d+)\)(, priority (\S+) → (\S+))?, assigned to (.+)$/.exec(body)))
    return (
      tt('history.escalated', { n: m[1] }) +
      (m[2] ? tt('history.priorityChange', { from: word(m[3]!), to: word(m[4]!) }) : '') +
      tt('history.assignedTail', { who: m[5] })
    );
  if ((m = /^Resolved: ([\s\S]*)$/.exec(body))) return tt('history.resolved', { text: m[1] });
  if ((m = /^Reopened: ([\s\S]*)$/.exec(body))) return tt('history.reopened', { text: m[1] });
  if (body === 'Fix confirmed; ticket closed') return tt('history.fixConfirmed');
  if (body === 'Ticket closed') return tt('history.closed');
  if ((m = /^Status changed to (.+)$/.exec(body)))
    return tt('history.statusTo', { status: word(m[1]!) });
  if ((m = /^Attached (.+)$/.exec(body))) return tt('history.attached', { name: m[1] });
  // One field changed in Ticket Details (14 Dec 2026): Priority changed from "High" to "Critical".
  if ((m = /^(Subject|Vehicle|Priority|Category|Description) changed from "([\s\S]*)" to "([\s\S]*)"$/.exec(body))) {
    const key = { Subject: 'subject', Vehicle: 'vehicle', Priority: 'priority', Category: 'category', Description: 'description' }[m[1]!]!;
    return tt('history.fieldChanged', { field: tt(`info.${key}`), from: word(m[2]!), to: word(m[3]!) });
  }
  if (body === 'Ticket details edited') return tt('history.detailsEdited');
  if ((m = /^Changed (.+)$/.exec(body))) {
    const parts = m[1]!.split(', ').map((p) => {
      const c = /^(priority|assignee) to (.+)$/.exec(p);
      if (!c) return p;
      return c[1] === 'priority'
        ? tt('drawer.priorityTo', { v: word(c[2]!) })
        : tt('drawer.assigneeTo', { v: c[2] });
    });
    return tt('history.changed', { list: parts.join(tt('history.listSep')) });
  }
  return body;
}

/** The help topics in the language shown (the approved design's words in English). */
export function helpTopics(): HelpTopic[] {
  return TOPICS.map((t) => ({
    ...t,
    title: tt(`help.${t.id}.title`, { defaultValue: t.title }),
    desc: tt(`help.${t.id}.desc`, { defaultValue: t.desc }),
    faqs: t.faqs.map(([q, a], i): [string, string] => [
      tt(`help.${t.id}.q${i + 1}`, { defaultValue: q }),
      tt(`help.${t.id}.a${i + 1}`, { defaultValue: a }),
    ]),
  }));
}

/** A contact channel (Call / Chat / Email) in the language shown. */
export function channel(id: ChannelId): Channel {
  const c = CHANNELS[id];
  const k = (name: string, fallback: string) =>
    tt(`channels.${id}.${name}`, { defaultValue: fallback });
  return {
    ...c,
    title: k('title', c.title),
    desc: k('desc', c.desc),
    sub: k('sub', c.sub),
    button: k('button', c.button),
    action: k('action', c.action),
    note: k('note', c.note),
    rows: c.rows.map(([a, b], i): [string, string] => [k(`k${i + 1}`, a), k(`v${i + 1}`, b)]),
  };
}
