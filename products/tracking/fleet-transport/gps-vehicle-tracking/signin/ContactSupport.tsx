// Contact Support for people who cannot sign in (12 Dec 2026, Heeba's request): a "Need help?" link
// under the sign-in form opens the approved mobile design's Contact Support form (screenshot of
// EIT Track - Full Prototype › Contact Support), laid out for the web: a centred pop-up, two field
// columns, fixed footer. Inquiry Category has its own list per user type (Heeba, 14 Dec 2026). There is no table for guest requests yet, so Submit only confirms on screen and says
// so (demo, nothing is saved).
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@iotify/auth';
import './contact-support.css';
import { EIT_REGIONS, EIT_SUPPORT } from '../screens/shared/eitSupport';
// 17 Dec 2026, Heeba: Call in the Support Centre's region design (region switch, day tiles, exceptions,
// time zone), with EIT's own regional contacts; the ticket stylesheets are scoped to .st-tickets
import { RegionCards, RegionTabs, defaultRegion } from '../screens/tickets/RegionContacts';
import { stTheme } from '../screens/smart-track/kit';
// 17 Dec 2026, Heeba: the app's Live Chat card (ChatView) for the sign-in chat too
import { ChatView, SUGGESTIONS, autoAnswer } from '../screens/tickets/LiveChat';
import { NS as TICKETS_NS } from '../screens/tickets/locales';
import { useT } from '@iotify/ui';
import type { SupportChatMessagesRow } from '@iotify/data';
import '../screens/tickets/ref.css';
import '../screens/tickets/support.css';

/** Registered users' sign-in inquiry categories (14 Dec 2026, Heeba's list). */
const LOGIN_CATEGORIES = [
  'Unable to Log In',
  'Incorrect Username or Password',
  'Forgot Password / Password Reset',
  'OTP Not Received',
  'Account Locked',
  'Account Activation Issue',
  'Other Login Issues',
] as const;
/** Non-registered users' inquiry categories (14 Dec 2026, Heeba's approval): questions of someone
 *  without an account (the ticket categories are about existing vehicles and the app). */
const GUEST_CATEGORIES = [
  'Request a Demo',
  'New Account / Sign-up',
  'Pricing and Plans',
  'Find a Dealer / Installer',
  'Devices and Installation',
  'Become a Partner / Dealer',
  'Invitation Not Received',
  'Product Information',
  'Other Inquiry',
] as const;

type UserType = 'registered' | 'guest';
/** 15 Dec 2026, Heeba: Call · Email · Live Chat tabs at the top; Email is the request form. */
type Channel = 'call' | 'email' | 'chat';
// EIT's support line and email for people who are not signed in yet (16 Dec 2026, Heeba; demo values,
// labelled demo on screen) now live in screens/shared/eitSupport.ts, shared with Support Centre ›
// Email Support. Signed-in users' Call Support shows their company's number from Support Tickets › Settings.

/** 16 Dec 2026, Heeba: what one request or chat carries about the person. A guest is never linked to
 *  an account; a registered user is linked only when actually signed in (a typed email is not proof). */
interface Identity {
  userType: UserType;
  /** The signed-in account's id, or null (guests, and registered users who are not signed in). */
  accountId: number | null;
  verified: boolean;
  name: string;
  email: string;
  phone: string;
}
interface ChatMsg {
  mine: boolean;
  text: string;
  at: Date;
}
interface ChatSession {
  id: string;
  who: Identity;
  msgs: ChatMsg[];
}
const clock = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
/** Automatic replies while no agent has joined (demo, as the signed-in Live Chat). */
function autoReply(text: string, who: Identity): string {
  const t = text.toLowerCase();
  if (/password|otp|log ?in|sign ?in|locked/.test(t))
    return 'For sign-in problems, use “Forgot password” on the sign-in page first. If the email or OTP does not arrive, tell us your registered email and we will check your account.';
  if (/demo|price|pricing|plan|cost|buy/.test(t))
    return 'Our sales team can book a demo and share pricing. Leave your contact number here or send a request from the Email tab.';
  if (/dealer|install|device/.test(t))
    return 'We can connect you with an EIT dealer or installer near you. Which city are you in?';
  return `Thanks${who.name ? `, ${who.name.split(' ')[0]}` : ''}. A support agent will join this chat shortly. We will also reply to ${who.email}.`;
}

