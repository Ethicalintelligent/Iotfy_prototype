// Sign-in, roles, branding and support-session rules. Pure functions, ported from the legacy app
// (legacy/src/app.js: sessionFor ~520, loginUsers ~527, the login form ~1946, support ~1407–1435,
// actions ~1824–1850). No React here; see AuthProvider for the app side.
import type {
  AppUserRow,
  CompanyRow,
  DealersRow,
  NodesRow,
  RolesRow,
  SupportSessionsRow,
} from '@iotify/data';

export type AppKind = 'admin' | 'partner' | 'customer';
/** What a signed-in person is in the app. */
export type Role = 'platform' | 'dealer' | 'company' | 'fleet';

export const APPS: Record<AppKind, { name: string; roles: Role[] }> = {
  admin: { name: 'IoTIFY Admin Console', roles: ['platform'] },
  partner: { name: 'IoTIFY Partner Portal', roles: ['dealer'] },
  customer: { name: 'IoTIFY Customer Apps', roles: ['company', 'fleet'] },
};
export const ROLE_NAMES: Record<Role, string> = {
  platform: 'Platform Admin',
  dealer: 'Dealer Admin',
  company: 'Company Admin',
  fleet: 'Fleet Manager',
};
export const ROLE_TONE: Record<Role, 'violet' | 'blue' | 'green' | 'amber'> = {
  platform: 'violet',
  dealer: 'blue',
  company: 'green',
  fleet: 'amber',
};
export const appForRole = (role: Role): AppKind =>
  role === 'platform' ? 'admin' : role === 'dealer' ? 'partner' : 'customer';

/** Hash of the demo password demo1234 (bcrypt), for new sign-in accounts. Demo data only: not a secret. */
export const DEMO_PASSWORD_HASH = '$2a$10$20fDFMGVZjgA2D9LpV6UHeMnozocwa5Bmhtxa8BRrcI5BpsZPN3n2';

/** Platform, Dealer or Company: the level a user signs in at (core.app_user.user_type, IT-0040). */
export const levelOf = (u: Pick<AppUserRow, 'user_type'>): 'Platform' | 'Dealer' | 'Company' =>
  u.user_type === 'SUPER_ADMIN' ? 'Platform' : u.user_type === 'DEALER' ? 'Dealer' : 'Company';
/** The account a user belongs to, as text: PLATFORM, a dealer id, or a company id (a number). */
export const accountOf = (u: Pick<AppUserRow, 'user_type' | 'dealer_id' | 'company_id'>) =>
  u.user_type === 'SUPER_ADMIN'
    ? 'PLATFORM'
    : u.user_type === 'DEALER'
      ? (u.dealer_id ?? '')
      : u.company_id == null
        ? ''
        : String(u.company_id);
/** A company row by its id given as text (accounts are text: dealers have text ids). */
export const companyById = (rows: CompanyRow[], id: string | null | undefined) =>
  id ? rows.find((c) => String(c.id) === id) : undefined;

/** Support links are valid for 2 hours from the start of the session. */
export const SUPPORT_MAX_MS = 2 * 60 * 60 * 1000;
/** Customers and dealers allow support for 7 days at a time. */
export const SUPPORT_GRANT_DAYS = 7;

/** Demo sign-in email: the user's email, or name.slug@iotify.demo. */
export const userEmail = (u: { email?: string | null; name?: string | null }) =>
  u.email ||
  `${String(u.name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.|\.$/g, '')}@iotify.demo`;

/** The role and account a user signs in as. Fleet roles are their own account (their assets). */
export function sessionFor(u: AppUserRow, roles: RolesRow[]): { role: Role; account: string } {
  const roleName = roles.find((r) => r.id === u.role_id)?.name ?? '';
  if (levelOf(u) === 'Platform') return { role: 'platform', account: 'PLATFORM' };
  if (levelOf(u) === 'Dealer') return { role: 'dealer', account: accountOf(u) };
  if (roleName === 'Fleet Manager' || roleName === 'Fleet Supervisor')
    return { role: 'fleet', account: String(u.id) };
  return { role: 'company', account: accountOf(u) };
}
/** The company a company or fleet user belongs to. */
export const companyOfUser = (u: AppUserRow | undefined) =>
  !!u && levelOf(u) === 'Company' ? accountOf(u) : '';

