// P-0099: a geofence entry / exit alert keeps the zone (name and type) it had when it was raised, so
// changing, renaming, deactivating or deleting the zone later in Manage › Geo Configuration does not
// relabel older alerts. The real fix saves the type on the alert (gateway + a new telemetry.alerts
// column, see P-0099). The prototype's geofence alerts are demo (made in the browser, labelled), so
// "raised" is the moment an alert is first made here: its zone is kept then, in this browser
// (localStorage, demo only, no database table), and read back from then on. Used by the Alerts page
// and the Dashboard's Geofence Monitoring card.

export interface KeptZone {
  name: string;
  /** Preferred, Restricted or General, as it was when the alert was raised. */
  type: string;
}

const KEY = 'iotify-alert-zones-v1';
/** Demo alerts go back 30 days; older kept zones are dropped. */
const KEEP_MS = 32 * 86_400_000;

let cache: Map<string, KeptZone & { ts: number }> | null = null;
let pending = false;

function load() {
  if (cache) return cache;
  cache = new Map();
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (raw) for (const [k, v] of Object.entries(JSON.parse(raw) as Record<string, KeptZone & { ts: number }>)) cache.set(k, v);
  } catch {
    /* unreadable or blocked storage: start empty */
  }
  return cache;
}

function persist() {
  if (pending) return;
  pending = true;
  queueMicrotask(() => {
    pending = false;
    const c = load();
    const old = Date.now() - KEEP_MS;
    for (const [k, v] of c) if (v.ts < old) c.delete(k);
    try {
      localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(c)));
    } catch {
      /* storage full or blocked: kept for this visit only */
    }
  });
}

const keyOf = (scope: string, assetId: string, ts: number | string) =>
  `${scope}|${assetId}@${typeof ts === 'number' ? ts : Date.parse(ts)}`;

/**
 * The zone a geofence alert was raised with. The first time an alert is seen, `atRaise()` gives its
 * zone as it is now (that moment counts as the raise) and it is kept; later calls return the kept zone,
 * whatever the zone looks like now. `null` from `atRaise()` keeps nothing (no zone found: the alert is
 * shown without a type, P-0099 rule 5).
 * `scope` separates generators whose alerts are different (the Alerts page and the Dashboard).
 */
export function zoneAtRaise(
  scope: string,
  assetId: string,
  ts: number | string,
  atRaise: () => KeptZone | null | undefined,
): KeptZone | null {
  const c = load();
  const k = keyOf(scope, assetId, ts);
  const kept = c.get(k);
  if (kept) return { name: kept.name, type: kept.type };
  const z = atRaise();
  if (!z) return null;
  c.set(k, { name: z.name, type: z.type, ts: typeof ts === 'number' ? ts : Date.parse(ts) });
  persist();
  return { name: z.name, type: z.type };
}
