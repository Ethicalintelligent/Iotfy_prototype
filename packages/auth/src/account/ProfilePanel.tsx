// IT-0077: My Profile (view) and Edit Profile, from the account menu, as the approved reference.
// Data: the name, e-mail, mobile and password hash in core.app_user; username, address and photo in
// gps.user_profiles (one row per user). Read-only until Edit Profile; Save Changes writes both in one
// transaction; Cancel goes back without saving; a failed save shows Neon's exact error.
import { useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useAppUser, useUserProfiles, type Batch } from '@iotify/data';
import { hashPassword } from '../password';
import { useActivitySave } from '../activity';
import { useAuth } from '../AuthProvider';
import { tr, useLanguage, useT } from '@iotify/ui';
import { COUNTRY_KEYS, NS } from '../locales';
import {
  ID_CARD,
  INFO,
  PENCIL,
  RefHead,
  RefIcon,
  RefList,
  RefPanel,
  RefPhoto,
  S,
} from './refShell';

/** The reference's country list. */
const COUNTRIES = [
  'Saudi Arabia',
  'United Arab Emirates',
  'Qatar',
  'Kuwait',
  'Bahrain',
  'Oman',
  'India',
  'Egypt',
  'Jordan',
  'United Kingdom',
  'United States',
];
/** Photos are shrunk to this size (px, longest side) before saving: well under the 1 MB limit. */
const PHOTO_PX = 256;
const PHOTO_MAX = 1048576;

interface Values {
  company: string;
  username: string;
  first: string;
  last: string;
  mobile: string;
  email: string;
  addr1: string;
  addr2: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  photo: string;
}

export function ProfilePanel({
  userId,
  company,
  roleName,
  fallback,
  onClose,
}: {
  userId: number;
  company: string;
  roleName: string;
  /** The signed-in user as the session knows it (shown while Neon answers). */
  fallback: { name?: string | null; email?: string | null; mobile?: string | null };
  onClose: () => void;
}) {
  const t = useT(NS);
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  // Read when the panel opens (DataProvider re-reads on mount), so changes made elsewhere show up.
  const userQ = useAppUser({ id: userId });
  const profQ = useUserProfiles({ user_id: userId });
  const u = userQ.data?.[0];
  const p = profQ.data?.[0];
  const values: Values = useMemo(() => {
    const name = (u?.name ?? fallback.name ?? '').trim();
    const sp = name.indexOf(' ');
    return {
      company,
      username: p?.user_name ?? '',
      first: p?.first_name ?? (sp > 0 ? name.slice(0, sp) : name),
      last: p?.last_name ?? (sp > 0 ? name.slice(sp + 1) : ''),
      mobile: u?.mobile ?? p?.mobile ?? fallback.mobile ?? '',
      email: u?.email ?? fallback.email ?? '',
      addr1: p?.address_line1 ?? '',
      addr2: p?.address_line2 ?? '',
      city: p?.city ?? '',
      state: p?.state ?? '',
      country: p?.country ?? '',
      pincode: p?.postal_code ?? '',
      photo: p?.photo ?? '',
    };
  }, [u, p, company, fallback.name, fallback.email, fallback.mobile]);
  const initials =
    (((values.first || '')[0] ?? '') + ((values.last || '')[0] ?? '')).toUpperCase() || '?';

  return (
    <RefPanel
      label={mode === 'edit' ? t('profile.editTitle') : t('profile.title')}
      onClose={onClose}
    >
      {mode === 'view' ? (
        <ProfileView
          v={values}
          initials={initials}
          roleName={roleName}
          onClose={onClose}
          onEdit={() => setMode('edit')}
        />
      ) : (
        <ProfileEdit
          key={JSON.stringify(values)}
          userId={userId}
          v={values}
          initials={initials}
          hasProfile={!!p}
          onClose={onClose}
          onDone={() => setMode('view')}
        />
      )}
    </RefPanel>
  );
}

// ------------------------------------------------------------------ view