const CHANNELS: [Channel, string, string][] = [
  // 17 Dec 2026, Heeba: the same order as the app's Support Centre (Call · Live Chat · Email)
  ['call', 'phone', 'Call'],
  ['chat', 'chat', 'Live Chat'],
  ['email', 'mail', 'Email'],
];
interface Form {
  type: UserType;
  name: string;
  email: string;
  phone: string;
  category: string;
  subject: string;
  description: string;
}
const EMPTY: Form = {
  type: 'registered',
  name: '',
  email: '',
  phone: '',
  category: '',
  subject: '',
  description: '',
};
/** Attachment, the design's rule: one file, JPG or PNG up to 5 MB, PDF up to 10 MB. */
const MB = 1024 * 1024;
const ACCEPT = '.jpg,.jpeg,.png,.pdf';
function fileProblem(file: File): string | null {
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  if (ext === 'pdf') return file.size > 10 * MB ? 'PDF files can be up to 10 MB.' : null;
  if (['jpg', 'jpeg', 'png'].includes(ext))
    return file.size > 5 * MB ? 'JPG and PNG files can be up to 5 MB.' : null;
  return 'Attach a JPG, PNG or PDF file.';
}
const sizeText = (n: number) =>
  n < 1024
    ? `${n} B`
    : n < 1024 * 1024
      ? `${Math.round(n / 1024)} KB`
      : `${(n / 1024 / 1024).toFixed(1)} MB`;
const SUBJECT_MAX = 100;
const DESCRIPTION_MAX = 2000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PATHS: Record<string, string> = {
  headset:
    '<path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M21 16v2a4 4 0 0 1-4 4h-5"/>',
  back: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  upload:
    '<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/><path d="M12 12v9"/><path d="m16 16-4-4-4 4"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  tick: '<path d="m5 12 5 5 9-10"/>',
  phone:
    '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
};