/**
 * An Inactive or Suspended partner's people can't sign in (EIT reactivates the partner in the
 * Admin Console › Partners). Inactive blocks too: developer's decision, 3 Dec 2026.
 */
export const dealerSuspended = (d: DealersRow | undefined | null) =>
  d?.status === 'Suspended' || d?.status === 'Inactive';

/** A disabled account (core.app_user.status, ACTIVE / DISABLED) can't sign in. Empty = active. */
export const userDisabled = (u: Pick<AppUserRow, 'status'> | undefined | null) =>
  !!u?.status && u.status !== 'ACTIVE';
export const USER_DISABLED = 'This account is disabled. Ask your administrator to enable it.';

export const isWhiteLabel = (d: DealersRow | undefined | null) =>
  d?.reseller_type === 'White-label reseller';

export interface Brand {
  name: string;
  /** Up to 3 letters for the logo square. */
  initials: string;
  color: string | null;
  logoUrl: string | null;
  whiteLabel: boolean;
  dealerId: string | null;
}
export const EIT_BRAND: Brand = {
  name: 'EIT',
  initials: 'EIT',
  color: null,
  logoUrl: null,
  whiteLabel: false,
  dealerId: null,
};
const initialsOf = (s: string) =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || 'EIT';
/** The brand customers see: a white-label dealer's own brand, otherwise EIT. */
export function brandOf(d: DealersRow | undefined | null): Brand {
  if (!d || !isWhiteLabel(d)) return EIT_BRAND;
  const name = d.brand_name || d.name || 'EIT';
  return {
    name,
    initials: initialsOf(name),
    color: d.brand_color || '#2B6CB0',
    logoUrl: d.brand_logo || null,
    whiteLabel: true,
    dealerId: d.id,
  };
}

/** Where the person signs in: the app, and in customer apps optionally a product and/or dealer page. */
export interface Entry {
  app: AppKind;
  /** A product's own sign-in page. */
  product?: string | null;
  /** A white-label dealer's branded sign-in page (only that dealer's customers). */
  dealer?: string | null;
}

export interface Directory {
  users: AppUserRow[];
  roles: RolesRow[];
  companies: CompanyRow[];
  dealers: DealersRow[];
  nodes: NodesRow[];
  /** Apps a company can open (from @iotify/core companyApps). */
  companyApps: (companyId: string) => Set<string>;
}

/** The dealer of a branded page, only when it's a white-label reseller. */
const brandDealer = (dir: Directory, entry: Entry) => {
  const d = dir.dealers.find((x) => x.id === entry.dealer);
  return isWhiteLabel(d) ? d : undefined;
};

/** Demo accounts offered on a sign-in page. */
export function loginUsers(dir: Directory, entry: Entry): AppUserRow[] {
  const allowed = APPS[entry.app].roles;
  const bd = brandDealer(dir, entry);
  return dir.users.filter((u) => {
    if (userDisabled(u)) return false;
    const { role, account } = sessionFor(u, dir.roles);
    if (!allowed.includes(role)) return false;
    if (role === 'dealer') {
      const d = dir.dealers.find((x) => x.id === account);
      if (!d || dealerSuspended(d)) return false;
    }
    if (
      (role === 'company' || role === 'fleet') &&
      !companyById(dir.companies, accountOf(u))
    )
      return false;
    if (entry.product && !dir.companyApps(accountOf(u)).has(entry.product)) return false;
    if (
      entry.product &&
      bd &&
      companyById(dir.companies, accountOf(u))?.dealer_id !== bd.id
    )
      return false;
    return true;
  });
}

