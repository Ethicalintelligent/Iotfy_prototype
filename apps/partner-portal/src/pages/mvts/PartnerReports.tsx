// Partner Portal › Reports in the company login's Reports look (developer's request, 15 Dec 2026):
// GPS Vehicle Tracking's own report page parts (`loadReportsKit`: page frame, "Select report"
// picker in the header row, report grid with search, Freeze, Columns, Export CSV and Print), filled
// with the partner's eight reports over its own customers (`repData` in PartnerAdmin.tsx, demo data).
import { Suspense, lazy, useMemo, useState, type ComponentType } from 'react';
import { HeaderSlot } from '@iotify/app-kit';
import { loadReportsKit, type ReportsKit } from '@iotify-products/gps-vehicle-tracking';
import { REP, repData } from './PartnerAdmin';
import { CtxPick } from './CtxPick';
import { useMvts } from './data/store';

type Kit = ReportsKit;
type KitRow = Parameters<Kit['ManageGrid']>[0]['rows'][number];
type KitColumn = Parameters<Kit['ManageGrid']>[0]['columns'][number];
type KitLayout = NonNullable<Parameters<Kit['ManageGrid']>[0]['layout']>;
type KitReport = Parameters<Kit['ReportPicker']>[0]['reports'][number];

function makePage(kit: Kit): ComponentType {
  const { ManageGrid, ReportPicker, Icon } = kit;
  const reports: KitReport[] = REP.map(([id, label, group, icon, subtitle]) => ({
    id,
    code: id,
    label,
    group,
    icon,
    subtitle,
    noDates: true,
    columns: () => [],
  }));
  return function PartnerReportsPage() {
    const s = useMvts();
    const [id, setId] = useState(REP[0]![0]);
    const [layouts, setLayouts] = useState<Record<string, KitLayout>>({});
    const report = reports.find((r) => r.id === id) ?? reports[0]!;
    const [head, data] = repData(s, report.id);
    const columns: KitColumn[] = useMemo(
      () =>
        head.map((label, i) => ({
          key: 'c' + i,
          label,
          width: Math.max(130, Math.min(320, label.length * 9 + 60)),
          strong: i === 0,
          value: (r: KitRow) => String(r['c' + i] ?? ''),
          sortValue: (r: KitRow) => {
            const v = r['c' + i];
            return typeof v === 'number' ? v : String(v ?? '');
          },
        })),
      [head],
    );
    const rows: KitRow[] = useMemo(
      () =>
        data.map((r, n) => {
          const row: KitRow = { __k: String(n) };
          r.forEach((v, i) => (row['c' + i] = v));
          return row;
        }),
      [data],
    );
    return (
      <div className="gp-rpt">
        <ManageGrid
          key={report.id}
          picker={<ReportPicker reports={reports} value={report.id} onChange={setId} />}
          title={
            <>
              <div className="gp-rpt__title">
                <Icon name={report.icon} size={16} />
                <h2>{report.label}</h2>
              </div>
              <span className="gp-rpt__demo">Demo data</span>
            </>
          }
          rows={rows}
          columns={columns}
          plural={report.label.toLowerCase() + ' rows'}
          searchPlaceholder="Search report"
          loading={false}
          error={null}
          onRetry={() => {}}
          emptyText="No data for your customers"
          layout={layouts[report.id]}
          onLayout={(l) => setLayouts((all) => ({ ...all, [report.id]: l }))}
        />
      </div>
    );
  };
}

const Page = lazy(() =>
  loadReportsKit().then((kit) => {
    const Inner = makePage(kit);
    const { SmartTrackPage, FitHeight } = kit;
    return {
      default: function Framed() {
        return (
          <SmartTrackPage scope="st-reports">
            <FitHeight>
              <Inner />
            </FitHeight>
          </SmartTrackPage>
        );
      },
    };
  }),
);

export default function PartnerReports() {
  return (
    <>
      {/* the header company picker, as on the other MVTS pages (MvtsRoot `top`) */}
      <HeaderSlot side="right">
        <div data-mvts28="" className="mvts-top gvt">
          <CtxPick />
        </div>
      </HeaderSlot>
      <Suspense fallback={<div className="hint">Loading…</div>}>
        <Page />
      </Suspense>
    </>
  );
}
