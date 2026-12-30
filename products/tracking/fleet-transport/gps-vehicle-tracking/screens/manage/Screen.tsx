// IT-0036. Manage, rebuilt in React from the owner's pages (Manage-Vehicle.html, removed in IT-0037 (git history),
// Manage-Device, -Operator, -SIM-Card, -User, -Alert-Configuration, -Geo-Configuration and
// -Geo-Association: one page with a module switcher, the reference). Same markup, class names,
// texts and behaviour. Data is read and saved in Neon through @iotify/data (see modules/source.ts
// and each module's file), instead of the page's built-in demo API.
import { useMemo, useState } from 'react';
import { useCargoProfiles, useReloadData } from '@iotify/data';
import type { ScreenContext } from '@iotify/app-kit';
import { SmartTrackPage } from '../smart-track/kit';
import { EMPTY_LAYOUT, type GridLayout } from './grid/DataGrid';
import { ModulePicker, type ModuleChoice } from './grid/Toolbar';
import { buildModules } from './modules/defs';
import { ListModule } from './modules/ListModule';
import { FUEL_CONFIG, fuelConfigModule, withFuelConfig } from './modules/fuelConfig';
import { useManageSource } from './modules/source';
import { useFuelMonitoring } from '../shared/fuelAccess';
import { BulkUploadButton } from './bulk/BulkUpload';
import { UserModule } from './user/UserModule';
import { GeoConfigModule } from './geo/GeoConfigModule';
import { GeoAssocModule } from './geo/GeoAssocModule';
import { AlertConfigModule } from './alerts/AlertConfigModule';
import { CargoProfileModule } from './cargo/CargoProfileModule';
import { TempSetupModule } from './cargo/TempSetupModule';
import { Toast } from './ui';
import { keyOf, t } from './locales';
import './manage.css';
import './manage.fix.css';
import './manage.rtl.css';
import '../shared/header-26.css';
import '../shared/compact-spacing.css';

// Labels built at render (the shown language).
const EXTRA = (): ModuleChoice[] => [
  { id: 'user', label: t('screen.user'), icon: 'Users' },
  { id: 'geoconfig', label: t('screen.geoconfig'), icon: 'MapPinned' },
  { id: 'geoassoc', label: t('screen.geoassoc'), icon: 'Link' },
  { id: 'alertconfig', label: t('screen.alertconfig'), icon: 'Bell' },
  // Temperature Monitoring (15 Dec 2026): the company's cargo profiles (gps.cargo_profiles)
  { id: 'cargo', label: t('screen.cargo'), icon: 'Thermometer' },
  { id: 'tempsetup', label: t('screen.tempsetup'), icon: 'SlidersHorizontal' },
];

