// Partner portal (dealers): customers, quotes, subscriptions, stock, installation, sites,
// certificates, users, compatibility and settings. Support links open the console view-only.
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { HeroList, type IconName } from '@iotify/ui';
import { SignInPage, SupportBanner, SupportRoute, UserMenu, useAuth } from '@iotify/auth';
import { AppShell, CompatibilityScreen } from '@iotify/app-kit';
import { CompaniesPage } from './pages/CompaniesPage';
import { SettingsPage } from './pages/SettingsPage';
import { AssetsPage } from './pages/AssetsPage';
import { QuotesPage } from './pages/QuotesPage';
import MvtsDashboard from './pages/mvts/DashboardScreen';
import MvtsFleet from './pages/mvts/FleetScreen';
import MvtsCustomers from './pages/mvts/CustomersScreen';
import MvtsSubs from './pages/mvts/SubscriptionsScreen';
import MvtsHelp from './pages/mvts/HelpScreen';
import {
  AuditScreen as MvtsAudit,
  ReportsScreen as MvtsReports,
  SetupScreen as MvtsSetup,
} from './pages/mvts/PartnerAdmin';
import MvtsCompany, { CTX_MODS } from './pages/mvts/CompanyContext';
import { coById, useMvts } from './pages/mvts/data/store';
import MvtsVac, { VAC_BUILT } from './pages/mvts/ViewAsCustomer';
import { CP_MANAGE, CP_NAV, CP_RAIL, caMods, cpLabel } from './pages/mvts/data/customer';
import { partnerRoleLabel } from './pages/partnerRoles';
import { UsersPage } from './pages/UsersPage';
import {
  CertificatesPage,
  SitesPage,
  StockPage,
  SubscriptionsPage,
} from './pages/business';

