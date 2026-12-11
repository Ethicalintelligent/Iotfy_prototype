// Nearby Vehicles works the same on every screen (bug sheet 4 Dec 2026, #45; the developer chose Grid View's popup,
// IT-0055, as the model): the radius moves in fixed steps, starts at 10 km and applies at once, and distances read
// the same. Used by Grid View's Nearby popup and by the Nearby dialog of Map View and Centralized Tracking.

import { tr } from '@iotify/ui';
import { NS } from './locales';

/** The radius steps in km. */
export const NEARBY_STEPS = [5, 10, 20, 50, 100] as const;

/** The step a Nearby view opens at (index into NEARBY_STEPS: 10 km). */
export const NEARBY_START = 1;

/** "80 m" under 0.1 km, else "2.4 km". */
export const nearbyDistance = (km: number) =>
  km < 0.1 ? tr(NS, 'unit.m', { n: Math.round(km * 1000) }) : tr(NS, 'unit.km', { n: km.toFixed(1) });