export default function ManageScreen({ companyId, readOnly }: ScreenContext) {
  const reload = useReloadData();
  const refresh = () => void reload();
  const { source: baseSource, catalogue } = useManageSource(companyId, !!readOnly, refresh);
  // Fuel Configuration (P-0027) reads and saves the vehicles through the vehicle module.
  const source = useMemo(() => withFuelConfig(baseSource), [baseSource]);
  // Fuel Monitoring (N005) decides which Fuel fields of the vehicle form are mandatory
  const fuelOn = useFuelMonitoring(companyId);
  // Cargo profiles for the vehicle form's Temperature Setup (29 Dec 2026)
  const cargoProfiles = useCargoProfiles({ company_id: Number(companyId) }).data;
  const modules = useMemo(() => {
    const list = buildModules({ catalogue, fuelMonitoring: fuelOn, cargoProfiles: cargoProfiles ?? [] });
    // Fuel Configuration (18 Dec 2026, P-0027): only with Fuel Monitoring (N005); shown last in the
    // module picker (the developer's request, same day; `choices` below).
    const vehicle = list.find((m) => m.id === 'vehicle');
    return fuelOn && vehicle ? [...list, fuelConfigModule(vehicle)] : list;
  }, [catalogue, fuelOn, cargoProfiles]);
  // The chosen menu survives a page refresh (bug sheet, Manage #53): kept for this browser tab.
  const memo = `iotify.manage.module.${companyId}`;
  const [moduleId, setModuleIdRaw] = useState(() => {
    try {
      return sessionStorage.getItem(memo) || 'vehicle';
    } catch {
      return 'vehicle';
    }
  });
  const setModuleId = (id: string) => {
    setModuleIdRaw(id);
    try {
      sessionStorage.setItem(memo, id);
    } catch {
      /* storage off: the menu just is not remembered */
    }
  };
  const [layouts, setLayouts] = useState<Record<string, GridLayout>>({});
  const [imported, setImported] = useState<string | null>(null);
  const choices = useMemo(
    () => {
      const own = modules.map((m) => ({ id: m.id, label: m.label, icon: m.icon }));
      // Fuel Configuration last, after Alert Configuration.
      return [...own.filter((c) => c.id !== FUEL_CONFIG), ...EXTRA(), ...own.filter((c) => c.id === FUEL_CONFIG)];
    },
    [modules],
  );
  const picker = <ModulePicker modules={choices} value={moduleId} onChange={setModuleId} />;
  const gridProps = {
    layout: layouts[moduleId] ?? EMPTY_LAYOUT,
    onLayout: (l: GridLayout) => setLayouts((all) => ({ ...all, [moduleId]: l })),
  };
  const onImported = (n: number, noun: string) => {
    // Bulk upload names the record in English ("SIM card"): the toast is in the shown language.
    const msg = t(`screen.imported.${keyOf(noun)}${n === 1 ? '' : 's'}`, {
      n,
      defaultValue: `${n} ${noun}${n === 1 ? '' : 's'} imported.`,
    });
    setImported(msg);
    setTimeout(() => setImported((x) => (x === msg ? null : x)), 3500);
  };

  let body;
  if (moduleId === 'user')
    body = (
      <UserModule
        key="user"
        companyId={companyId}
        readOnly={!!readOnly}
        picker={picker}
        {...gridProps}
      />
    );
  else if (moduleId === 'geoconfig')
    body = (
      <GeoConfigModule
        key="geoconfig"
        companyId={companyId}
        readOnly={!!readOnly}
        picker={picker}
        {...gridProps}
      />
    );
  else if (moduleId === 'geoassoc')
    body = (
      <GeoAssocModule
        key="geoassoc"
        companyId={companyId}
        readOnly={!!readOnly}
        picker={picker}
        {...gridProps}
      />
    );
  else if (moduleId === 'alertconfig')
    body = (
      <AlertConfigModule
        key="alertconfig"
        companyId={companyId}
        readOnly={!!readOnly}
        picker={picker}
        {...gridProps}
      />
    );
  else if (moduleId === 'cargo')
    body = (
      <CargoProfileModule
        key="cargo"
        companyId={companyId}
        readOnly={!!readOnly}
        picker={picker}
        {...gridProps}
      />
    );
  else if (moduleId === 'tempsetup')
    body = (
      <TempSetupModule
        key="tempsetup"
        companyId={companyId}
        readOnly={!!readOnly}
        picker={picker}
        {...gridProps}
      />
    );
  else
    body = (
      <ListModule
        key={moduleId}
        modules={modules}
        moduleId={moduleId}
        source={source}
        picker={picker}
        upload={
          readOnly || moduleId === FUEL_CONFIG ? undefined : (
            <BulkUploadButton
              module={moduleId}
              companyId={companyId}
              source={source}
              onDone={onImported}
            />
          )
        }
        {...gridProps}
      />
    );

  return (
    <SmartTrackPage scope="st-manage">
      {body}
      {imported && <Toast>{imported}</Toast>}
    </SmartTrackPage>
  );
}
