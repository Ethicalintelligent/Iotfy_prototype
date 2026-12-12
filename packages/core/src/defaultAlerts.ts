// Global default alerts (developer's request, 12 Dec 2026): the alerts created automatically for
// every new vehicle, chosen once for the whole platform (never per partner or per company).
// Stored in gps.alert_rule_templates, one row per alert type of a product:
//   event_type       the alert type code (e.g. OVERSPEED)
//   enabled_default  true = created automatically for a new vehicle
//   params           { fields: { <field key>: <value> }, severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' }
// Rules (pure, unit-tested):
//   - only templates switched on are used; an empty list creates nothing
//   - never grants access: an alert the company's plan doesn't include is skipped, with the reason
//   - an alert that doesn't apply to the vehicle (e.g. fuel alerts without a fuel sensor) is skipped
//   - an alert the vehicle already has is never created twice and never overwritten
//   - a company-level value (e.g. its No Transmission threshold) wins over the global default
import type { AlertRuleTemplatesRow } from '@iotify/data';
import type { Rules } from './rules';

export type DefaultAlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface DefaultAlertParams {
  fields: Record<string, string>;
  severity?: DefaultAlertSeverity;
}

export interface DefaultAlertPick {
  code: string;
  name: string;
  fields: Record<string, string>;
  severity?: DefaultAlertSeverity;
}

export type DefaultAlertSkipReason = 'not-in-plan' | 'not-applicable' | 'already-configured';

export interface DefaultAlertSkip {
  code: string;
  name: string;
  reason: DefaultAlertSkipReason;
}

export const SKIP_TEXT: Record<DefaultAlertSkipReason, string> = {
  'not-in-plan': 'not in this company’s plan',
  'not-applicable': 'not available for this vehicle',
  'already-configured': 'already configured',
};

/** The params of a template row, whatever was stored (older or empty rows give no fields). */
export function templateParams(t: Pick<AlertRuleTemplatesRow, 'params'>): DefaultAlertParams {
  const p = (t.params ?? {}) as Partial<DefaultAlertParams>;
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(p.fields ?? {})) if (v != null) fields[k] = String(v);
  return { fields, ...(p.severity ? { severity: p.severity } : {}) };
}

/** The alerts to create for one new vehicle, and the ones left out (with the reason). */
export function pickDefaultAlerts(
  templates: readonly AlertRuleTemplatesRow[],
  opts: {
    productId: string;
    /** Whether the company's plan includes this alert type. */
    entitled: (code: string) => boolean;
    /** Whether this alert type applies to the vehicle (default: always). */
    applies?: (code: string) => boolean;
    /** Alert types the vehicle already has (same save or database). */
    existing?: Iterable<string>;
    /** Company-level values per alert type; they win over the global default. */
    companyValues?: Record<string, Record<string, string>>;
  },
): { picks: DefaultAlertPick[]; skipped: DefaultAlertSkip[] } {
  const have = new Set(opts.existing ?? []);
  const picks: DefaultAlertPick[] = [];
  const skipped: DefaultAlertSkip[] = [];
  const seen = new Set<string>();
  for (const t of templates) {
    if (t.product_id !== opts.productId || t.enabled_default !== true) continue;
    const code = t.event_type;
    if (seen.has(code)) continue;
    seen.add(code);
    const name = t.name || code;
    if (have.has(code)) skipped.push({ code, name, reason: 'already-configured' });
    else if (!opts.entitled(code)) skipped.push({ code, name, reason: 'not-in-plan' });
    else if (opts.applies && !opts.applies(code))
      skipped.push({ code, name, reason: 'not-applicable' });
    else {
      const p = templateParams(t);
      picks.push({
        code,
        name,
        fields: { ...p.fields, ...(opts.companyValues?.[code] ?? {}) },
        ...(p.severity ? { severity: p.severity } : {}),
      });
    }
  }
  return { picks, skipped };
}

/**
 * Whether a company's plan includes a feature: one of the products its active subscriptions grant
 * has the feature as Standard (Optional features need buying separately, so they don't count).
 * An alert type with no feature belongs to the product itself: the company needs that product.
 */
export function companyHasAlert(
  rules: Pick<Rules, 'companyProducts' | 'featuresOfSet'>,
  companyId: string | number,
  productId: string,
  featureId: string | undefined,
): boolean {
  const products = rules.companyProducts(String(companyId));
  if (!featureId) return products.has(productId);
  return rules.featuresOfSet(products, false).some((f) => f.featureId === featureId);
}

/** gps.alert_rule_templates severity (Info / Warning / Critical) for an alert severity. */
export const templateSeverity = (
  s: DefaultAlertSeverity | undefined,
): 'Info' | 'Warning' | 'Critical' =>
  s === 'CRITICAL' || s === 'HIGH' ? 'Critical' : s === 'LOW' ? 'Info' : 'Warning';

/** The template row of one alert type (fixed id per product and type: saving twice is a no-op). */
export function defaultAlertTemplateRow(
  productId: string,
  code: string,
  name: string,
  on: boolean,
  params: DefaultAlertParams,
): AlertRuleTemplatesRow {
  return {
    id: `ART-${productId}-${code}`,
    product_id: productId,
    event_type: code,
    name,
    enabled_default: on,
    severity: templateSeverity(params.severity),
    params,
    locked: false,
  };
}

/** What changed between two saved configurations, one line per change (for the change history). */
export function defaultAlertChanges(
  before: readonly AlertRuleTemplatesRow[],
  after: readonly AlertRuleTemplatesRow[],
): { code: string; name: string; field: string; old: string; new: string }[] {
  const key = (t: AlertRuleTemplatesRow) => t.product_id + '|' + t.event_type;
  const was = new Map(before.map((t) => [key(t), t]));
  const out: { code: string; name: string; field: string; old: string; new: string }[] = [];
  for (const t of after) {
    const b = was.get(key(t));
    const on0 = b?.enabled_default === true;
    const on1 = t.enabled_default === true;
    if (on0 !== on1)
      out.push({
        code: t.event_type,
        name: t.name,
        field: 'Create automatically',
        old: on0 ? 'Yes' : 'No',
        new: on1 ? 'Yes' : 'No',
      });
    const p0 = b ? templateParams(b) : { fields: {} as Record<string, string> };
    const p1 = templateParams(t);
    if ((p0.severity ?? '') !== (p1.severity ?? '') && b)
      out.push({
        code: t.event_type,
        name: t.name,
        field: 'Severity',
        old: p0.severity ?? '',
        new: p1.severity ?? '',
      });
    for (const k of new Set([...Object.keys(p0.fields), ...Object.keys(p1.fields)]))
      if ((p0.fields[k] ?? '') !== (p1.fields[k] ?? '') && b)
        out.push({
          code: t.event_type,
          name: t.name,
          field: k,
          old: p0.fields[k] ?? '',
          new: p1.fields[k] ?? '',
        });
  }
  return out;
}
