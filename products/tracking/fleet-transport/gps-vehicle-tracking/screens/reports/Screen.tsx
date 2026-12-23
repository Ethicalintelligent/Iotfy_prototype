// IT-0036. Reports, rebuilt in React from the owner's page (Reports.html, removed in IT-0037 (git history), the
// reference): the same 24 reports, picker, filters drawer, grid (search, freeze, columns, group by
// drag, column menu, paging), Export CSV and Print. Vehicles, groups, operators, devices, SIMs
// and users come from Neon through @iotify/data; the report figures are the original page's
// demo generator run on those vehicles and users, labelled "Demo data" (root CLAUDE.md §8).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useActivityLog } from '@iotify/auth';
import { useReportData } from './reportData';
import type { ScreenContext } from '@iotify/app-kit';
import { Icon, SmartTrackPage, useScope } from '../smart-track/kit';
import { addDays, formats, startOfDay, todayIn } from './dates';
import {
  reportsFor,
  filledParams,
  initialParams,
  PRICE_LOG_CODE,
  reportLabel,
  titleCase,
  usesTime,
  type Report,
} from './definitions';
import { COMMON_LIMIT, runUserReport, runVehicleReport } from './demo';
import { FilterDrawer, quickRangesOf, type FilterValue } from './FilterDrawer';
import { ManageGrid } from './grid/ManageGrid';
import { fitLabels, type Layout, type Row } from './grid/model';
import { ReportPicker } from './ReportPicker';
import { useToast } from './ui';
import './icons';
import './reports.css';
import './reports.fix.css';
import '../shared/header-26.css';
import { FilterCount } from '../shared/FilterCount';
import '../shared/compact-spacing.css';
import { useT } from '@iotify/ui';
import { NS } from './locales';
import { useFuelMonitoring } from '../shared/fuelAccess';
import { useFuelPriceLog } from '../shared/fuelPriceLog';
import { useFuelRates } from '../shared/fuel';
import { priceLogRows, vehiclePriceRows } from './priceLog';
import { activityReportRows, reportViewText } from './activity';

// Shown texts (render time): the noun and the vehicle column's label.
const noun = (t: (k: string) => string) => ({ one: t('page.vehicle'), many: t('page.vehicles') });
const codeLabel = (t: (k: string) => string) => t('page.vehicleNo');
const MAX_DAYS = 31;

export default function ReportsScreen({ companyId, assetGroup }: ScreenContext) {
  return (
    <SmartTrackPage scope="st-reports">
      <FitHeight>
        <ReportsPage companyId={companyId} assetGroup={assetGroup} />
      </FitHeight>
    </SmartTrackPage>
  );
}

/**
 * The original's `vr-fit` fills the window below its top bar (100dvh minus the bar). Here it
 * fills the window below the IoTIFY header, so its height is measured: the space from its top to
 * the window's bottom, less the page's 8px bottom padding (as Manage and Alerts; 10px before 16 Dec 2026), in the page frame's (zoomed) pixels.
 */
/** File-name form of a report name: "Trip Report" → "trip-report". */
const slugName = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');

export function FitHeight({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const el = box.current;
      if (!el || !el.offsetWidth) return;
      const zoom = el.getBoundingClientRect().width / el.offsetWidth || 1;
      const space = (window.innerHeight - el.getBoundingClientRect().top) / zoom - 8;
      setHeight(Math.max(480, Math.floor(space)));
    };
    measure();
    // The page frame moves and zooms into place in its own layout pass: measure again then.
    const frame = requestAnimationFrame(measure);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    if (box.current?.parentElement) ro?.observe(box.current.parentElement);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(frame);
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  return (
    <div ref={box} className="vr-fit" style={height ? { height } : undefined}>
      {children}
    </div>
  );
}

