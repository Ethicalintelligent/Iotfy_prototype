import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from '../cx';
import { EmptyState } from './basics';
import { Select } from './fields';
import { useT } from '../i18n';

export interface Column<Row> {
  /** Column heading. */
  header: ReactNode;
  /** Cell content. A string key reads that field from the row. */
  cell: keyof Row | ((row: Row) => ReactNode);
  /** 'right' for numbers (Design System: numbers right-aligned, tabular). */
  align?: 'left' | 'right';
  width?: number | string;
}

export interface TableProps<Row> {
  columns: Column<Row>[];
  rows: Row[];
  /** Unique key per row (default: row.id ?? index). */
  rowKey?: (row: Row, index: number) => string | number;
  /** Makes rows clickable (opens the record). */
  onRowClick?: (row: Row) => void;
  /** Shown when there are no rows. */
  empty?: ReactNode;
  /** Accessible name for the table. */
  label?: string;
  /** Render without the card around it (when it already sits in a Card). */
  bare?: boolean;
  /** Rows per page at first (10 / 25 / 50 / 100, default 25). The pager shows only when there is more than one page. */
  pageSize?: PageSize;
  /** Marks a row as the selected one (highlighted, with a green bar at its start). */
  isSelected?: (row: Row) => boolean;
  /**
   * Row checkboxes, with Select All (every row, all pages) in the header. Keys are the row keys
   * (rowKey, else row.id). The page shows the count and the bulk action (e.g. Unlink Selected).
   */
  selection?: {
    selected: (string | number)[];
    onChange: (keys: (string | number)[]) => void;
    /** Accessible name of a row's checkbox, e.g. "Select FMC130". */
    rowLabel?: (row: Row) => string;
  };
}

