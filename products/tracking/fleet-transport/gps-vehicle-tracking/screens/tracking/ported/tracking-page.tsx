// IT-0036. Converted from the original Tracking page (Tracking.html, removed in IT-0037 (git history)): same markup,
// class names, inline styles, texts and behaviour. Component and prop names are readable; short
// local names are kept from the original where they are plain intermediate values.
/* eslint-disable */
import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { passesExtras, extrasCount, NO_EXTRAS } from '../../shared/gridExtras';
import { FilterCount } from '../../shared/FilterCount';

const NO_SHAPES = new Map();
import { extrasValues } from '../extra-filters';
import { PILL_OF, TrackingHeader } from '../header-controls';
import { Loading } from '../../smart-track/kit';
import { Icon } from '../icon';
import { QueryError, useSearchParams } from '../runtime';
import { TICK_MS, ago, profileFor, statusOf, useNow } from './format';
import { HistoryBoundary, TrackHistory } from './history';
import {
  EntityMedia,
  FilterButton,
  ListFilters,
  Pill,
  SearchBox,
  Segmented,
  StatusSelect,
  WidgetCard,
  formatNumber,
} from './kit';
import { LiveTrack } from './live';
import {
  filterFieldsOf,
  hasFilters,
  matchesFilters,
  positionAttrs,
  useListFilterFields,
  useTrackRows,
} from './rows';
import { VehicleFilterPanel, useCentralFilter } from './vehicle-filter';
import { T, isRtl, kmh } from '../locales';
import {
  NO_FUEL_FILTER,
  fuelFilterCount,
  fuelFilterValues,
  passesFuel,
  type FuelFilter,
} from '../fuel-filter';
import { TempOutChip } from '../temp';
import { OperatorPhone } from './operator-phone';
import { useActivityLog } from '@iotify/auth';

export const TRACK_TABS: any = [
  {
    id: 'live',
    get label() {
      return T('tabs.live');
    },
    icon: 'Navigation',
  },
  {
    id: 'history',
    get label() {
      return T('tabs.history');
    },
    icon: 'Route',
  },
];

export const driverLabel = (e?: any) =>
  e.name ? T('list.driver', { name: e.name, id: e.id || '—' }) : T('common.notAssigned');

export const mediaRow = (e?: any, t?: any) => {
  return {
    name: t.name,
    thumb: e.profile.thumb,
    image: e.image?.(t),
  };
};

export const NO_GROUP_FIELDS: any = [];

export const NO_MARKERS: any = [];

export function rowMedia(e?: any, t?: any, n?: any, r?: any) {
  const i = <EntityMedia row={mediaRow(e, t)} tone={t.status.tone} size={n} />;
  return r ? r(t.id, i, n) : i;
}

export const subtitleOf = (e?: any, t?: any) => {
  return e.driverOf ? driverLabel(e.driverOf(t.id)) : e.code?.(t);
};

export function VehicleItem({ kind, row, active, onSelect, renderMedia, now }: any) {
  // The plate first (bug sheet 4 Dec 2026, #3); since P-0161 only the plate, without the operator's Tag ID after it.
  // 30 Dec 2026 (the developer's requests; prompts P-0158 to P-0162): the operator's phone icon right after the
  // operator's name. The fuel level word under the status (P-0158) was removed again in P-0173.
  const drv = kind.driverOf?.(row.id);
  const a = subtitleOf(kind, row),
    l = row.position,
    c =
      l &&
      `${T('list.lastUpdate', { ago: ago(l.ts, now) })}${row.status.id === 'offline' ? '' : ` · ${kmh(formatNumber(Math.round(l.speed ?? 0)))}`}`;
  return (
    <button
      type="button"
      className={`td-tpage__item tone-${row.status.tone} ${active ? 'is-active' : ''}`}
      aria-pressed={active}
      onClick={onSelect}
    >
      {rowMedia(kind, row, 30, renderMedia)}
      <span className="td-gv-card__who">
        {/* P-0161 (30 Dec 2026, the developer's request): only the plate; the grey "· IB-…" after it (the operator's
            Tag ID) is gone, the ID line under the operator's name shows it. */}
        <strong title={row.name}>{row.name}</strong>
        {drv?.name ? (
          // P-0159: the operator's name in full (was one cut-off line with the ID). P-0162: the phone icon right after
          // the name; a long name wraps onto a second line. P-0164: no operator ID line.
          <small className="td-tpage__op">
            <span title={drv.name}>{drv.name}</span>
            {drv.phone?.trim() && <OperatorPhone phone={drv.phone.trim()} />}
          </small>
        ) : (
          <small title={a}>{a}</small>
        )}
      </span>
      <span className="td-tpage__state" title={c || undefined}>
        <i className="td-dot" />
        {row.status.label}
      </span>
      {kind.listExtra && <span className="td-tpage__extra">{kind.listExtra(row)}</span>}
    </button>
  );
}

