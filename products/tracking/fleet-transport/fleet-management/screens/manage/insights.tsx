// Fleet Management's Alerts & Notifications and Reports & Analytics screens, in the Vehicle
// Tracking Manage look (same page frame, picker, grid with search / columns / export / filters).
// Figures come from the Manage records in Neon (source.ts); nothing here is demo data.
import { useMemo, useState, type ComponentType } from 'react';
import type { ScreenContext } from '@iotify/app-kit';
import {
  loadManageKit,
  type ColumnDef,
  type GridColumn,
  type GridLayout,
  type ManageKit,
  type Row,
} from '../../../gps-vehicle-tracking';
import { buildAlerts } from './alerts';
import { TONES, showDate, todayIso } from './format';
import { ALERT_COLUMNS, PERIODS, REPORTS, alertTiles, periodRange, type Tile } from './reports';
import { useFleetRecords } from './source';
import './insights.css';

function parts(kit: ManageKit) {
  const { Icon, Pill } = kit;
  const toColumn = (c: ColumnDef): GridColumn<Row> => {
    const value = (r: Row) => (r[c.key] == null ? '' : String(r[c.key]));
    return {
      key: c.key,
      label: c.label,
      width: c.width,
      strong: c.strong,
      prefixFilter: c.kind === 'status',
      value: (r) => (c.kind === 'date' ? showDate(value(r)) : value(r)),
      sortValue: (r) => (c.kind === 'date' ? value(r) : value(r).replace(/,/g, '')),
      render:
        c.kind === 'status'
          ? (r) => {
              const v = value(r);
              return v ? (
                <Pill tone={TONES[v] ?? 'gray'}>{v}</Pill>
              ) : (
                <span className="td-mg__text">—</span>
              );
            }
          : c.image
            ? (r) => {
                const v = value(r);
                const src = r[c.image!] as string | undefined;
                return v ? (
                  <span className="td-entity">
                    {src && (
                      <img
                        className="td-img td-tl__img"
                        src={src}
                        alt=""
                        width={34}
                        height={22}
                        decoding="async"
                      />
                    )}
                    <span>{v}</span>
                  </span>
                ) : (
                  <span className="td-mg__text">—</span>
                );
              }
            : undefined,
    };
  };
  function Tiles({ tiles }: { tiles: Tile[] }) {
    return (
      <div className="fm-tiles">
        {tiles.map((t) => (
          <div key={t.label} className={`fm-tile fm-tile--${t.tone}`}>
            <span className="fm-tile__icon">
              <Icon name={t.icon} size={18} />
            </span>
            <span className="fm-tile__text">
              <span className="fm-tile__label">{t.label}</span>
              <span className="fm-tile__value">{t.value}</span>
            </span>
          </div>
        ))}
      </div>
    );
  }
  return { toColumn, Tiles };
}

function makeAlerts(kit: ManageKit): ComponentType<ScreenContext> {
  const { DataGrid, EMPTY_LAYOUT, SmartTrackPage, ModulePicker } = kit;
  const { toColumn, Tiles } = parts(kit);
  const CATEGORIES = [
    { id: 'all', label: 'All Alerts', icon: 'Bell' },
    { id: 'Documents', label: 'Documents', icon: 'FileText' },
    { id: 'Insurance', label: 'Insurance', icon: 'ShieldCheck' },
    { id: 'Planning', label: 'Service Planning', icon: 'CalendarCheck' },
    { id: 'Incidents', label: 'Incidents', icon: 'TriangleAlert' },
    { id: 'Maintenance', label: 'Maintenance', icon: 'Wrench' },
    { id: 'Drivers', label: 'Drivers', icon: 'IdCard' },
    { id: 'Tyres', label: 'Tyres', icon: 'CircleDot' },
    { id: 'Expenses', label: 'Expense Limits', icon: 'IndianRupee' },
  ];
  const columns = ALERT_COLUMNS.map(toColumn);
  return function FleetAlertsScreen({ companyId }: ScreenContext) {
    const rec = useFleetRecords(companyId);
    const [cat, setCat] = useState('all');
    const [layout, setLayout] = useState<GridLayout>(EMPTY_LAYOUT);
    const all = useMemo(() => buildAlerts(rec, todayIso()) as unknown as Row[], [rec]);
    const rows = cat === 'all' ? all : all.filter((r) => r.category === cat);
    return (
      <SmartTrackPage scope="st-manage">
        <div className="fm-page">
          <Tiles tiles={alertTiles(rows)} />
          <DataGrid
            picker={
              <ModulePicker label="Alerts" modules={CATEGORIES} value={cat} onChange={setCat} />
            }
            rows={rows}
            rowKey={(r) => r.id}
            rowLabel={(r) => String(r.type)}
            columns={columns}
            plural="Alerts"
            searchPlaceholder="Search alerts..."
            loading={rec.loading}
            error={rec.error}
            emptyText="No alerts: every document, policy and service is up to date."
            layout={layout}
            onLayout={setLayout}
          />
        </div>
      </SmartTrackPage>
    );
  };
}

