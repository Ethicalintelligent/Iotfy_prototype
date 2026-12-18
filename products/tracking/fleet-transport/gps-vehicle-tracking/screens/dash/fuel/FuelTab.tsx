// IT-0089. Dashboard › Fuel tab, from the approved "EIT Fuel monitoring — Full Prototype" design
// ("Dashboard Fuel Tab"), rebuilt in React with the design's markup and class names (root CLAUDE.md
// §3a). Vehicles and their fuel setup come from Neon; readings, events and positions are demo
// activity (shared/fuel.ts), labelled. Event statuses are kept in this browser.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePortalRoot } from '../../smart-track/kit';
import { FuelPriceDialog } from '../../shared/FuelPriceDialog';
import { FUEL_TYPE, rateRange } from '../../shared/fuel';
import type { FuelData } from './data';
import { STATUS_KEY, loadSaved, makeModel } from './model';
import { OpenVeh } from './parts';
import { F0, computeView, type Ctx, type State, type View } from './view';
import '../fuel.css';
import './fuel.rtl.css';
import { ft } from './locales';

const FONT = "'Instrument Sans','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";
const S0: State = {
  f: { ...F0 },
  cp: 'y',
  op: '7', // Fuel vs Odometer starts on Last 7 Days (11 Dec 2026, the developer's request)
  rp: 'd1',
  thp: 'y',
  drp: 'y',
  idp: 'y',
  tthp: 'y',
  ttcp: 'y',
  tdrp: 'y',
  tidp: 'y',
  pfp: 'y',
  tcp: 'y',
  tfp: 'y',
  ttfp: 'y',
  xd: 0,
  xs: 1,
  pp: 'y',
  cby: 'veh',
  perf: 'worst',
  act: 'all',
  kft: '',
  lft: '',
  lp: 'y',
  lvm: 'map',
  cft: '',
  vft: '',
  xft: '',
  cm: 'l',
  lvl: 'all',
  h24d: 'y',
  dv: null,
  dtab: 'fill',
  full: null,
};
/** Grid View opens this vehicle when it supports it (set by "Open in Grid View"). */
export const GRID_OPEN_KEY = 'iotify-grid-open-vehicle';

export type PriceFor = { plate: string | null } | null;

/** "SAR 1.66 – 1.69 / L" / "Not set" (shared rateRange) in the language shown. */
const priceText = (s: string) =>
  s === 'Not set' ? ft('notSet') : s.replace(/ \/ L$/, ' / ' + ft('unit.l'));

/** The Avg fuel price chip at the right of the Overview / Fuel tab row. */
export function FuelTabRight({ data, onEdit }: { data: FuelData; onEdit: () => void }) {
  return (
    <span
      data-dft="1"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        height: 30,
        padding: '0 4px 0 10px',
        borderRadius: 8,
        background: 'var(--dft-chip-bg, #fff)',
        boxShadow: 'inset 0 0 0 1px var(--dft-chip-line, #E3E7EC)',
        fontSize: 10.5,
        fontWeight: 600,
        color: 'var(--dft-chip-fg, #4B5563)',
        whiteSpace: 'nowrap',
        fontFamily: FONT,
      }}
    >
      {ft('price.avg')}{' '}
      <b style={{ color: 'var(--dft-chip-ink, #0B1B2B)' }}>{priceText(rateRange(data.rates))}</b>
      <button
        type="button"
        onClick={onEdit}
        style={{
          height: 24,
          padding: '0 9px',
          border: 'none',
          borderRadius: 6,
          background: 'var(--dft-edit-bg, #E6F5EF)',
          color: 'var(--dft-edit-fg, #0B7A55)',
          fontFamily: 'inherit',
          fontSize: 10.5,
          fontWeight: 700,
          cursor: 'pointer',
        }}
        title={ft('price.tip')}
      >
        {ft('edit')}
      </button>
    </span>
  );
}