export function TrackerHead({ kind, row, tab, onTab, renderMedia, children }: any) {
  return (
    <header className="td-tracker__head">
      {rowMedia(kind, row, 40, renderMedia)}
      <span className="td-gv-card__who">
        <strong>{row.name}</strong>
        <small>{kind.code?.(row) || '—'}</small>
      </span>
      <Pill tone={row.status.tone}>{row.status.label}</Pill>
      <span className="td-tracker__tabs">
        <Segmented
          label={T('tabs.view')}
          size="sm"
          value={tab}
          onChange={onTab}
          options={TRACK_TABS}
        />
      </span>
      {children}
    </header>
  );
}

/** "2026-12-14" → "14 Dec 2026" for the activity log (stored in English, like its other values). */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const logDay = (d: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : d;
};

export function TrackBody({ kind, row, tab, date, head, panel, step }: any) {
  // Reports › User Activity Report: which vehicle's live track or history was viewed, and for
  // which days (bug sheet Report #11, 15 Dec 2026).
  const logActivity = useActivityLog();
  const plate = kind.code?.(row) || row.name || String(row.id);
  const what = plate && row.name && plate !== row.name ? `${plate} · ${row.name}` : plate;
  useEffect(() => {
    if (tab === 'history') return;
    logActivity({
      module: 'Tracking',
      section: 'Live track',
      action: 'LIVE_TRACK_VIEWED',
      recordTable: 'tracked_asset',
      recordId: String(row.id),
      recordName: plate,
      newValue: what,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row.id, tab]);
  const onRange = useCallback(
    (first: string, last: string) =>
      logActivity({
        module: 'Tracking',
        section: 'Track history',
        action: 'LOCATION_HISTORY_VIEWED',
        recordTable: 'tracked_asset',
        recordId: String(row.id),
        recordName: plate,
        newValue: `${what} · ${first === last ? logDay(first) : `${logDay(first)} – ${logDay(last)}`}`,
      }),
    [logActivity, row.id, plate, what],
  );
  const s = profileFor(kind.profile, row.id),
    a = kind.marker?.(row.id),
    l = kind.vehicleInfo?.(row.id),
    c = kind.filters?.fields.find((g?: any) => g.id === 'operator')?.options;
  return tab === 'history' ? (
    // P-0081: an unexpected failure shows an error with Retry in the history area only
    <HistoryBoundary key={row.id}>
    <TrackHistory
      key={row.id}
      row={row}
      profile={s}
      initialDate={date}
      assetType={kind.assetType}
      image={kind.image?.(row)}
      marker={a}
      info={l}
      head={head}
      operators={c}
      operatorLog={kind.operatorLog}
      initialPanel={panel ?? null}
      vehicleStep={step}
      onRange={onRange}
    />
    </HistoryBoundary>
  ) : (
    <LiveTrack
      key={row.id}
      row={row}
      profile={s}
      fields={kind.details?.(row)}
      marker={a}
      info={l}
      hidden={kind.hiddenDetails}
      head={head}
    />
  );
}

export function TrackingPage({
  kind,
  renderMedia,
  mapHeader = false,
  centralFilter = false,
  headerControls = false,
  gridExtras,
}: any) {
  const i = useTrackRows(kind, true, TICK_MS),
    s = useNow(TICK_MS),
    [a, l] = useSearchParams(),
    [c, f] = useState<any>(''),
    [p, h] = useState<any>('all'),
    [A, v] = useState<any>({}),
    [y, g] = useState<any>(false),
    // IT-0055 (2 Dec 2026): the Track History panel to reopen after the ‹ › vehicle arrows
    [carry, setCarry] = useState<any>(null),
    E = useRef<any>(null),
    b = useMemo<any>(() => filterFieldsOf(kind.filters), [kind.filters]),
    w = useListFilterFields(
      i.rows.map((R?: any) => {
        return R.position?.groupId ?? R.asset?.groupId ?? null;
      }),
      NO_GROUP_FIELDS,
    ),
    x = useMemo<any>(() => [...b, ...w], [b, w]),
    S = useCentralFilter(kind, i.rows, w),
    W = a.get('tab') === 'history' ? 'history' : 'live',
    O = a.get('date') ?? undefined,
    C = (R?: any) =>
      l(
        (ue?: any) => {
          const Ce = new URLSearchParams(ue);
          Object.entries(R).forEach(([bt, q]: any) => (q == null ? Ce.delete(bt) : Ce.set(bt, q)));
          return Ce;
        },
        {
          replace: true,
        },
      );
  // IT-0041 (bug sheet 23-11-2026, Track History #2): after the vehicle filters are applied, the
  // page opens the first vehicle that matches them when the open one does not, so the list and
  // the tracked vehicle follow the chosen status (it used to stay on a non-matching vehicle,
  // pinned above the results).
  // IT-0053 (`headerControls`): status pill picked in the header, and the added Grid View
  // options (applied with the panel's Submit; part of the filter key above).
  const [pill, setPill] = useState<any>('all'),
    [extras, setExtras] = useState<any>(NO_EXTRAS),
    // Fuel (30 Dec 2026, prompt P-0163): the Vehicle Filters' Fuel section (replaces the list's "Low fuel" chip).
    [fuelF, setFuelF] = useState<FuelFilter>(NO_FUEL_FILTER),
    // Temperature (22 Dec 2026): the "Out of range" chip (high, low or reefer off now)
    [tempOut, setTempOut] = useState<any>(false),
    listRef = useRef<any>(null),
    placePanel = useCallback(() => {
      // IT-0055 (Heeba's approved prototype): the panel opens to the LEFT of the filter button,
      // 8px from it, its top level with the button, down to 12px above the window's bottom.
      const btn = listRef.current?.querySelector('.td-tpage__fbtn')?.getBoundingClientRect(),
        root = document.documentElement;
      // Right to left (Arabic): the list is on the page's left, so the panel opens to the button's RIGHT.
      if (btn && isRtl())
        return {
          top: Math.round(btn.top),
          left: Math.round(btn.right + 8),
          height: Math.round(root.clientHeight - btn.top - 12),
        };
      if (btn)
        return {
          top: Math.round(btn.top),
          right: Math.round(root.clientWidth - btn.left + 8),
          height: Math.round(root.clientHeight - btn.top - 12),
        };
      const L = listRef.current?.getBoundingClientRect(),
        I = listRef.current?.querySelector('.td-tpage__items')?.getBoundingClientRect();
      if (!L || !I) return null;
      const top = Math.round(I.top),
        bottom = Math.round(L.bottom - (L.right - I.right));
      return {
        top,
        right: Math.round(document.documentElement.clientWidth - L.right),
        height: bottom - top,
      };
    }, []);
  const shownRef = useRef<any>({ list: [], open: null }),
    filterKey = centralFilter ? JSON.stringify([S.applied, S.status, extras, fuelF]) : '';
  useEffect(() => {
    const { list, open } = shownRef.current;
    if (!centralFilter || !(S.count + extrasCount(extras) + fuelFilterCount(fuelF)) || !list.length || (open && list.includes(open))) return;
    C({
      asset: list[0].id,
      date: null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey]);
  if (i.isPending) return <Loading label={T('list.loading')} />;
  if (i.isError && !i.rows.length) return <QueryError error={i.error} onRetry={i.refetch} />;
  const k = i.rows,
    z = k.find((R?: any) => R.id === a.get('asset')) ?? k.find((R?: any) => R.position) ?? k[0],
    B = kind.noun.many.toLowerCase(),
    J = c.trim().toLowerCase(),
    G = kind.profile.order,
    $ = new Map<any, any>();
  k.forEach((R?: any) => $.set(R.status.id, ($.get(R.status.id) ?? 0) + 1));
  const Z = [
      {
        id: 'all',
        label: T('list.allStatuses', { n: formatNumber(k.length) }),
      },
      ...G.map((R?: any) => ({
        id: R,
        label: T('list.statusCount', { label: statusOf(R, kind.profile).label, n: formatNumber($.get(R) ?? 0) }),
      })),
    ],
    Q = (R?: any) => {
      return (
        !J ||
        `${R.name} ${kind.code?.(R) ?? ''} ${kind.driverOf ? subtitleOf(kind, R) : ''}`
          .toLowerCase()
          .includes(J)
      );
    },
    P = k.filter((R?: any) => {
      return (
        (centralFilter
          ? S.keeps(R) &&
            (!headerControls ||
              passesExtras(gridExtras?.byId.get(String(R.id)), extras, {
                at: R.position ? [R.position.lat, R.position.lng] : null,
                shapes: gridExtras?.shapes ?? NO_SHAPES,
              }))
          : (p === 'all' || R.status.id === p) &&
            matchesFilters(
              {
                ...positionAttrs(R.position, R.asset?.groupId),
                ...kind.filters?.attrs(R.id),
              },
              A,
            )) &&
        (!kind.fuelLevelOf || passesFuel(kind.fuelOf(R.id), fuelF)) &&
        (!tempOut || !kind.tempOut || kind.tempOut(R.id)) &&
        Q(R)
      );
    }),
    H = Object.values(A).filter(Boolean).length;
  if (!z)
    return (
      <WidgetCard
        widget={{
          id: 'track',
          icon: 'Navigation',
          title: TRACK_TABS.find((R?: any) => R.id === W).label,
        }}
      >
        <p className="td-unavailable">{T('list.noneToTrack')}</p>
      </WidgetCard>
    );
  shownRef.current = { list: P, open: z };
  // IT-0053: pill counts are the list's vehicles per status; the picked pill narrows the list.
  const pillCounts: any = { all: P.length },
    inPill = (R?: any) => !headerControls || pill === 'all' || PILL_OF[R.status.id] === pill;
  P.forEach((R?: any) => {
    const key = PILL_OF[R.status.id];
    if (key) pillCounts[key] = (pillCounts[key] ?? 0) + 1;
  });
  const xCount = (headerControls ? extrasCount(extras) : 0) + (kind.fuelLevelOf ? fuelFilterCount(fuelF) : 0),
    shown = P.filter(inPill),
    values = headerControls
      ? [...S.values, ...extrasValues(extras, gridExtras?.geofences ?? []), ...fuelFilterValues(fuelF)]
      : [...S.values, ...fuelFilterValues(fuelF)];
  const Y = centralFilter && S.count + xCount > 0,
    te = centralFilter && !P.includes(z) && Q(z) && inPill(z) ? z : null,
    j = kind.filters?.title ?? T('common.filters'),
    fe = centralFilter
      ? k.map((R?: any) => {
          return {
            id: R.id,
            name: R.name,
            code: kind.code?.(R),
            group: kind.filters?.group?.(R.id),
          };
        })
      : NO_MARKERS,
    Ee = centralFilter && (
      <>
        <span
          className="td-card__meta"
          title={T('list.demoTitleCard')}
        >
          {T('list.demoData')}
        </span>
        <span ref={E} className="td-tpage__cfbtn">
          <FilterButton
            count={S.count}
            open={S.open}
            onClick={() => S.setOpen((R?: any) => !R)}
            title={j}
          />
        </span>
        {S.open && !headerControls && (
          <VehicleFilterPanel
            id="td-tpage-cf"
            title={j}
            entity={kind.noun.one}
            fields={S.fields}
            statuses={S.statuses}
            markers={fe}
            applied={S.applied}
            status={S.status}
            sections={S.sections}
            anchor={E}
            section={() => {
              return E.current?.closest('.td-tpage__list');
            }}
            onApply={S.apply}
            onReset={S.reset}
            onClose={() => S.setOpen(false)}
          />
        )}
      </>
    );
  const filteredLine = Y && (
      <p
        className="td-tpage__filtered"
        title={T('list.filteredTitle', { values: values.join(', '), n: formatNumber(shown.length) })}
      >
        <span>{T('list.filtered')}</span>
        <b>{values.join(', ')}</b>
        <span>{T('list.shown', { n: formatNumber(shown.length) })}</span>
      </p>
    ),
    itemList = (
      <ul className="td-tpage__items">
        {(te ? [te, ...shown] : shown).map((R?: any) => (
          <li key={R.id}>
            <VehicleItem
              kind={kind}
              row={R}
              active={R.id === z.id}
              onSelect={() => {
                setCarry(null);
                C({
                  asset: R.id,
                  date: null,
                });
              }}
              renderMedia={renderMedia}
              now={s}
            />
          </li>
        ))}
        {!shown.length && (
          <li className="td-trk__none">{T('list.noneMatch')}</li>
        )}
      </ul>
    ),
    filterOn = S.open || S.count + xCount > 0,
    // IT-0055 (2 Dec 2026): Track History's ‹ › arrows step through the visible vehicle list,
    // keeping the open panel (Distance & Duration / Alerts) and the shown day.
    visible = te ? [te, ...shown] : shown,
    at = visible.findIndex((R?: any) => R.id === z.id),
    vehicleStep = {
      prev: at > 0 ? visible[at - 1] : null,
      next: at >= 0 ? (visible[at + 1] ?? null) : null,
      go: (dir?: any, keep?: any) => {
        const to = at >= 0 ? visible[at + dir] : null;
        if (!to) return;
        setCarry(keep?.panel ? { asset: to.id, panel: keep.panel } : null);
        C({ asset: to.id, date: keep?.date ?? null });
      },
    },
    carryPanel = carry && carry.asset === z.id ? carry.panel : null;
  return (
    <div className="td-tpage">
      {headerControls && (
        <TrackingHeader
          active={pill}
          counts={pillCounts}
          onPick={(key: any) => {
            setPill(key);
            const ul = listRef.current?.querySelector('.td-tpage__items');
            if (ul) ul.scrollTop = 0;
          }}
          tab={W}
          onTab={(R?: any) =>
            C({
              tab: R === 'live' ? null : R,
              date: null,
            })
          }
        />
      )}
      {headerControls ? (
        // IT-0053: no "Vehicles" heading; the list starts with its search field, the "Demo data"
        // tag inside it (§8) and the filter button beside it.
        <section ref={listRef} className="td-card td-tpage__list has-cfilter is-bare">
          <div className="td-card__body">
            <div className="td-tpage__searchrow">
              <label className="td-gv__search" title={T('list.searchVehicles')}>
                <Icon name="Search" size={15} />
                <input
                  id="td-tpage-q"
                  type="search"
                  value={c}
                  onChange={(ev?: any) => f(ev.target.value)}
                  placeholder={T('list.searchNoun')}
                  title={T('list.searchVehicles')}
                  aria-label={T('list.searchVehicles')}
                />
                <span
                  className="td-tpage__demo"
                  title={T('list.demoTitle')}
                >
                  {T('list.demoData')}
                </span>
              </label>
              <span ref={E} className="td-tpage__cfbtn">
                <button
                  type="button"
                  className={`td-tpage__fbtn ${filterOn ? 'is-on' : ''}`}
                  aria-label={j}
                  aria-pressed={S.open}
                  title={S.count + xCount ? T('common.filtersApplied', { title: j, n: S.count + xCount }) : j}
                  onClick={() => S.setOpen((R?: any) => !R)}
                >
                  <Icon name="Funnel" size={14} />
                  <FilterCount n={S.count + xCount} />
                </button>
              </span>
            </div>
            {kind.tempOut && (
              <div className="td-tpage__fuelrow" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {kind.tempOut && (
                  <TempOutChip
                    on={tempOut}
                    count={k.filter((R?: any) => kind.tempOut(R.id)).length}
                    onToggle={() => {
                      setTempOut((x?: any) => !x);
                      const ul = listRef.current?.querySelector('.td-tpage__items');
                      if (ul) ul.scrollTop = 0;
                    }}
                  />
                )}
              </div>
            )}
            {filteredLine}
            {itemList}
          </div>
          {S.open && (
            <VehicleFilterPanel
              id="td-tpage-cf"
              title={j}
              entity={kind.noun.one}
              fields={S.fields}
              statuses={S.statuses}
              markers={fe}
              applied={S.applied}
              status={S.status}
              sections={S.sections}
              anchor={E}
              section={() => listRef.current}
              place={placePanel}
              extras={{ applied: extras, geofences: gridExtras?.geofences ?? [] }}
              fuel={kind.fuelLevelOf ? fuelF : undefined}
              onApply={(fl?: any, st?: any, xv?: any, fv?: FuelFilter) => {
                setExtras(xv ?? NO_EXTRAS);
                setFuelF(fv ?? NO_FUEL_FILTER);
                S.apply(fl, st);
              }}
              onReset={() => {
                setExtras(NO_EXTRAS);
                setFuelF(NO_FUEL_FILTER);
                S.reset();
              }}
              onClose={() => S.setOpen(false)}
            />
          )}
        </section>
      ) : (
      <WidgetCard
        widget={{
          id: 'track-list',
          icon: kind.profile.icons.many,
          title: kind.noun.many,
          meta: centralFilter
            ? Y
              ? `${formatNumber(P.length)} / ${formatNumber(k.length)}`
              : formatNumber(k.length)
            : `${k.length}`,
        }}
        className={`td-tpage__list ${centralFilter ? 'has-cfilter' : ''}`}
        actions={Ee || undefined}
      >
        <SearchBox id="td-tpage-q" value={c} onChange={f} placeholder={T('list.searchNoun')} />
        {centralFilter ? (
          filteredLine
        ) : (
          <>
            <StatusSelect id="td-tpage-status" label={T('list.statusLabel')} value={p} onChange={h} options={Z} />
            <button
              type="button"
              className={`td-link gp-lfilters__toggle ${hasFilters(A) ? 'is-active' : ''}`}
              aria-expanded={y}
              onClick={() => g((R?: any) => !R)}
            >
              <Icon name="SlidersHorizontal" size={13} />
              {y ? T('list.hideFilters') : T('list.moreFilters')}
              {H ? ` (${H})` : ''}
            </button>
            {y && <ListFilters id="td-tpage-f" stacked={true} fields={x} values={A} onChange={v} />}
          </>
        )}
        {itemList}
      </WidgetCard>
      )}
      {mapHeader ? (
        <section className="td-card td-tpage__main is-split">
          <div className="td-tpage__body">
            <TrackBody
              kind={kind}
              row={z}
              tab={W}
              date={O}
              panel={carryPanel}
              step={vehicleStep}
              head={{
                media: rowMedia(kind, z, 30, renderMedia),
                title: z.name /* P-0079: the plate */,
                tone: z.status.tone,
                status: z.status.label,
                type: kind.typeOf?.(z.id),
                tab: W,
                tabs: TRACK_TABS,
                // IT-0053: no vehicle bar or figures strip over the map (switch is in the header)
                bare: headerControls,
                onTab: (R?: any) =>
                  C({
                    tab: R === 'live' ? null : R,
                    date: null,
                  }),
              }}
            />
          </div>
        </section>
      ) : (
        <section className="td-card td-tpage__main">
          <TrackerHead
            kind={kind}
            row={z}
            tab={W}
            onTab={(R?: any) =>
              C({
                tab: R === 'live' ? null : R,
                date: null,
              })
            }
            renderMedia={renderMedia}
          />
          <div className="td-tpage__body">
            <TrackBody kind={kind} row={z} tab={W} date={O} panel={carryPanel} step={vehicleStep} />
          </div>
        </section>
      )}
    </div>
  );
}
