// IT-0089. The Dashboard's Overview / Fuel tab icons and the fuel alert icons of the Today Alerts
// strip (the fuel design's "Dashboard Alerts Strip" and Dashboard module).
// 14 Dec 2026 (the developer's request: same icon and colour for each fuel measure on the dashboard):
// these are the Fuel tab's own glyphs (`P` in parts.tsx: theft = padlock, drain = drop with a minus,
// filling = drop with a plus, low fuel = warning triangle, sensor offline = crossed signal,
// idle = pulse), so the Today Alerts strip and the Top 10 cards show the same icons as the tab's cards.
import type { IconNode } from '../../smart-track/icons';
import { Ic } from './parts';

const drop = 'M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7z';
export const FUEL_TICKER_ICONS: Record<string, IconNode> = {
  FuelTheft: [
    ['rect', { x: '4', y: '11', width: '16', height: '10', rx: '2' }],
    ['path', { d: 'M8 11V7a4 4 0 0 1 8 0v4' }],
    ['path', { d: 'M12 15v2' }],
  ],
  FuelDrain: [
    ['path', { d: drop }],
    ['path', { d: 'M9 15h6' }],
  ],
  FuelFill: [
    ['path', { d: drop }],
    ['path', { d: 'M12 11v6M9 14h6' }],
  ],
  FuelLow: [
    ['path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3' }],
    ['path', { d: 'M12 9v4M12 17h.01' }],
  ],
  FuelIdle: [['path', { d: 'M22 12h-4l-3 9L9 3l-3 9H2' }]],
  // Fuel consumed: the tab's fuel pump (`fuel` in parts.tsx), for Top 10 Fuel Consumption Vehicles
  FuelUsed: [
    ['path', { d: 'M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18' }],
    ['path', { d: 'M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5' }],
  ],
  FuelOffline: [
    ['path', { d: 'M2 2l20 20' }],
    ['path', { d: 'M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.17-2.83M2 8.82a15 15 0 0 1 4.17-2.65' }],
    ['path', { d: 'M12 20h.01' }],
  ],
};

export const TabIcon = ({ k }: { k: 'overview' | 'fuel' }) => (
  <Ic k={k} s={15} style={{ display: 'block' }} />
);
