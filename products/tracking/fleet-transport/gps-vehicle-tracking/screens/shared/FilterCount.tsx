// The number of applied filters inside a filter button (8 Dec 2026, Heeba's rule): Grid View's
// look on every page: a small soft-white circle with the white number, right beside the funnel,
// inside the lit (gradient) button. Never a corner badge. Mini map filters show no count.
import './filter-count.css';

export function FilterCount({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <em className="gvt-fcount" aria-hidden="true">
      {n > 9 ? '9+' : n}
    </em>
  );
}