/** "SIM / Connectivity" → "SIM / connectivity", "GPS Not Updating" → "GPS not updating". */
const sentenceCase = (v: string) =>
  v.replace(/[A-Za-z][A-Za-z'-]*/g, (w, i: number) =>
    i === 0 || /^[A-Z]{2,}$/.test(w) ? w : w.toLowerCase(),
  );

/** The design's select box with a themed menu (not the browser's list). */
function Select({
  value,
  options,
  placeholder,
  invalid,
  onChange,
}: {
  value: string;
  options: readonly string[];
  placeholder: string;
  invalid?: boolean;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLUListElement>(null);
  const [up, setUp] = useState(false);
  // Open upward when the menu would run under the fixed footer and there is more room above.
  useLayoutEffect(() => {
    if (!open) return setUp(false);
    const area = box.current?.closest('.gvt-cs-body')?.getBoundingClientRect();
    const b = box.current?.getBoundingClientRect();
    const m = menu.current?.getBoundingClientRect();
    if (!area || !b || !m) return;
    const below = area.bottom - b.bottom;
    const above = b.top - area.top;
    setUp(m.height + 8 > below && above > below);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', out);
    return () => document.removeEventListener('mousedown', out);
  }, [open]);
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };
  return (
    <div className="gvt-cs-select" ref={box}>
      <button
        type="button"
        className={`gvt-cs-select__btn${value ? '' : ' is-empty'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid}
        onClick={() => {
          setHi(Math.max(0, options.indexOf(value)));
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) {
              setHi(Math.max(0, options.indexOf(value)));
              setOpen(true);
              return;
            }
            const d = e.key === 'ArrowDown' ? 1 : -1;
            setHi((h) => (h + d + options.length) % options.length);
          } else if (e.key === 'Enter' && open) {
            e.preventDefault();
            pick(options[hi]!);
          } else if (e.key === 'Escape' && open) {
            e.stopPropagation();
            e.nativeEvent.stopImmediatePropagation();
            setOpen(false);
          }
        }}
      >
        <span>{value ? sentenceCase(value) : placeholder}</span>
        <Icon name="chev" size={16} />
      </button>
      {open && (
        <ul ref={menu} className={`gvt-cs-select__menu${up ? ' is-up' : ''}`} role="listbox">
          {options.map((o, i) => (
            <li
              key={o}
              role="option"
              aria-selected={o === value}
              className={`${o === value ? 'is-on' : ''}${i === hi ? ' is-hi' : ''}`}
              onMouseEnter={() => setHi(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
            >
              {sentenceCase(o)}
              {o === value && <Icon name="tick" size={14} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: PATHS[name] ?? '' }}
    />
  );
}

/** The link under the sign-in form; opens the pop-up. */
export default function ContactSupportLink() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <p className="gvt-cs-help">
        Need help or don’t have an account?{' '}
        <button type="button" onClick={() => setOpen(true)}>
          Contact support
        </button>
      </p>
      {open && createPortal(<ContactSupport onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function Field({
  label,
  optional,
  required,
  count,
  error,
  children,
  wide,
  box,
}: {
  label: string;
  optional?: boolean;
  required?: boolean;
  count?: string;
  error?: string;
  children: ReactNode;
  wide?: boolean;
  /** A plain box instead of a <label> (for the dropdown: a label would re-open it on every pick). */
  box?: boolean;
}) {
  const Tag = box ? 'div' : 'label';
  return (
    <Tag className={`gvt-cs-field${wide ? ' is-wide' : ''}${error ? ' has-error' : ''}`}>
      <span className="gvt-cs-label">
        <span>
          {label}
          {optional && <span className="gvt-cs-opt"> (optional)</span>}
          {required && <span className="gvt-cs-req"> *</span>}
        </span>
        {count && <span className="gvt-cs-count">{count}</span>}
      </span>
      {children}
      {error && <span className="gvt-cs-err">{error}</span>}
    </Tag>
  );
}

function ContactSupport({ onClose }: { onClose: () => void }) {
  // A signed-in person (if the pop-up is ever opened inside the app) fills Your Details from the
  // account; on the sign-in page nobody is signed in, so the fields start empty.
  const me = useAuth().user;
  const account = me
    ? {
        name: me.name ?? '',
        email: me.email ?? '',
        phone: me.mobile ?? '',
      }
    : null;
  const [f, setF] = useState<Form>(() => (account ? { ...EMPTY, ...account } : EMPTY));
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState<{ who: Identity; to: string } | null>(null);
  const busy = useRef(false);
  const [chat, setChat] = useState<ChatSession | null>(null);
  const [chatTried, setChatTried] = useState(false);
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const msgEnd = useRef<HTMLDivElement>(null);
  const [channel, setChannel] = useState<Channel>('email');
  const [regPick, setRegPick] = useState<string | null>(null);
  const region = EIT_REGIONS.some((c) => c.region === regPick) ? regPick! : defaultRegion(EIT_REGIONS);
  const regContact = EIT_REGIONS.find((c) => c.region === region) ?? EIT_REGIONS[0]!;
  const [file, setFile] = useState<File | null>(null);
  const [fileNote, setFileNote] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const first = useRef<HTMLInputElement>(null);
  const pickFile = (picked: File | undefined) => {
    if (!picked) return;
    const problem = fileProblem(picked);
    setFileNote(problem);
    if (!problem) setFile(picked);
  };
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const registered = f.type === 'registered';
  /** Registered and signed in: details come from the account and are not typed. */
  const linked = registered && !!account;

  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    first.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);

  // Your Details rules per user type (also used by Live Chat before it starts).
  const who: Partial<Record<keyof Form, string>> = {};
  if (!registered && !f.name.trim()) who.name = 'Enter your full name.';
  if (!f.email.trim())
    who.email = registered ? 'Enter your registered email address.' : 'Enter your email address.';
  else if (!EMAIL.test(f.email.trim())) who.email = 'Enter a valid email address.';
  const identity = (): Identity => ({
    userType: f.type,
    accountId: linked && me?.id != null ? me.id : null,
    verified: linked,
    name: f.name.trim(),
    email: f.email.trim(),
    phone: f.phone.trim(),
  });
  const errors: Partial<Record<keyof Form, string>> = { ...who };
  if (!f.category) errors.category = 'Select an inquiry category.';
  if (!f.subject.trim()) errors.subject = 'Enter a subject.';
  if (!f.description.trim()) errors.description = 'Describe what you need help with.';
  const show = (k: keyof Form) =>
    channel === 'chat' ? (chatTried ? who[k] : undefined) : tried ? errors[k] : undefined;

  // Email request: sent once (a second click or Enter does nothing). There is no table for requests
  // from people who are not signed in yet, so it is confirmed on screen only (labelled demo).
  const sendRequest = () => {
    setTried(true);
    if (Object.keys(errors).length) return focusProblem();
    if (busy.current) return;
    busy.current = true;
    setSent({ who: identity(), to: EIT_SUPPORT.email });
  };
  // 16 Dec 2026, Heeba: a refused Start chat / Submit puts the cursor in the first field to fix, inside
  // this pop-up (never the sign-in form behind it), and scrolls it into view.
  const focusProblem = () =>
    window.setTimeout(() => {
      const el = formRef.current?.querySelector<HTMLElement>('.gvt-cs-body [aria-invalid="true"]');
      el?.focus();
      el?.scrollIntoView({ block: 'nearest' });
    }, 0);
  const startChat = () => {
    setChatTried(true);
    if (Object.keys(who).length) return focusProblem();
    const w = identity();
    setChat({
      id: `${w.verified ? 'ACC' : w.userType === 'guest' ? 'GUEST' : 'REG'}-${Date.now().toString(36).toUpperCase()}`,
      who: w,
      msgs: [],
    });
    setDraft('');
  };
  // the app's Live Chat card (17 Dec 2026, Heeba): a suggested or topic question gets the app's own
  // answer, anything else the sign-in automatic reply; shown on screen only (no table for guests' chats)
  const txT = useT(TICKETS_NS);
  const sendMsg = async (text: string, answer?: string): Promise<boolean> => {
    if (!text || !chat || typing) return false;
    const w = chat.who;
    setChat((c) => c && { ...c, msgs: [...c.msgs, { mine: true, text, at: new Date() }] });
    setTyping(true);
    const reply =
      answer || SUGGESTIONS.some((k) => txT(`live.q.${k}`) === text) ? autoAnswer(txT, text, answer) : autoReply(text, w);
    window.setTimeout(() => {
      setTyping(false);
      setChat((c) => c && { ...c, msgs: [...c.msgs, { mine: false, text: reply, at: new Date() }] });
    }, 1200);
    return true;
  };
  const chatRows: SupportChatMessagesRow[] = (chat?.msgs ?? []).map((m, i) => ({
    id: `${chat!.id}-${i}`,
    company_id: 0,
    user_id: 0,
    author_id: m.mine ? 0 : null,
    author_name: m.mine ? chat!.who.name || chat!.who.email : txT('live.assistant'),
    from_support: !m.mine,
    body: m.text,
    session_id: chat!.id,
    created_at: m.at.toISOString(),
  }));
  useEffect(() => {
    if (channel !== 'chat' || chat) return;
    const box = formRef.current?.querySelector<HTMLInputElement>(
      '.gvt-cs-body input:not([type=radio]):not([readonly])',
    );
    const empty = [
      ...(formRef.current?.querySelectorAll<HTMLInputElement>(
        '.gvt-cs-body input:not([type=radio]):not([readonly])',
      ) ?? []),
    ].find((i) => !i.value);
    (empty ?? box)?.focus();
  }, [channel, chat]);
  useEffect(() => {
    msgEnd.current?.scrollIntoView({ block: 'end' });
  }, [chat?.msgs.length, typing]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (channel === 'chat') return chat ? undefined : startChat();
    if (channel === 'email' && !sent) sendRequest();
  };
  const clear = () => {
    setF((x) =>
      x.type === 'registered' && account ? { ...EMPTY, ...account } : { ...EMPTY, type: x.type },
    );
    setFile(null);
    setFileNote(null);
    setTried(false);
  };

  // Switching type changes only Your Details (and the category list, which differs per type).
  // Signed in: Registered user fills from the account; a guest never keeps the account's details.
  const pickType = (v: UserType) =>
    setF((x) => {
      if (x.type === v) return x;
      const next = { ...x, type: v, category: '' };
      if (!account) return next;
      return v === 'registered'
        ? { ...next, ...account }
        : { ...next, name: '', email: '', phone: '' };
    });
  const nameField = (focus: boolean) => (
    <Field label="Full name" optional={registered} required={!registered} error={show('name')}>
      <input
        ref={focus ? first : undefined}
        value={f.name}
        readOnly={linked && !!account?.name}
        onChange={(e) => set({ name: e.target.value })}
        placeholder="e.g. Ahmed Al-Harbi"
        autoComplete="name"
        aria-invalid={!!show('name')}
      />
    </Field>
  );
  const emailField = (
    <Field
      label={registered ? 'Registered email address' : 'Email address'}
      required
      error={show('email')}
    >
      <input
        type="email"
        value={f.email}
        readOnly={linked}
        onChange={(e) => set({ email: e.target.value })}
        placeholder="name@company.com"
        autoComplete="email"
        aria-invalid={!!show('email')}
      />
    </Field>
  );
  const typePicker = (
    // 17 Dec 2026, Heeba: no "User type" label; the two choices sit on the section title's line
    <fieldset className="gvt-cs-type" aria-label="User type">
      {(
        [
          ['registered', 'Registered user'],
          ['guest', 'Non-registered user'],
        ] as const
      ).map(([v, label]) => (
        <label key={v} className={`gvt-cs-radio${f.type === v ? ' is-on' : ''}`}>
          <input
            type="radio"
            name="gvt-cs-type"
            value={v}
            checked={f.type === v}
            onChange={() => pickType(v)}
          />
          <span className="gvt-cs-radio__dot" />
          {label}
        </label>
      ))}
    </fieldset>
  );

  // 16 Dec 2026, Heeba: every tab has the same height (set in CSS), and the frame never stays scrolled
  // (a focused field could scroll it and move the header).
  const formRef = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    if (formRef.current) formRef.current.scrollTop = 0;
  }, [channel, sent, chat?.id]);
  // 17 Dec 2026, Heeba: no zoom any more; the drawer has the app drawers' real sizes (640px wide,
  // 32px fields, 12px text) and only its body scrolls when a window is too short.

  return (
    <div className="gvt-cs-layer">
      <div className="gvt-cs-scrim" onClick={onClose} />
      <form
        ref={formRef}
        className="gvt-cs"
        // 16 Dec 2026, Heeba: the app's side drawer (right edge, full height)
        style={{ height: '100dvh' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gvt-cs-title"
        onSubmit={submit}
        noValidate
      >
        <header className="gvt-cs-head">
          <span className="gvt-cs-tile">
            <Icon name="headset" size={22} />
          </span>
          <div className="gvt-cs-titles">
            <h2 id="gvt-cs-title">Contact Support</h2>
            <p>Tell us how we can help. You don’t need to sign in.</p>
          </div>
          {/* icon only, active one highlighted (Heeba, 15 Dec 2026) */}
          <div className="gvt-cs-tabs" role="tablist" aria-label="Ways to contact support">
            {CHANNELS.map(([id, icon, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                title={label}
                aria-label={label}
                aria-selected={channel === id}
                className={`gvt-cs-tab${channel === id ? ' is-on' : ''}`}
                onClick={() => setChannel(id)}
              >
                <Icon name={icon} size={18} />
              </button>
            ))}
          </div>
          {/* 17 Dec 2026, Heeba: a close (×) instead of "Back to login", the app pop-ups' close look */}
          <button type="button" className="gvt-cs-x" title="Close" aria-label="Close" onClick={onClose}>
            <Icon name="x" size={14} />
          </button>
        </header>

        {channel === 'call' ? (
          <div className="gvt-cs-body gvt-cs-alt" role="tabpanel">
            <section className="gvt-cs-card">
              <h3 className="gvt-cs-section">
                <Icon name="phone" />
                Call Support
              </h3>
              <div className="st-tickets gvt-cs-lcscope gvt-cs-region" data-st="" data-theme={stTheme()}>
                <div className="tr-drawer sc-calldrawer gvt-cs-lc">
                <section className="tr-sec sc-reggroup">
                  <RegionTabs contacts={EIT_REGIONS} value={region} onPick={setRegPick} />
                  <RegionCards kind="call" contacts={EIT_REGIONS} region={region} />
                  <div className="sc-dlg__note sc-reg__note">
                    <span>
                      <Icon name="info" size={15} />
                    </span>
                    <span>
                      Times are in the region’s own time zone. Demo numbers: EIT’s support lines will be
                      set here. Outside support hours, use Email to send us a request.
                    </span>
                  </div>
                </section>
                </div>
              </div>
            </section>
          </div>
        ) : channel === 'chat' ? (
          chat ? (
            <div className="gvt-cs-body gvt-cs-chat" role="tabpanel">
              {/* 17 Dec 2026, Heeba: the app's Live Chat (greeting, help topics, bubbles, suggested questions,
                  message box), scoped as in the app */}
              <div className="st-tickets gvt-cs-lcscope" data-st="" data-theme={stTheme()}>
                <div className="tr-drawer lc-drawer gvt-cs-lc">
                <ChatView
                  name={chat.who.name || chat.who.email}
                  messages={chatRows}
                  typing={typing}
                  busy={false}
                  canSend
                  onSend={sendMsg}
                />
                </div>
              </div>
              <p className="gvt-cs-demo">
                Demo chat as <b>{chat.who.name || chat.who.email}</b> (
                {chat.who.verified ? 'your account' : chat.who.userType === 'guest' ? 'guest' : 'registered user, not signed in'}
                ): replies are automatic and messages are not saved yet (no table for chats from people who are
                not signed in).
              </p>
            </div>
          ) : (
            <div className="gvt-cs-body" role="tabpanel">
              <section className="gvt-cs-card">
              <h3 className="gvt-cs-section">
                <Icon name="chat" />
                Live Chat
              </h3>
              {typePicker}
              </section>
              <section className="gvt-cs-card">
              <h3 className="gvt-cs-section">
                <Icon name="user" />
                Your Details
              </h3>

              {linked ? (
                <p className="gvt-cs-chat__note">
                  You are signed in, so this chat is linked to your account (<b>{f.email}</b>).
                </p>
              ) : (
                <>
                  <p className="gvt-cs-chat__note">
                    {registered
                      ? 'Enter your registered email address so our team can find your account. You don’t need to sign in.'
                      : 'Tell us your name and email to start. You don’t need an account or to register.'}
                  </p>
                  <div className="gvt-cs-grid gvt-cs-grid--two">
                    {nameField(false)}
                    {emailField}
                  </div>
                </>
              )}
              </section>
            </div>
          )
        ) : sent ? (
          <div className="gvt-cs-body gvt-cs-done" role="status">
            <span className="gvt-cs-done__icon">
              <Icon name="check" size={28} />
            </span>
            <h3>Request received</h3>
            <p>
              Thank you. Our support team will reply to <b>{sent.who.email}</b>.
            </p>
            <p>
              Sent as{' '}
              <b>
                {sent.who.userType === 'guest'
                  ? 'a non-registered user (guest)'
                  : sent.who.verified
                    ? 'a registered user (your account)'
                    : 'a registered user (not signed in)'}
              </b>{' '}
              to {sent.to}.
            </p>
            <p className="gvt-cs-demo">
              Demo: this request is not saved or sent yet (there is no table for requests from
              people who are not signed in), and the support address is a demo address.
            </p>
          </div>
        ) : (
          <div className="gvt-cs-body">
            {/* 17 Dec 2026, Heeba: each group in its own section card, as the app's drawers */}
            <section className="gvt-cs-card">
            <h3 className="gvt-cs-section">
              <Icon name="mail" />
              Email Support
            </h3>
            {typePicker}
            </section>

            <section className="gvt-cs-card">
            <h3 className="gvt-cs-section">
              <Icon name="user" />
              Your Details
            </h3>
            <div className="gvt-cs-grid">
              {nameField(true)}
              {/* 16 Dec 2026, Heeba: no User ID field */}
              {emailField}
              <Field label="Contact number" optional>
                <input
                  type="tel"
                  value={f.phone}
                  onChange={(e) => set({ phone: e.target.value })}
                  placeholder="+966 5X XXX XXXX"
                  autoComplete="tel"
                />
              </Field>
            </div>
            </section>

            <section className="gvt-cs-card">
            <h3 className="gvt-cs-section">
              <Icon name="info" />
              Request Details
            </h3>
            {/* 17 Dec 2026, Heeba: Inquiry category and Subject side by side (half each) */}
            <div className="gvt-cs-grid gvt-cs-grid--two">
              <Field label="Inquiry category" required box error={show('category')}>
                <Select
                  value={f.category}
                  options={registered ? LOGIN_CATEGORIES : GUEST_CATEGORIES}
                  placeholder="Select inquiry category"
                  invalid={!!show('category')}
                  onChange={(category) => set({ category })}
                />
              </Field>
              <Field
                label="Subject"
                required
                count={`${f.subject.length} / ${SUBJECT_MAX}`}
                error={show('subject')}
              >
                <input
                  value={f.subject}
                  maxLength={SUBJECT_MAX}
                  onChange={(e) => set({ subject: e.target.value })}
                  placeholder="Briefly describe your request"
                  aria-invalid={!!show('subject')}
                />
              </Field>
              <Field
                label="Description"
                required
                wide
                count={`${f.description.length.toLocaleString('en-US')} / ${DESCRIPTION_MAX.toLocaleString('en-US')}`}
                error={show('description')}
              >
                <textarea
                  value={f.description}
                  maxLength={DESCRIPTION_MAX}
                  rows={5}
                  onChange={(e) => set({ description: e.target.value })}
                  placeholder="Tell us what happened and what you need help with"
                  aria-invalid={!!show('description')}
                />
              </Field>
              {/* Attachment at the end (12 Dec 2026, Heeba's screenshot): one "Attach File" button,
                  one file, JPG or PNG up to 5 MB, PDF up to 10 MB. */}
              <Field label="Attachment" optional wide box>
                <div className="gvt-cs-attach">
                  <button
                    type="button"
                    className="gvt-cs-attach__btn"
                    onClick={() => picker.current?.click()}
                  >
                    <Icon name="upload" size={18} />
                    {file ? 'Replace file' : 'Attach file'}
                  </button>
                  <input
                    ref={picker}
                    type="file"
                    accept={ACCEPT}
                    hidden
                    onChange={(e) => {
                      pickFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </div>
                {file && (
                  <ul className="gvt-cs-files">
                    <li>
                      <Icon name="file" size={15} />
                      <span className="gvt-cs-files__name" title={file.name}>
                        {file.name}
                      </span>
                      <span className="gvt-cs-files__size">{sizeText(file.size)}</span>
                      <button
                        type="button"
                        title={`Remove ${file.name}`}
                        aria-label={`Remove ${file.name}`}
                        onClick={() => {
                          setFile(null);
                          setFileNote(null);
                        }}
                      >
                        <Icon name="x" size={13} />
                      </button>
                    </li>
                  </ul>
                )}
                {fileNote ? (
                  <span className="gvt-cs-err">{fileNote}</span>
                ) : (
                  <span className="gvt-cs-hint">
                    One file · JPG or PNG up to 5 MB, PDF up to 10 MB
                  </span>
                )}
              </Field>
            </div>
            </section>
          </div>
        )}

        <footer className="gvt-cs-foot">
          {channel === 'call' ? (
            <>
              <button type="button" className="gvt-cs-ghost" onClick={() => setChannel('email')}>
                Send a request
              </button>
              <a
                className="gvt-cs-primary"
                href={`tel:${(regContact.phone ?? '').replace(/[^+0-9]/g, '')}`}
                title={`Call ${regContact.phone}`}
              >
                <Icon name="phone" size={15} />
                Call {regContact.label}
              </a>
            </>
          ) : channel === 'chat' ? (
            chat ? (
              <>
                <button
                  type="button"
                  className="gvt-cs-ghost"
                  onClick={() => {
                    setChat(null);
                    setTyping(false);
                    setChatTried(false);
                  }}
                >
                  End chat
                </button>
                <button type="button" className="gvt-cs-primary" onClick={onClose}>
                  Back to login
                </button>
              </>
            ) : (
              <>
                <button type="button" className="gvt-cs-ghost" onClick={() => setChannel('email')}>
                  Send a request
                </button>
                <button type="submit" className="gvt-cs-primary">
                  <Icon name="chat" size={15} />
                  Start chat
                </button>
              </>
            )
          ) : sent ? (
            <button type="button" className="gvt-cs-primary" onClick={onClose}>
              Back to login
            </button>
          ) : (
            <>
              <button type="button" className="gvt-cs-ghost" onClick={clear}>
                Clear form
              </button>
              <button type="submit" className="gvt-cs-primary">
                Submit request
              </button>
            </>
          )}
        </footer>
      </form>
    </div>
  );
}
