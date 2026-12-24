// @iotify/ui: the only UI import allowed in products.
// Before building any UI, check CATALOGUE.md.
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/insights.css';
import './styles/grid.css';

// 1) EIT UI library first. Not linked yet: see ./eit.ts for how to link it.
export * from './eit';

// 2) IoTIFY pieces. When the EIT library gains a component with the same name,
//    delete the local one here (two exports with one name would clash).
export { ICONS, type IconName } from './icons';
export * from './components/basics';
export * from './theme';
export * from './components/fields';
export * from './components/Table';
export * from './components/overlays';
export * from './components/layout';
export * from './components/entry';
export * from './components/AssetMap';
export * from './components/drawer';
export * from './components/insights';
export * from './components/StreetMap';
export * from './components/DataGrid';
export * from './components/menus';
export * from './components/controls';
export * from './components/pickers';
export * from './components/FilterPanel';
export * from './components/AssetCard';
export * from './components/SettingsForm';
export * from './i18n';
export * from './components/LanguageSwitch';
export * from './components/ThemeSwitch';
