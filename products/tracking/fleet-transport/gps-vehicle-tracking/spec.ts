// GPS Vehicle Tracking: menu, screens, demo tables, reports and alert rules.
// The menu and screens follow the approved GPS Vehicle Tracking design (Desktop/vs, Nov 2026,
// IT-0012): exactly its nine items. The older screens (Trips, Geofences, Drivers, Maintenance,
// Commands, Alert rules) stay in the code, reachable by URL, but are no longer in the menu.
// kpis, chart, alerts, tables, reports and rules are the legacy port (XS.vehicle, legacy
// ~808): packages that include this product (ConstructSafe) still use them.
// Demo content only (invented places and names).
import type { ProductSpec } from '@iotify/app-kit';
import { screenOf } from './screens/lazy';
import { NS } from './locales';

export const vehicleSpec: ProductSpec = {
  menu: [
    [
      'Monitor',
      [
        ['dash', 'Dashboard'],
        ['grid', 'Grid View'],
        ['table', 'List View'],
        ['map', 'Map View'],
        ['tracking', 'Tracking'],
        ['central', 'Centralized Tracking'],
        ['alerts', 'Alerts'],
      ],
    ],
    [
      'Manage',
      [
        ['manage', 'Manage'],
        ['fuelpricing', 'Fuel Pricing'],
      ],
    ],
    ['Reports', [['reports', 'Reports']]],
    [
      // No heading text (Heeba, 8 Dec 2026: "Administration" removed); the section keeps
      // its own spacing in the side menu.
      '',
      [
        // Groups is off the menu (Heeba, 8 Dec 2026); its screen stays reachable by address.
        ['tickets', 'Support Centre'],
      ],
    ],
  ],
  // The design's own Dashboard, Map View, Alerts and Reports replace the built-in screens; the
  // rail shows only the menu above.
  ownScreensFirst: true,
  plainMenu: true,
  // One list without the Monitor / Manage / Reports headings (Heeba, 10 Dec 2026: the grouping was a UX issue)
  flatMenu: true,
  // Fuel Pricing only for companies with the Fuel Monitoring add-on (N005), bought in Partner Admin
  menuNeeds: { fuelpricing: 'N005' },
  // English and Arabic (right to left), Heeba's request, 10 Dec 2026: texts in locales/ and screens/<key>/locales/
  i18n: NS,
  // Sidebar and header like the partner portal's (IT-0026): the standard rail look.
  railBrand: 'EIT Smart Track',
  kpis: (c) => [
    { label: 'Vehicles online', value: `${c.n}/${c.n}`, sub: 'All reporting', tone: 'ok' },
    { label: 'Moving now', value: c.i(1, c.n), sub: 'Avg 54 km/h' },
    {
      label: 'Distance today',
      value: c.k(c.i(180, 320) * c.n) + ' km',
      sub: '+8% vs yesterday',
      tone: 'ok',
    },
    { label: 'Open alerts', value: c.i(2, 6), sub: '1 overspeed', tone: 'warn' },
  ],
  chart: ['Distance per day', 'km', 260],
  alerts: [
    '!Overspeed 94 km/h',
    '~Harsh braking',
    '!Geofence exit · Riyadh depot',
    '~Idling 25 min',
    '^Ignition on after hours',
    '~Low backup battery',
    '~Service due in 650 km',
  ],
  tables: {
    trips: {
      title: 'Trips',
      hint: 'Every journey from ignition on to off.',
      columns: ['Vehicle', 'Driver', 'Start', 'From → to', 'Distance', 'Duration', 'Max speed'],
      row: (c, i) => {
        const max = c.i(60, 104);
        return [
          c.a(i),
          c.p(i),
          c.t(i * 2 + 1),
          `${c.pl(i)} → ${c.pl(i + 3)}`,
          c.f(4, 68) + ' km',
          c.i(12, 95) + ' min',
          // Speed limit is 80 km/h (see the Overspeed alert rule): amber above it, red above 90.
          (max > 90 ? '!' : max > 80 ? '~' : '') + max + ' km/h',
        ];
      },
    },
    geofences: {
      title: 'Geofences',
      hint: 'Areas that raise an alert on entry or exit.',
      columns: ['Geofence', 'Type', 'Vehicles inside', 'Entries today', 'Alert on'],
      rows: 6,
      row: (c, i) => [
        [
          'Riyadh depot',
          'Customer DC · Olaya',
          'Exit 9 workshop',
          'Industrial City 2 yard',
          'No-go · school zone',
          'Jeddah hub',
        ][i % 6]!,
        ['Circle 300 m', 'Polygon', 'Circle 150 m', 'Polygon', 'Polygon', 'Circle 500 m'][i % 6]!,
        c.i(0, c.n),
        c.i(0, 14),
        ['^Entry & exit', '^Exit', '^Entry', '^Entry & exit', '!Entry', '^Exit'][i % 6]!,
      ],
    },
    drivers: {
      title: 'Drivers',
      hint: 'Behaviour scores from braking, speeding and idling.',
      columns: ['Driver', 'Vehicle', 'Score', 'Harsh events', 'Overspeed', 'Hours today'],
      rows: 8,
      row: (c, i) => {
        const s = c.i(62, 98);
        return [
          c.p(i),
          c.a(i),
          (s < 70 ? '!' : s < 80 ? '~' : '+') + s,
          c.i(0, 7),
          c.i(0, 4),
          c.f(2, 9) + ' h',
        ];
      },
    },
    commands: {
      title: 'Commands',
      hint: 'Remote commands sent to the trackers.',
      columns: ['Time', 'Vehicle', 'Command', 'Sent by', 'Result'],
      rows: 6,
      row: (c, i) => [
        c.t(i * 5),
        c.a(i),
        [
          'Engine cut',
          'Engine restore',
          'Request location',
          'Reboot tracker',
          'Set speed limit 80',
        ][i % 5]!,
        c.p(i + 2),
        i % 4 === 3 ? '~Waiting for vehicle' : '+Done',
      ],
    },
  },
  // Screens (IT-0036): the approved EIT Smart Track pages, rebuilt in React with the same UI
  // (screens/<key>/Screen.tsx, loaded by screens/lazy.tsx). The HTML originals were
  // removed after conversion (IT-0037; in git history).
  screens: Object.fromEntries(
    (
      [
        ['dash', 'Dashboard', 'Fleet overview, status summary and today’s activity.'],
        ['grid', 'Grid View', 'Every vehicle as a card, with filters.'],
        ['table', 'List View', 'Every vehicle as a list row, with filters.'],
        ['map', 'Map View', 'Every vehicle on the map.'],
        ['tracking', 'Tracking', 'Follow one vehicle live and replay its history.'],
        ['central', 'Centralized Tracking', 'Several vehicles on one screen.'],
        ['alerts', 'Alerts', 'Every alert in detail.'],
        ['manage', 'Manage', 'Vehicles, devices, operators, SIM cards, users, alerts and zones.'],
        [
          'fuelpricing',
          'Fuel Pricing',
          'Fuel price list for Saudi Arabia: price per litre by region and fuel type.',
        ],
        ['reports', 'Reports', 'Fleet reports.'],
        ['groups', 'Groups', 'Vehicle and user groups.'],
        ['tickets', 'Support Centre', 'Raise, assign and track support tickets.'],
      ] as const
    ).map(([key, title, description]) => [key, { title, description, component: screenOf(key) }]),
  ),
  icons: {
    dash: 'dashboard',
    grid: 'grid',
    table: 'list',
    map: 'map',
    tracking: 'navigate',
    central: 'hub',
    alerts: 'bell',
    manage: 'users',
    fuelpricing: 'fuel',
    reports: 'chart',
    groups: 'list',
    tickets: 'support',
    maint: 'calendar',
  },
  reports: [
    ['Trip summary', 'Trips, distance and drive time per vehicle'],
    ['Fuel & idling', 'Idle time and estimated fuel wasted'],
    ['Overspeed', 'Every overspeed event with location'],
    ['Geofence visits', 'Arrivals, departures and dwell time'],
    ['Driver behaviour', 'Scores and harsh events per driver'],
    ['Utilisation', 'Hours used vs available per vehicle'],
    ['Maintenance', 'Services done and what is due next, per vehicle'],
  ],
  rules: [
    ['Overspeed', 'Speed above 80 km/h for 30 s', 'App + SMS'],
    ['Harsh braking', 'Deceleration above 0.4 g', 'App'],
    ['After-hours use', 'Ignition on between 22:00 and 05:00', 'App + email'],
    ['Long idling', 'Engine on, not moving for 15 min', 'App'],
    ['Geofence exit', 'Any vehicle leaves Riyadh depot', 'App + SMS'],
    ['Service due', 'Within 1,000 km of the next service (every 10,000 km)', 'App + email'],
  ],
};
