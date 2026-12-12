import { describe, expect, it } from 'vitest';
import { productMenu } from './product-app';
import type { ProductSpec } from './spec';

const spec: ProductSpec = {
  menu: [
    [
      'Monitor',
      [
        ['dash', 'Dashboard'],
        ['grid', 'Grid View'],
      ],
    ],
    [
      'Manage',
      [
        ['manage', 'Manage'],
        ['fuelpricing', 'Fuel Pricing'],
      ],
    ],
  ],
  kpis: () => [],
  chart: ['x', 'x', 1],
  alerts: [],
  reports: [],
  plainMenu: true,
  menuNeeds: { fuelpricing: 'N005' },
};
const keys = (owned?: string[]) =>
  productMenu(spec, owned ? { has: (id) => owned.includes(id) } : {}).flatMap((s) =>
    s.items.map((i) => i.key),
  );

describe('productMenu menuNeeds', () => {
  it('hides an item whose add-on the company does not have', () => {
    expect(keys(['N004'])).toEqual(['dash', 'grid', 'manage']);
  });
  it('shows it when the company has the add-on', () => {
    expect(keys(['N004', 'N005'])).toEqual(['dash', 'grid', 'manage', 'fuelpricing']);
  });
  it('shows every item when the company products are not given', () => {
    expect(keys()).toEqual(['dash', 'grid', 'manage', 'fuelpricing']);
  });
});
