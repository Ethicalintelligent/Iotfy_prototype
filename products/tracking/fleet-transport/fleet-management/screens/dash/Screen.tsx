// Fleet Management Dashboard, built in React from the approved design "Fleet Overview Dashboard –
// Mockup" (page "Fleet Dashboard – matches VTS prototype"; root CLAUDE.md §3a). Same cards, texts,
// period pickers, carousels, tables and side panel. The design's own sidebar, top bar, bell and
// profile are left out: the IoTIFY shell replaces them (§3a).
// Real data (Neon, through @iotify/data): the company's vehicles (plates, make/model, type,
// picture, status, driver) and drivers. Costs, documents, service, incidents, EMIs and alerts have
// no tables yet: the design's figures, labelled "Demo data" (§8).
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ScreenContext } from '@iotify/app-kit';
import { useFleetAssets } from '@iotify/app-kit';
import { useOperators, useVehicleDetails } from '@iotify/data';
import { Loading } from '@iotify/ui';
import {
  AlertSummaryCard,
  AlertsStrip,
  BarSummaryCard,
  MonitorCard,
  StatusSummary,
} from './cards-top';
import {
  MaintenanceDistributionCard,
  RankingTableCard,
  RenewalDueCard,
  TopVehiclesCard,
  VehiclesPanel,
  type RankRow,
  type TopVehicle,
} from './cards-bottom';
import {
  ATTENTION,
  DRIVERS,
  FLEET,
  SUMMARY_SAMPLE,
  buildAlerts,
  findAlert,
  fmtDate,
  type SummaryCounts,
} from './data';
import { DRIVER_PHOTO, VEH_IMG, imageFor } from './images';
import { FONT, INK } from './parts';
import './dash.css';
import './dark-auto.css';

const DEMO = ' · Demo data';

interface Veh {
  id: string;
  plate: string;
  model: string;
  type: string;
  img: string;
  group: string | null;
  status: string;
  operatorId: string | null;
  ownership: string | null;
}

/** The company's vehicles with their details (a fleet role sees only its group). */
function useVehicles(companyId: string, assetGroup: string | null) {
  const assets = useFleetAssets(companyId);
  const ids = useMemo(() => (assets.data ?? []).map((a) => a.id), [assets.data]);
  const details = useVehicleDetails({ asset_id: ids.map(Number) }, { enabled: ids.length > 0 });
  const operators = useOperators({ company_id: Number(companyId) });
  const vehicles = useMemo<Veh[]>(() => {
    const detail = new Map((details.data ?? []).map((d) => [String(d.asset_id), d] as const));
    return (assets.data ?? [])
      .filter((a) => !detail.size || detail.has(a.id))
      .filter((a) => !assetGroup || a.asset_group === assetGroup)
      .map((a) => {
        const d = detail.get(a.id);
        const kind = d?.category || d?.vehicle_type || 'Vehicle';
        return {
          id: a.id,
          plate: a.plate_serial || a.name,
          model: [d?.make, d?.model].filter(Boolean).join(' ') || a.name,
          type: kind,
          img: imageFor(`${d?.category ?? ''} ${d?.vehicle_type ?? ''} ${a.name}`),
          group: a.asset_group,
          status: a.status,
          operatorId: d?.operator_id == null ? null : String(d.operator_id),
          ownership: d?.ownership ?? null,
        };
      })
      .sort((x, y) => x.plate.localeCompare(y.plate, undefined, { numeric: true }));
  }, [assets.data, details.data, assetGroup]);
  return {
    vehicles,
    operators: operators.data ?? [],
    loading: assets.isLoading || (ids.length > 0 && details.isLoading) || operators.isLoading,
    error: assets.error ?? details.error ?? operators.error ?? null,
  };
}

