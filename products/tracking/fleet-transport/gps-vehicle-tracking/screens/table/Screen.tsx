// List View (menu key `table`) (11 Dec 2026, Aravind's request): Grid View's table (list) section as its own menu item.
// The same screen as Grid View with the list fixed on and the Grid / List switch hidden, so header
// controls, filters, popups, pager and data stay identical to Grid View's table.
import type { ScreenContext } from '@iotify/app-kit';
import { GridScreen } from '../grid/Screen';

export default function TableScreen(ctx: ScreenContext) {
  return <GridScreen {...ctx} tableOnly />;
}
