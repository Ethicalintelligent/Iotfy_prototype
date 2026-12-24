// A product app: the shared AppShell and screens from @iotify/app-kit, with the company's brand,
// the app switcher (rail footer, user menu and search), notifications and asset search. The spec
// comes from the product's manifest (registry.ts); products without a folder yet use the generic one.
import { useLayoutEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  LanguageSwitch,
  ThemeSwitch,
  modeToSetting,
  Modal,
  PopoverItem,
  PopoverSection,
  PopoverSeparator,
  offerLanguages,
  tr,
  useLanguage,
  useT,
} from '@iotify/ui';
import { useAssetTypes, useSaveRecord, type NodesRow } from '@iotify/data';
import { SupportAccessCard, SupportBanner, UserMenu, useAuth } from '@iotify/auth';
import {
  AppShell,
  ProductScreen,
  productMenu,
  screenInfo,
  useFleetAssets,
  useFleetDevices,
  type ShellNotification,
} from '@iotify/app-kit';
import { specFor } from './registry';

export function ProductApp({ product }: { product: NodesRow }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const { dealer } = useParams();
  const { pathname } = useLocation();
  const base = dealer ? `/d/${dealer}/app/${product.id}` : `/app/${product.id}`;
  const screen = pathname.slice(base.length).replace(/^\//, '').split('/')[0] || 'dash';
  const go = (k: string) => navigate(k === 'dash' ? base : `${base}/${k}`);
  const [supportOpen, setSupportOpen] = useState(false);
  const t = useT('shell');
  const { lang } = useLanguage();
  const save = useSaveRecord();

  const company = auth.companyId ?? '';
  const companyName = auth.directory?.companies.find((c) => String(c.id) === company)?.name ?? '';
  const fleet = auth.role === 'fleet';
  const assetGroup = fleet ? (auth.user?.asset_group ?? null) : null;
  const rules = auth.rules;
  const spec = useMemo(() => specFor(product.id, rules), [product.id, rules]);
  // English / Arabic only in products that offer it (spec.i18n); everywhere else English, LTR.
  const ns = spec.i18n;
  useLayoutEffect(() => {
    offerLanguages(!!ns);
    return () => offerLanguages(false);
  }, [ns]);
  const label = (key: string, english: string) =>
    ns ? tr(ns, 'menu.' + key, { defaultValue: english }) : english;
  // menu items that need an add-on the company does not have are hidden (spec.menuNeeds)
  const owned = useMemo(() => rules?.companyProducts(company) ?? new Set<string>(), [rules, company]);
  const menu = productMenu(spec, { fleet, has: (id) => owned.has(id) }).map((sec) => ({
    ...sec,
    items: sec.items.map((it) => ({ ...it, label: label(it.key, it.label) })),
  }));
  const types = useMemo(
    () => rules?.productAssetTypes(product.id) ?? new Set<string>(),
    [rules, product.id],
  );
  const family = useMemo(
    () => new Set(rules?.productFamily(product.id) ?? [product.id]),
    [rules, product.id],
  );

  const assets = useFleetAssets(company);
  const assetTypes = useAssetTypes();
  const units = useFleetDevices(company);
  const mine = useMemo(
    () =>
      (assets.data ?? []).filter(
        (a) => types.has(a.asset_type_id ?? '') && (!assetGroup || a.asset_group === assetGroup),
      ),
    [assets.data, types, assetGroup],
  );
  const demoAssets = useMemo(
    () =>
      mine.map((a) => ({
        id: a.id,
        name: a.name ?? a.id,
        detail: assetTypes.data?.find((t) => t.id === a.asset_type_id)?.name ?? '',
      })),
    [mine, assetTypes.data],
  );
  const notifications: ShellNotification[] = mine
    .filter(
      (a) =>
        a.status === 'Active' &&
        !(units.data ?? []).some((u) => u.asset_id === a.id && u.status === 'Installed'),
    )
    .map((a) => ({
      id: 'nodev:' + a.id,
      title: t('notifications.noDevice'),
      subtitle: a.name ?? a.id,
      tone: 'amber' as const,
      onClick: () => go('live'),
    }));

  const apps = auth.support ? [] : (rules?.myApps(company) ?? []);
  const english = screenInfo(spec, screen, product.name ?? product.id, companyName);
  const info = ns
    ? {
        title: label(screen, english.title),
        description: tr(ns, 'screens.' + screen, { defaultValue: english.description }),
      }
    : english;
  const userId = auth.user?.id ?? null;
  const readOnly = fleet || !!auth.support;

  return (
    <AppShell
      brandName={spec.railBrand ?? product.name ?? product.id}
      subtitle={auth.brand.whiteLabel ? auth.brand.name : 'IoTIFY'}
      logoText={auth.brand.initials}
      logoColor={auth.brand.color}
      logoUrl={auth.brand.logoUrl}
      sections={menu}
      railLook={spec.railLook}
      railSupport={{
        // 24/7 Support card at the bottom of the side menu (round headset button when
        // collapsed; Heeba's design, 8 Dec 2026). Opens the product's Support Centre
        // when it has one, else the contact pop-up.
        title: t('support.title'),
        subtitle: t('support.subtitle'),
        // 21 Dec 2026, Heeba: in products with the Service Desk the button carries that page's own
        // menu name ("Service Desk", translated with the menu); others keep "Contact Support".
        action:
          menu.flatMap((sec) => sec.items).find((it) => it.key === 'tickets')?.label ?? t('support.action'),
        onAction: () =>
          spec.menu.some(([, items]) => items.some(([key]) => key === 'tickets'))
            ? go('tickets')
            : setSupportOpen(true),
      }}
      active={screen}
      onSelect={go}
      title={info.title}
      description={info.description}
      notifications={notifications}
      languageSwitch={
        ns ? (
          <LanguageSwitch
            onChange={(language) => {
              // Saved for the user (gps.user_settings.language); the switch works even if it fails.
              if (userId != null && !auth.support)
                save.mutate('user_settings', { user_id: userId, language });
            }}
          />
        ) : undefined
      }
      themeSwitch={
        <ThemeSwitch
          onChange={(mode) => {
            // Saved for the user (gps.user_settings.theme_mode, as Application Settings); the switch
            // works even if it fails.
            if (userId != null && !auth.support)
              save.mutate('user_settings', { user_id: userId, theme_mode: modeToSetting(mode) });
          }}
        />
      }
      railFooter={
        apps.length > 1
          ? [{ icon: 'lookups', label: t('apps.all'), onClick: () => navigate('/apps') }]
          : undefined
      }
      // the header search finds pages, this company's assets by name or plate and the other apps; GPS
      // Vehicle Tracking calls its assets vehicles (Heeba, 14 Dec 2026)
      searchPlaceholder={t(
        'search.' + (ns === 'vts' ? 'phVehicles' : 'phAssets') + (apps.length > 1 ? 'Apps' : ''),
      )}
      search={(q) => [
        ...mine
          .filter((a) => `${a.name} ${a.plate_serial ?? ''}`.toLowerCase().includes(q))
          .slice(0, 6)
          .map((a) => ({
            id: 'asset:' + a.id,
            title: a.name ?? a.id,
            subtitle: t('search.asset'),
            icon: 'assets' as const,
            onSelect: () => go('assets'),
          })),
        ...apps
          .filter((n) => n.id !== product.id && (n.name ?? '').toLowerCase().includes(q))
          .map((n) => ({
            id: 'app:' + n.id,
            title: n.name ?? n.id,
            subtitle: t('search.switchApp'),
            icon: 'features' as const,
            onSelect: () => navigate(`/app/${n.id}`),
          })),
      ]}
      userMenu={
        <UserMenu>
          {apps.length > 0 && (
            <>
              <PopoverSeparator />
              <PopoverSection>{t('apps.yours')}</PopoverSection>
              {apps.map((n) => (
                <PopoverItem
                  key={n.id}
                  icon="features"
                  title={n.name}
                  selected={n.id === product.id}
                  onClick={() => navigate(`/app/${n.id}`)}
                />
              ))}
              <PopoverItem icon="lookups" title={t('apps.all')} onClick={() => navigate('/apps')} />
            </>
          )}
        </UserMenu>
      }
      banner={<SupportBanner />}
    >
      <ProductScreen
        key={lang}
        screen={screen}
        spec={spec}
        product={product.id}
        productName={product.name ?? product.id}
        companyId={company}
        companyName={companyName}
        assets={demoAssets}
        assetTypes={types}
        roleId={fleet ? auth.user?.role_id : null}
        assetGroup={assetGroup}
        readOnly={readOnly}
        subscriptionProducts={family}
        usersExtra={
          auth.role === 'company' ? <SupportAccessCard level="Company" account={company} /> : null
        }
        onNavigate={go}
      />
      <Modal
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        title={t('support.title')}
        maxWidth={420}
        footer={
          <Button variant="primary" onClick={() => setSupportOpen(false)}>
            {t('support.close')}
          </Button>
        }
      >
        {t('support.body')}
      </Modal>
    </AppShell>
  );
}