/** Cancels the shell's content padding so the page fills the area beside the sidebar, as in VTS. */
function PageFrame({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [pad, setPad] = useState({ l: 0, r: 0, t: 0, b: 0 });
  useLayoutEffect(() => {
    const parent = box.current?.parentElement;
    if (!parent) return;
    const s = getComputedStyle(parent);
    setPad({
      l: parseFloat(s.paddingLeft) || 0,
      r: parseFloat(s.paddingRight) || 0,
      t: parseFloat(s.paddingTop) || 0,
      b: parseFloat(s.paddingBottom) || 0,
    });
  }, []);
  return (
    <div
      ref={box}
      className="fm-dash"
      style={{
        margin: `${-pad.t}px ${-pad.r}px ${-pad.b}px ${-pad.l}px`,
        minHeight: `calc(100% + ${pad.t + pad.b}px)`,
        background: 'var(--fm-page, #F9F9FB)',
        fontFamily: FONT,
        color: INK,
        overflowX: 'clip',
      }}
    >
      {children}
    </div>
  );
}

export default function FleetDashboard({ companyId, assetGroup, onNavigate }: ScreenContext) {
  const { vehicles, operators, loading, error } = useVehicles(companyId, assetGroup);
  const today = useMemo(() => new Date(), []);
  const [sel, setSel] = useState<number | null>(null);

  const counts = useMemo<SummaryCounts>(() => {
    if (!vehicles.length) return SUMMARY_SAMPLE;
    const active = vehicles.filter((v) => v.status === 'Active');
    const assigned = vehicles.filter((v) => v.operatorId).length;
    const owned = (...kinds: string[]) =>
      vehicles.filter((v) => v.ownership && kinds.includes(v.ownership)).length;
    return {
      all: vehicles.length,
      active: active.length,
      available: active.filter((v) => !v.operatorId).length,
      assigned,
      unassigned: vehicles.length - assigned,
      maintenance: vehicles.filter((v) => v.status === 'Maintenance').length,
      oos: 0,
      inactive: vehicles.filter((v) => v.status === 'Inactive').length,
      rental: owned('Rented', 'Hired', 'Contractor', 'Leased'),
      // Own / Rent / Lease from the vehicle's Ownership (Hired and Contractor count as Rent).
      own: owned('Owned'),
      rent: owned('Rented', 'Hired', 'Contractor'),
      lease: owned('Leased'),
    };
  }, [vehicles]);

  // Top 10: the company's vehicles with the design's demo figures (in the design's order).
  const top = useMemo<TopVehicle[]>(() => {
    if (!vehicles.length) return FLEET.map((v) => ({ ...v, img: VEH_IMG[v.img] }));
    return vehicles.map((v, i) => {
      const f = FLEET[i % FLEET.length]!;
      const k = i < FLEET.length ? 1 : 0.8;
      return {
        plate: v.plate,
        model: v.model,
        type: v.type,
        img: v.img,
        cost: Math.round(f.cost * k * 100) / 100,
        svc: Math.round(f.svc * k),
        inc: Math.round(f.inc * k),
      };
    });
  }, [vehicles]);

  const attention = useMemo<RankRow[]>(() => {
    if (!vehicles.length)
      return ATTENTION.map((r) => ({ ...r, photo: VEH_IMG[r.photo as keyof typeof VEH_IMG] }));
    return vehicles.slice(0, ATTENTION.length).map((v, i) => {
      const r = ATTENTION[i]!;
      return {
        ...r,
        name: v.model,
        vid: v.plate,
        model: v.group ? `${v.type} · ${v.group}` : v.type,
        photo: v.img,
      };
    });
  }, [vehicles]);

  const drivers = useMemo<RankRow[]>(() => {
    if (!operators.length) return DRIVERS.map((r) => ({ ...r, photo: DRIVER_PHOTO }));
    return operators.slice(0, DRIVERS.length).map((o, i) => {
      const r = DRIVERS[i]!;
      const v = vehicles.find((x) => x.operatorId === String(o.id));
      return {
        ...r,
        name: o.name,
        vid: o.tag_id || r.vid,
        model: v ? `${v.plate} · ${v.model}` : 'No vehicle assigned',
        photo: DRIVER_PHOTO,
      };
    });
  }, [operators, vehicles]);

  const alerts = useMemo(
    () =>
      buildAlerts(
        vehicles.map((v) => v.plate),
        today,
      ),
    [vehicles, today],
  );
  const pick = useCallback(
    (label: string) => {
      const f = findAlert(alerts, label);
      if (f) setSel(f.idx);
    },
    [alerts],
  );
  const close = useCallback(() => setSel(null), []);

  if (loading) return <Loading>Loading the dashboard…</Loading>;
  if (error)
    return (
      <p role="alert" style={{ color: 'var(--stx-fg-c3161a, #C3161A)', fontFamily: FONT }}>
        {error.message}
      </p>
    );

  const row = (children: ReactNode, pad = '8px 10px 0') => (
    <div
      style={{
        padding: pad,
        display: 'grid',
        gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
        gap: 8,
      }}
    >
      {children}
    </div>
  );

  return (
    <PageFrame>
      <div style={{ position: 'relative', zIndex: 1 }}>
        <AlertsStrip onPick={pick} />
      </div>
      <div style={{ padding: '8px 10px 0' }}>
        <StatusSummary counts={counts} dateLabel={`Today, ${fmtDate(today)}`} />
      </div>
      {row(
        <>
          <BarSummaryCard kind="monthly" height="318px" demo={DEMO} />
          <MonitorCard kind="documents" height="318px" onPick={pick} demo={DEMO} />
        </>,
      )}
      {row(
        <>
          <AlertSummaryCard height="428px" onPick={pick} demo={DEMO} />
          <MonitorCard kind="maintenance" height="428px" onPick={pick} demo={DEMO} />
        </>,
      )}
      {row(
        <>
          <BarSummaryCard kind="category" height="400px" demo={DEMO} />
          <BarSummaryCard kind="incidents" height="400px" demo={DEMO} />
        </>,
      )}
      {row(
        <>
          <MaintenanceDistributionCard demo={DEMO} />
          <RenewalDueCard onPick={pick} demo={DEMO} />
        </>,
      )}
      {row(
        <>
          <TopVehiclesCard kind="cost" fleet={top} demo={DEMO} />
          <TopVehiclesCard kind="service" fleet={top} demo={DEMO} />
          <TopVehiclesCard kind="incident" fleet={top} demo={DEMO} />
          <RankingTableCard kind="vehicles" rows={attention} height="380px" demo={DEMO} />
        </>,
      )}
      {row(
        <div style={{ gridColumn: '1 / -1', minWidth: 0 }}>
          <RankingTableCard kind="drivers" rows={drivers} height="360px" demo={DEMO} />
        </div>,
        '8px 10px 14px',
      )}
      {sel !== null && alerts[sel] && (
        <VehiclesPanel
          alert={alerts[sel]!}
          onClose={close}
          onViewAll={() => {
            close();
            onNavigate?.('alerts');
          }}
        />
      )}
    </PageFrame>
  );
}
