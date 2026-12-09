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
import { DeviceInventoryPage } from './pages/devices/DeviceInventoryPage';
import {
  AuditScreen as MvtsAudit,
  ReportsScreen as MvtsReports,
  SetupScreen as MvtsSetup,
} from './pages/mvts/PartnerAdmin';
import MvtsCompany, { CTX_MODS } from './pages/mvts/CompanyContext';
import { coById, setPartner, useMvts } from './pages/mvts/data/store';
import { partnerRoleLabel } from './pages/partnerRoles';
import { UsersPage } from './pages/UsersPage';
import {
  CertificatesPage,
  SitesPage,
  StockPage,
  SubscriptionsPage,
} from './pages/business';

const SECTIONS = [
  // The MVTS menus, then the "Partner business" section with the pages on the real database
  // MVTS - Configuration (28), Partner view: one menu per design screen, converted one by one.
  // Menu order (developer's choice, IT-0084); Device inventory (IT-0081) is on the real database
  // (Platform Admin → Partner → Customer).
  // "Partner business" (partner-flow review, 8 Dec 2026, dev/ganesh): those pages had no menu entry before.
  {
    heading: 'Vehicle Tracking (MVTS)',
    items: [
      { key: 'mvts-dashboard', label: 'Dashboard', icon: 'dashboard' as const },
      { key: 'devices', label: 'Device inventory', icon: 'chip' as const },
      { key: 'mvts-customers', label: 'Customers', icon: 'companies' as const },
      { key: 'mvts-fleet', label: 'Fleet', icon: 'vehicles' as const },
      { key: 'mvts-subs', label: 'Subscriptions', icon: 'subs' as const },
      { key: 'mvts-reports', label: 'Reports', icon: 'chart' as const },
      { key: 'mvts-setup', label: 'Setup', icon: 'sliders' as const },
      { key: 'mvts-help', label: 'Requests and support', icon: 'support' as const },
      { key: 'mvts-audit', label: 'Audit log', icon: 'clock' as const },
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
  devices: [
    'Device inventory',
    'Devices the Platform Admin gave your account: assign them to your customers.',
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
  // the MVTS screens show the design partner of the signed-in dealer (IT-0084)
  setPartner(auth.account ?? '');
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
  const ctxMod = coM ? coM[2] || 'vehicle' : '';
  const active = ctxCo ? 'co:' + ctxMod : pathname.split('/')[1] || 'mvts-dashboard';
  const [title, description] = ctxCo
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
      sections={ctxCo ? ctxSections(ctxCo.n) : SECTIONS}
      active={active}
      onSelect={(k) =>
        k === 'co-back'
          ? navigate('/mvts-dashboard')
          : k.startsWith('co:')
            ? navigate('/mvts-co/' + ctxCo!.id + '/' + k.slice(3))
            : navigate('/' + k)
      }
      railSupport={{
        // Same 24/7 Support card as the customer apps (shared side menu, 8 Dec 2026).
        title: '24/7 Support',
        subtitle: 'We are here to help you!',
        action: 'Contact Support',
        onAction: () => navigate('/mvts-help'),
      }}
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
        <Route path="/devices" element={<DeviceInventoryPage />} />
        <Route path="/mvts-audit" element={<MvtsAudit />} />
        <Route path="/mvts-setup" element={<MvtsSetup />} />
        <Route path="/mvts-co/:cid/:mod?" element={<MvtsCompany />} />
        <Route path="*" element={<Navigate to="/mvts-dashboard" replace />} />
      </Routes>
    </AppShell>
  );
}
