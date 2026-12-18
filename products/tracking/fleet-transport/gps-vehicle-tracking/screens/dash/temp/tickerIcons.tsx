// Temperature add-on: the Today Alerts strip's temperature / humidity icons and the tab icon
// (the design's ALERT_META icons).
import type { IconNode } from '../../smart-track/icons';

const thermo = 'M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z';
const drop = 'M10 3.5S4.5 9.2 4.5 13.5a5.5 5.5 0 0 0 11 0C15.5 9.2 10 3.5 10 3.5Z';
export const TEMP_TICKER_ICONS: Record<string, IconNode> = {
  TempHigh: [['path', { d: thermo }], ['path', { d: 'M19 10V4M16 7l3-3 3 3' }]],
  TempLow: [['path', { d: thermo }], ['path', { d: 'M19 4v6M16 7l3 3 3-3' }]],
  TempCoolOff: [['path', { d: 'M12 2v10' }], ['path', { d: 'M18.4 6.6a9 9 0 1 1-12.77.04' }]],
  HumHigh: [['path', { d: drop }], ['path', { d: 'M19.5 11V3.5M16.8 6.2l2.7-2.7 2.7 2.7' }]],
  HumLow: [['path', { d: drop }], ['path', { d: 'M19.5 3.5V11M16.8 8.3l2.7 2.7 2.7-2.7' }]],
  DewRisk: [['path', { d: 'M12 3S6 9.5 6 14a6 6 0 0 0 12 0c0-4.5-6-11-6-11Z' }], ['path', { d: 'M9.5 15.5a2.5 2.5 0 0 0 2.5 2' }], ['path', { d: 'M3 21h18' }]],
  TempOffline: [
    ['path', { d: 'm2 2 20 20' }],
    ['path', { d: 'M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.24-2.76M2 8.82a15 15 0 0 1 4.17-2.65' }],
    ['path', { d: 'M12 20h.01' }],
  ],
};

/** The Temperature tab's icon (thermometer), same size as the Overview / Fuel tab icons. */
export const TempTabIcon = () => (
  <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
    <path d={thermo} />
  </svg>
);