/** Header checkbox: ticked when all rows are, a dash when some are. */
function SelectAll({
  all,
  some,
  onChange,
}: {
  all: boolean;
  some: boolean;
  onChange: (on: boolean) => void;
}) {
  const t = useT('shell');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = some && !all;
  }, [all, some]);
  return (
    <label className="ui-check">
      <input
        ref={ref}
        type="checkbox"
        checked={all}
        aria-label={t('table.selectAll')}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

export const PAGE_SIZES = [10, 25, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

export function Table<Row>({
  columns,
  rows,
  rowKey,
  onRowClick,
  empty,
  label,
  bare,
  pageSize = 25,
  isSelected,
  selection,
}: TableProps<Row>) {
  const t = useT('shell');
  const [size, setSize] = useState<PageSize>(pageSize);
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  // a filter or search can shrink the list: stay on a page that exists
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);
  const paged = rows.length > PAGE_SIZES[0];
  const shown = paged ? rows.slice((page - 1) * size, page * size) : rows;

  const keyOf = (r: Row, i: number) => rowKey?.(r, i) ?? (r as { id?: string | number }).id ?? i;
  const show = (r: Row, c: Column<Row>): ReactNode => {
    if (typeof c.cell === 'function') return c.cell(r);
    const v = r[c.cell];
    return v == null || v === '' ? '—' : (v as ReactNode);
  };
  const onKey = (e: KeyboardEvent, r: Row) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onRowClick?.(r);
    }
  };
  const allKeys = rows.map((r, i) => keyOf(r, i));
  const keyAt = (r: Row) => allKeys[rows.indexOf(r)] ?? keyOf(r, 0);
  const picked = new Set(selection?.selected ?? []);
  const pickedCount = allKeys.filter((k) => picked.has(k)).length;
  const toggle = (k: string | number, on: boolean) =>
    selection?.onChange(
      on ? [...new Set([...selection.selected, k])] : selection.selected.filter((x) => x !== k),
    );
  const table = (
    <table className="ui-table" aria-label={label}>
      <thead>
        <tr>
          {selection && (
            <th className="ui-table__sel">
              <SelectAll
                all={rows.length > 0 && pickedCount === rows.length}
                some={pickedCount > 0}
                onChange={(on) => selection.onChange(on ? allKeys : [])}
              />
            </th>
          )}
          {columns.map((c, i) => (
            <th key={i} className={cx(c.align === 'right' && 'ui-num')} style={{ width: c.width }}>
              {c.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr>
            <td colSpan={columns.length + (selection ? 1 : 0)}>
              <EmptyState>{empty === undefined ? t('table.empty') : empty}</EmptyState>
            </td>
          </tr>
        ) : (
          shown.map((r, i) => (
            <tr
              key={keyOf(r, i)}
              className={cx(onRowClick && 'ui-click', isSelected?.(r) && 'ui-row--on')}
              aria-selected={isSelected ? isSelected(r) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
              onKeyDown={onRowClick ? (e) => onKey(e, r) : undefined}
            >
              {selection && (
                <td className="ui-table__sel" onClick={(e) => e.stopPropagation()}>
                  <label className="ui-check">
                    <input
                      type="checkbox"
                      checked={picked.has(keyAt(r))}
                      aria-label={selection.rowLabel?.(r) ?? t('table.selectRow')}
                      onChange={(e) => toggle(keyAt(r), e.target.checked)}
                    />
                  </label>
                </td>
              )}
              {columns.map((c, j) => (
                <td key={j} className={cx(c.align === 'right' && 'ui-num')}>
                  {show(r, c)}
                </td>
              ))}
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
  const pager = paged && (
    <Pagination
      page={Math.min(page, pageCount)}
      pageCount={pageCount}
      onPage={setPage}
      pageSize={size}
      onPageSize={(s) => {
        setSize(s);
        setPage(1);
      }}
      total={rows.length}
    />
  );
  if (bare)
    return (
      <>
        {table}
        {pager}
      </>
    );
  return (
    <div className="ui-tw">
      {table}
      {pager}
    </div>
  );
}

// ---------------------------------------------------------------- Pagination
export interface PaginationProps {
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
  pageSize?: PageSize;
  onPageSize?: (size: PageSize) => void;
  /** Total number of rows, for the "1–25 of 240" text. */
  total?: number;
}
/** Pager under a table: rows-per-page 10 / 25 / 50 / 100, page numbers, previous / next. */
export function Pagination({
  page,
  pageCount,
  onPage,
  pageSize,
  onPageSize,
  total,
}: PaginationProps) {
  // first, last, and the pages around the current one
  const t = useT('shell');
  const nums = [...new Set([1, page - 1, page, page + 1, pageCount])]
    .filter((n) => n >= 1 && n <= pageCount)
    .sort((a, b) => a - b);
  const items: (number | 'gap')[] = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1]! > 1) items.push('gap');
    items.push(n);
  });
  return (
    <nav className="ui-pager" aria-label={t('table.pages')}>
      <span className="ui-pager__side">
        {onPageSize && pageSize && (
          <>
            {t('table.rowsPerPage')}
            <Select
              size="sm"
              className="ui-input"
              value={pageSize}
              aria-label={t('table.rowsPerPage')}
              onChange={(e) => onPageSize(Number(e.target.value) as PageSize)}
            >
              {PAGE_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </>
        )}
        {total != null && pageSize && (
          <span>
            {t('table.range', {
              from: Math.min((page - 1) * pageSize + 1, total),
              to: Math.min(page * pageSize, total),
              total,
            })}
          </span>
        )}
      </span>
      <span className="ui-pager__pages">
        <button
          type="button"
          className="ui-pager__btn"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          aria-label={t('table.prev')}
        >
          ‹
        </button>
        {items.map((n, i) =>
          n === 'gap' ? (
            <span key={`g${i}`}>…</span>
          ) : (
            <button
              key={n}
              type="button"
              className={cx('ui-pager__btn', n === page && 'is-on')}
              aria-current={n === page ? 'page' : undefined}
              onClick={() => onPage(n)}
            >
              {n}
            </button>
          ),
        )}
        <button
          type="button"
          className="ui-pager__btn"
          disabled={page >= pageCount}
          onClick={() => onPage(page + 1)}
          aria-label={t('table.next')}
        >
          ›
        </button>
      </span>
    </nav>
  );
}
