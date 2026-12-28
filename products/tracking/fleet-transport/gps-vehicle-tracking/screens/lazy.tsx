// IT-0036. Each menu item's screen lives in its own folder (screens/<menu key>/Screen.tsx) and
// is loaded only when opened, so each page's stylesheet (screens/<key>/<key>.css) loads with it.
// The HTML originals were removed after conversion (IT-0037); they are in git history.
import { lazy, Suspense, type ComponentType } from 'react';
import { Loading } from '@iotify/ui';
import type { ScreenContext } from '@iotify/app-kit';
import { useThemedTooltips } from './grid/useThemedTooltips';
// loaded with the product (not with each page), so the slim header holds while the next page loads
import './shared/header-26.css';

// 22 Dec 2026, Heeba: Grid View's dark tooltip for every [title] on every screen of this product: the
// page scopes (st-<key> classes), their portals, drawers and header controls (data-st).
// 24 Dec 2026, Heeba ("the top nav has not adapted the tooltip UI"): the top bar (.ui-ph: search, EN / AR,
// bell, profile and the page's header controls) too, while this product's pages are open; the shared shell
// code is unchanged and other products keep the browser's tooltip. The sidebar keeps its own.
// 28 Dec 2026 (Heeba): also My Profile and Application Settings (.acc-ref, the account panels), so their
// titles show the same tooltip as the pages.
const TIP_SCOPE = '[data-st], [class^="st-"], [class*=" st-"], .ui-ph, .acc-ref';
function ThemedTooltips() {
  useThemedTooltips(TIP_SCOPE);
  return null;
}

const LOADERS: Record<string, () => Promise<{ default: ComponentType<ScreenContext> }>> = {
  dash: () => import('./dash/Screen'),
  grid: () => import('./grid/Screen'),
  table: () => import('./table/Screen'),
  map: () => import('./map/Screen'),
  tracking: () => import('./tracking/Screen'),
  central: () => import('./central/Screen'),
  alerts: () => import('./alerts/Screen'),
  manage: () => import('./manage/Screen'),
  fuelpricing: () => import('./fuelpricing/Screen'),
  reports: () => import('./reports/Screen'),
  groups: () => import('./groups/Screen'),
  tickets: () => import('./tickets/Screen'),
};

const cache: Record<string, ComponentType<ScreenContext>> = {};

// 24 Dec 2026, Heeba (the header search grew and shrank when moving between modules): while the next page's
// code loads, the loading note carries st-loading, which header-26.css counts as one of the slim-header pages.
const SLIM_HEADER = new Set(['dash', 'grid', 'table', 'map', 'tracking', 'central', 'alerts', 'manage', 'fuelpricing', 'reports', 'tickets']);

/** The screen component for a menu key. */
export function screenOf(key: string): ComponentType<ScreenContext> {
  if (cache[key]) return cache[key]!;
  const Lazy = lazy(LOADERS[key]!);
  const Screen = (ctx: ScreenContext) => (
    <Suspense
      fallback={
        SLIM_HEADER.has(key) ? (
          <div className="st-loading">
            <Loading>Loading…</Loading>
          </div>
        ) : (
          <Loading>Loading…</Loading>
        )
      }
    >
      <ThemedTooltips />
      <Lazy {...ctx} />
    </Suspense>
  );
  return (cache[key] = Screen);
}
