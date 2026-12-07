// Fleet Management: menu, dashboard, demo tables and reports. Port of legacy XS.fleet
// (legacy/src/app.js ~817). Demo content only (invented names and places).
import { createElement, lazy, Suspense, type ComponentType } from 'react';
import { ComingSoon, type CustomScreen, type ProductSpec, type ScreenContext } from '@iotify/app-kit';
import { Loading } from '@iotify/ui';

/** A menu item whose design hasn't come yet: the app's own "Coming soon" page, under its menu label. */
function comingSoon(title: string): CustomScreen {
  return {
    title,
    description: 'Coming soon: this screen is being designed.',
    component: function Soon() {
      return createElement(ComingSoon, { title });
    },
  };
}

/** Loads a screen only when it is opened (its code and pictures load with it). */
function lazyScreen(
  load: () => Promise<{ default: ComponentType<ScreenContext> }>,
): ComponentType<ScreenContext> {
  const Lazy = lazy(load);
  return function Screen(ctx: ScreenContext) {
    return createElement(
      Suspense,
      { fallback: createElement(Loading, null, 'Loading…') },
      createElement(Lazy, ctx),
    );
  };
}

export const fleetSpec: ProductSpec = {
  // Menu of the approved Fleet Overview Dashboard design (its sidebar, same order and labels).
  // Dashboard is the design, in React (screens/dash). Fleet Management, Maintenance & Costs,
  // Documents & Compliance, Alerts & Notifications and Reports & Analytics open the existing demo
  // screens until their designs come; Detailed View, Planning & Scheduling, Vendors & Workshops,
  // Ticket Management and Administration show "Coming soon". Fuel log, Drivers and Expenses stay
  // reachable by URL.
  menu: [
    [
      'Monitor',
      [
        ['dash', 'Dashboard'],
        ['grid', 'Detailed View'],
      ],
    ],
    [
      'Manage',
      [
        ['vehicles', 'Fleet Management'],
        ['maintenance', 'Maintenance & Costs'],
        ['documents', 'Documents & Compliance'],
        ['planning', 'Planning & Scheduling'],
        ['alerts', 'Alerts & Notifications'],
        ['vendors', 'Vendors & Workshops'],
        ['tickets', 'Ticket Management'],
      ],
    ],
    ['Reports', [['reports', 'Reports & Analytics']]],
    ['Administration', [['admin', 'Administration']]],
  ],
  ownScreensFirst: true,
  plainMenu: true,
  screens: {
    dash: {
      title: 'Dashboard',
      description: 'Fleet overview: status, expenses, documents, service, incidents and rankings.',
      component: lazyScreen(() => import('./screens/dash/Screen')),
    },
    grid: comingSoon('Detailed View'),
    planning: comingSoon('Planning & Scheduling'),
    vendors: comingSoon('Vendors & Workshops'),
    tickets: comingSoon('Ticket Management'),
    admin: comingSoon('Administration'),
  },
  icons: {
    dash: 'dashboard',
    grid: 'list',
    vehicles: 'vehicles',
    maintenance: 'hardware',
    documents: 'certs',
    planning: 'calendar',
    alerts: 'bell',
    vendors: 'sites',
    tickets: 'support',
    reports: 'chart',
    admin: 'roles',
  },
  kpis: (c) => [
    { label: 'Vehicles', value: c.n, sub: 'All active', tone: 'ok' },
    { label: 'Service due', value: c.i(1, 3), sub: 'Next in 1,200 km', tone: 'warn' },
    { label: 'Fuel this month', value: 'SAR ' + c.k(c.i(9, 19) * 1000), sub: '6.1 km/L average' },
    { label: 'Renewals in 30 days', value: c.i(1, 4), sub: 'Licence, insurance', tone: 'warn' },
  ],
  chart: ['Fuel cost per day', 'SAR', 620],
  alerts: [
    '~Service due in 1,200 km',
    '!Insurance expires in 9 days',
    '~Tyre rotation overdue',
    '^Fuel card top-up',
    '!Driver licence expires in 7 days',
    '~Registration renewal due',
  ],
  tables: {
    vehicles: {
      title: 'Vehicles',
      hint: 'Every vehicle with its odometer and next service.',
      columns: ['Vehicle', 'Plate', 'Odometer', 'Next service', 'Assigned driver', 'Status'],
      rows: 0,
      row: (c, i) => [
        c.a(i),
        `${['RUH', 'JED', 'DMM'][i % 3]!} ${c.i(1000, 9999)}`,
        c.k(c.i(42, 260) * 1000) + ' km',
        c.k(c.i(1, 9) * 1000) + ' km',
        c.p(i),
        i % 5 === 4 ? '~In workshop' : '+Available',
      ],
    },
    maintenance: {
      title: 'Maintenance',
      hint: 'Scheduled and completed service jobs.',
      columns: ['Date', 'Vehicle', 'Job', 'Workshop', 'Cost', 'Status'],
      row: (c, i) => [
        c.d(i * 3),
        c.a(i),
        [
          'Oil & filter',
          'Brake pads',
          'Tyre rotation',
          'AC service',
          'Battery replacement',
          'Annual inspection',
        ][i % 6]!,
        ['Main depot service bay', 'Exit 9 workshop', 'Quick lube centre'][i % 3]!,
        'SAR ' + c.k(c.i(180, 2400)),
        i < 2 ? '~Scheduled' : '+Done',
      ],
    },
    fuel: {
      title: 'Fuel log',
      hint: 'Fill-ups from fuel cards and drivers.',
      columns: ['Date', 'Vehicle', 'Litres', 'Cost', 'Odometer', 'km/L'],
      row: (c, i) => {
        const l = c.i(40, 180);
        return [
          c.d(i),
          c.a(i),
          l + ' L',
          'SAR ' + c.k(Math.round(l * 2.33)),
          c.k(c.i(42, 260) * 1000),
          c.f(4.8, 7.2),
        ];
      },
    },
    drivers: {
      title: 'Drivers',
      hint: 'Licences and assignments.',
      columns: ['Driver', 'Licence no.', 'Expires', 'Vehicle', 'Phone'],
      rows: 6,
      row: (c, i) => [
        c.p(i),
        'LIC-' + c.i(100000, 999999),
        (i === 1 ? '!' : '') + c.d(-c.i(7, 400)),
        c.a(i),
        '+966 5' + c.i(10000000, 99999999),
      ],
    },
    documents: {
      title: 'Documents & renewals',
      hint: 'Registration, insurance and permits with expiry dates.',
      columns: ['Vehicle', 'Document', 'Expires', 'Days left', 'File'],
      row: (c, i) => {
        const d = c.i(5, 300);
        return [
          c.a(i),
          ['Istimara', 'Insurance', 'Fahas inspection', 'Operating card'][i % 4]!,
          c.d(-d),
          (d < 15 ? '!' : d < 45 ? '~' : '+') + d + ' days',
          'PDF',
        ];
      },
    },
    expenses: {
      title: 'Expenses',
      hint: 'Tolls, fines, parts and other costs.',
      columns: ['Date', 'Vehicle', 'Type', 'Amount', 'Approved by'],
      row: (c, i) => [
        c.d(i * 2),
        c.a(i),
        ['Parking', 'Traffic fine', 'Parts', 'Car wash', 'Toll'][i % 5]!,
        'SAR ' + c.k(c.i(15, 900)),
        c.p(i + 4),
      ],
    },
  },
  reports: [
    ['Cost per km', 'Fuel, service and expenses per vehicle'],
    ['Fuel efficiency', 'km/L trend per vehicle and driver'],
    ['Maintenance history', 'All jobs and costs by vehicle'],
    ['Renewals calendar', 'Everything expiring in the next 90 days'],
  ],
};
