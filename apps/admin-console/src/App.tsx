// Admin console (EIT staff): catalogue, hardware, pricing, roles, lookups, partners, inventory
// (devices and SIM cards), data source.
// Partners are the dealer records (core.dealers): "Partner" is the word users see.
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { HeroList } from '@iotify/ui';
import { SignInPage, SupportBanner, UserMenu, useAuth } from '@iotify/auth';
import { AppShell, DataSourceScreen, TablePage } from '@iotify/app-kit';
import { TreePage } from './pages/TreePage';
import { PartnersPage } from './pages/partners/PartnersPage';
import { FeaturesPage } from './pages/features/FeaturesPage';
import { DeviceInventory } from './pages/inventory/DeviceInventory';
import { SimInventory } from './pages/inventory/SimInventory';
import { ConfigurationPage, HardwarePage, LOOKUPS, PRICE_PLANS, ROLES } from './pages/catalogue';

const SECTIONS = [
  {
    heading: 'Catalogue',
    items: [
      { key: 'tree', label: 'Product Tree', icon: 'tree' as const },
      { key: 'features', label: 'App Features', icon: 'features' as const },
      { key: 'config', label: 'Configuration Management', icon: 'sliders' as const },
      { key: 'hardware', label: 'Hardware Catalogue', icon: 'hardware' as const },
      { key: 'pricing', label: 'Price Plans & Rules', icon: 'pricing' as const },
      { key: 'roles', label: 'Roles & Permissions', icon: 'roles' as const },
      { key: 'lookups', label: 'Lookups', icon: 'lookups' as const },
    ],
  },
  {
    heading: 'Business',
    items: [{ key: 'partners', label: 'Partners', icon: 'dealers' as const }],
  },
  {
    heading: 'Inventory',
    items: [
      { key: 'device-inventory', label: 'Device Inventory', icon: 'hardware' as const },
      { key: 'sim-inventory', label: 'SIM Inventory', icon: 'signal' as const },
    ],
  },
  { heading: 'Tools', items: [{ key: 'sheet', label: 'Data Source', icon: 'sheet' as const }] },
];
const TITLES: Record<string, [string, string]> = {
  tree: [
    'Product Tree',
    'Groups are folders. Only products are sold, priced and given features. Each product sits once; "includes" is a link, never a copy.',
  ],
  features: [
    'App Features',
    'What a product switches on for the customer, and the data points each needs. Current features first, then planned (Future) ones, each by priority.',
  ],
  config: [
    'Configuration Management',
    'The masters devices, sensors and products are built from: data points, interfaces, networks and asset types.',
  ],
  hardware: ['Hardware Catalogue', 'Device and sensor models: interfaces, data points and prices.'],
  pricing: ['Price Plans & Rules', 'Base price per product and buyer, then rules that adjust it.'],
  roles: ['Roles & Permissions', 'What each role may see and use.'],
  lookups: ['Lookups', 'The values offered in drop-downs.'],
  partners: [
    'Partners',
    'Partners (resellers): their companies, devices, assigned products, users and activity. EIT sets each one’s partner type; white-label resellers brand the apps for their customers.',
  ],
  'device-inventory': [
    'Device Inventory',
    'Physical devices by IMEI, each with its device model, product and partner. The partner then assigns it to a company, and it is installed on a vehicle.',
  ],
  'sim-inventory': [
    'SIM Inventory',
    'SIM cards by ICCID: operator, numbers, APN, partner and status.',
  ],
  sheet: ['Data Source', 'Where the console reads and saves: the Neon database.'],
};

/** Old /dealers links (before Partners) → the same partner. */
function OldDealerLink() {
  const { id } = useParams();
  return <Navigate to={`/partners${id ? `/${id}` : ''}`} replace />;
}

/** Old /datapoints, /interfaces, /networks, /assettypes links → their Configuration Management tab. */
function OldConfigLink({ tab }: { tab: string }) {
  const { id } = useParams();
  return <Navigate to={`/config/${tab}${id ? `/${id}` : ''}`} replace />;
}

export function App() {
  const auth = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  if (!auth.user)
    return (
      <SignInPage
        entry={{ app: 'admin' }}
        homePath="/"
        title="Sign in to IoTIFY Admin Console"
        heading={
          <>
            IoTIFY <span>Admin Console</span>
          </>
        }
        intro="For EIT staff only. Products, hardware, pricing, partners and platform settings. Customers and partners sign in elsewhere."
        hero={
          <HeroList
            items={[
              { title: 'Catalogue', text: 'Product tree, app features, data points and hardware.' },
              { title: 'Commercial', text: 'Pricing, partners and their subscriptions.' },
              { title: 'Security', text: 'Every sign-in and support session is logged.' },
            ]}
          />
        }
        onSignedIn={() => navigate('/tree')}
      />
    );

  const active = pathname.split('/')[1] || 'tree';
  const [title, description] = TITLES[active] ?? TITLES.tree!;
  return (
    <AppShell
      brandName="IoTIFY"
      subtitle="Platform Admin"
      sections={SECTIONS}
      active={active}
      onSelect={(k) => navigate('/' + k)}
      title={title}
      description={description}
      userMenu={<UserMenu />}
      banner={<SupportBanner />}
    >
      <Routes>
        <Route path="/tree/:id?" element={<TreePage />} />
        <Route path="/features/:id?" element={<FeaturesPage />} />
        <Route path="/config/:tab?/:id?" element={<ConfigurationPage />} />
        {/* Old addresses of the four masters open their Configuration Management tab. */}
        {['datapoints', 'interfaces', 'networks', 'assettypes'].map((t) => (
          <Route key={t} path={`/${t}/:id?`} element={<OldConfigLink tab={t} />} />
        ))}
        <Route path="/hardware/sensors/:id?" element={<HardwarePage />} />
        <Route path="/hardware/models/:id?" element={<HardwarePage />} />
        <Route path="/hardware/:id?" element={<HardwarePage />} />
        <Route path="/pricing/:id?" element={<TablePage config={PRICE_PLANS} />} />
        <Route path="/roles/:id?" element={<TablePage config={ROLES} />} />
        <Route path="/lookups/:id?" element={<TablePage config={LOOKUPS} />} />
        <Route path="/partners/:id?/:tab?" element={<PartnersPage />} />
        <Route path="/dealers/:id?" element={<OldDealerLink />} />
        <Route path="/device-inventory" element={<DeviceInventory />} />
        <Route path="/sim-inventory" element={<SimInventory />} />
        <Route path="/sheet" element={<DataSourceScreen />} />
        <Route path="*" element={<Navigate to="/tree" replace />} />
      </Routes>
    </AppShell>
  );
}