function ReportsPage({ companyId, assetGroup }: { companyId: string; assetGroup: string | null }) {
  const scopeClass = useScope();
  const t = useT(NS);
  const NOUN = noun(t);
  const CODE_LABEL = codeLabel(t);
  const data = useReportData(companyId, assetGroup);
  // Fuel Reports only for companies with Fuel Monitoring (N005)
  const reports = reportsFor(useFuelMonitoring(companyId));
  const [reportId, setReportId] = useState(reports[0]!.id);
  const report: Report = (reports.find((r) => r.id === reportId) ?? reports[0])!;
  const company = report.scope === 'company';
  // Fuel Pricing Change Report: rows from the price change log kept in this browser (not demo).
  const priceLogReport = report.code === PRICE_LOG_CODE;
  // User Activity Report: recorded activity, not demo (bug sheet Report #3, 15 Dec 2026).
  const activityReport = report.code === 'USER_ACTIVITY';
  const priceLog = useFuelPriceLog();
  // Fuel prices: the fuel cost reports re-run when a price is saved.
  const fuelRates = useFuelRates();
  const label = reportLabel(report);
  const today = todayIn();
  const [quick, setQuick] = useState(report.startQuick ?? 'Yesterday');
  /** The period a report opens on (User Activity and Fuel Pricing Change Report: Today; others:
   *  Yesterday). */
  const startQuick = report.startQuick ?? 'Yesterday';
  /** The page's start for the date fields and time format. */
  const startPeriod = () => ({
    from: addDays(today, -6),
    to: today,
    day: addDays(today, -1),
    // 24-hour by default (14 Dec 2026, the developer's rule)
    h24: true,
  });
  const [period, setPeriod] = useState(startPeriod);
  // Each report opens with its own default filters (bug sheet Report #7, #17, 15 Dec 2026): picking
  // another report resets the period (to its own start), the picked vehicles, the report conditions
  // and the time format; nothing carries over from the report before (e.g. Last 30 days).
  const pickReport = (id: string) => {
    const next = reports.find((r) => r.id === id);
    if (!next || id === report.id) return;
    setQuick(next.startQuick ?? 'Yesterday');
    setPeriod(startPeriod());
    setAssets(null);
    setParamsById({});
    setReportId(id);
  };
  const [assets, setAssets] = useState<string[] | null>(null);
  const [paramsById, setParamsById] = useState<Record<string, Record<string, string>>>({});
  const params = paramsById[report.id] ?? initialParams(report.params);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [layouts, setLayouts] = useState<Record<string, Layout>>({});
  const [run, setRun] = useState(0);
  const toast = useToast();

  const quickDays = (): [string, string] => {
    switch (quick) {
      case 'Today':
        return [today, today];
      case 'Yesterday':
        return [addDays(today, -1), addDays(today, -1)];
      case 'Last 7 days':
        return [addDays(today, -6), today];
      case 'Last 30 days':
        return [addDays(today, -29), today];
      default:
        return [period.from, period.to];
    }
  };
  const [from, to] = report.noDates
    ? [today, today]
    : report.singleDay
      ? [period.day, period.day]
      : quickDays();
  const filled = useMemo(() => filledParams(params), [params]);
  const fmt = formats(CODE_LABEL, period.h24);
  const showing = from === to ? fmt.day(from) : `${fmt.day(from)} – ${fmt.day(to)}`;

  const columns = useMemo(
    () =>
      fitLabels(
        report.columns(formats(CODE_LABEL, period.h24)),
        document.querySelector(`.${scopeClass}`),
      ),
    [report, period.h24, scopeClass, CODE_LABEL],
  );
  // Utilization has no Time format choice (bug sheet Report #6).
  const timed = !report.noTimeFormat && usesTime(columns, report.params);

  const result = useMemo(() => {
    const start = startOfDay(from).getTime();
    const end = startOfDay(addDays(to, 1)).getTime();
    if (priceLogReport) {
      // Region prices (this browser's log) and vehicles' own prices (recorded activity), newest first.
      const rows = [
        ...priceLogRows(priceLog, start, end, filled),
        ...vehiclePriceRows(data.activity ?? [], data.users ?? [], start, end, filled),
      ].sort((a, b) => String(b.at).localeCompare(String(a.at)));
      return { rows, truncated: false };
    }
    if (activityReport) {
      if (!data.activity) return undefined;
      const all = activityReportRows(data.activity, companyId, start, end, filled);
      return { rows: all.slice(0, COMMON_LIMIT), truncated: all.length > COMMON_LIMIT };
    }
    if (company) {
      if (!data.users) return undefined;
      const all = runUserReport(report.code, companyId, data.users, start, end, filled);
      return { rows: all.slice(0, COMMON_LIMIT), truncated: all.length > COMMON_LIMIT };
    }
    if (!data.scope) return undefined;
    const picked = (assets ?? data.scope.assets.map((a) => a.id)).flatMap(
      (id) => data.vehicles.get(id) ?? [],
    );
    const all = data.scope.assets.flatMap((a) => data.vehicles.get(a.id) ?? []);
    return { rows: runVehicleReport(report.code, picked, start, end, filled, all), truncated: false };
    // `run` re-runs the report when the same filters are applied again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    company,
    report.code,
    from,
    to,
    filled,
    data.users,
    data.activity,
    activityReport,
    data.scope,
    data.vehicles,
    assets,
    companyId,
    run,
    priceLogReport,
    priceLog,
    fuelRates,
  ]);

  // Reports › User Activity Report: every report the user is shown (opening the page, picking a
  // report, Generate report) is logged with its name, period and vehicles (bug sheet Report #11).
  const logActivity = useActivityLog();
  const viewText = !data.scope && !company
    ? null
    : reportViewText(
        report.label,
        report.noDates ? null : { from, to },
        company
          ? null
          : (assets ?? data.scope!.assets.map((a) => a.id)).map(
              (id) => data.scope!.assets.find((a) => a.id === id)?.name ?? id,
            ),
        data.scope?.assets.length ?? 0,
      );
  useEffect(() => {
    if (!viewText) return;
    logActivity({
      module: 'Reports',
      section: report.label,
      action: 'REPORT_RUN',
      recordId: report.code,
      recordName: report.label,
      newValue: viewText,
    });
    // `run`: the same filters generated again is a new view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewText, run]);

  const rows: Row[] = useMemo(
    () => (result?.rows ?? []).map((r, i) => ({ ...r, __k: String(i) })),
    [result],
  );
  // Applied filters (8 Dec 2026): each one that differs from the page's start counts once:
  // the period (start: Yesterday), the picked vehicles, each report condition, the 12-hour format
  // (only on reports that show or ask for times).
  const paramCount = Object.keys(filled).length;
  const dateOn = !report.noDates && (report.singleDay ? period.day !== addDays(today, -1) : quick !== startQuick);
  const assetsOn = !company && assets !== null;
  const onCount = (dateOn ? 1 : 0) + (assetsOn ? 1 : 0) + paramCount + (!period.h24 && timed ? 1 : 0);
  const filtersOn = onCount > 0;
  const emptyText =
    !company && assets?.length === 0
      ? t('page.pickOne', { noun: NOUN.one.toLowerCase() })
      : report.noDates
        ? t('page.noRecords')
        : t('page.noRecordsFor', { range: showing });

  return (
    <div className="gp-rpt">
      <ManageGrid
        key={report.id}
        picker={
          <>
            <ReportPicker reports={reports} value={report.id} onChange={pickReport} />
            <span className="rp-fwrap">
              <button
                type="button"
                className={`td-manage__tool td-filter-btn ${filtersOn ? 'is-on' : ''}`}
                onClick={() => setFiltersOpen((o) => !o)}
                title={filtersOn ? t('page.filtersTitle', { n: onCount }) : t('page.filters')}
                aria-label={filtersOn ? t('page.filtersAria', { n: onCount }) : t('page.filters')}
                aria-haspopup="dialog"
                aria-expanded={filtersOpen}
              >
                <Icon name="Funnel" size={16} />
                {filtersOn && <FilterCount n={onCount} />}
              </button>
            </span>
          </>
        }
        // 16 Dec 2026 (Heeba): the report's period sits on the right side of the header, before the
        // header search (14 Dec: plain text after the filter button)
        range={
          report.noDates ? undefined : (
            <span className="gp-rpt__range">
              <Icon name="CalendarDays" size={13} />
              {t('page.showing', { range: showing })}
            </span>
          )
        }
        exportTitle={report.noDates ? titleCase(label) : `${titleCase(label)} (${showing})`}
        exportSheet={titleCase(label)}
        exportFile={
          report.noDates
            ? `${slugName(label)}-${today}`
            : from === to
              ? `${slugName(label)}-${from}`
              : `${slugName(label)}-${from}-to-${to}`
        }
        title={
          <>
            <div className="gp-rpt__title">
              <Icon name={report.icon} size={16} />
              <h2>{titleCase(label)}</h2>
            </div>
            <span className="gp-rpt__demo">{priceLogReport
                ? t('page.browserData')
                : activityReport
                  ? t('page.recorded')
                  : t('page.demo')}</span>
            {result?.truncated && (
              <p className="gp-note tone-amber gp-rpt__trunc">
                <Icon name="TriangleAlert" size={15} />
                <span>{t('page.truncated', { n: COMMON_LIMIT.toLocaleString() })}</span>
              </p>
            )}
          </>
        }
        rows={rows}
        columns={columns}
        plural={t('page.records', { report: label })}
        searchPlaceholder={t('page.searchReport')}
        loading={
          priceLogReport
            ? false
            : activityReport
              ? data.activityPending
              : company
                ? data.usersPending
                : data.vehiclesPending
        }
        error={
          priceLogReport
            ? null
            : activityReport
              ? data.activityError
              : company
                ? data.usersError
                : data.vehicleError
        }
        onRetry={data.retry}
        emptyText={emptyText}
        layout={layouts[report.id]}
        onLayout={(l) => setLayouts((all) => ({ ...all, [report.id]: l }))}
        printedAt={() => fmt.stamp(new Date().toISOString())}
      >
        {filtersOpen && (
          <FilterDrawer
            value={{
              ...period,
              ...(report.singleDay || report.noDates ? {} : { from, to }),
              assets,
              params,
            }}
            onClose={() => setFiltersOpen(false)}
            scope={data.scope}
            scopeError={data.vehicleError}
            onRetry={data.retry}
            noun={NOUN}
            singleDay={!!report.singleDay}
            today={today}
            maxDays={MAX_DAYS}
            reportLabel={label}
            paramDefs={report.params}
            noAssets={company}
            noDates={report.noDates}
            timeFormat={timed}
            noToday={report.noToday}
            onApply={(v: FilterValue) => {
              const { params: next, assets: picked, ...dates } = v;
              const datesChanged = report.singleDay
                ? dates.day !== period.day
                : dates.from !== from || dates.to !== to;
              setPeriod(dates);
              setAssets(picked);
              setParamsById((all) => ({ ...all, [report.id]: next }));
              if (!report.singleDay && !report.noDates && (dates.from !== from || dates.to !== to))
                setQuick(
                  quickRangesOf(report.noToday).find((r) => {
                    const [f, t] = r.days(today);
                    return f === dates.from && t === dates.to;
                  })?.label ?? 'Custom',
                );
              if (!datesChanged) setRun((n) => n + 1);
              setFiltersOpen(false);
              toast.show(t('page.updated'));
            }}
          />
        )}
        {toast.node}
      </ManageGrid>
    </div>
  );
}
