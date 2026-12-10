// Manage › Fuel Pricing (IT-0089, 9 Dec 2026; rebuilt 10 Dec 2026 from the developer's
// `Documents/fuel/EIT Fuel monitoring — Full Prototype.html` of 10 Dec 16:22, "Fuel Pricing:
// Manage-style grid with Add / Edit / View forms (same look as the other Manage modules)").
// The page uses Manage's own grid (search, Freeze Columns, Columns, Export, column menus, filter
// row, paging), side drawer and delete confirmation, so it looks like the other Manage modules.
// One price per region (one fuel type, "Fuel"). The prices are the shared region price table
// (screens/shared/fuel.ts, also edited in Grid View › Avg fuel price › Edit): a demo setting kept
// in this browser until it has a Neon table (the developer kept browser storage on 10 Dec 2026).
import { useMemo, useState, type FormEvent } from 'react';
import type { ScreenContext } from '@iotify/app-kit';
import { Icon, SmartTrackPage } from '../smart-track/kit';
import { DataGrid, type GridColumn } from '../manage/grid/DataGrid';
import { Confirm, Drawer, Fx, FormSection, Select, useToast } from '../manage/ui';
import {
  FUEL_TYPE,
  PRICE_REGIONS,
  SAR,
  firstOfMonth,
  saveRates,
  useFuelRates,
  type FuelRate,
} from '../shared/fuel';
import '../manage/manage.css';
import '../manage/manage.fix.css';
import './fuelpricing.css';

const COUNTRY = 'Saudi Arabia';

interface Row {
  i: number;
  no: number;
  region: string;
  fuel: string;
  rate: number;
  fromIso: string;
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** "01 Dec 2026", as the design's fmtD. */
const fmtDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

type Mode = 'add' | 'edit' | 'view';
interface Draft {
  region: string;
  rate: string;
  from: string;
  note: string;
}
type Errors = Partial<Record<'region' | 'rate' | 'from', string>>;

export default function FuelPricingScreen({ readOnly }: ScreenContext) {
  const rates = useFuelRates();
  const toast = useToast(2200);
  const [open, setOpen] = useState<{ mode: Mode; i: number | null } | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);

  const rows = useMemo<Row[]>(
    () =>
      rates.map((r, i) => ({
        i,
        no: i + 1,
        region: r.region,
        fuel: r.fuel || FUEL_TYPE,
        rate: Number(r.rate),
        fromIso: r.from || firstOfMonth(),
      })),
    [rates],
  );

  const columns = useMemo<GridColumn<Row>[]>(
    () => [
      {
        key: 'no',
        label: 'No.',
        width: 104,
        filter: 'number',
        value: (r) => String(r.no),
        sortValue: (r) => r.no,
      },
      { key: 'country', label: 'Country', width: 150, value: () => COUNTRY },
      { key: 'region', label: 'Region', width: 150, strong: true, value: (r) => r.region },
      {
        key: 'fuel',
        label: 'Fuel Type',
        width: 140,
        value: (r) => r.fuel,
        render: (r) => (
          <span className="fp-fuel">
            <span className="fp-dot" />
            {r.fuel}
          </span>
        ),
      },
      {
        key: 'price',
        label: 'Price per Litre',
        width: 170,
        value: (r) => `${SAR(r.rate)} / L`,
        sortValue: (r) => r.rate,
        render: (r) => <b>{`${SAR(r.rate)} / L`}</b>,
      },
      {
        key: 'from',
        label: 'Effective From',
        width: 160,
        value: (r) => fmtDate(r.fromIso),
        sortValue: (r) => r.fromIso,
      },
    ],
    [],
  );

  const remove = (r: Row) => {
    saveRates(rates.filter((_, k) => k !== r.i));
    setDeleting(null);
    toast.show(`Fuel price for ${r.region} deleted`);
  };

  return (
    <SmartTrackPage scope="st-manage">
      <DataGrid
        rows={rows}
        rowKey={(r) => `${r.i}|${r.region}`}
        rowLabel={(r) => `${r.region} · ${SAR(r.rate)} / L`}
        columns={columns}
        plural="fuel prices"
        searchPlaceholder="Search region or price..."
        title={
          <span className="fp-note">
            <Icon name="Layers" size={14} />
            Saudi Arabia only · average price per litre by region. A vehicle&apos;s own price in
            Manage › Vehicle overrides these.
          </span>
        }
        addLabel={readOnly ? undefined : 'Add Fuel Price'}
        onAdd={readOnly ? undefined : () => setOpen({ mode: 'add', i: null })}
        onView={(r) => setOpen({ mode: 'view', i: r.i })}
        viewTitle="View fuel price"
        onEdit={readOnly ? undefined : (r) => setOpen({ mode: 'edit', i: r.i })}
        onDelete={readOnly ? undefined : (r) => setDeleting(r)}
        emptyText="No fuel prices are set yet."
      />
      {open && (
        <PriceDrawer
          key={`${open.mode}-${open.i ?? 'new'}`}
          mode={open.mode}
          index={open.i}
          rates={rates}
          readOnly={!!readOnly}
          onClose={() => setOpen(null)}
          onEdit={() => setOpen({ mode: 'edit', i: open.i })}
          onSaved={(msg) => {
            setOpen(null);
            toast.show(msg);
          }}
        />
      )}
      {deleting && (
        <Confirm
          title="Delete fuel price?"
          message={`${deleting.region} · ${SAR(deleting.rate)} / L. Vehicles in this region will have no price until a new one is added.`}
          onConfirm={() => remove(deleting)}
          onCancel={() => setDeleting(null)}
        />
      )}
      {toast.node}
    </SmartTrackPage>
  );
}

