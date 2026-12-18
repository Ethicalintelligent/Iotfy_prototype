// IT-0037. Tracking › Grid View, built in React to the approved Grid View design (the admin's
// Vehicle-Grid-View-standalone.html + PDF): status pills (IT-0053, was a dropdown), vehicle search,
// filter, sort and grid/list in the IoTIFY
// header row (HeaderSlot, the recorded exception in this product's CLAUDE.md), compact vehicle cards
// that flip to their sensors, list view, Vehicle Filters (since IT-0069 Tracking's panel), 12 per page.
// Vehicles, operators, people, groups and geofences come from Neon through @iotify/data; status,
// speed, location, indicators, sensors, alerts and last update are the design's demo activity
// applied to those vehicles (demo.ts), labelled "Demo data" (root CLAUDE.md §8).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HeaderSlot, type ScreenContext } from '@iotify/app-kit';
import { useT } from '@iotify/ui';
import { NS } from './locales';
import { useSaveBatch } from '@iotify/data';
import { ViewControls, type Menu } from './Controls';
import { StatusPills, type PillKey } from '../shared/StatusPills';
import { withDemoActivity } from './demo';
import {
  NO_TRACKING_FILTER,
  passesTrackingFilter,
  TrackingFilter,
  trackingFilterCount,
  type TrackingFilterState,
} from './TrackingFilter';
import { Pagination } from './Pagination';
import { useFleetData } from './useFleetData';
import { useThemedTooltips } from './useThemedTooltips';
import { VehicleCard, type CardAction } from './VehicleCard';
import { VehicleList } from './VehicleList';
import { PAGE_TEXT, PageFrame } from './PageFrame';
import { VehiclePopups, type OpenPopup } from './popups';
import { ScopeAs, stTheme } from '../smart-track/kit';
import { useFuelRates } from '../shared/fuel';
import { FuelPriceDialog } from '../shared/FuelPriceDialog';
import { withTemp } from './temp';
import { FuelPriceContext, ViewAlertsContext, priceVehiclesOf, withFuel, type FuelPrice } from './fuel';
import { setAlertsSearch } from '../shared/alertsSearch';
import { FuelFooter } from './FuelFooter';
import { useFuelMonitoring } from '../shared/fuelAccess';
/** Set by the Dashboard's Fuel tab "Open in Grid View" (dash/fuel/FuelTab.tsx). */
const GRID_OPEN_KEY = 'iotify-grid-open-vehicle';
import {
  PAGE_SIZE,
  PAGE_SIZES,
  SORTERS,
  type SortKey,
  type GridVehicle,
  type StatusChoice,
} from './model';
import './grid-font.css';
import './grid.css';
import '../shared/header-26.css';
import './dropdown.css';
import { useTempSetupSync } from '../shared/tempSetup';
import { useTempSettingsVersion } from '../shared/temp';
import './fuel.css';

const SCOPE = 'st-grid';

/* IT-0053: the header status pills (shared with Map View and Tracking) and Grid View's statuses */
const PILL_STATUS: Record<PillKey, StatusChoice> = {
  all: 'all',
  running: 'Running',
  stopped: 'Stopped',
  idle: 'Idle',
  notrans: 'No Transmit',
  over: 'Overspeed',
  towed: 'Towed',
  ytt: 'Yet to Transmit',
};
const PILL_KEYS = Object.keys(PILL_STATUS) as PillKey[];

/**
 * The header vehicle search looks in number, plate, operator, type and group (IT-0053 also searched the location; it
 * was dropped because the location is often coordinates that change with every live update, so a search for a plate
 * such as "4979" later matched another vehicle at "24.74979, …").
 */
const searchText = (v: GridVehicle) =>
  [v.name, v.plate, v.operator, v.typeLabel, v.group].join(' ').toLowerCase();

const MESSAGE = {
  padding: '48px 16px',
  textAlign: 'center',
  color: 'var(--stx-fg-6b7685, #6B7685)',
  fontSize: 13,
} as const;
const LINK_BUTTON = {
  border: 'none',
  background: 'transparent',
  color: 'var(--stx-fg-0e7f5e, #0E7F5E)',
  fontFamily: 'inherit',
  fontSize: 13,
  fontWeight: 700,
  textDecoration: 'underline',
  cursor: 'pointer',
} as const;

