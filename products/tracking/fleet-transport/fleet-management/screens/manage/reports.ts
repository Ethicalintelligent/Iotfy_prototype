// Fleet Management's reports, worked out from the Manage records (pure functions): expense
// summaries and trends, per-feature registers, compliance, incidents and alerts. Each report gives
// its grid columns, rows and the summary figures shown above the grid.
import type { ColumnDef, Row } from '../../../gps-vehicle-tracking';
import { buildAlerts } from './alerts';
import { TABLES, type ModuleId } from './defs';
import { MONTHS, addDays, expiryStatus, figure, money, moneyShort, num } from './format';
import { displayRows, type FleetRecords } from './source';

export interface Tile {
  label: string;
  value: string;
  icon: string;
  tone: 'green' | 'teal' | 'amber' | 'red' | 'blue' | 'purple';
}
export interface ReportResult {
  columns: ColumnDef[];
  rows: Row[];
  tiles: Tile[];
}
export interface ReportDef {
  id: string;
  label: string;
  icon: string;
  group: string;
  /** false: the period filter does not apply (registers of what is valid now). */
  dated?: boolean;
  run: (rec: FleetRecords, f: ReportFilter) => ReportResult;
}
export interface ReportFilter {
  from: string | null;
  to: string;
  vehicle: string;
  today: string;
}

export const PERIODS = [
  { value: 'month', label: 'This Month' },
  { value: 'last-month', label: 'Last Month' },
  { value: '3m', label: 'Last 3 Months' },
  { value: '6m', label: 'Last 6 Months' },
  { value: 'year', label: 'This Year' },
  { value: 'all', label: 'All Time' },
];
/** The date range of a period choice, as yyyy-mm-dd. */
export function periodRange(p: string, today: string): { from: string | null; to: string } {
  const y = +today.slice(0, 4);
  const m = +today.slice(5, 7);
  const first = (yy: number, mm: number) => `${yy}-${String(mm).padStart(2, '0')}-01`;
  if (p === 'month') return { from: first(y, m), to: today };
  if (p === 'last-month') {
    const [yy, mm] = m === 1 ? [y - 1, 12] : [y, m - 1];
    return { from: first(yy, mm), to: addDays(first(y, m), -1) };
  }
  if (p === '3m') return { from: addDays(today, -91), to: today };
  if (p === '6m') return { from: addDays(today, -182), to: today };
  if (p === 'year') return { from: `${y}-01-01`, to: today };
  return { from: null, to: today };
}

const str = (v: unknown) => (v == null ? '' : String(v));
const EXPENSES: { id: ModuleId; label: string }[] = [
  { id: 'fuel', label: 'Fuel' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'preventive', label: 'Preventive' },
  { id: 'tyre', label: 'Tyre' },
  { id: 'insurance', label: 'Insurance' },
  { id: 'other', label: 'Other' },
];
const vehicleCol: ColumnDef = {
  key: 'vehicle',
  label: 'Vehicle',
  width: 200,
  strong: true,
  image: 'vehicleImg',
};

/** Raw rows of a module inside the filter (period on its main date, and vehicle). */
function inFilter(rec: FleetRecords, m: ModuleId, f: ReportFilter, dated = true) {
  const date = TABLES[m].date;
  return rec.rows[m].filter(
    (r) =>
      (f.vehicle === 'all' || str(r.asset_id) === f.vehicle) &&
      (!dated || !date || ((!f.from || str(r[date]) >= f.from) && str(r[date]) <= f.to)),
  );
}
/** The module's own grid rows (formatted) inside the filter. */
function register(rec: FleetRecords, m: ModuleId, f: ReportFilter, dated = true): Row[] {
  const keep = new Set(inFilter(rec, m, f, dated).map((r) => str(r.id)));
  return displayRows(m, rec, f.today).filter((r) => keep.has(r.id));
}
const sum = (rows: Record<string, unknown>[], key: string | null) =>
  key ? rows.reduce((n, r) => n + (num(r[key]) ?? 0), 0) : 0;
const countBy = (rows: Row[], key: string, value: string) =>
  rows.filter((r) => r[key] === value).length;

function registerReport(
  m: ModuleId,
  columns: ColumnDef[],
  tiles: (raw: Record<string, unknown>[], rows: Row[]) => Tile[],
  dated = true,
) {
  return (rec: FleetRecords, f: ReportFilter): ReportResult => {
    const rows = register(rec, m, f, dated);
    return { columns, rows, tiles: tiles(inFilter(rec, m, f, dated), rows) };
  };
}