const SECTIONS = [
  // MVTS - Configuration (28), Partner view: one menu per design screen, converted one by one
  // (demo data). The "Partner business" section below holds the pages on the real database
  // (partner-flow review, 8 Dec 2026: they had no menu entry before).
  {
    heading: 'Vehicle Tracking (MVTS)',
    items: [
      { key: 'mvts-dashboard', label: 'Dashboard', icon: 'dashboard' as const },
      { key: 'mvts-fleet', label: 'Fleet', icon: 'vehicles' as const },
      { key: 'mvts-customers', label: 'Customers', icon: 'companies' as const },
      { key: 'mvts-subs', label: 'Subscriptions', icon: 'subs' as const },
      { key: 'mvts-help', label: 'Requests and support', icon: 'support' as const },
      { key: 'mvts-reports', label: 'Reports', icon: 'chart' as const },
      { key: 'mvts-audit', label: 'Audit log', icon: 'clock' as const },
      { key: 'mvts-setup', label: 'Setup', icon: 'sliders' as const },
    ],
  },
  {
    heading: 'Partner business',
    items: [
      { key: 'companies', label: 'Companies', icon: 'companies' as const },
      { key: 'quotes', label: 'Quotes', icon: 'quotes' as const },
      { key: 'subs', label: 'Subscriptions', icon: 'subs' as const },
      { key: 'stock', label: 'Stock', icon: 'stock' as const },
      { key: 'assets', label: 'Assets & Installation', icon: 'assets' as const },
      { key: 'sites', label: 'Sites & Zones', icon: 'sites' as const },
      { key: 'certs', label: 'Certificates', icon: 'certs' as const },
      { key: 'users', label: 'Users', icon: 'users' as const },
      { key: 'compat', label: 'Compatibility', icon: 'compat' as const },
      { key: 'settings', label: 'Settings', icon: 'sliders' as const },
    ],
  },
];
/** MVTS company context: the IoTIFY side menu shows the company's Manage menus (the design swaps its side menu). */
const CTX_ICONS: Record<string, IconName> = {
  vehicle: 'vehicles',
  device: 'chip',
  sim: 'signal',
  operator: 'users',
  user: 'user',
  geoconfig: 'geofence',
  geoassoc: 'link',
  alertconfig: 'bell',
};
const ctxSections = (coName: string) => [
  { heading: '', items: [{ key: 'co-back', label: 'All companies', icon: 'back' as IconName }] },
  {
    heading: coName,
    items: CTX_MODS.map(([k, l]) => ({ key: 'co:' + k, label: l, icon: CTX_ICONS[k]! })),
  },
];
/** View as Customer: the IoTIFY side menu shows the customer's own menus (the design swaps its side menu). */
const VAC_ICONS: Record<string, IconName> = {
  cdash: 'dashboard',
  cpgrid: 'list',
  cplive: 'map',
  cphist: 'route',
  cpmulti: 'sliders',
  cpalerts: 'bell',
  manage: 'users',
  creports: 'chart',
  cpgroups: 'layers',
  cpapps: 'menu',
};
const vacSections = (mods: string[]) => {
  const ok = (id: string) => VAC_BUILT.includes(id) && (id === 'manage' || mods.includes(id));
  const item = (id: string) => ({
    key: 'vac:' + id,
    label: (CP_NAV.find((x) => x[0] === id) || [])[1] || id,
    icon: VAC_ICONS[id]!,
  });
  return [...CP_RAIL, ['', ['cpapps']] as [string, string[]]]
    .map(([h, ids]) => ({ heading: h, items: ids.filter(ok).map(item) }))
    .filter((x) => x.items.length);
};
const TITLES: Record<string, [string, string]> = {
  companies: [
    'Companies',
    'Your customer companies. Open a customer’s app to help them, only while they allow it.',
  ],
  quotes: [
    'Quotes',
    'Product lines are recurring; hardware lines are one-time. Accepting a quote creates the subscriptions.',
  ],
  subs: [
    'Subscriptions',
    'What you sell to your customers, and what you buy from EIT. A subscription line belongs to an asset (or a quantity before installation).',
  ],
  stock: [
    'Stock',
    'Real units with an IMEI / ICCID / serial. Install them on assets from Assets & installation.',
  ],
  assets: [
    'Assets & Installation',
    'Vehicles, generators, tanks and other things your customers track. Open one to fit a device, SIM and sensors.',
  ],
  sites: [
    'Sites & Zones',
    'Fixed areas for indoor tracking: buildings, floors, rooms. Gateways are placed in zones.',
  ],
  certs: [
    'Certificates',
    'Certificates per vehicle (e.g. AIS 140). A vehicle can’t clear its fitness certificate until its certificate is issued.',
  ],
  users: ['Users', 'People in your company who use the partner portal.'],
  compat: [
    'Compatibility',
    'Pick products: follows Product → Feature → Data point → Sensor → Interface → Device and shows what hardware works.',
  ],
  settings: ['Settings', 'Your brand (white-label resellers) and EIT support access.'],
  'mvts-dashboard': ['Dashboard', 'Vehicle Tracking across your customer companies (demo data).'],
  'mvts-fleet': [
    'Fleet',
    'Vehicles, devices and SIMs of all your companies in one list (demo data).',
  ],
  'mvts-help': [
    'Requests and support',
    'Alert requests and support tickets from your customers (demo data).',
  ],
  'mvts-reports': ['Reports', 'Reports across your customer companies (demo data).'],
  'mvts-audit': ['Audit log', 'Every change made for your customers (demo data).'],
  'mvts-setup': [
    'Setup',
    'White label, customer templates, solutions, team and the product catalogue (demo data).',
  ],
  'mvts-subs': ['Subscriptions', 'Plans and subscriptions of your customer companies (demo data).'],
  'mvts-customers': [
    'Customers',
    'Your customer companies: onboard, open and manage them (demo data).',
  ],
};

