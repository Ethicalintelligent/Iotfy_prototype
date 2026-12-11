// Public exports: what editions, packages and apps may reuse from GPS Vehicle Tracking.
export { manifest } from './manifest';
export { vehicleSpec } from './spec';
/** Manage's page kit (frame, module picker, grid, add / edit drawer), loaded on demand. Used by
 *  Fleet Management's Manage screens so they look and work exactly like this product's Manage. */
export const loadManageKit = () => import('./screens/manage/kit');
export type ManageKit = typeof import('./screens/manage/kit');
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