/** Add / Edit / View panel (the design's drawer, Manage's Drawer). */
function PriceDrawer({
  mode,
  index,
  rates,
  readOnly,
  onClose,
  onEdit,
  onSaved,
}: {
  mode: Mode;
  index: number | null;
  rates: FuelRate[];
  readOnly: boolean;
  onClose: () => void;
  onEdit: () => void;
  onSaved: (msg: string) => void;
}) {
  const row = index != null ? rates[index] : undefined;
  const view = mode === 'view';
  const start: Draft = row
    ? {
        region: row.region,
        rate: String(row.rate),
        from: row.from || firstOfMonth(),
        note: row.note || '',
      }
    : { region: '', rate: '', from: today(), note: '' };
  const [v, setV] = useState<Draft>(start);
  const [err, setErr] = useState<Errors>({});
  const used = new Set(rates.filter((_, k) => k !== index).map((x) => x.region));
  const regions = PRICE_REGIONS.filter((g) => !used.has(g) || row?.region === g);
  if (row && !regions.includes(row.region)) regions.unshift(row.region);
  const set = (k: keyof Draft) => (val: string) => {
    setV((d) => ({ ...d, [k]: val }));
    setErr((e) => ({ ...e, [k]: undefined }));
  };

  const title =
    mode === 'add' ? 'Add Fuel Price' : mode === 'edit' ? 'Edit Fuel Price' : 'View Fuel Price';
  const subtitle =
    mode === 'add'
      ? 'Add the average price per litre for a region'
      : row
        ? `${row.region} · ${SAR(Number(row.rate))} / L`
        : '';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const rate = v.rate.trim();
    const next: Errors = {
      region: !v.region
        ? 'Select a region.'
        : used.has(v.region)
          ? 'This region already has a price.'
          : undefined,
      rate:
        rate === ''
          ? 'Enter the price per litre.'
          : !(Number(rate) > 0)
            ? 'Price must be more than 0.'
            : Number(rate) > 20
              ? 'Price looks too high (max SAR 20 / L).'
              : undefined,
      from: !v.from ? 'Select the date this price starts.' : undefined,
    };
    setErr(next);
    if (next.region || next.rate || next.from) return;
    const saved: FuelRate = {
      region: v.region,
      fuel: FUEL_TYPE,
      rate: Math.round(Number(rate) * 100) / 100,
      from: v.from,
      note: v.note.trim(),
    };
    const all = rates.slice();
    if (mode === 'add') all.push(saved);
    else if (index != null) all[index] = saved;
    saveRates(all);
    onSaved(
      mode === 'add' ? `Fuel price added for ${v.region}` : `Fuel price updated for ${v.region}`,
    );
  };

  return (
    <Drawer
      title={title}
      subtitle={subtitle}
      icon={mode === 'add' ? 'Plus' : mode === 'edit' ? 'Pencil' : 'Eye'}
      onClose={onClose}
      outsideClose
      isDirty={() =>
        !view &&
        (v.region !== start.region ||
          v.rate !== start.rate ||
          v.from !== start.from ||
          v.note !== start.note)
      }
      onReset={() => {
        setV(start);
        setErr({});
      }}
      formId="fp-form"
      submitLabel={mode === 'add' ? 'Add Fuel Price' : 'Save Changes'}
      footer={
        view ? (
          <>
            <button
              type="button"
              className="td-btn td-btn--ghost td-drawerx__reset"
              onClick={onClose}
            >
              Close
            </button>
            {!readOnly && (
              <button
                type="button"
                className="td-btn td-btn--primary td-drawerx__submit"
                onClick={onEdit}
              >
                Edit
              </button>
            )}
          </>
        ) : undefined
      }
    >
      <form id="fp-form" className="td-form" onSubmit={submit} noValidate>
        <FormSection title="Fuel Price" icon="Fuel" cols={3}>
          <Fx label="Country">
            <input value={COUNTRY} disabled />
          </Fx>
          <Fx label="Region" required error={err.region}>
            <Select
              value={v.region}
              onChange={set('region')}
              options={regions.map((g) => ({ value: g, label: g }))}
              placeholder="Region"
              disabled={view}
            />
          </Fx>
          <Fx label="Fuel Type">
            <input value={FUEL_TYPE} disabled />
          </Fx>
          <Fx label="Price per Litre (SAR)" required error={err.rate}>
            <input
              type="number"
              min="0.01"
              max="20"
              step="0.01"
              placeholder={view ? '' : 'e.g. 1.66'}
              value={v.rate}
              onChange={(e) => set('rate')(e.target.value)}
              disabled={view}
            />
          </Fx>
          <Fx label="Effective From" required error={err.from}>
            <input
              type="date"
              value={v.from}
              onChange={(e) => set('from')(e.target.value)}
              disabled={view}
            />
          </Fx>
          <Fx label="Notes" className="fp-span3">
            <input
              placeholder={view ? '' : 'Optional'}
              value={v.note}
              onChange={(e) => set('note')(e.target.value)}
              disabled={view}
            />
          </Fx>
        </FormSection>
      </form>
    </Drawer>
  );
}