export type SignInResult = { ok: true; user: AppUserRow } | { ok: false; error: string };

/** Checks a sign-in. Demo: any password works, but one must be typed. Errors say where to go instead. */
export function checkSignIn(
  dir: Directory,
  entry: Entry,
  email: string,
  password: string,
): SignInResult {
  const em = email.trim().toLowerCase();
  if (!em || !password) return { ok: false, error: 'Enter your email and password.' };
  const user = loginUsers(dir, entry).find((u) => userEmail(u).toLowerCase() === em);
  if (user) return { ok: true, user };
  const any = dir.users.find((u) => userEmail(u).toLowerCase() === em);
  if (!any)
    return { ok: false, error: 'No account found for that email. Pick a demo account below.' };
  const { role } = sessionFor(any, dir.roles);
  if (userDisabled(any) && APPS[entry.app].roles.includes(role))
    return { ok: false, error: USER_DISABLED };
  if (!APPS[entry.app].roles.includes(role))
    return {
      ok: false,
      error: `${any.name} signs in to the ${APPS[appForRole(role)].name}, not here.`,
    };
  if (role === 'dealer') {
    const d = dir.dealers.find((x) => x.id === accountOf(any));
    if (dealerSuspended(d))
      return {
        ok: false,
        error: `${d?.name ?? accountOf(any)} is ${(d?.status ?? 'Suspended').toLowerCase()}, so its people can’t sign in. Ask EIT to reactivate it.`,
      };
  }
  if (entry.product) {
    const productName = dir.nodes.find((n) => n.id === entry.product)?.name ?? entry.product;
    const companyName = companyById(dir.companies, accountOf(any))?.name ?? accountOf(any);
    return {
      ok: false,
      error: `${companyName} has no active ${productName} subscription. Sign in to the app your company bought, or ask your dealer.`,
    };
  }
  return { ok: false, error: 'No account found for that email. Pick a demo account below.' };
}

// ------------------------------------------------------------------ support sessions

/** yyyy-mm-dd in UTC: the same calendar the database (current_date) and the legacy app use. */
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: Date, n: number) => isoDay(new Date(d.getTime() + n * 86400000));

/** Support is allowed while support_access_until is today or later. */
export const supportAllowed = (
  rec: { support_access_until?: string | null } | undefined,
  today: Date = new Date(),
) => !!rec?.support_access_until && String(rec.support_access_until).slice(0, 10) >= isoDay(today);

/** Next support session id: SS1, SS2… */
export function nextSupportId(rows: Pick<SupportSessionsRow, 'id'>[]) {
  const max = rows.reduce((m, r) => Math.max(m, Number(/^SS(\d+)$/i.exec(r.id)?.[1] ?? 0)), 0);
  return `SS${max + 1}`;
}

/** Which app a support session opens in. */
export const supportApp = (s: Pick<SupportSessionsRow, 'target_level'>): AppKind =>
  s.target_level === 'Company' ? 'customer' : 'partner';

export const SUPPORT_LINK_INVALID = 'This support link is not valid any more. Start a new session.';
export const SUPPORT_LINK_USED = 'This support link has already been used. Start a new session.';
export const SUPPORT_ENDED = 'Support session ended and logged. You can close this tab.';
export const SUPPORT_VIEW_ONLY = 'Support sessions are view-only. Nothing was changed.';

/**
 * A support link works once, while its session is open, less than 2 hours old, and in the right
 * app. Opening it sets link_opened_at (core change 003), so a second opening is refused.
 */
export function supportLinkValid(
  s: SupportSessionsRow | undefined,
  app: AppKind,
  now: Date = new Date(),
): boolean {
  if (!s || s.ended_at || s.link_opened_at) return false;
  const started = Date.parse(String(s.started_at ?? ''));
  if (
    !Number.isFinite(started) ||
    now.getTime() - started >= SUPPORT_MAX_MS ||
    started - now.getTime() > 60000
  )
    return false;
  return supportApp(s) === app;
}