function makeReports(kit: ManageKit): ComponentType<ScreenContext> {
  const { DataGrid, EMPTY_LAYOUT, SmartTrackPage, ModulePicker, Dropdown } = kit;
  const { toColumn, Tiles } = parts(kit);
  return function FleetReportsScreen({ companyId }: ScreenContext) {
    const rec = useFleetRecords(companyId);
    const [reportId, setReportId] = useState(REPORTS[0]!.id);
    const [period, setPeriod] = useState('6m');
    const [vehicle, setVehicle] = useState('all');
    const [layouts, setLayouts] = useState<Record<string, GridLayout>>({});
    const report = REPORTS.find((r) => r.id === reportId) ?? REPORTS[0]!;
    const today = todayIso();
    const result = useMemo(
      () => report.run(rec, { ...periodRange(period, today), vehicle, today }),
      [report, rec, period, vehicle, today],
    );
    const columns = useMemo(() => result.columns.map(toColumn), [result.columns]);
    const filters = (
      <div className="fm-filters">
        <Dropdown
          value={period}
          onChange={setPeriod}
          options={PERIODS}
          icon="CalendarDays"
          disabled={report.dated === false}
          title={report.dated === false ? 'This report shows what is valid today' : 'Period'}
          aria-label="Period"
        />
        <Dropdown
          value={vehicle}
          onChange={setVehicle}
          options={[
            { value: 'all', label: 'All Vehicles' },
            ...rec.vehicles.map((v) => ({ value: v.id, label: v.label })),
          ]}
          icon="Truck"
          searchable
          aria-label="Vehicle"
        />
      </div>
    );
    return (
      <SmartTrackPage scope="st-manage">
        <div className="fm-page">
          <Tiles tiles={result.tiles} />
          <DataGrid
            key={report.id}
            picker={
              <ModulePicker
                label="Report"
                modules={REPORTS.map((r) => ({
                  id: r.id,
                  label: `${r.group} · ${r.label}`,
                  icon: r.icon,
                }))}
                value={report.id}
                onChange={setReportId}
              />
            }
            actions={filters}
            rows={result.rows}
            rowKey={(r) => r.id}
            rowLabel={(r) => String(r.vehicle ?? r.id)}
            columns={columns}
            plural={report.label}
            searchPlaceholder="Search report..."
            loading={rec.loading}
            error={rec.error}
            emptyText="No records for this period and vehicle."
            layout={layouts[report.id] ?? EMPTY_LAYOUT}
            onLayout={(l) => setLayouts((all) => ({ ...all, [report.id]: l }))}
          />
        </div>
      </SmartTrackPage>
    );
  };
}

export const loadAlertsScreen = () => loadManageKit().then((kit) => ({ default: makeAlerts(kit) }));
export const loadReportsScreen = () =>
  loadManageKit().then((kit) => ({ default: makeReports(kit) }));