export const REPORTS: ReportDef[] = [
  {
    id: 'expense-summary',
    label: 'Expense Summary by Vehicle',
    icon: 'ChartColumn',
    group: 'Expenses',
    run: (rec, f) => {
      const vehicles = rec.vehicles.filter((v) => f.vehicle === 'all' || v.id === f.vehicle);
      const totals = { all: 0, fuel: 0, km: 0 };
      const rows: Row[] = vehicles.map((v) => {
        const one = { ...f, vehicle: v.id };
        const row: Row = { id: v.id, vehicle: v.label, vehicleImg: v.img };
        let total = 0;
        for (const e of EXPENSES) {
          const s = sum(inFilter(rec, e.id, one), TABLES[e.id].amount);
          row[e.id] = money(s);
          total += s;
          if (e.id === 'fuel') totals.fuel += s;
        }
        const fuel = inFilter(rec, 'fuel', one);
        const odo = fuel.map((r) => num(r.odometer_km)).filter((x): x is number => x != null);
        const km = odo.length > 1 ? Math.max(...odo) - Math.min(...odo) : 0;
        row.litres = figure(sum(fuel, 'quantity_l'), 1);
        row.distance = km ? figure(km) : '';
        row.cost_km = km ? money(total / km) : '';
        row.total = money(total);
        totals.all += total;
        totals.km += km;
        return row;
      });
      return {
        columns: [
          vehicleCol,
          ...EXPENSES.map((e) => ({ key: e.id, label: `${e.label} (₹)`, width: 135 })),
          { key: 'total', label: 'Total (₹)', width: 150, strong: true },
          { key: 'litres', label: 'Fuel (L)', width: 110 },
          { key: 'distance', label: 'Distance (km)', width: 135 },
          { key: 'cost_km', label: 'Cost / km (₹)', width: 130 },
        ],
        rows: rows.sort((a, b) => (num(b.total) ?? 0) - (num(a.total) ?? 0)),
        tiles: [
          {
            label: 'Total Expenses',
            value: moneyShort(totals.all),
            icon: 'IndianRupee',
            tone: 'teal',
          },
          { label: 'Fuel', value: moneyShort(totals.fuel), icon: 'Fuel', tone: 'green' },
          {
            label: 'Avg per Vehicle',
            value: moneyShort(vehicles.length ? totals.all / vehicles.length : 0),
            icon: 'Truck',
            tone: 'blue',
          },
          {
            label: 'Cost per km',
            value: totals.km ? `₹${(totals.all / totals.km).toFixed(2)}` : '—',
            icon: 'Route',
            tone: 'purple',
          },
        ],
      };
    },
  },
  {
    id: 'expense-trend',
    label: 'Monthly Expense Trend',
    icon: 'ChartSpline',
    group: 'Expenses',
    run: (rec, f) => {
      const months = new Map<string, Row>();
      for (const e of EXPENSES) {
        const date = TABLES[e.id].date!;
        for (const r of inFilter(rec, e.id, f)) {
          const key = str(r[date]).slice(0, 7);
          if (!key) continue;
          const row = months.get(key) ?? {
            id: key,
            month: `${MONTHS[+key.slice(5, 7) - 1]} ${key.slice(0, 4)}`,
            _t: 0,
          };
          const n = num(r[TABLES[e.id].amount!]) ?? 0;
          row[e.id] = (Number(row[e.id]) || 0) + n;
          row._t = Number(row._t) + n;
          months.set(key, row);
        }
      }
      const rows = [...months.values()].sort((a, b) => b.id.localeCompare(a.id));
      const total = rows.reduce((n, r) => n + Number(r._t), 0);
      const top = rows.reduce<Row | null>(
        (t, r) => (!t || Number(r._t) > Number(t._t) ? r : t),
        null,
      );
      const shown = rows.map((r) => ({
        ...r,
        ...Object.fromEntries(EXPENSES.map((e) => [e.id, money(r[e.id] ?? 0)])),
        total: money(r._t),
      }));
      return {
        columns: [
          { key: 'month', label: 'Month', width: 130, strong: true },
          ...EXPENSES.map((e) => ({ key: e.id, label: `${e.label} (₹)`, width: 135 })),
          { key: 'total', label: 'Total (₹)', width: 150, strong: true },
        ],
        rows: shown,
        tiles: [
          { label: 'Total Expenses', value: moneyShort(total), icon: 'IndianRupee', tone: 'teal' },
          { label: 'Months', value: String(rows.length), icon: 'CalendarDays', tone: 'blue' },
          {
            label: 'Monthly Average',
            value: moneyShort(rows.length ? total / rows.length : 0),
            icon: 'ChartColumn',
            tone: 'green',
          },
          {
            label: 'Highest Month',
            value: top ? str(top.month) : '—',
            icon: 'Trophy',
            tone: 'amber',
          },
        ],
      };
    },
  },
  {
    id: 'fuel-efficiency',
    label: 'Fuel Efficiency by Vehicle',
    icon: 'Gauge',
    group: 'Expenses',
    run: (rec, f) => {
      const vehicles = rec.vehicles.filter((v) => f.vehicle === 'all' || v.id === f.vehicle);
      let litres = 0,
        amount = 0,
        km = 0;
      const rows = vehicles
        .map((v) => {
          const fuel = inFilter(rec, 'fuel', { ...f, vehicle: v.id });
          if (!fuel.length) return null;
          const odo = fuel.map((r) => num(r.odometer_km)).filter((x): x is number => x != null);
          const dist = odo.length > 1 ? Math.max(...odo) - Math.min(...odo) : 0;
          const l = sum(fuel, 'quantity_l');
          const a = sum(fuel, 'amount');
          litres += l;
          amount += a;
          km += dist;
          return {
            id: v.id,
            vehicle: v.label,
            vehicleImg: v.img,
            fills: String(fuel.length),
            litres: figure(l, 1),
            amount: money(a),
            rate: l ? money(a / l) : '',
            distance: dist ? figure(dist) : '',
            kmpl: dist && l ? figure(dist / l, 2) : '',
            cost_km: dist ? money(a / dist) : '',
          } as Row;
        })
        .filter((r): r is Row => !!r);
      return {
        columns: [
          vehicleCol,
          { key: 'fills', label: 'Fill-ups', width: 100 },
          { key: 'litres', label: 'Fuel (L)', width: 120 },
          { key: 'amount', label: 'Amount (₹)', width: 140 },
          { key: 'rate', label: 'Avg Rate / L (₹)', width: 150 },
          { key: 'distance', label: 'Distance (km)', width: 135 },
          { key: 'kmpl', label: 'Mileage (km/L)', width: 140, strong: true },
          { key: 'cost_km', label: 'Fuel Cost / km (₹)', width: 160 },
        ],
        rows,
        tiles: [
          { label: 'Fuel Used', value: `${figure(litres)} L`, icon: 'Droplets', tone: 'blue' },
          { label: 'Fuel Cost', value: moneyShort(amount), icon: 'Fuel', tone: 'green' },
          {
            label: 'Fleet Mileage',
            value: km && litres ? `${(km / litres).toFixed(2)} km/L` : '—',
            icon: 'Gauge',
            tone: 'teal',
          },
          {
            label: 'Avg Rate',
            value: litres ? `₹${(amount / litres).toFixed(2)}/L` : '—',
            icon: 'IndianRupee',
            tone: 'amber',
          },
        ],
      };
    },
  },
  {
    id: 'fuel',
    label: 'Fuel Expense Report',
    icon: 'Fuel',
    group: 'Expenses',
    run: registerReport(
      'fuel',
      [
        vehicleCol,
        { key: 'filled_on', label: 'Date', width: 130, kind: 'date' },
        { key: 'fuel_type', label: 'Fuel Type', width: 120 },
        { key: 'quantity_l', label: 'Quantity (L)', width: 125 },
        { key: 'rate_per_l', label: 'Rate / L (₹)', width: 120 },
        { key: 'amount', label: 'Amount (₹)', width: 135 },
        { key: 'odometer_km', label: 'Odometer (km)', width: 140 },
        { key: 'station', label: 'Fuel Station', width: 180 },
        { key: 'driver', label: 'Driver', width: 150 },
        { key: 'payment_mode', label: 'Payment Mode', width: 145 },
      ],
      (raw) => [
        { label: 'Fill-ups', value: String(raw.length), icon: 'Fuel', tone: 'green' },
        {
          label: 'Fuel Used',
          value: `${figure(sum(raw, 'quantity_l'))} L`,
          icon: 'Droplets',
          tone: 'blue',
        },
        {
          label: 'Fuel Cost',
          value: moneyShort(sum(raw, 'amount')),
          icon: 'IndianRupee',
          tone: 'teal',
        },
        {
          label: 'Avg per Fill-up',
          value: moneyShort(raw.length ? sum(raw, 'amount') / raw.length : 0),
          icon: 'Receipt',
          tone: 'amber',
        },
      ],
    ),
  },
  {
    id: 'maintenance',
    label: 'Maintenance Expense Report',
    icon: 'Wrench',
    group: 'Expenses',
    run: registerReport(
      'maintenance',
      [
        vehicleCol,
        { key: 'service_date', label: 'Service Date', width: 140, kind: 'date' },
        { key: 'maintenance_type', label: 'Type', width: 160 },
        { key: 'workshop', label: 'Workshop', width: 190 },
        { key: 'labour_cost', label: 'Labour (₹)', width: 125 },
        { key: 'parts_cost', label: 'Parts (₹)', width: 125 },
        { key: 'tax_amount', label: 'Tax (₹)', width: 115 },
        { key: 'total_amount', label: 'Total (₹)', width: 135 },
        { key: 'downtime_days', label: 'Downtime (days)', width: 145 },
        { key: 'status', label: 'Status', width: 135, kind: 'status' },
      ],
      (raw, rows) => [
        { label: 'Jobs', value: String(raw.length), icon: 'Wrench', tone: 'blue' },
        {
          label: 'Total Cost',
          value: moneyShort(sum(raw, 'total_amount')),
          icon: 'IndianRupee',
          tone: 'teal',
        },
        {
          label: 'Downtime',
          value: `${figure(sum(raw, 'downtime_days'), 1)} days`,
          icon: 'Hourglass',
          tone: 'amber',
        },
        {
          label: 'In Workshop',
          value: String(countBy(rows, 'status', 'In Progress')),
          icon: 'Truck',
          tone: 'red',
        },
      ],
    ),
  },
  {
    id: 'preventive',
    label: 'Preventive Maintenance Report',
    icon: 'CalendarCheck',
    group: 'Expenses',
    dated: false,
    run: registerReport(
      'preventive',
      [
        vehicleCol,
        { key: 'service_task', label: 'Service Task', width: 200 },
        { key: 'interval', label: 'Interval', width: 170 },
        { key: 'last_service_date', label: 'Last Service', width: 140, kind: 'date' },
        { key: 'next_due_date', label: 'Next Due Date', width: 145, kind: 'date' },
        { key: 'days_left', label: 'Due In', width: 140 },
        { key: 'estimated_cost', label: 'Est. Cost (₹)', width: 130 },
        { key: 'actual_cost', label: 'Actual Cost (₹)', width: 140 },
        { key: 'status', label: 'Status', width: 125, kind: 'status' },
      ],
      (raw, rows) => [
        {
          label: 'Overdue',
          value: String(countBy(rows, 'status', 'Overdue')),
          icon: 'CalendarX',
          tone: 'red',
        },
        {
          label: 'Due Soon',
          value: String(countBy(rows, 'status', 'Due')),
          icon: 'CalendarClock',
          tone: 'amber',
        },
        {
          label: 'Upcoming',
          value: String(countBy(rows, 'status', 'Upcoming')),
          icon: 'CalendarDays',
          tone: 'blue',
        },
        {
          label: 'Planned Cost',
          value: moneyShort(
            sum(
              raw.filter((r) => r.status !== 'Completed'),
              'estimated_cost',
            ),
          ),
          icon: 'IndianRupee',
          tone: 'teal',
        },
      ],
      false,
    ),
  },
  {
    id: 'tyre',
    label: 'Tyre Expense Report',
    icon: 'CircleDot',
    group: 'Expenses',
    run: registerReport(
      'tyre',
      [
        vehicleCol,
        { key: 'tyre_date', label: 'Date', width: 130, kind: 'date' },
        { key: 'activity', label: 'Activity', width: 150 },
        { key: 'tyre_position', label: 'Position', width: 150 },
        { key: 'brand', label: 'Brand', width: 120 },
        { key: 'quantity', label: 'Qty', width: 80 },
        { key: 'total_amount', label: 'Total (₹)', width: 130 },
        { key: 'vendor', label: 'Vendor', width: 170 },
        { key: 'warranty_until', label: 'Warranty Until', width: 145, kind: 'date' },
      ],
      (raw) => [
        { label: 'Tyre Jobs', value: String(raw.length), icon: 'CircleDot', tone: 'blue' },
        {
          label: 'Tyres Bought',
          value: String(
            sum(
              raw.filter((r) => r.activity === 'New Fitment' || r.activity === 'Replacement'),
              'quantity',
            ),
          ),
          icon: 'Box',
          tone: 'purple',
        },
        {
          label: 'Total Cost',
          value: moneyShort(sum(raw, 'total_amount')),
          icon: 'IndianRupee',
          tone: 'teal',
        },
        {
          label: 'Repairs',
          value: String(raw.filter((r) => r.activity === 'Puncture Repair').length),
          icon: 'Wrench',
          tone: 'amber',
        },
      ],
    ),
  },
  {
    id: 'insurance',
    label: 'Insurance Report',
    icon: 'ShieldCheck',
    group: 'Expenses',
    dated: false,
    run: registerReport(
      'insurance',
      [
        vehicleCol,
        { key: 'policy_no', label: 'Policy No', width: 175 },
        { key: 'insurer', label: 'Insurer', width: 200 },
        { key: 'policy_type', label: 'Policy Type', width: 150 },
        { key: 'end_date', label: 'End Date', width: 130, kind: 'date' },
        { key: 'days_left', label: 'Renewal In', width: 145 },
        { key: 'premium_amount', label: 'Premium (₹)', width: 135 },
        { key: 'insured_value', label: 'Insured Value (₹)', width: 160 },
        { key: 'status', label: 'Status', width: 140, kind: 'status' },
      ],
      (raw, rows) => [
        { label: 'Policies', value: String(raw.length), icon: 'ShieldCheck', tone: 'green' },
        {
          label: 'Expired',
          value: String(countBy(rows, 'status', 'Expired')),
          icon: 'ShieldAlert',
          tone: 'red',
        },
        {
          label: 'Renewal Due',
          value: String(countBy(rows, 'status', 'Expiring Soon')),
          icon: 'CalendarClock',
          tone: 'amber',
        },
        {
          label: 'Total Premium',
          value: moneyShort(sum(raw, 'premium_amount')),
          icon: 'IndianRupee',
          tone: 'teal',
        },
      ],
      false,
    ),
  },
  {
    id: 'other',
    label: 'Other Expense Report',
    icon: 'Receipt',
    group: 'Expenses',
    run: (rec, f) => {
      const raw = inFilter(rec, 'other', f);
      const rows = register(rec, 'other', f);
      const byCat = new Map<string, number>();
      raw.forEach((r) =>
        byCat.set(str(r.category), (byCat.get(str(r.category)) ?? 0) + (num(r.amount) ?? 0)),
      );
      const top = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0];
      return {
        columns: [
          vehicleCol,
          { key: 'expense_date', label: 'Date', width: 130, kind: 'date' },
          { key: 'category', label: 'Category', width: 155 },
          { key: 'amount', label: 'Amount (₹)', width: 135 },
          { key: 'description', label: 'Description', width: 230 },
          { key: 'vendor', label: 'Paid To', width: 170 },
          { key: 'driver', label: 'Driver', width: 150 },
          { key: 'payment_mode', label: 'Payment Mode', width: 145 },
        ],
        rows,
        tiles: [
          { label: 'Expenses', value: String(raw.length), icon: 'Receipt', tone: 'blue' },
          {
            label: 'Total',
            value: moneyShort(sum(raw, 'amount')),
            icon: 'IndianRupee',
            tone: 'teal',
          },
          { label: 'Top Category', value: top ? top[0] : '—', icon: 'Trophy', tone: 'amber' },
          {
            label: 'Fines',
            value: moneyShort(
              sum(
                raw.filter((r) => r.category === 'Traffic Fine'),
                'amount',
              ),
            ),
            icon: 'TriangleAlert',
            tone: 'red',
          },
        ],
      };
    },
  },
  {
    id: 'documents',
    label: 'Document Expiry Report',
    icon: 'FileText',
    group: 'Compliance',
    dated: false,
    run: registerReport(
      'documents',
      [
        vehicleCol,
        { key: 'type_name', label: 'Document Type', width: 220 },
        { key: 'document_no', label: 'Document No', width: 150 },
        { key: 'issued_by', label: 'Issued By', width: 200 },
        { key: 'expiry_date', label: 'Expiry Date', width: 130, kind: 'date' },
        { key: 'days_left', label: 'Expires In', width: 145 },
        { key: 'renewal_cost', label: 'Renewal Cost (₹)', width: 150 },
        { key: 'status', label: 'Status', width: 140, kind: 'status' },
      ],
      (_raw, rows) => [
        { label: 'Documents', value: String(rows.length), icon: 'FileText', tone: 'blue' },
        {
          label: 'Valid',
          value: String(countBy(rows, 'status', 'Valid') + countBy(rows, 'status', 'No Expiry')),
          icon: 'CircleCheck',
          tone: 'green',
        },
        {
          label: 'Expiring Soon',
          value: String(countBy(rows, 'status', 'Expiring Soon')),
          icon: 'CalendarClock',
          tone: 'amber',
        },
        {
          label: 'Expired',
          value: String(countBy(rows, 'status', 'Expired')),
          icon: 'CalendarX',
          tone: 'red',
        },
      ],
      false,
    ),
  },
  {
    id: 'compliance',
    label: 'Vehicle Compliance Report',
    icon: 'ClipboardCheck',
    group: 'Compliance',
    dated: false,
    run: (rec, f) => {
      const types = rec.rows.doctypes.filter(
        (t) => t.mandatory === 'Yes' && t.status !== 'Inactive',
      );
      const vehicles = rec.vehicles.filter((v) => f.vehicle === 'all' || v.id === f.vehicle);
      let ok = 0;
      const rows: Row[] = vehicles.map((v) => {
        const row: Row = { id: v.id, vehicle: v.label, vehicleImg: v.img };
        let missing = 0,
          expired = 0;
        for (const t of types) {
          const docs = rec.rows.documents.filter(
            (d) => str(d.asset_id) === v.id && str(d.document_type_id) === str(t.id),
          );
          const best = docs
            .map((d) => str(d.expiry_date))
            .sort()
            .pop();
          const st = docs.length
            ? expiryStatus(best || null, f.today, num(t.reminder_days))
            : 'Missing';
          if (st === 'Missing') missing++;
          if (st === 'Expired') expired++;
          row[str(t.id)] = st;
        }
        row.status = missing || expired ? 'Non-Compliant' : 'Compliant';
        row.missing = String(missing);
        row.expired = String(expired);
        if (!missing && !expired) ok++;
        return row;
      });
      return {
        columns: [
          vehicleCol,
          ...types.map((t) => ({
            key: str(t.id),
            label: str(t.name),
            width: 200,
            kind: 'status' as const,
          })),
          { key: 'missing', label: 'Missing', width: 100 },
          { key: 'expired', label: 'Expired', width: 100 },
          { key: 'status', label: 'Compliance', width: 150, kind: 'status' },
        ],
        rows,
        tiles: [
          { label: 'Vehicles', value: String(vehicles.length), icon: 'Truck', tone: 'blue' },
          { label: 'Compliant', value: String(ok), icon: 'ShieldCheck', tone: 'green' },
          {
            label: 'Non-Compliant',
            value: String(vehicles.length - ok),
            icon: 'ShieldAlert',
            tone: 'red',
          },
          {
            label: 'Compliance',
            value: vehicles.length ? `${Math.round((ok / vehicles.length) * 100)}%` : '—',
            icon: 'ChartPie',
            tone: 'teal',
          },
        ],
      };
    },
  },
  {
    id: 'incidents',
    label: 'Incident Report',
    icon: 'TriangleAlert',
    group: 'Incidents',
    run: registerReport(
      'incidents',
      [
        vehicleCol,
        { key: 'ref', label: 'Incident No', width: 130 },
        { key: 'incident_date', label: 'Date', width: 130, kind: 'date' },
        { key: 'incident_type', label: 'Type', width: 150 },
        { key: 'severity', label: 'Severity', width: 120, kind: 'status' },
        { key: 'driver', label: 'Driver', width: 150 },
        { key: 'location', label: 'Location', width: 180 },
        { key: 'claim_amount', label: 'Claim (₹)', width: 130 },
        { key: 'repair_cost', label: 'Repair Cost (₹)', width: 145 },
        { key: 'status', label: 'Status', width: 170, kind: 'status' },
      ],
      (raw, rows) => [
        { label: 'Incidents', value: String(raw.length), icon: 'TriangleAlert', tone: 'amber' },
        {
          label: 'Open',
          value: String(
            rows.filter((r) =>
              ['Reported', 'Under Investigation', 'Claim Filed'].includes(str(r.status)),
            ).length,
          ),
          icon: 'CircleAlert',
          tone: 'red',
        },
        {
          label: 'Claims',
          value: moneyShort(sum(raw, 'claim_amount')),
          icon: 'ShieldCheck',
          tone: 'purple',
        },
        {
          label: 'Repair Cost',
          value: moneyShort(sum(raw, 'repair_cost')),
          icon: 'IndianRupee',
          tone: 'teal',
        },
      ],
    ),
  },
  {
    id: 'incident-summary',
    label: 'Incident Summary by Type',
    icon: 'ChartPie',
    group: 'Incidents',
    run: (rec, f) => {
      const raw = inFilter(rec, 'incidents', f);
      const by = new Map<string, Record<string, unknown>[]>();
      raw.forEach((r) =>
        by.set(str(r.incident_type), [...(by.get(str(r.incident_type)) ?? []), r]),
      );
      const rows: Row[] = [...by.entries()]
        .sort((a, b) => b[1].length - a[1].length)
        .map(([type, list]) => ({
          id: type,
          type,
          count: String(list.length),
          critical: String(
            list.filter((r) => r.severity === 'Critical' || r.severity === 'High').length,
          ),
          open: String(
            list.filter((r) =>
              ['Reported', 'Under Investigation', 'Claim Filed'].includes(str(r.status)),
            ).length,
          ),
          claims: money(sum(list, 'claim_amount')),
          repair: money(sum(list, 'repair_cost')),
        }));
      return {
        columns: [
          { key: 'type', label: 'Incident Type', width: 180, strong: true },
          { key: 'count', label: 'Incidents', width: 110 },
          { key: 'critical', label: 'High / Critical', width: 140 },
          { key: 'open', label: 'Open', width: 100 },
          { key: 'claims', label: 'Claim Amount (₹)', width: 160 },
          { key: 'repair', label: 'Repair Cost (₹)', width: 150 },
        ],
        rows,
        tiles: [
          { label: 'Incidents', value: String(raw.length), icon: 'TriangleAlert', tone: 'amber' },
          { label: 'Types', value: String(rows.length), icon: 'List', tone: 'blue' },
          {
            label: 'Most Frequent',
            value: rows[0] ? str(rows[0].type) : '—',
            icon: 'Trophy',
            tone: 'red',
          },
          {
            label: 'Repair Cost',
            value: moneyShort(sum(raw, 'repair_cost')),
            icon: 'IndianRupee',
            tone: 'teal',
          },
        ],
      };
    },
  },
  {
    id: 'alerts',
    label: 'Alerts & Reminders Report',
    icon: 'BellRing',
    group: 'Alerts',
    dated: false,
    run: (rec, f) => {
      const all = buildAlerts(rec, f.today);
      const label = new Map(rec.vehicles.map((v) => [v.id, v.label]));
      const pick = f.vehicle === 'all' ? null : label.get(f.vehicle);
      const rows = all
        .filter((a) => !pick || a.vehicle === pick)
        .map((a) => ({ ...a, level: a.level }) as unknown as Row);
      return {
        columns: ALERT_COLUMNS,
        rows,
        tiles: alertTiles(rows),
      };
    },
  },
];

export const ALERT_COLUMNS: ColumnDef[] = [
  { key: 'level', label: 'Priority', width: 115, kind: 'status' },
  { key: 'type', label: 'Alert', width: 230, strong: true },
  { key: 'category', label: 'Category', width: 190 },
  vehicleCol,
  { key: 'details', label: 'Details', width: 300 },
  { key: 'due', label: 'Due / Date', width: 130 },
  { key: 'when', label: 'When', width: 150 },
  { key: 'ref', label: 'Reference', width: 150 },
];
export function alertTiles(rows: Row[]): Tile[] {
  const n = (lv: string) => rows.filter((r) => r.level === lv).length;
  return [
    { label: 'Critical', value: String(n('Critical')), icon: 'Siren', tone: 'red' },
    { label: 'High', value: String(n('High')), icon: 'TriangleAlert', tone: 'amber' },
    { label: 'Medium', value: String(n('Medium')), icon: 'BellRing', tone: 'blue' },
    { label: 'Low', value: String(n('Low')), icon: 'Info', tone: 'green' },
  ];
}
