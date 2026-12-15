// Public exports: what editions, packages and apps may reuse from GPS Vehicle Tracking.
export { manifest } from './manifest';
export { vehicleSpec } from './spec';
/** Global default alerts for a new vehicle (12 Dec 2026): the alert types with their starting
 *  values (Partner Portal › Setup › Default alerts) and the rows for a new vehicle (Fleet Management). */
export {
  ALERT_FEATURE,
  DEFAULT_ALERT_PRODUCT,
  loadDefaultAlertTypes,
  useNewVehicleAlerts,
} from './screens/manage/alerts/vehicleDefaults';
export type { DefaultAlertType } from './screens/manage/alerts/AlertConfigModule';
/** Manage's page kit (frame, module picker, grid, add / edit drawer), loaded on demand. Used by
 *  Fleet Management's Manage screens so they look and work exactly like this product's Manage. */
export const loadManageKit = () => import('./screens/manage/kit');
export type ManageKit = typeof import('./screens/manage/kit');
/** The customer's Manage and Reports screens, loaded on demand (15 Dec 2026): the Partner Portal's
 *  Customers › Manage company shows them for the customer's company, exactly as its login does. */
export const loadManageScreen = () => import('./screens/manage/Screen');
export const loadReportsScreen = () => import('./screens/reports/Screen');
/** Reports' page kit (frame, picker, report grid), loaded on demand: the Partner Portal's Reports. */
export const loadReportsKit = () => import('./screens/reports/kit');
export type ReportsKit = typeof import('./screens/reports/kit');
/** Ticket Management, loaded on demand (also Fleet Management's Ticket Management menu item). */
export const loadTicketsScreen = () => import('./screens/tickets/Screen');
export type {
  ColumnDef,
  FieldDef,
  FileRef,
  GridColumn,
  GridLayout,
  ListItem,
  Lists,
  ModuleChoice,
  ModuleDef,
  ModuleSource,
  Row,
  SectionDef,
  Values,
} from './screens/manage/kit';
// The vehicle, device and SIM forms (forms/) were deleted in IT-0025 while the product is rebuilt;
// the Partner Portal's Add Vehicle, Add Device and SIM card actions are off until new ones exist.