/** tableOnly: the List View menu item (11 Dec 2026, Aravind's request): Grid View's list section on its own page. */
export function GridScreen({ companyId, assetGroup, tableOnly, onNavigate }: ScreenContext & { tableOnly?: boolean }) {
  const t = useT(NS);
  const data = useFleetData(companyId, assetGroup);
  const [now] = useState(() => Date.now());
  // Fuel Monitoring (N005): a Vehicle Solution company gets no fuel on cards, list, filter, sort or footer
  const fuelOn = useFuelMonitoring(companyId);
  // The Fuel Details popup's Alerts "View all": the Alerts page searching the vehicle's plate (14 Dec 2026)
  const viewAlerts = useMemo(
    () =>
      onNavigate
        ? (plate: string) => {
            setAlertsSearch(plate);
            onNavigate('alerts');
          }
        : null,
    [onNavigate],
  );
  // Temperature Monitoring setup from Manage (cargo profiles, vehicle setup, rules): rebuilds the temperature records
  useTempSetupSync(companyId);
  const tempVersion = useTempSettingsVersion();
  // Fuel design (8 Dec 2026): each vehicle's fuel for today (shared/fuel.ts, demo), from the whole company list
  const vehicles = useMemo(() => {
    const recs = withDemoActivity(data.vehicles, data.fencesOf, now, data.inputsOf);
    return withTemp(fuelOn ? withFuel(recs, data.vehicles) : recs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.vehicles, data.fencesOf, now, fuelOn, data.inputsOf, tempVersion]);
  const rates = useFuelRates();
  const [priceOpen, setPriceOpen] = useState(false);
  const save = useSaveBatch();
  const saveOwn = useCallback(
    async (vehicleId: string, rate: number | null) => {
      // the vehicle's own price per litre (Manage > Vehicle > Fuel > Cost/Liter)
      await save.mutateAsync({ upserts: [{ table: 'vehicle_details', rows: [{ asset_id: Number(vehicleId), cost_per_l: rate }] }] });
    },
    [save],
  );
  const fuelPrice = useMemo<FuelPrice>(
    () => ({ vehicles: priceVehiclesOf(vehicles), saveOwn }),
    [vehicles, saveOwn],
  );

  const [status, setStatus] = useState<StatusChoice>('all');
  const [view, setView] = useState<'grid' | 'list'>(tableOnly ? 'list' : 'grid');
  const [sort, setSort] = useState<SortKey>('no');
  const [page, setPage] = useState(0);
  // 9 Dec 2026 (Heeba): cards per page, as Reports / Manage offer rows per page
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [menu, setMenu] = useState<Menu>(null);
  // IT-0069: the filter is Tracking's Vehicle Filters panel (TrackingFilter.tsx)
  const [applied, setApplied] = useState<TrackingFilterState>(NO_TRACKING_FILTER);
  const filterAnchor = useRef<HTMLElement>(null);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [justFlipped, setJustFlipped] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [query, setQuery] = useState('');
  const [popup, setPopup] = useState<OpenPopup | null>(null);
  // 11 Dec 2026: the vehicle the Track History popup was last on (its card keeps a green ring after closing)
  const [lastVid, setLastVid] = useState<string | null>(null);
  // Heeba (11 Dec 2026): the ring shows where the user is, then fades out on its own (about 3 s in all)
  useEffect(() => {
    if (!lastVid) return;
    const t = window.setTimeout(() => setLastVid(null), 2400);
    return () => window.clearTimeout(t);
  }, [lastVid]);
  const scroller = useRef<HTMLDivElement>(null);
  const toTop = useRef(false);

  useThemedTooltips(`.${SCOPE}`);

  // Opened from the Dashboard's Fuel tab ("Open in Grid View"): show that vehicle's details pop-up
  // (the design's 'eit-open-plate' hand-off), once its record has loaded.
  useEffect(() => {
    let id: string | null = null;
    try {
      id = sessionStorage.getItem(GRID_OPEN_KEY);
    } catch {
      /* storage blocked */
    }
    if (!id || !vehicles.some((v) => v.id === id)) return;
    try {
      sessionStorage.removeItem(GRID_OPEN_KEY);
    } catch {
      /* storage blocked */
    }
    setPopup({ kind: 'details', id });
  }, [vehicles]);

  // Esc closes the open menu or the filter drawer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 2000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const base = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vehicles.filter((v) => passesTrackingFilter(v, applied) && (!q || searchText(v).includes(q)));
  }, [vehicles, applied, query]);
  const counts = useMemo(() => {
    const c: Partial<Record<StatusChoice, number>> = {};
    for (const v of base) c[v.status] = (c[v.status] ?? 0) + 1;
    return c;
  }, [base]);
  const list = useMemo(
    () =>
      (status === 'all' ? base : base.filter((v) => v.status === status))
        .slice()
        .sort(SORTERS[sort]),
    [base, status, sort],
  );
  const pageCount = Math.max(1, Math.ceil(list.length / pageSize));
  const shownPage = Math.min(page, pageCount - 1);
  const rows = list.slice(shownPage * pageSize, shownPage * pageSize + pageSize);
  const activeCount = trackingFilterCount(applied);

  // Status, sort and page changes start the grid at the top.
  useEffect(() => {
    if (toTop.current && scroller.current) scroller.current.scrollTop = 0;
    toTop.current = false;
  });

  const geofences = useMemo<[string, string][]>(
    () => [['any', t('page.anyGeofence')], ...data.fences.map((f): [string, string] => [f.id, f.name])],
    [data.fences],
  );

  const jumpTo = (apply: () => void) => {
    toTop.current = true;
    apply();
  };
  const openMenu = (m: Menu) => setMenu(m);
  const clearAll = () => {
    setStatus('all');
    setQuery('');
    setApplied(NO_TRACKING_FILTER);
    setPage(0);
  };
  // IT-0055: the card actions open their popups on this page (they used to open other pages)
  const runAction = (a: CardAction, v: GridVehicle) => setPopup({ kind: a.kind, id: v.id });
  // 11 Dec 2026 (Heeba): Track History's ‹ › step through the listed vehicles (search, filters, status and
  // sort as shown); closing leaves the last one selected, on its page and scrolled into view.
  const popupAt = popup && (popup.kind === 'history' || popup.mode === 'history') ? list.findIndex((x) => x.id === popup.id) : -1;
  const popupStep =
    popupAt >= 0 && list.length > 1
      ? {
          prev: list[popupAt - 1]?.plate ?? null,
          next: list[popupAt + 1]?.plate ?? null,
          go: (dir: -1 | 1) => {
            const to = list[popupAt + dir];
            if (to) setPopup({ kind: 'history', id: to.id });
          },
        }
      : undefined;
  const closePopup = () => {
    if (popup && popupAt >= 0) {
      const id = popup.id;
      setLastVid(id);
      setPage(Math.floor(popupAt / pageSize));
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          scroller.current?.querySelector(`[data-vid="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
        ),
      );
    }
    setPopup(null);
  };

  // The header controls carry the page's style scope; the scope's page rules (height, background,
  // overflow: hidden) must not apply to them, or their menus would be cut off.
  const headerScope = { className: SCOPE, 'data-st': '', 'data-theme': stTheme() };
  const headerBox = {
    ...PAGE_TEXT,
    position: 'relative',
    height: 'auto',
    overflow: 'visible',
    background: 'transparent',
    alignItems: 'center',
    zIndex: 20,
  } as const;

  let content;
  if (data.isPending) content = <div style={MESSAGE}>{t('page.loading')}</div>;
  else if (data.error && !data.vehicles.length)
    content = (
      <div style={MESSAGE}>
        {data.error.message}{' '}
        <button type="button" onClick={data.refetch} style={LINK_BUTTON}>
          {t('page.retry')}
        </button>
      </div>
    );
  else if (!list.length)
    content = (
      <div style={MESSAGE}>
        {vehicles.length ? t('page.noMatch') : t('page.noVehicles')}
        {vehicles.length > 0 && (
          <button type="button" onClick={clearAll} style={LINK_BUTTON}>
            {t('page.clearFilters')}
          </button>
        )}
      </div>
    );
  else if (view === 'grid')
    content = (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))',
          gap: 8,
          alignItems: 'start',
          padding: 0,
        }}
      >
        {rows.map((v) => (
          <VehicleCard
            key={v.id}
            vehicle={v}
            flipped={!!flipped[v.id]}
            justFlipped={justFlipped === v.id}
            onFlip={() => {
              setFlipped({ ...flipped, [v.id]: !flipped[v.id] });
              setJustFlipped(v.id);
            }}
            onFlipShown={() => setJustFlipped(null)}
            onAction={(a) => runAction(a, v)}
            selected={v.id === lastVid}
          />
        ))}
      </div>
    );
  else content = <VehicleList vehicles={rows} selectedId={lastVid} />;

  // The styled dropdowns open their lists in Grid's own portal (bug sheet 4 Dec 2026, #10; dropdown.css).
  return (
    <ScopeAs scope={SCOPE}>
    <PageFrame scope={SCOPE}>
      <HeaderSlot side="left">
        <section
          aria-label={t('page.statusFilter')}
          {...headerScope}
          style={{ ...headerBox, display: 'flex' }}
        >
          <StatusPills
            page="grid"
            active={PILL_KEYS.find((k) => PILL_STATUS[k] === status) ?? 'all'}
            counts={Object.fromEntries(
              PILL_KEYS.map((k) => [k, k === 'all' ? base.length : (counts[PILL_STATUS[k]] ?? 0)]),
            )}
            onPick={(k) =>
              jumpTo(() => {
                setStatus(PILL_STATUS[k]);
                setPage(0);
                setMenu(null);
              })
            }
          />
        </section>
      </HeaderSlot>
      <HeaderSlot side="right">
        <section
          ref={filterAnchor}
          aria-label={t('page.viewControls')}
          {...headerScope}
          style={{ ...headerBox, display: 'flex', gap: 8 }}
        >
          <ViewControls
            menu={menu}
            query={query}
            onQuery={(q) =>
              jumpTo(() => {
                setQuery(q);
                setPage(0);
              })
            }
            activeCount={activeCount}
            sort={sort}
            view={view}
            onMenu={openMenu}
            onSort={(k) =>
              jumpTo(() => {
                setSort(k);
                setPage(0);
                setMenu(null);
              })
            }
            onView={setView}
            hideView
          />
        </section>
      </HeaderSlot>

      <div
        style={{
          height: '100%',
          boxSizing: 'border-box',
          // IT-0053: 10px from the 26px header controls (7px above the header row's edge) to the cards
          padding: '3px 8px 8px',
          display: 'flex',
          gap: 8,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'relative',
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          {/* vehicles panel (+ filter drawer spanning its full height on the right) */}
          <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex' }}>
            <section
              aria-label={t('page.vehicles')}
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div
                ref={scroller}
                className="vgv-scroll"
                style={{
                  // 14 Dec 2026 (the developer): the card / list area fills the page height, so the
                  // pager always sits at the bottom of the screen, even with a single vehicle; the
                  // cards still scroll when they are taller than the page (reverses 9 Dec)
                  flex: '1 1 auto',
                  minHeight: 0,
                  overflowY: 'auto',
                  // logical sides: the scrollbar's room is on the end side (the left in Arabic)
                  marginBlock: '-3px',
                  marginInline: '-3px -8px',
                  paddingBlock: '3px',
                  paddingInline: '3px 8px',
                }}
              >
                {content}
              </div>
              <FuelFooter show={fuelOn} rates={rates} onEdit={() => setPriceOpen(true)}>
                {list.length > 0 && (
                  <Pagination
                    page={shownPage}
                    pageCount={pageCount}
                    total={list.length}
                    onPage={(i) => jumpTo(() => setPage(i))}
                    pageSize={pageSize}
                    sizeLabel={tableOnly ? t('pager.rowsPerPage') : undefined}
                    pageSizes={PAGE_SIZES}
                    onPageSize={(n) =>
                      jumpTo(() => {
                        setPageSize(n);
                        setPage(0);
                      })
                    }
                  />
                )}
              </FuelFooter>
            </section>
            {menu === 'filter' && (
              <TrackingFilter
                vehicles={vehicles}
                geofences={geofences}
                state={applied}
                status={status}
                anchor={filterAnchor}
                onApply={(next, st) =>
                  jumpTo(() => {
                    setApplied(next);
                    setStatus(st);
                    setPage(0);
                    setMenu(null);
                  })
                }
                onReset={() =>
                  jumpTo(() => {
                    setApplied(NO_TRACKING_FILTER);
                    setStatus('all');
                    setPage(0);
                    setMenu(null);
                  })
                }
                onClose={() => setMenu(null)}
              />
            )}
          </div>
        </div>
      </div>
      <FuelPriceContext.Provider value={fuelPrice}>
        <ViewAlertsContext.Provider value={viewAlerts}>
          <VehiclePopups open={popup} vehicles={list} fleet={vehicles} onOpen={setPopup} onClose={closePopup} step={popupStep} />
        </ViewAlertsContext.Provider>
      </FuelPriceContext.Provider>
      {priceOpen && (
        <FuelPriceDialog
          vehicles={fuelPrice.vehicles}
          onClose={() => setPriceOpen(false)}
          onSaved={() => setToast(t('page.fuelPriceSaved'))}
        />
      )}
      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 20,
            transform: 'translateX(-50%)',
            animation: 'vgvToast .2s ease-out',
            zIndex: 50,
            padding: '10px 14px',
            borderRadius: 10,
            background: '#0B1B2B',
            color: '#fff',
            fontSize: 12.5,
            fontWeight: 600,
            boxShadow: '0 8px 24px rgba(1,29,50,.25)',
          }}
        >
          {toast}
        </div>
      )}
    </PageFrame>
    </ScopeAs>
  );
}

export default GridScreen;
