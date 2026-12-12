// Global default alerts for a new vehicle (developer's request, 12 Dec 2026): loads the platform's
// list (gps.alert_rule_templates) and what the company's plan includes, and applies the rules in
// @iotify/core (defaultAlerts.ts). The product turns the picks into its own alert rows.
import { useCallback } from 'react';
import { useAlertRuleTemplates } from '@iotify/data';
import {
  SKIP_TEXT,
  companyHasAlert,
  pickDefaultAlerts,
  type DefaultAlertPick,
  type DefaultAlertSkip,
} from '@iotify/core';
import { useCoreRules } from './rules-data';

export interface DefaultAlertResult {
  picks: DefaultAlertPick[];
  skipped: DefaultAlertSkip[];
  /** "Not created: SOS (not in this company’s plan)", or '' when nothing was left out. */
  note: string;
}

/**
 * Returns a function giving the default alerts for one new vehicle of a company. `featureOf` maps
 * an alert type to its app feature (core.features), for the plan check. While the list or the plan
 * is still loading, or can't be read, it returns nothing (never alerts the company may not have).
 */
export function useDefaultAlertPicker(
  companyId: string | number,
  productId: string,
  featureOf: (code: string) => string | undefined,
) {
  const templates = useAlertRuleTemplates({ product_id: productId });
  const core = useCoreRules();
  const ready = !!templates.data && !!core.rules;
  const pick = useCallback(
    (
      ctx: { applies?: (code: string) => boolean; existing?: Iterable<string> } = {},
    ): DefaultAlertResult => {
      if (!templates.data || !core.rules) return { picks: [], skipped: [], note: '' };
      const rules = core.rules;
      const r = pickDefaultAlerts(templates.data, {
        productId,
        entitled: (code) => companyHasAlert(rules, companyId, productId, featureOf(code)),
        applies: ctx.applies,
        existing: ctx.existing,
      });
      const left = r.skipped.filter((s) => s.reason !== 'already-configured');
      const note = left.length
        ? 'Not created: ' + left.map((s) => `${s.name} (${SKIP_TEXT[s.reason]})`).join(', ')
        : '';
      return { ...r, note };
    },
    [templates.data, core.rules, companyId, productId, featureOf],
  );
  return { pick, ready, error: templates.error ?? core.error };
}