const fieldBox = (span: number): CSSProperties => ({
  gridColumn: `span ${span}`,
  display: 'flex',
  flexDirection: 'column',
  gap: 1,
  minWidth: 0,
  padding: '6px 12px',
  borderRadius: 'var(--radius-md)',
  background: 'var(--acc-solid)',
  boxShadow: 'inset 0 0 0 1px var(--eit-border-soft)',
});
const fieldLabel: CSSProperties = {
  fontSize: 11.5,
  fontWeight: 600,
  color: 'var(--text-muted)',
  letterSpacing: '0.02em',
};
const fieldValue: CSSProperties = {
  fontSize: 13.5,
  fontWeight: 600,
  color: 'var(--text-primary)',
  lineHeight: 1.45,
  whiteSpace: 'normal',
  overflow: 'visible',
  textOverflow: 'clip',
  overflowWrap: 'anywhere',
  textWrap: 'pretty',
} as CSSProperties;

function Field({ label, value, span }: { label: string; value: string; span: number }) {
  const empty = !value;
  // Long values (an e-mail as Username) stay on one line, as the reference's short values do, so the
  // cards keep the reference's height; the full value shows on hover.
  const long = value.length > 22;
  return (
    <div style={fieldBox(span)}>
      <span style={fieldLabel}>{label}</span>
      <span
        title={long ? value : undefined}
        style={{
          ...fieldValue,
          ...(empty ? { color: 'var(--text-muted)' } : null),
          ...(long ? { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } : null),
        }}
      >
        <bdi>{value || '—'}</bdi>
      </span>
    </div>
  );
}

function SectionCard({
  icon,
  title,
  children,
  edit,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  edit?: boolean;
}) {
  return (
    <div style={{ ...S.card, ...(edit ? { padding: 16 } : null) }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          paddingBottom: edit ? 8 : 12,
          borderBottom: '1px solid var(--eit-border-soft)',
          marginBottom: edit ? 6 : 12,
        }}
      >
        <span style={{ color: 'var(--eit-success)', display: 'inline-flex' }}>
          <RefIcon>{icon}</RefIcon>
        </span>
        <span style={{ fontWeight: 700, fontSize: 14.5, color: 'var(--text-primary)' }}>
          {title}
        </span>
      </div>
      {children}
    </div>
  );
}

const sixCols: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(6, minmax(0px, 1fr))',
  gap: 12,
};