export const FuelTab = memo(function FuelTab({
  data,
  price,
  setPrice,
  onNavigate,
}: {
  data: FuelData;
  price: PriceFor;
  setPrice: (p: PriceFor) => void;
  onNavigate?: (key: string) => void;
}) {
  const [s, setS] = useState<State>(S0);
  const [saved, setSaved] = useState(loadSaved);
  const portal = usePortalRoot();
  const set = useCallback((p: Partial<State>) => setS((o) => ({ ...o, ...p })), []);
  const model = useMemo(() => makeModel(), [data.fuel]); // eslint-disable-line react-hooks/exhaustive-deps

  const ctx: Ctx = useMemo(
    () => ({
      s,
      set,
      saved,
      model,
      fleet: data.fleet,
      fuel: data.fuel,
      costOf: data.costOf,
      positions: data.positions,
      fuelLimits: data.fuelLimits,
      open: (plate) => set({ dv: plate, dtab: 'fill' }),
      onFull: (k) =>
        setS((o) => ({ ...o, full: k, pp: k === 'cons' ? o.cp : k === 'odo' ? o.op : 'y' })),
      onRates: (plate) => setPrice({ plate: plate ?? null }),
      onDetailed: (plate) => {
        set({ dv: null });
        const v = data.fleet.find((x) => x.plate === plate);
        try {
          if (v) sessionStorage.setItem(GRID_OPEN_KEY, v.id);
        } catch {
          /* storage blocked: Grid View opens without the vehicle */
        }
        onNavigate?.('grid');
      },
      onStatus: (id, v) =>
        setSaved((o) => {
          const next = { ...o, [id]: v };
          try {
            localStorage.setItem(STATUS_KEY, JSON.stringify(next));
          } catch {
            /* keep it for this page only */
          }
          return next;
        }),
    }),
    [s, saved, model, data, set, setPrice, onNavigate],
  );

  // Every widget on the tab starts on Yesterday except Fuel vs Odometer, which starts on Last 7 Days (11 Dec 2026, the developer's request; Fuel Consumption & Refuelling (h24d) back on Yesterday since 15 Dec 2026). The tab shows yesterday. Fuel Filled vs Consumed (cp), the open pop-up (pp) and the loss card
  // (lp) and Fuel vs Odometer (op) each have their own period; vehicle details opened from a pop-up follow that pop-up.
  const views = useMemo(() => {
    const base = computeView('y', ctx);
    const card = s.cp === 'y' ? base : computeView(s.cp, ctx);
    const pop = s.pp === 'y' ? base : s.pp === s.cp ? card : computeView(s.pp, ctx);
    const loss =
      s.lp === 'y' ? base : s.lp === s.cp ? card : s.lp === s.pp ? pop : computeView(s.lp, ctx);
    // Fuel vs Odometer (design 9 Dec) has its own period too (op).
    const odo =
      s.op === 'y'
        ? base
        : s.op === s.cp
          ? card
          : s.op === s.lp
            ? loss
            : s.op === s.pp
              ? pop
              : computeView(s.op, ctx);
    // Fuel Theft, Fuel Drain, Idle Fuel and their Top 10 cards: each its own period (10 Dec 2026).
    const seen = new Map<string, View>([
      ['y', base],
      [s.cp, card],
      [s.pp, pop],
      [s.lp, loss],
      [s.op, odo],
    ]);
    const viewOf = (r = 'y') => {
      let v = seen.get(r);
      if (!v) seen.set(r, (v = computeView(r, ctx)));
      return v;
    };
    const six = {
      theft: viewOf(s.thp),
      drain: viewOf(s.drp),
      idle: viewOf(s.idp),
      tTheft: viewOf(s.tthp),
      tDrain: viewOf(s.tdrp),
      tIdle: viewOf(s.tidp),
      tCons: viewOf(s.ttcp),
      // Vehicle Fuel Performance and Top Fuel Consumption: own periods (11 Dec 2026).
      perf: viewOf(s.pfp),
      top: viewOf(s.tcp),
      // Overall Fuel Filled and Top 10 Fuel Filled Vehicles: own periods (16 Dec 2026).
      fill: viewOf(s.tfp),
      tFill: viewOf(s.ttfp),
    };
    return { base, card, pop, loss, odo, six };
  }, [ctx, s.cp, s.pp, s.lp, s.op, s.thp, s.drp, s.idp, s.tthp, s.tdrp, s.tidp, s.ttcp, s.pfp, s.tcp, s.tfp, s.ttfp]);

  // Esc closes the vehicle details first, then the View all pop-up (the price pop-up handles its own).
  const sRef = useRef(s);
  sRef.current = s;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.getElementById('eit-fuel-rates-pop')) return;
      if (sRef.current.dv) set({ dv: null });
      else if (sRef.current.full) set({ full: null });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [set]);

  // Focus: the pop-up's close button when it opens, its View all button when it closes.
  const lastFull = useRef<string | null>(null);
  useEffect(() => {
    const was = lastFull.current;
    lastFull.current = s.full;
    if (s.full === was) return;
    const el = s.full
      ? document.querySelector<HTMLElement>('[data-dft] .vpx')
      : document.querySelector<HTMLElement>(`[data-dft] [data-dfa="full"][data-v="${was}"]`);
    el?.focus({ preventScroll: true });
  }, [s.full]);

  const { base, pop, loss, odo, six } = views;
  const overlay = (
    <>
      {pop.fullPanel}
      {(s.full ? pop : base).drill}
    </>
  );
  const priceVehicles = useMemo(
    () =>
      data.inputs.map((i) => {
        const f = data.fuel.get(i.id);
        return {
          id: i.id,
          plate: i.plate,
          fuelType: f?.yesterday.fuelType || FUEL_TYPE,
          ownRate: i.ownRate,
        };
      }),
    [data],
  );
  return (
    <OpenVeh.Provider value={ctx.open}>
      <div
        data-dft="1"
        data-screen-label="Dashboard Fuel Tab"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          padding: '0 0 4px',
          fontFamily: FONT,
          color: 'var(--stx-fg-0b1b2b, #0B1B2B)',
        }}
      >
        {base.kpis}
        {/* Layout of the design of 10 Dec 2026 */}
        <div className="g64 g442">
          {base.vLive}
          {loss.vLoss}
          {base.vAlerts}
        </div>
        {/* Added on request (10 Dec 2026, not in the design; second row, under Fuel Alerts): Fuel Alert Summary | Vehicles by Fuel Level */}
        <div className="g64 g55">
          {base.vAlertSum}
          {base.vBands}
        </div>
        {/* 11 Dec 2026 (the developer's approved design): Fuel Consumption & Refuelling replaces
            Fuel Consumption · Last 24 Hours | Fuel Filled vs Consumed. The developer's layout (11 Dec):
            Fuel Consumption & Refuelling | Fuel vs Odometer (50 / 50), then Fuel Cost by Day on the
            left half with the right half left empty. */}
        <div className="g64 g55">
          {base.vH24}
          {odo.vOdo}
        </div>
        {/* 14 Dec 2026, the developer's requests: Vehicle Fuel Performance moved beside Fuel Cost by
            Day (the empty half); Top Fuel Consumption | the new Top 10 Fuel Consumption Vehicles;
            then each loss card beside its own Top 10: Fuel Theft | Top 10 Theft, Fuel Drain | Top 10
            Drain, Idle Fuel | Top 10 Idle. */}
        <div className="g64 g55">
          {base.vCost}
          {six.perf.vPerf}
        </div>
        <div className="g64 g55">
          {six.top.vBreak}
          {six.tCons.vTopCons}
        </div>
        {/* 16 Dec 2026, the developer's request: Overall Fuel Filled | Top 10 Fuel Filled Vehicles, under the consumption row */}
        <div className="g64 g55">
          {six.fill.vFill}
          {six.tFill.vTopFill}
        </div>
        <div className="g64 g55">
          {six.theft.vTheft}
          {six.tTheft.vTopTheft}
        </div>
        <div className="g64 g55">
          {six.drain.vDrain}
          {six.tDrain.vTopDrain}
        </div>
        <div className="g64 g55">
          {six.idle.vIdle}
          {six.tIdle.vTopIdle}
        </div>
      </div>
      {portal &&
        (s.full || s.dv) &&
        createPortal(
          <div data-dft="1" style={{ fontFamily: FONT, color: 'var(--stx-fg-0b1b2b, #0B1B2B)' }}>
            {overlay}
          </div>,
          portal,
        )}
      {price && (
        <FuelPriceDialog
          vehicles={priceVehicles}
          plate={price.plate}
          onClose={() => setPrice(null)}
          onSaveOwn={data.saveOwnRate}
        />
      )}
    </OpenVeh.Provider>
  );
});
