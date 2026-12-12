// @iotify/core: IoTIFY business rules. Pure TypeScript with unit tests.
// Products call these; they never re-implement them (CLAUDE.md §6).
//
//   const rules = createRules({ nodes, bundle_rules, product_features, ... }); // core rows
//   rules.companyApps('C1');               // app access: bought directly or through a package
//   rules.featureCheck('A4', 'R3').rows;   // Paid / Possible / Allowed per feature
//   rules.priceLine('N004', 'Company', { tier: 'Pro', qty: 12 });
export { createRules } from './rules';
export type {
  Rules,
  Access,
  EditionChoices,
  ProductFeature,
  SensorOption,
  DataPointSupport,
  FeatureCheckRow,
  PriceLine,
  PriceLineOptions,
} from './rules';
export {
  MARKETS,
  has,
  lc,
  list,
  marketName,
  num,
  type CoreData,
  type CoreDataInput,
} from './data';
export {
  CUSTOMER_ROLE_LEVELS,
  activeUsersByRole,
  checkCompanyRoles,
  companyRoleChoices,
  companyRoleIds,
  companyRoleRows,
  customerRoles,
  isMandatoryRole,
  type CompanyRolesCheck,
} from './companyRoles';
export {
  SKIP_TEXT,
  companyHasAlert,
  defaultAlertChanges,
  defaultAlertTemplateRow,
  pickDefaultAlerts,
  templateParams,
  templateSeverity,
  type DefaultAlertParams,
  type DefaultAlertPick,
  type DefaultAlertSeverity,
  type DefaultAlertSkip,
  type DefaultAlertSkipReason,
} from './defaultAlerts';