export function App() {
  const auth = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const mvts = useMvts();

  if (pathname.startsWith('/support/'))
    return (
      <Routes>
        <Route path="/support/:id" element={<SupportRoute onOpened={() => '/mvts-dashboard'} />} />
      </Routes>
    );

  if (!auth.user)
    return (
      <SignInPage
        entry={{ app: 'partner' }}
        homePath="/"
        title="Sign in to IoTIFY Partner Portal"
        heading={
          <>
            IoTIFY <span>Partner Portal</span>
          </>
        }
        intro="For EIT dealers and resellers. Quote, sell, install and support your customers."
        hero={
          <HeroList
            items={[
              { title: 'Sell', text: 'Customers, quotes and subscriptions.' },
              { title: 'Install', text: 'Device stock, SIM cards and installations.' },
              { title: 'Support', text: 'Open a customer’s app, only when they allow it.' },
            ]}
          />
        }
        onSignedIn={() => navigate('/mvts-dashboard')}
      />
    );

  const coM = pathname.match(/^\/mvts-co\/([^/]+)(?:\/([^/]+))?/);
  const ctxCo = coM ? coById(mvts, coM[1]!) : undefined;
  const vacM = pathname.match(/^\/mvts-vac\/([^/]+)(?:\/([^/]+))?/);
  const vacCo = vacM && mvts.vac && mvts.vac.co === vacM[1] ? coById(mvts, vacM[1]!) : undefined;
  const ctxMod = coM ? coM[2] || 'vehicle' : '';
  const vacPage = vacM ? vacM[2] || 'cdash' : '';
  const active = vacCo
    ? 'vac:' +
      (['cpfuel', 'cptemp', 'cpwaste'].includes(vacPage)
        ? 'cpapps'
        : CP_MANAGE.includes(vacPage) || vacPage === 'manage'
          ? 'manage'
          : vacPage)
    : ctxCo
      ? 'co:' + ctxMod
      : pathname.split('/')[1] || 'mvts-dashboard';
  const [title, description] = vacCo
    ? [
        CP_MANAGE.includes(vacPage) || vacPage === 'manage'
          ? 'Manage'
          : cpLabel(vacPage) || 'Dashboard',
        'View as Customer · ' + vacCo.n + ' (demo data).',
      ]
    : ctxCo
      ? [
          (CTX_MODS.find((x) => x[0] === ctxMod) || ['', 'Manage'])[1],
          'Managing ' + ctxCo.n + ' for the company (demo data).',
        ]
      : (TITLES[active] ?? TITLES['mvts-dashboard']!);
  const dealerName = auth.directory?.dealers.find((d) => d.id === auth.account)?.name;
  const roleName = partnerRoleLabel(
    auth.directory?.roles.find((r) => r.id === auth.user?.role_id)?.name ?? 'Dealer Admin',
  );
  return (
    <AppShell
      brandName={dealerName ?? 'IoTIFY'}
      subtitle={roleName}
      sections={vacCo ? vacSections(caMods(mvts, vacCo)) : ctxCo ? ctxSections(ctxCo.n) : SECTIONS}
      active={active}
      onSelect={(k) =>
        k.startsWith('vac:')
          ? navigate('/mvts-vac/' + vacCo!.id + '/' + k.slice(4))
          : k === 'co-back'
            ? navigate('/mvts-dashboard')
            : k.startsWith('co:')
              ? navigate('/mvts-co/' + ctxCo!.id + '/' + k.slice(3))
              : navigate('/' + k)
      }
      title={title}
      description={description}
      userMenu={<UserMenu />}
      banner={<SupportBanner />}
    >
      <Routes>
        <Route path="/companies/:id?" element={<CompaniesPage />} />
        <Route path="/quotes/:id?" element={<QuotesPage />} />
        <Route path="/subs/:id?" element={<SubscriptionsPage />} />
        <Route path="/stock/sims/:id?" element={<StockPage />} />
        <Route path="/stock/sensors/:id?" element={<StockPage />} />
        <Route path="/stock/:id?" element={<StockPage />} />
        <Route path="/assets/:id?" element={<AssetsPage />} />
        <Route path="/sites/:id?" element={<SitesPage />} />
        <Route path="/certs/:id?" element={<CertificatesPage />} />
        <Route path="/users/:id?" element={<UsersPage />} />
        <Route
          path="/compat"
          element={<CompatibilityScreen products={auth.rules?.dealerProducts(auth.account)} />}
        />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/mvts-dashboard" element={<MvtsDashboard />} />
        <Route path="/mvts-fleet" element={<MvtsFleet />} />
        <Route path="/mvts-customers/:id?" element={<MvtsCustomers />} />
        <Route path="/mvts-subs" element={<MvtsSubs />} />
        <Route path="/mvts-help" element={<MvtsHelp />} />
        <Route path="/mvts-reports" element={<MvtsReports />} />
        <Route path="/mvts-audit" element={<MvtsAudit />} />
        <Route path="/mvts-setup" element={<MvtsSetup />} />
        <Route path="/mvts-co/:cid/:mod?" element={<MvtsCompany />} />
        <Route path="/mvts-vac/:cid/:page?" element={<MvtsVac />} />
        <Route path="*" element={<Navigate to="/mvts-dashboard" replace />} />
      </Routes>
    </AppShell>
  );
}
