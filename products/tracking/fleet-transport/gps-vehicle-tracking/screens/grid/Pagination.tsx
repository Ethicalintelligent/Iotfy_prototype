// Grid View pagination, since 9 Dec 2026 (Heeba's request) in the look and alignment of the Reports /
// Manage pager: "Page 1 of 2 · 24 total" (with the "Demo data" label, root CLAUDE.md §8) and the
// "Cards per page" box on the left; « First, ‹ Back, page numbers (current outlined in green), Next ›,
// Last » on the right. Styles in pagination.css. Centralized Tracking reuses it under its mini maps.
import { Fragment } from 'react';
import { Dropdown, Icon } from '../smart-track/kit';
import { PAGE_SIZE } from './model';
import './pagination.css';

export function Pagination({
  page,
  pageCount,
  total,
  onPage,
  pageSize = PAGE_SIZE,
  demo = true,
  pageSizes,
  onPageSize,
  sizeLabel = 'Cards per page',
}: {
  page: number;
  pageCount: number;
  total: number;
  onPage: (i: number) => void;
  /** IT-0071: Centralized Tracking reuses this pager with its maps per page. */
  pageSize?: number;
  /** IT-0071: Centralized Tracking shows its own "Demo data" label. */
  demo?: boolean;
  /** The per-page choices; the box shows only when given with `onPageSize`. */
  pageSizes?: number[];
  onPageSize?: (n: number) => void;
  sizeLabel?: string;
}) {
  const pages = Math.max(1, pageCount);
  const go = (n: number) => onPage(Math.max(0, Math.min(pages - 1, n)));
  const nums = [...new Set([0, page - 1, page, page + 1, pages - 1])]
    .filter((n) => n >= 0 && n < pages)
    .sort((a, b) => a - b);
  return (
    <div className="vgp-pager">
      <span className="vgp-pager__info">
        Page <b>{total ? page + 1 : 0}</b> of <b>{total ? pages : 0}</b> · {total.toLocaleString()} total
        {demo && (
          <>
            {' · '}
            <span title="Status, speed, location, indicators, sensors, alerts and last update are generated demo activity">
              Demo data
            </span>
          </>
        )}
      </span>
      {pageSizes && onPageSize && (
        <span className="vgp-pager__size">
          <span>{sizeLabel}</span>
          <Dropdown
            className="td-ddl--sm"
            aria-label={sizeLabel}
            value={String(pageSize)}
            onChange={(v) => onPageSize(Number(v))}
            options={pageSizes.map((n) => ({ value: String(n), label: String(n) }))}
          />
        </span>
      )}
      <span className="vgp-pager__spacer" />
      <nav className="vgp-pager__pages" aria-label="Pagination">
        <button type="button" className="vgp-pager__step" onClick={() => go(0)} disabled={page === 0}>
          <Icon name="ChevronsLeft" size={14} />
          <span>First</span>
        </button>
        <button
          type="button"
          className="vgp-pager__step"
          aria-label="Previous page"
          onClick={() => go(page - 1)}
          disabled={page === 0}
        >
          <Icon name="ChevronLeft" size={14} />
          <span>Back</span>
        </button>
        {nums.map((n, i) => (
          <Fragment key={n}>
            {i > 0 && n - nums[i - 1]! > 1 && <span className="vgp-pager__gap">…</span>}
            <button
              type="button"
              className={`vgp-pager__num ${n === page ? 'is-active' : ''}`}
              aria-current={n === page ? 'page' : undefined}
              onClick={() => go(n)}
            >
              {n + 1}
            </button>
          </Fragment>
        ))}
        <button
          type="button"
          className="vgp-pager__step"
          aria-label="Next page"
          onClick={() => go(page + 1)}
          disabled={page >= pages - 1}
        >
          <span>Next</span>
          <Icon name="ChevronRight" size={14} />
        </button>
        <button
          type="button"
          className="vgp-pager__step"
          onClick={() => go(pages - 1)}
          disabled={page >= pages - 1}
        >
          <span>Last</span>
          <Icon name="ChevronsRight" size={14} />
        </button>
      </nav>
    </div>
  );
}
