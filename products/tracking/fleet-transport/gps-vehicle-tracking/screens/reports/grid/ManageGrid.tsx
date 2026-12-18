// The original's toolbar + grid frame (`td-manage`): report picker slot, search, Freeze Columns,
// Columns (show/hide, reset order), Export CSV and Print, and the grid below.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { HeaderSlot } from '@iotify/app-kit';
import { activeLanguage, useT } from '@iotify/ui';
import { NS, rt } from '../locales';
import { Icon, stTheme } from '../../smart-track/kit';
import { localStamp } from '../../shared/time';
import { CheckRow, PopSearch, SEARCH_FROM, SearchBox, matches, usePop } from '../ui';
import { DataGrid } from './DataGrid';
import { exportExcel } from '../../manage/grid/export';
import {
  EMPTY_LAYOUT,
  applyView,
  moveKey,
  ordered,
  type Column,
  type Layout,
  type Row,
} from './model';

/** From this window width the toolbar fits in the header row; narrower windows keep it in its own row. */
const HEADER_QUERY = '(min-width: 1280px)';
function useWide() {
  const [wide, setWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(HEADER_QUERY).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia(HEADER_QUERY);
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function exportCsv(name: string, cols: Column[], rows: Row[]) {
  const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = [
    cols.map((c) => cell(c.label)).join(','),
    ...rows.map((r) => cols.map((c) => cell(c.value(r))).join(',')),
  ];
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function printTable(name: string, cols: Column[], rows: Row[], printedAt: () => string) {
  const w = window.open('', '_blank', 'width=1100,height=800');
  if (!w) return;
  // Arabic: the printout reads right to left (English unchanged).
  const ar = activeLanguage() === 'ar';
  w.document
    .write(`<!doctype html><html${ar ? ' lang="ar" dir="rtl"' : ''}><head><meta charset="utf-8"><title>${esc(name)}</title>
    <style>body{font:600 12px 'Instrument Sans',system-ui,sans-serif;margin:24px;color:#011D32}h1{font-size:16px;font-weight:700;margin:0 0 4px}p{color:#748093;margin:0 0 16px}
    table{border-collapse:collapse;width:100%}th,td{border:1px solid #E9ECEF;padding:6px 8px;text-align:left}th{background:#E9F7F0;font-weight:700}${ar ? "body{font-family:'Instrument Sans','Noto Sans Arabic',system-ui,sans-serif}th,td{text-align:right}" : ''}</style></head>
    <body><h1>${esc(name)}</h1><p>${esc(rt('grid.printed', { n: rows.length, at: printedAt() }))}</p>
    <table><thead><tr>${cols.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${cols.map((c) => `<td>${esc(c.value(r))}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

export function ManageGrid({
  picker,
  range,
  exportTitle,
  exportFile,
  exportSheet,
  title,
  rows,
  columns,
  plural,
  searchPlaceholder,
  loading,
  error,
  onRetry,
  emptyText,
  layout,
  onLayout,
  printedAt = localStamp,
  children,
}: {
  picker: ReactNode;
  /** The report's period, shown on the right side of the header (16 Dec 2026). */
  range?: ReactNode;
  /** Title written in the exported file (report name and period). */
  exportTitle?: string;
  /** Download name without extension (report name and period dates). */
  exportFile?: string;
  /** Excel sheet tab name (the report name; tabs hold 31 characters). */
  exportSheet?: string;
  title: ReactNode;
  rows: Row[];
  columns: Column[];
  plural: string;
  searchPlaceholder: string;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  emptyText: string;
  layout?: Layout;
  onLayout: (l: Layout) => void;
  /** The printout's "printed at" date and time, in the report's time format. */
  printedAt?: () => string;
  children?: ReactNode;
}) {
  const t = useT(NS);
  const [query, setQuery] = useState('');
  const inHeader = useWide();
  const current = layout ?? EMPTY_LAYOUT;
  const latest = useRef(current);
  latest.current = current;
  const update = (patch: Partial<Layout>) => {
    latest.current = { ...latest.current, ...patch };
    onLayout(latest.current);
  };
  const { hidden, frozen, groupBy, filters, sort, columnFilters, order } = current;
  const all = ordered(columns, order);
  const visible = all.filter((c) => !hidden.includes(c.key));
  const frozenCols = visible.filter((c) => frozen.includes(c.key));
  const shownCols = [...frozenCols, ...visible.filter((c) => !frozen.includes(c.key))];
  const shownRows = applyView(rows, visible, { query, filters, columnFilters, sort, groupBy });
  const canExport = shownRows.length > 0;
  const pin = (key: string, on: boolean) => {
    const next = on ? [...frozen, key] : frozen.filter((k) => k !== key);
    if (next.length < visible.length) update({ frozen: next });
  };

  // 9 Dec 2026 (Heeba): the table tools (Freeze, Columns, Export, Print) sit in the report's title
  // row after the search; the header keeps the report picker and the filter.
  const tools = (
    <>
      <FreezeMenu columns={shownCols} frozen={frozen} onChange={(f) => update({ frozen: f })} />
      <ColumnsMenu
        columns={all}
        hidden={hidden}
        onChange={(h) =>
          update({
            hidden: h,
            frozen: frozen.filter((k) => !h.includes(k)),
            groupBy: groupBy.filter((k) => !h.includes(k)),
            filters: Object.fromEntries(Object.entries(filters).filter(([k]) => !h.includes(k))),
          })
        }
        onResetOrder={order?.length ? () => update({ order: undefined }) : undefined}
      />
      {/* 16 Dec 2026: Export offers Excel (.xlsx) beside CSV, both with the rows and columns shown
            (period, filters, search, column filters, sort and hidden columns applied) */}
      <ExportMenu
        disabled={!canExport}
        onExcel={() => exportExcel(exportTitle ?? plural, visible, shownRows, exportFile, exportSheet)}
        onCsv={() => exportCsv(exportFile ?? plural, visible, shownRows)}
      />
      <button
        type="button"
        className="td-manage__icon"
        title={t('grid.print')}
        aria-label={t('grid.print')}
        aria-busy={false}
        disabled={!canExport}
        onClick={() => printTable(plural, visible, shownRows, printedAt)}
      >
        <Icon name="Printer" size={17} />
      </button>
    </>
  );

  const bar = <div className="td-manage__bar">{picker}</div>;

  return (
    <div className="td-manage">
      {inHeader ? (
        <>
          {/* 9 Dec 2026 (Heeba): the toolbar sits in the IoTIFY header row after "Reports" (the
              recorded HeaderSlot exception), wrapped in the page's scope and frame classes so its
              styles apply unchanged. The hidden stub keeps the grid's "module look" selectors
              (`.td-manage:has(> .td-manage__bar > .td-manage__module)`) matching. */}
          {range && (
            <HeaderSlot side="right">
              <section
                className="st-reports gp-rpt-head gp-rpt-head--range"
                data-st=""
                data-theme={stTheme()}
              >
                {range}
              </section>
            </HeaderSlot>
          )}
          <HeaderSlot side="left">
            <section
              className="st-reports gp-rpt-head"
              data-st=""
              data-theme={stTheme()}
              aria-label={t('grid.reportTools')}
            >
              <div className="gp-rpt">
                <div className="td-manage">{bar}</div>
              </div>
            </section>
          </HeaderSlot>
          <div className="td-manage__bar" style={{ display: 'none' }} aria-hidden="true">
            <span className="td-manage__module" />
          </div>
        </>
      ) : (
        <div className="td-manage__bar">
          {picker}
          {range && <span className="gp-rpt__rangeend">{range}</span>}
        </div>
      )}
      <DataGrid
        title={title}
        search={
          <>
            <SearchBox value={query} onChange={setQuery} placeholder={searchPlaceholder} />
            <span className="rp-ttools">{tools}</span>
          </>
        }
        columns={shownCols}
        rows={rows}
        rowKey={(r) => r.__k}
        plural={plural}
        frozen={frozenCols.length}
        groupBy={groupBy}
        onGroupBy={(g) => update({ groupBy: g })}
        query={query}
        filters={filters}
        onFilters={(f) => update({ filters: f })}
        sort={sort}
        onSort={(s) => update({ sort: s })}
        columnFilters={columnFilters ?? {}}
        onColumnFilters={(f) => update({ columnFilters: f })}
        onPin={pin}
        onResetColumns={() =>
          update({ hidden: [], frozen: [], sort: null, groupBy: [], order: undefined })
        }
        onMoveColumn={(moved, target, after) =>
          update({
            order: moveKey(
              all.map((c) => c.key),
              moved,
              target,
              after,
            ),
          })
        }
        loading={loading}
        error={error}
        onRetry={onRetry}
        emptyText={emptyText}
      />
      {children}
    </div>
  );
}

function FreezeMenu({
  columns,
  frozen,
  onChange,
}: {
  columns: Column[];
  frozen: string[];
  onChange: (keys: string[]) => void;
}) {
  const t = useT(NS);
  const { open, setOpen, ref } = usePop();
  const count = columns.filter((c) => frozen.includes(c.key)).length;
  const max = Math.max(0, columns.length - 1);
  const set = (n: number) =>
    onChange(columns.slice(0, Math.max(0, Math.min(max, n))).map((c) => c.key));
  return (
    <div className="td-pop" ref={ref}>
      {/* 9 Dec 2026 (Heeba): icon only, the label in its tooltip */}
      <button
        type="button"
        className={`td-manage__icon ${count ? 'is-on' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title={count ? t('grid.freezeN', { n: count }) : t('grid.freeze')}
        aria-label={count ? t('grid.freezeNAria', { n: count }) : t('grid.freeze')}
      >
        <Icon name="Snowflake" size={16} />
      </button>
      {open && (
        <div
          className="td-pop__menu td-pop__menu--freeze"
          role="group"
          aria-label={t('grid.freeze')}
        >
          <span className="td-freeze__k">{t('grid.freeze')}</span>
          <div className="td-freeze__row">
            <span>{t('grid.frozenFromLeft')}</span>
            <span className="td-freeze__stepper">
              <button
                type="button"
                className="td-freeze__step"
                aria-label={t('grid.freezeLess')}
                disabled={count === 0}
                onClick={() => set(count - 1)}
              >
                –
              </button>
              <output className="td-freeze__n" aria-live="polite">
                {count}
              </output>
              <button
                type="button"
                className="td-freeze__step"
                aria-label={t('grid.freezeMore')}
                disabled={count >= max}
                onClick={() => set(count + 1)}
              >
                +
              </button>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function ColumnsMenu({
  columns,
  hidden,
  onChange,
  onResetOrder,
}: {
  columns: Column[];
  hidden: string[];
  onChange: (hidden: string[]) => void;
  onResetOrder?: () => void;
}) {
  const t = useT(NS);
  const { open, setOpen, ref } = usePop();
  const [q, setQ] = useState('');
  const toggle = (key: string) => {
    const next = hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key];
    if (next.length < columns.length) onChange(next);
  };
  const list = columns.filter((c) => matches(c.label, q));
  return (
    <div className="td-pop" ref={ref}>
      {/* 9 Dec 2026 (Heeba): icon only, the label (and shown / all count) in its tooltip */}
      <button
        type="button"
        className={`td-manage__icon ${hidden.length ? 'is-on' : ''}`}
        onClick={() => {
          setQ('');
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        title={
          hidden.length
            ? t('grid.columnsN', { shown: columns.length - hidden.length, all: columns.length })
            : t('grid.columns')
        }
        aria-label={
          hidden.length
            ? t('grid.columnsNAria', { shown: columns.length - hidden.length, all: columns.length })
            : t('grid.columns')
        }
      >
        <Icon name="Columns3" size={16} />
      </button>
      {open && (
        <div
          className="td-pop__menu td-pop__menu--checks"
          role="group"
          aria-label={t('grid.visibleColumns')}
        >
          {columns.length > SEARCH_FROM && (
            <PopSearch value={q} onChange={setQ} label={t('grid.searchColumns')} />
          )}
          {!list.length && <span className="td-pop__none">{t('grid.noResults')}</span>}
          {list.map((c) => (
            <CheckRow
              key={c.key}
              checked={!hidden.includes(c.key)}
              onChange={() => toggle(c.key)}
              disabled={!hidden.includes(c.key) && hidden.length === columns.length - 1}
            >
              {c.label}
            </CheckRow>
          ))}
          {hidden.length > 0 && (
            <button type="button" className="td-link" onClick={() => onChange([])}>
              <Icon name="RotateCcw" size={12} />
              {t('grid.showAll')}
            </button>
          )}
          {onResetOrder && (
            <button type="button" className="td-link" onClick={onResetOrder}>
              <Icon name="RotateCcw" size={12} />
              {t('grid.resetOrder')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Export menu: Excel (.xlsx) and CSV (the page's export pop-up look, as Manage's). */
function ExportMenu({
  disabled,
  onExcel,
  onCsv,
}: {
  disabled: boolean;
  onExcel: () => void;
  onCsv: () => void;
}) {
  const t = useT(NS);
  const { open, setOpen, ref } = usePop();
  const run = (f: () => void) => () => {
    setOpen(false);
    f();
  };
  return (
    <div className="td-pop" ref={ref}>
      <button
        type="button"
        className="td-manage__icon"
        title={t('grid.export')}
        aria-label={t('grid.export')}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="Download" size={17} />
      </button>
      {open && (
        <div
          className="td-pop__menu td-pop__menu--export"
          role="menu"
          aria-label={t('grid.export')}
        >
          <button type="button" role="menuitem" onClick={run(onExcel)}>
            <Icon name="FileSpreadsheet" size={16} />
            Excel<small>.xlsx</small>
          </button>
          <button type="button" role="menuitem" onClick={run(onCsv)}>
            <Icon name="FileText" size={16} />
            CSV<small>.csv</small>
          </button>
        </div>
      )}
    </div>
  );
}
