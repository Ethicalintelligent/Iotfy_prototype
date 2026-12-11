// The Manage page kit, shared with other products through index.ts (`loadManageKit`): the page frame,
// module picker, grid, add / edit / view drawer with its delete popup and toasts, and the file helpers.
// Same markup, class names and stylesheet as Vehicle Tracking's Manage, so a product that uses it
// looks exactly like this page. Loaded on demand (its stylesheet is large).
import './manage.css';
import './manage.fix.css';

export { SmartTrackPage, Icon, Dropdown } from '../smart-track/kit';
export { ModulePicker, type ModuleChoice } from './grid/Toolbar';
export { DataGrid, EMPTY_LAYOUT, type GridColumn, type GridLayout } from './grid/DataGrid';
export { ListModule } from './modules/ListModule';
export { docsOf, saveDocs } from './modules/records';
export { ModuleForm } from './form/ModuleForm';
export { Confirm, Pill, Toast, ViewOnly, errText, type FileRef } from './ui';
export {
  FieldProblem,
  type ColumnDef,
  type FieldDef,
  type ListItem,
  type Lists,
  type ModuleDef,
  type ModuleSource,
  type Row,
  type SectionDef,
  type Values,
} from './form/types';