function ProfileView({
  v,
  initials,
  roleName,
  onClose,
  onEdit,
}: {
  v: Values;
  initials: string;
  roleName: string;
  onClose: () => void;
  onEdit: () => void;
}) {
  const t = useT(NS);
  const { dir } = useLanguage();
  return (
    <>
      <RefHead
        icon={
          <RefIcon size={20} style={{ display: 'block' }}>
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
          </RefIcon>
        }
        title={t('profile.title')}
        subtitle={t('profile.subtitle')}
        onClose={onClose}
      />
      <div style={S.body}>
        <div style={S.card}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <RefPhoto
              photo={v.photo}
              initials={initials}
              style={{
                width: 64,
                height: 64,
                flexShrink: 0,
                borderRadius: '50%',
                boxShadow: 'inset 0 0 0 1.5px var(--eit-border-soft)',
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
              <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                {`${v.first} ${v.last}`.trim()}
              </span>
              <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
                {v.email}
              </span>
            </div>
            {roleName && (
              <span
                style={{
                  ...(dir === 'rtl' ? { marginRight: 'auto' } : { marginLeft: 'auto' }),
                  flexShrink: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  height: 22,
                  padding: '0px 10px',
                  borderRadius: 999,
                  background: 'var(--eit-tint-green)',
                  boxShadow:
                    'inset 0 0 0 1px color-mix(in srgb, var(--eit-success) 35%, transparent)',
                  color: 'var(--eit-teal-deep)',
                  fontSize: 11,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                {roleName}
              </span>
            )}
          </div>
        </div>
        <SectionCard icon={INFO} title={t('profile.details')}>
          <div style={sixCols}>
            <Field span={2} label={t('profile.company')} value={v.company} />
            <Field span={2} label={t('profile.username')} value={v.username || v.email} />
            <Field span={2} label={t('profile.password')} value="••••••••" />
            <Field span={2} label={t('profile.first')} value={v.first} />
            <Field span={2} label={t('profile.last')} value={v.last} />
            <Field span={2} label={t('profile.mobile')} value={v.mobile} />
          </div>
        </SectionCard>
        <SectionCard icon={ID_CARD} title={t('profile.address')}>
          <div style={sixCols}>
            <Field span={3} label={t('profile.addr1')} value={v.addr1} />
            <Field span={3} label={t('profile.addr2')} value={v.addr2} />
            <Field span={2} label={t('profile.city')} value={v.city} />
            <Field span={2} label={t('profile.state')} value={v.state} />
            <Field span={2} label={t('profile.country')} value={countryLabel(v.country)} />
            <Field span={2} label={t('profile.pincode')} value={v.pincode} />
          </div>
        </SectionCard>
      </div>
      <div style={S.foot}>
        <div style={S.footGrid}>
          <button
            type="button"
            style={{ ...S.btnSecondary, boxShadow: 'inset 0 0 0 1.5px var(--eit-border-soft)' }}
            onClick={onClose}
          >
            {t('common.close')}
          </button>
          <button
            type="button"
            style={{
              ...S.btnPrimary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
            onClick={onEdit}
          >
            <RefIcon>{PENCIL}</RefIcon>
            {t('profile.edit')}
          </button>
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ edit

const threeCols: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, 1fr)',
  gap: '16px 18px',
};

function Input({
  label,
  value,
  onChange,
  readOnly,
  title,
  type,
  autoComplete,
  ltr,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  readOnly?: boolean;
  title?: string;
  type?: string;
  autoComplete?: string;
  /** Phone numbers and e-mails read left to right also in Arabic. */
  ltr?: boolean;
}) {
  const id = useId();
  const rtl = useLanguage().dir === 'rtl';
  return (
    <div style={{ minWidth: 0 }}>
      <label htmlFor={id} style={S.label}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        readOnly={readOnly}
        title={title}
        autoComplete={autoComplete}
        onChange={(e) => onChange?.(e.target.value)}
        style={ltr && rtl ? { ...S.input, direction: 'ltr', textAlign: 'right' } : S.input}
      />
    </div>
  );
}

/** Reads an image file and shrinks it to PHOTO_PX (JPEG data URL). */
function readPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const rd = new FileReader();
    rd.onerror = () => reject(new Error(tr(NS, 'profile.errors.readImage')));
    rd.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(tr(NS, 'profile.errors.notImage')));
      img.onload = () => {
        const k = Math.min(1, PHOTO_PX / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(rd.result);
    };
    rd.readAsDataURL(file);
  });
}

function ProfileEdit({
  userId,
  v,
  initials,
  hasProfile,
  onClose,
  onDone,
}: {
  userId: number;
  v: Values;
  initials: string;
  hasProfile: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT(NS);
  const { dir } = useLanguage();
  const rtl = dir === 'rtl';
  const [f, setF] = useState<Values>(v);
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [countryOpen, setCountryOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pwId = useId();
  const countryBtn = useRef<HTMLButtonElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  // Save Changes also writes the User Activity Report's rows (core.user_activity), in the same
  // transaction: one per changed field, the password only as "Password changed".
  const auth = useAuth();
  const save = useActivitySave({
    companyId: auth.user?.company_id ?? auth.companyId,
    module: 'Profile',
    sections: [
      ['app_user', 'My profile'],
      ['user_profiles', 'My profile'],
    ],
    editAction: 'PROFILE_CHANGED',
    newDetailsAsFields: true,
    // The name is saved from first + last name: those two are logged instead.
    skip: ['app_user.name'],
    labels: {
      email: 'Email ID',
      user_name: 'Username',
      address_line1: 'Address line 1',
      address_line2: 'Address line 2',
      postal_code: 'Pincode',
    },
  });
  const set = (k: keyof Values) => (val: string) => setF((x) => ({ ...x, [k]: val }));
  const countries =
    f.country && !COUNTRIES.includes(f.country) ? [f.country, ...COUNTRIES] : COUNTRIES;

  const choose = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setError(tr(NS, 'profile.errors.chooseImage'));
    try {
      const url = await readPhoto(file);
      if (url.length > PHOTO_MAX) return setError(tr(NS, 'profile.errors.tooLarge'));
      setError(null);
      setF((x) => ({ ...x, photo: url }));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const submit = async () => {
    setError(null);
    const first = f.first.trim();
    const last = f.last.trim();
    const email = f.email.trim();
    if (!first) return setError(tr(NS, 'profile.errors.firstRequired'));
    if (!email) return setError(tr(NS, 'profile.errors.emailRequired'));
    setBusy(true);
    try {
      const nil = (s: string) => s.trim() || null;
      const user: Record<string, unknown> = {
        id: userId,
        name: `${first} ${last}`.trim(),
        email,
        mobile: nil(f.mobile),
      };
      // Empty password: keep the current one. Otherwise only the one-way hash is stored.
      if (password) {
        user.password_hash = await hashPassword(password);
        user.password_changed_at = new Date().toISOString();
      }
      const profile: Record<string, unknown> = {
        user_id: userId,
        first_name: first,
        last_name: nil(last),
        user_name: nil(f.username),
        mobile: nil(f.mobile),
        address_line1: nil(f.addr1),
        address_line2: nil(f.addr2),
        city: nil(f.city),
        state: nil(f.state),
        country: nil(f.country),
        postal_code: nil(f.pincode),
      };
      // The photo is written only when it changed (it is the largest value).
      if (f.photo !== v.photo) profile.photo = f.photo || null;
      // One transaction. An existing profile is updated; a user without one gets it now.
      const batch: Batch = hasProfile
        ? {
            updates: [
              { table: 'app_user', rows: [user] },
              { table: 'user_profiles', rows: [profile] },
            ],
          }
        : {
            updates: [{ table: 'app_user', rows: [user] }],
            upserts: [{ table: 'user_profiles', rows: [profile] }],
          };
      await save.mutateAsync(batch);
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <RefHead
        icon={<RefIcon>{PENCIL}</RefIcon>}
        title={t('profile.editTitle')}
        subtitle={t('profile.editSubtitle')}
        onClose={onClose}
      />
      <div style={S.body}>
        <div
          title={t('profile.changePhoto')}
          onClick={(e) => {
            if (!(e.target as HTMLElement).closest('input')) fileIn.current?.click();
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void choose(e.dataTransfer.files[0]);
          }}
          style={{
            ...S.card,
            padding: '8px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            cursor: 'pointer',
          }}
        >
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <RefPhoto
              photo={f.photo}
              initials={initials}
              style={{
                width: 64,
                height: 64,
                flexShrink: 0,
                borderRadius: '50%',
                boxShadow: 'inset 0 0 0 1.5px var(--eit-border-soft)',
              }}
            />
            <button
              type="button"
              title={t('profile.changePhoto')}
              aria-label={t('profile.changePhoto')}
              className="scpk"
              style={{
                position: 'absolute',
                bottom: -4,
                ...(rtl ? { left: -4 } : { right: -4 }),
                width: 26,
                height: 26,
                padding: 0,
                borderRadius: '50%',
                border: 'none',
                background: 'var(--acc-solid)',
                color: 'var(--eit-teal-deep)',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
                boxShadow:
                  '0 1px 2px rgba(1,29,50,.06),0 3px 10px rgba(1,29,50,.16),inset 0 0 0 1px var(--eit-border-soft)',
              }}
            >
              <span style={{ display: 'inline-flex', transform: 'scale(0.8)' }}>
                <RefIcon>{PENCIL}</RefIcon>
              </span>
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
              {t('profile.photoTitle')}
            </span>
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                color: 'var(--text-muted)',
                lineHeight: 1.5,
              }}
            >
              {t('profile.photoHelp')}
            </span>
          </div>
          <input
            ref={fileIn}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>

        <SectionCard icon={INFO} title={t('profile.details')} edit>
          <div style={threeCols}>
            <Input
              label={t('profile.company')}
              value={f.company}
              readOnly
              title={t('profile.companyHint')}
            />
            <Input label={t('profile.username')} value={f.username} onChange={set('username')} />
            <div style={{ minWidth: 0 }}>
              <label htmlFor={pwId} style={S.label}>
                {t('profile.password')}
              </label>
              <div style={{ position: 'relative', minWidth: 0 }}>
                <input
                  id={pwId}
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  title={t('profile.passwordHint')}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ ...S.input, padding: rtl ? '0px 12px 0px 34px' : '0px 34px 0px 12px' }}
                />
                <button
                  type="button"
                  aria-label={showPw ? t('profile.hidePassword') : t('profile.showPassword')}
                  title={showPw ? t('profile.hidePassword') : t('profile.showPassword')}
                  onClick={(e) => {
                    e.preventDefault();
                    setShowPw((s) => !s);
                  }}
                  style={{
                    position: 'absolute',
                    ...(rtl ? { left: 5 } : { right: 5 }),
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: 24,
                    height: 24,
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-muted)',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  <RefIcon>
                    {showPw ? (
                      <>
                        <path d="M9.9 4.2A10 10 0 0 1 12 4c6.5 0 10 8 10 8a17 17 0 0 1-2.2 3.2" />
                        <path d="M6.6 6.6A17 17 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6" />
                        <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
                        <path d="m2 2 20 20" />
                      </>
                    ) : (
                      <>
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </>
                    )}
                  </RefIcon>
                </button>
              </div>
            </div>
            <Input label={t('profile.first')} value={f.first} onChange={set('first')} />
            <Input label={t('profile.last')} value={f.last} onChange={set('last')} />
            <Input label={t('profile.mobile')} value={f.mobile} onChange={set('mobile')} ltr />
            <Input
              label={t('profile.email')}
              ltr
              value={f.email}
              onChange={set('email')}
              type="email"
            />
          </div>
        </SectionCard>

        <SectionCard icon={ID_CARD} title={t('profile.address')} edit>
          <div style={threeCols}>
            <div
              style={{
                gridColumn: '1 / -1',
                display: 'grid',
                gridTemplateColumns: 'minmax(0px, 1fr) minmax(0px, 1fr)',
                gap: 18,
              }}
            >
              <Input label={t('profile.addr1')} value={f.addr1} onChange={set('addr1')} />
              <Input label={t('profile.addr2')} value={f.addr2} onChange={set('addr2')} />
            </div>
            <Input label={t('profile.city')} value={f.city} onChange={set('city')} />
            <Input label={t('profile.state')} value={f.state} onChange={set('state')} />
            <div>
              <span style={S.label}>{t('profile.country')}</span>
              <div style={{ position: 'relative', minWidth: 0, flex: '1 1 0%' }}>
                <button
                  ref={countryBtn}
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={countryOpen}
                  aria-label={t('profile.country')}
                  onClick={() => setCountryOpen((o) => !o)}
                  style={{
                    background: 'var(--eit-surface-sub)',
                    boxShadow: 'var(--border-inset-control)',
                    cursor: 'pointer',
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    height: 32,
                    padding: '0px 12px',
                    border: 'none',
                    borderRadius: 8,
                    fontFamily: 'inherit',
                    fontSize: 12,
                    fontWeight: 400,
                    color: 'var(--text-primary)',
                    textAlign: rtl ? 'right' : 'left',
                  }}
                >
                  <span
                    style={{
                      flex: '1 1 0%',
                      minWidth: 0,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      ...(f.country ? null : { color: 'var(--text-muted)' }),
                    }}
                  >
                    {f.country ? countryLabel(f.country) : t('profile.selectCountry')}
                  </span>
                  <span
                    style={{ flexShrink: 0, display: 'inline-flex', color: 'var(--text-muted)' }}
                  >
                    <RefIcon>
                      <path d="m6 9 6 6 6-6" />
                    </RefIcon>
                  </span>
                </button>
                {countryOpen && countryBtn.current && (
                  <RefList
                    anchor={countryBtn.current}
                    options={countries.map((c) => ({ value: c, label: countryLabel(c) }))}
                    current={f.country}
                    onPick={set('country')}
                    onClose={() => setCountryOpen(false)}
                  />
                )}
              </div>
            </div>
            <Input label={t('profile.pincode')} value={f.pincode} onChange={set('pincode')} />
          </div>
        </SectionCard>
      </div>
      <div style={S.foot}>
        {error && (
          <div role="alert" style={S.error}>
            {error}
          </div>
        )}
        <div style={S.footGrid}>
          <button
            type="button"
            style={{
              ...S.btnSecondary,
              boxShadow: 'inset 0 0 0 1.5px var(--eit-border)',
              fontSize: 12,
            }}
            onClick={onDone}
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={busy}
            style={{ ...S.btnPrimary, letterSpacing: '0.02em', opacity: busy ? 0.7 : 1 }}
            onClick={() => void submit()}
          >
            {busy ? t('common.saving') : t('common.saveChanges')}
          </button>
        </div>
      </div>
    </>
  );
}

/** A stored country (English) in the language shown; names outside the list stay as stored. */
function countryLabel(c: string): string {
  const k = COUNTRY_KEYS[c];
  return k ? tr(NS, `countries.${k}`) : c;
}
