// Contact Support for people who cannot sign in (12 Dec 2026, Heeba's request): a "Need help?" link
// under the sign-in form opens the approved mobile design's Contact Support form (screenshot of
// EIT Track - Full Prototype › Contact Support), laid out for the web: a centred pop-up, two field
// columns, fixed footer. Inquiry Category has its own list per user type (Heeba, 14 Dec 2026). There is no table for guest requests yet, so Submit only confirms on screen and says
// so (demo, nothing is saved).
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import './contact-support.css';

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
interface Form {
  type: UserType;
  name: string;
  userId: string;
  email: string;
  phone: string;
  category: string;
  subject: string;
  description: string;
}
const EMPTY: Form = {
  type: 'registered',
  name: '',
  userId: '',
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
  n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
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
  const [f, setF] = useState<Form>(EMPTY);
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState(false);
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

  // Same proportions as the reference (864 x 858 on a 1920 x 890 window) on any screen scaling.
  const fit = () => Math.min(1, window.innerWidth / 1920, window.innerHeight / 890);
  const [zoom, setZoom] = useState(fit);
  useEffect(() => {
    const on = () => setZoom(fit());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    first.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);

  const errors: Partial<Record<keyof Form, string>> = {};
  if (!f.email.trim()) errors.email = 'Enter your email address.';
  else if (!EMAIL.test(f.email.trim())) errors.email = 'Enter a valid email address.';
  if (!f.category) errors.category = 'Select an inquiry category.';
  if (!f.subject.trim()) errors.subject = 'Enter a subject.';
  if (!f.description.trim()) errors.description = 'Describe what you need help with.';
  const show = (k: keyof Form) => (tried ? errors[k] : undefined);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    setSent(true);
  };
  const clear = () => {
    setF((x) => ({ ...EMPTY, type: x.type }));
    setFile(null);
    setFileNote(null);
    setTried(false);
  };

  return (
    <div className="gvt-cs-layer">
      <div className="gvt-cs-scrim" onClick={onClose} />
      <form
        className="gvt-cs"
        style={{ zoom }}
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
          <button type="button" className="gvt-cs-back" onClick={onClose}>
            <Icon name="back" size={16} />
            Back to login
          </button>
        </header>

        {sent ? (
          <div className="gvt-cs-body gvt-cs-done" role="status">
            <span className="gvt-cs-done__icon">
              <Icon name="check" size={28} />
            </span>
            <h3>Request received</h3>
            <p>
              Thank you. Our support team will reply to <b>{f.email.trim()}</b>.
            </p>
            <p className="gvt-cs-demo">
              Demo: this request is not saved or sent yet (there is no table for requests from
              people who are not signed in).
            </p>
          </div>
        ) : (
          <div className="gvt-cs-body">
            <fieldset className="gvt-cs-type">
              <legend className="gvt-cs-label">
                <span>
                  User type<span className="gvt-cs-req"> *</span>
                </span>
              </legend>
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
                    onChange={() => set({ type: v, category: '' })}
                  />
                  <span className="gvt-cs-radio__dot" />
                  {label}
                </label>
              ))}
            </fieldset>

            <h3 className="gvt-cs-section">
              <Icon name="user" />
              Your Details
            </h3>
            <div className="gvt-cs-grid">
              <Field label="Full name" optional>
                <input
                  ref={first}
                  value={f.name}
                  onChange={(e) => set({ name: e.target.value })}
                  placeholder="e.g. Ahmed Al-Harbi"
                  autoComplete="name"
                />
              </Field>
              {registered && (
                <Field label="User ID" optional>
                  <input
                    value={f.userId}
                    onChange={(e) => set({ userId: e.target.value })}
                    placeholder="Your EIT Smart Track user ID"
                  />
                </Field>
              )}
              <Field
                label={registered ? 'Registered email address' : 'Email address'}
                required
                error={show('email')}
              >
                <input
                  type="email"
                  value={f.email}
                  onChange={(e) => set({ email: e.target.value })}
                  placeholder="name@company.com"
                  autoComplete="email"
                  aria-invalid={!!show('email')}
                />
              </Field>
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

            <h3 className="gvt-cs-section">
              <Icon name="info" />
              Request Details
            </h3>
            <div className="gvt-cs-grid">
              <Field label="Inquiry category" required wide box error={show('category')}>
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
                wide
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
                  <button type="button" className="gvt-cs-attach__btn" onClick={() => picker.current?.click()}>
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
                  <span className="gvt-cs-hint">One file · JPG or PNG up to 5 MB, PDF up to 10 MB</span>
                )}
              </Field>
            </div>
          </div>
        )}

        <footer className="gvt-cs-foot">
          {sent ? (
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
