// Grid View pagination (approved design): "Showing 1–12 of 24", ‹ 1 2 ›. The "Demo data" label
// (root CLAUDE.md §8) sits next to the count, in the same small grey text.
import { Icon } from './icons';
import { GRAD, PAGE_SIZE } from './model';

const ARROW = {
  width: 22,
  height: 22,
  border: 'none',
  borderRadius: 6,
  background: 'var(--stx-bg-ffffff, #fff)',
  boxShadow: 'inset 0 0 0 1px var(--stx-ln-e3e6ea, #E3E6EA)',
  color: 'var(--stx-fg-3d4a5c, #3D4A5C)',
  display: 'grid',
  placeItems: 'center',
  cursor: 'pointer',
  padding: 0,
} as const;

export function Pagination({
  page,
  pageCount,
  total,
  onPage,
  pageSize = PAGE_SIZE,
  demo = true,
}: {
  page: number;
  pageCount: number;
  total: number;
  onPage: (i: number) => void;
  /** IT-0082: Centralized Tracking reuses this pager with its maps per page. */
  pageSize?: number;
  /** IT-0082: Centralized Tracking shows its own "Demo data" label. */
  demo?: boolean;
}) {
  return (
    <nav
      aria-label="Pagination"
      style={{
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        padding: 0,
        height: 22,
      }}
    >
      <span style={{ fontSize: 11.5, color: 'var(--stx-fg-6b7685, #6B7685)', marginRight: 8 }}>
        Showing {page * pageSize + 1}–{Math.min(total, (page + 1) * pageSize)} of {total}
        {demo && (
          <>
            {' · '}
            <span title="Status, speed, location, indicators, sensors, alerts and last update are generated demo activity">
              Demo data
            </span>
          </>
        )}
      </span>
      <button
        type="button"
        aria-label="Previous page"
        disabled={page === 0}
        onClick={() => onPage(Math.max(0, page - 1))}
        style={ARROW}
      >
        <Icon name="chevL" size={13} />
      </button>
      {Array.from({ length: pageCount }, (_, i) => {
        const current = i === page;
        return (
          <button
            key={i}
            type="button"
            aria-current={current ? 'page' : 'false'}
            onClick={() => onPage(i)}
            style={{
              minWidth: 22,
              height: 22,
              border: 'none',
              borderRadius: 6,
              padding: '0 5px',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: 11.5,
              fontWeight: 700,
              background: current ? GRAD : 'var(--stx-bg-ffffff, #fff)',
              boxShadow: current ? 'none' : 'inset 0 0 0 1px var(--stx-ln-e3e6ea, #E3E6EA)',
              color: current ? '#fff' : 'var(--stx-fg-3d4a5c, #3D4A5C)',
            }}
          >
            {i + 1}
          </button>
        );
      })}
      <button
        type="button"
        aria-label="Next page"
        disabled={page >= pageCount - 1}
        onClick={() => onPage(Math.min(pageCount - 1, page + 1))}
        style={ARROW}
      >
        <Icon name="chevR" size={13} />
      </button>
    </nav>
  );
}
