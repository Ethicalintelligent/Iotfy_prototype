// Fuel price change log (15 Dec 2026, dev/irfan, the developer's request): every Add, Edit and Delete
// of a region price in Manage › Fuel Pricing is recorded here: who, when, and the price, Effective From
// and notes before and after. Price edits saved in the Fuel Price per Litre pop-up (Grid View, Dashboard,
// Alerts) change the same table, so they are recorded too ("Changed in").
// Reports › Fuel Reports › Fuel Pricing Change Report shows it.
// The region price table itself is a demo setting kept in this browser (shared/fuel.ts, no Neon table
// yet), so its change log is kept beside it, per country (the price table's own browser key + "-log").
// Moving both to Neon needs the schema decision first (root CLAUDE.md §5).
import { useEffect, useState } from 'react';
import { fuelMarket } from './fuelMarket';
import { firstOfMonth, type FuelRate } from './fuel';

export type PriceAction = 'Added' | 'Edited' | 'Deleted';
/** Where the change was saved. 'Vehicle form' rows are a vehicle's own price (Manage › Vehicle and
 *  Fuel Configuration): they come from core.user_activity, not from this log (reports/priceLog.ts). */
export type PriceSource = 'Fuel Pricing' | 'Fuel price pop-up' | 'Vehicle form';

/** One price row as it was before or after the change. */
export interface PriceSnapshot {
  region: string;
  rate: number;
  from: string;
  /** Start time on `from` (HH:mm); missing on rows saved before 18 Dec 2026. */
  time?: string;
  note: string;
}

export interface PriceChange {
  id: string;
  /** When the change was saved (ISO time). */
  at: string;
  action: PriceAction;
  /** The row before the change (none for Added). */
  before: PriceSnapshot | null;
  /** The row after the change (none for Deleted). */
  after: PriceSnapshot | null;
  /** Who saved it: the signed-in user's name and e-mail, and their role. */
  byName: string;
  byEmail: string;
  byRole: string;
  source: PriceSource;
}

/** Entries kept, newest first (older ones are dropped). */
const MAX_ENTRIES = 2000;
export const PRICE_LOG_EVENT = 'iotify-fuel-price-log';
const logKey = () => `${fuelMarket().rateKey}-log`;

export const snapshot = (r: FuelRate): PriceSnapshot => ({
  region: r.region,
  rate: Number(r.rate),
  // rows saved without an Effective From show (and save) the 1st of this month
  from: r.from || firstOfMonth(),
  ...(r.time ? { time: r.time } : {}),
  note: r.note || '',
});

export function loadPriceLog(): PriceChange[] {
  try {
    const v = JSON.parse(localStorage.getItem(logKey()) || 'null');
    if (Array.isArray(v)) return v as PriceChange[];
  } catch {
    /* unreadable: start empty */
  }
  return [];
}

/** Records one change (newest first). */
export function recordPriceChange(
  change: Omit<PriceChange, 'id' | 'at'>,
  at: Date = new Date(),
): void {
  const entry: PriceChange = {
    ...change,
    id: `${at.getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    at: at.toISOString(),
  };
  try {
    localStorage.setItem(logKey(), JSON.stringify([entry, ...loadPriceLog()].slice(0, MAX_ENTRIES)));
  } catch {
    /* storage full or blocked: the change itself is still saved */
  }
  window.dispatchEvent(new Event(PRICE_LOG_EVENT));
}

/** Records the differences between the price table before and after a save, matched by region
 *  (the Fuel Price per Litre pop-up saves the whole table at once). */
export function recordRateDiff(
  before: FuelRate[],
  after: FuelRate[],
  who: Pick<PriceChange, 'byName' | 'byEmail' | 'byRole' | 'source'>,
): void {
  const old = new Map(before.map((r) => [r.region, snapshot(r)]));
  const now = new Map(after.map((r) => [r.region, snapshot(r)]));
  const at = new Date();
  for (const [region, b] of old)
    if (!now.has(region)) recordPriceChange({ action: 'Deleted', before: b, after: null, ...who }, at);
  for (const [region, a] of now) {
    const b = old.get(region) ?? null;
    if (!b) recordPriceChange({ action: 'Added', before: null, after: a, ...who }, at);
    else if (JSON.stringify(a) !== JSON.stringify(b))
      recordPriceChange({ action: 'Edited', before: b, after: a, ...who }, at);
  }
}

/** The log, re-read whenever a change is recorded (from any screen or browser tab). */
export function useFuelPriceLog(): PriceChange[] {
  const [log, setLog] = useState(loadPriceLog);
  useEffect(() => {
    const on = () => setLog(loadPriceLog());
    window.addEventListener(PRICE_LOG_EVENT, on);
    window.addEventListener('storage', on);
    return () => {
      window.removeEventListener(PRICE_LOG_EVENT, on);
      window.removeEventListener('storage', on);
    };
  }, []);
  return log;
}

/** The signed-in person's role as a word for the log (support sessions are view-only, so they never save). */
export const ROLE_WORDS: Record<string, string> = {
  company: 'Company admin',
  fleet: 'Fleet user',
  dealer: 'Partner',
  platform: 'EIT staff',
};
