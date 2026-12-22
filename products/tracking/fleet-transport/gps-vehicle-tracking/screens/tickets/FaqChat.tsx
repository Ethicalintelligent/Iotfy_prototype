// Service Desk FAQ as a chat (20 Dec 2026, Heeba: "give the FAQ, questions, everything using the chat UI").
// The Live Chat's own look (lc-* classes): the support team's messages are bubbles on the left (greeting,
// topics, questions, answers), the user's picks and typed questions bubbles on the right. Topics are the
// Live Chat's topic buttons, questions its question buttons. Nothing is saved: the FAQ answers are the
// help texts in helpTopics.ts, the conversation starts over when the panel opens again.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useT } from '@iotify/ui';
import { NS } from './locales';
import type { HelpTopic } from './helpTopics';
import { ScIcon } from './SupportCentre';
import { featureName } from './format';

type Entry =
  | { kind: 'feature'; id: string }
  | { kind: 'features' }
  | { kind: 'topic'; id: string }
  | { kind: 'q'; topic: string; i: number }
  | { kind: 'search'; text: string }
  | { kind: 'topics' };

export function FaqChat({
  topics,
  features,
  canCreate,
  onCreate,
}: {
  topics: HelpTopic[];
  /** The company's products: asked first, before the topics (21 Dec 2026, Heeba). */
  features: { id: string; name: string }[];
  canCreate: boolean;
  onCreate: () => void;
}) {
  const tx = useT(NS);
  const [log, setLog] = useState<Entry[]>([]);
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const push = (e: Entry) => setLog((l) => [...l, e]);

  // each new message scrolls the chat to the newest reply
  useEffect(() => {
    const el = listRef.current;
    if (el && log.length) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [log.length]);

  const topicOf = (id: string) => topics.find((t) => t.id === id);
  const featureLabel = (id: string) => featureName(id, features.find((f) => f.id === id)?.name);
  // 21 Dec 2026, Heeba: the chat first asks which of the company's features the question is about;
  // the topics follow once one is picked (the help texts are the same for every feature).
  const featureGrid = () => (
    <div className="lc-topics__grid lc-quick fq-features" role="list">
      {features.map((f) => (
        <button
          key={f.id}
          type="button"
          role="listitem"
          className="lc-topic"
          title={featureLabel(f.id)}
          onClick={() => push({ kind: 'feature', id: f.id })}
        >
          <span className="lc-topic__ico">
            <ScIcon name={f.id === 'N004' ? 'gps' : f.id === 'N005' ? 'chart' : 'signal'} size={16} />
          </span>
          <span className="lc-topic__txt">
            <b>{featureLabel(f.id)}</b>
          </span>
          <span className="lc-topic__go" aria-hidden="true">
            <ScIcon name="chev" size={14} />
          </span>
        </button>
      ))}
    </div>
  );

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    push({ kind: 'search', text });
    setDraft('');
  };

  const mine = (text: ReactNode) => (
    <div className="lc-msg is-mine">
      <div className="lc-bubble">
        <span className="lc-bubble__text" dir="auto">
          {text}
        </span>
      </div>
    </div>
  );
  const theirs = (text: ReactNode) => (
    <div className="lc-msg lc-greet__msg">
      <div className="lc-msg__who">{tx('info.supportTeam')}</div>
      <div className="lc-bubble">
        <span className="lc-bubble__text" dir="auto">
          {text}
        </span>
      </div>
    </div>
  );
  const topicGrid = () => (
    <div className="lc-topics__grid lc-quick" role="list">
      {topics.map((t) => (
        <button
          key={t.id}
          type="button"
          role="listitem"
          className="lc-topic"
          title={t.title}
          onClick={() => push({ kind: 'topic', id: t.id })}
        >
          <span className="lc-topic__ico">
            <ScIcon name={t.icon} size={16} />
          </span>
          <span className="lc-topic__txt">
            <b>{t.title}</b>
            <small>{tx('sc.questionCount', { n: t.faqs.length })}</small>
          </span>
          <span className="lc-topic__go" aria-hidden="true">
            <ScIcon name="chev" size={14} />
          </span>
        </button>
      ))}
    </div>
  );
  const questions = (items: { topic: HelpTopic; i: number }[], label: string, showTopic = false) => (
    <div className="lc-qlist" role="group" aria-label={label}>
      {items.map(({ topic, i }) => (
        <button
          key={`${topic.id}:${i}`}
          type="button"
          className="lc-qbtn"
          onClick={() => push({ kind: 'q', topic: topic.id, i })}
        >
          <span dir="auto">
            {topic.faqs[i]![0]}
            {showTopic && <small className="fq-topic">{topic.title}</small>}
          </span>
          <ScIcon name="chev" size={12} />
        </button>
      ))}
    </div>
  );
  const allTopicsChip = (
    <div className="fq-chips">
      <button type="button" className="lc-chip" onClick={() => push({ kind: 'topics' })}>
        <ScIcon name="back" size={12} stroke={2.4} /> {tx('sc.faqAllTopics')}
      </button>
      {features.length > 1 && (
        <button type="button" className="lc-chip" onClick={() => push({ kind: 'features' })}>
          <ScIcon name="back" size={12} stroke={2.4} /> {tx('sc.faqChangeFeature')}
        </button>
      )}
      {canCreate && (
        <button type="button" className="lc-chip" onClick={onCreate}>
          <ScIcon name="plus" size={12} stroke={2.6} /> {tx('sc.createSupport')}
        </button>
      )}
    </div>
  );

  const reply = (e: Entry, n: number) => {
    if (e.kind === 'features')
      return (
        <>
          {mine(tx('sc.faqChangeFeature'))}
          {theirs(tx('sc.faqPickFeature'))}
          {featureGrid()}
        </>
      );
    if (e.kind === 'feature')
      return (
        <>
          {mine(featureLabel(e.id))}
          {theirs(tx('sc.faqFeatureReply', { feature: featureLabel(e.id) }))}
          <div className="lc-quick__label">{tx('live.faqLabel')}</div>
          {topicGrid()}
        </>
      );
    if (e.kind === 'topics')
      return (
        <>
          {mine(tx('sc.faqAllTopics'))}
          {theirs(tx('sc.faqPickTopic'))}
          {topicGrid()}
        </>
      );
    if (e.kind === 'topic') {
      const t = topicOf(e.id);
      if (!t) return null;
      return (
        <>
          {mine(t.title)}
          {theirs(tx('sc.faqTopicReply', { topic: t.title }))}
          {questions(t.faqs.map((_, i) => ({ topic: t, i })), t.title)}
          {allTopicsChip}
        </>
      );
    }
    if (e.kind === 'q') {
      const t = topicOf(e.topic);
      const f = t?.faqs[e.i];
      if (!t || !f) return null;
      const others = t.faqs.map((_, i) => ({ topic: t, i })).filter(({ i }) => i !== e.i);
      return (
        <>
          {mine(f[0])}
          {theirs(f[1])}
          {others.length > 0 && <div className="lc-quick__label">{tx('sc.related')}</div>}
          {others.length > 0 && questions(others, tx('sc.related'))}
          {allTopicsChip}
        </>
      );
    }
    const s = e.text.toLowerCase();
    const hits = topics.flatMap((t) =>
      t.faqs
        .map((f, i) => ({ topic: t, i, f }))
        .filter(({ f }) => `${f[0]} ${f[1]} ${t.title}`.toLowerCase().includes(s)),
    );
    return (
      <>
        {mine(e.text)}
        {hits.length
          ? theirs(tx('sc.faqFound', { count: hits.length, q: e.text }))
          : theirs(tx('sc.faqNotFound', { q: e.text }))}
        {hits.length > 0 && questions(hits.slice(0, 8), `${n}`, true)}
        {allTopicsChip}
      </>
    );
  };

  return (
    <section className="tr-sec lc-card fq-card" aria-label={tx('sc.faqTitle')}>
      <div className="lc-msgs" ref={listRef} aria-live="polite">
        {features.length > 0 ? (
          <>
            {theirs(tx('sc.faqGreetFeature'))}
            {featureGrid()}
          </>
        ) : (
          <>
            {theirs(tx('sc.faqGreet'))}
            <div className="lc-quick__label">{tx('live.faqLabel')}</div>
            {topicGrid()}
          </>
        )}
        {log.map((e, n) => (
          <div key={n} className="fq-turn">
            {reply(e, n)}
          </div>
        ))}
      </div>
      <div className="lc-compose">
        <textarea
          value={draft}
          rows={2}
          maxLength={200}
          placeholder={tx('sc.faqAsk')}
          aria-label={tx('sc.faqAsk')}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <button
          type="button"
          className="lc-send"
          disabled={!draft.trim()}
          title={tx('live.send')}
          aria-label={tx('live.send')}
          onClick={send}
        >
          <ScIcon name="send" size={15} />
        </button>
      </div>
    </section>
  );
}
