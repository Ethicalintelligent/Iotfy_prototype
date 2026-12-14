// Partner portal (dealers): the Vehicle Tracking (MVTS) partner screens and Device inventory.
// Support links open the console view-only.
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { HeroList, type IconName } from '@iotify/ui';
import { SignInPage, SupportBanner, SupportRoute, UserMenu, useAuth } from '@iotify/auth';
import { AppShell } from '@iotify/app-kit';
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
import { RealDevicesFeed } from './pages/mvts/RealDevicesFeed';
import { partnerRoleLabel } from './pages/partnerRoles';

const SECTIONS = [
  // MVTS - Configuration (28), Partner view: one menu per design screen, converted one by one.
  // Menu order (developer's choice, IT-0084); Device inventory (IT-0081) is on the real database
  // (Platform Admin → Partner → Customer).
  // The "Partner business" menus (Companies … Settings) were removed at the developer's request (12 Dec 2026).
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
      {/* The partner's real devices for the MVTS screens (bug sheet #10 / #11, 12 Dec 2026). */}
      <RealDevicesFeed dealer={auth.account ?? ''} />
      <Routes>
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
