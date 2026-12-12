// Global default alerts (developer's request, 12 Dec 2026). Invented templates, not the demo data.
import { describe, expect, it } from 'vitest';
import {
  companyHasAlert,
  defaultAlertChanges,
  defaultAlertTemplateRow,
  pickDefaultAlerts,
} from '../src';

const T = [
  defaultAlertTemplateRow('P1', 'OVERSPEED', 'Overspeed', true, {
    fields: { speedLimit: '90' },
    severity: 'HIGH',
  }),
  defaultAlertTemplateRow('P1', 'DEVICE_OFFLINE', 'No Transmission', true, {
    fields: { noData: '30' },
  }),
  defaultAlertTemplateRow('P1', 'SOS', 'SOS', true, { fields: {} }),
  defaultAlertTemplateRow('P1', 'FUEL_FILL', 'Fuel Filling', true, { fields: {} }),
  defaultAlertTemplateRow('P1', 'IDLE', 'Idle', false, { fields: {} }),
  defaultAlertTemplateRow('P2', 'OVERSPEED', 'Other product', true, { fields: {} }),
];

describe('default alerts for a new vehicle', () => {
  it('creates the switched-on alerts of the product, with their default values', () => {
    const r = pickDefaultAlerts(T, { productId: 'P1', entitled: () => true });
    expect(r.picks.map((p) => p.code)).toEqual(['OVERSPEED', 'DEVICE_OFFLINE', 'SOS', 'FUEL_FILL']);
    expect(r.picks[0]).toEqual({
      code: 'OVERSPEED',
      name: 'Overspeed',
      fields: { speedLimit: '90' },
      severity: 'HIGH',
    });
    expect(r.skipped).toEqual([]);
  });

  it('never grants an alert outside the plan, and says why it was left out', () => {
    const r = pickDefaultAlerts(T, { productId: 'P1', entitled: (c) => c !== 'SOS' });
    expect(r.picks.map((p) => p.code)).not.toContain('SOS');
    expect(r.skipped).toEqual([{ code: 'SOS', name: 'SOS', reason: 'not-in-plan' }]);
  });

  it('skips alerts that do not apply to the vehicle and ones it already has', () => {
    const r = pickDefaultAlerts(T, {
      productId: 'P1',
      entitled: () => true,
      applies: (c) => !c.startsWith('FUEL_'),
      existing: ['OVERSPEED'],
    });
    expect(r.picks.map((p) => p.code)).toEqual(['DEVICE_OFFLINE', 'SOS']);
    expect(r.skipped.map((s) => [s.code, s.reason])).toEqual([
      ['OVERSPEED', 'already-configured'],
      ['FUEL_FILL', 'not-applicable'],
    ]);
  });

  it('a company-level value wins over the global default', () => {
    const r = pickDefaultAlerts(T, {
      productId: 'P1',
      entitled: () => true,
      companyValues: { DEVICE_OFFLINE: { noData: '1440' } },
    });
    expect(r.picks.find((p) => p.code === 'DEVICE_OFFLINE')!.fields).toEqual({ noData: '1440' });
  });

  it('an empty or switched-off list creates nothing', () => {
    expect(pickDefaultAlerts([], { productId: 'P1', entitled: () => true }).picks).toEqual([]);
    expect(
      pickDefaultAlerts(T.slice(4, 5), { productId: 'P1', entitled: () => true }).picks,
    ).toEqual([]);
  });

  it('entitlement: Standard features of the company products only', () => {
    const rules = {
      companyProducts: (id: string) => new Set(id === 'C1' ? ['P1'] : []),
      featuresOfSet: (_p: Iterable<string>, optionalToo = true) =>
        [
          { featureId: 'F04', availability: 'Standard', source: 'P1' },
          { featureId: 'F26', availability: 'Optional', source: 'P1' },
        ].filter((f) => optionalToo || f.availability !== 'Optional') as never,
    };
    expect(companyHasAlert(rules, 'C1', 'P1', 'F04')).toBe(true);
    expect(companyHasAlert(rules, 'C1', 'P1', 'F26')).toBe(false);
    expect(companyHasAlert(rules, 'C1', 'P1', undefined)).toBe(true);
    expect(companyHasAlert(rules, 'C2', 'P1', undefined)).toBe(false);
  });

  it('lists every change for the change history', () => {
    const after = [
      defaultAlertTemplateRow('P1', 'OVERSPEED', 'Overspeed', true, {
        fields: { speedLimit: '100' },
        severity: 'HIGH',
      }),
      defaultAlertTemplateRow('P1', 'IDLE', 'Idle', true, { fields: {} }),
    ];
    expect(defaultAlertChanges(T, after).map((c) => [c.code, c.field, c.old, c.new])).toEqual([
      ['OVERSPEED', 'speedLimit', '90', '100'],
      ['IDLE', 'Create automatically', 'No', 'Yes'],
    ]);
  });
});
