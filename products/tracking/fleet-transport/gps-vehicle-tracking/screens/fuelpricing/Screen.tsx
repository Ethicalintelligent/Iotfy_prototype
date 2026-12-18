// Manage › Fuel Pricing (IT-0092, 9 Dec 2026; rebuilt 10 Dec 2026 from the developer's
// `Documents/fuel/EIT Fuel monitoring — Full Prototype.html` of 10 Dec 16:22, "Fuel Pricing:
// Manage-style grid with Add / Edit / View forms (same look as the other Manage modules)").
// The page uses Manage's own grid (search, Freeze Columns, Columns, Export, column menus, filter
// row, paging), side drawer and delete confirmation, so it looks like the other Manage modules.
// One price per region (one fuel type, "Fuel"). The prices are the shared region price table
// (screens/shared/fuel.ts, also edited in Grid View › Avg fuel price › Edit): a demo setting kept
// in this browser until it has a Neon table (the developer kept browser storage on 10 Dec 2026).
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ScreenContext } from '@iotify/app-kit';
import { activeLanguage, tr } from '@iotify/ui';
import { Icon, SmartTrackPage } from '../smart-track/kit';
import { DataGrid, type GridColumn } from '../manage/grid/DataGrid';
import { Confirm, Drawer, Fx, FormSection, Select, useToast } from '../manage/ui';
import {
  currencyText,
  FUEL_TYPE,
  priceRegions,
  SAR,
  firstOfMonth,
  fuelTypeLabel,
  regionLabel,
  saveRates,
  useFuelRates,
  saveDefaultPrice,
  useDefaultFuelPrice,
  type DefaultFuelPrice,
  type FuelRate,
} from '../shared/fuel';
import '../manage/manage.css';
import '../manage/manage.fix.css';
import './fuelpricing.css';
import '../shared/header-26.css';
import '../shared/compact-spacing.css';
import { NS } from './locales';
import { monthShort } from '../shared/time';
import { useFuelMonitoring } from '../shared/fuelAccess';
import { fuelMarket } from '../shared/fuelMarket';
import { useAuth } from '@iotify/auth';
import { recordPriceChange, ROLE_WORDS, snapshot, type PriceChange } from '../shared/fuelPriceLog';

/** Who is saving, for the Fuel Pricing Change Report (shared/fuelPriceLog.ts). */
type Who = Pick<PriceChange, 'byName' | 'byEmail' | 'byRole' | 'source'>;

const t = (key: string, opts?: Record<string, unknown>) => tr(NS, key, opts);
/** The company's country as shown (Saudi Arabia or India, shared/fuelMarket.ts). */
const country = () => t(`country.${fuelMarket().code}`);
/** "SAR 1.66 / L" in the language shown. */
const perL = (rate: number) => tr('vts-shared', 'fuel.perL', { v: SAR(rate) });

interface Row {
  i: number;
  no: number;
  region: string;
  fuel: string;
  rate: number;
  fromIso: string;
  /** Start time (HH:mm), empty on rows saved before 18 Dec 2026. */
  time: string;
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** The time now as "HH:mm" (the form's starting Time). */
const nowTime = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
/** "01 Dec 2026", as the design's fmtD (Arabic month names in Arabic). */
const fmtDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  if (activeLanguage() === 'ar')
    return `${String(d.getDate()).padStart(2, '0')} ${monthShort(d.getMonth() + 1)} ${d.getFullYear()}`;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

/** "12:00 AM" from "HH:mm" (no time = the start of the day). */
const fmtTime = (hm: string) => {
  const [h = 0, m = 0] = (hm || '00:00').split(':').map(Number);
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${t(h < 12 ? 'am' : 'pm')}`;
};

type Mode = 'add' | 'edit' | 'view';
interface Draft {
  region: string;
  rate: string;
  from: string;
  time: string;
  note: string;
}
type Errors = Partial<Record<'region' | 'rate' | 'from' | 'time', string>>;

/**
 * Fuel Pricing is part of Fuel Monitoring (N005): the menu hides it for other companies
 * (spec.menuNeeds), and its address opens the Dashboard instead.
 */
export default function FuelPricingScreen(ctx: ScreenContext) {
  const fuelOn = useFuelMonitoring(ctx.companyId);
  const { onNavigate } = ctx;
  useEffect(() => {
    if (!fuelOn) onNavigate?.('dash');
  }, [fuelOn, onNavigate]);
  return fuelOn ? <FuelPricingPage {...ctx} /> : null;
}

function FuelPricingPage({ readOnly }: ScreenContext) {
  const rates = useFuelRates();
  const auth = useAuth();
  const who: Who = {
    byName: auth.user?.name || auth.user?.email || '',
    byEmail: auth.user?.email || '',
    byRole: (auth.role && ROLE_WORDS[auth.role]) || '',
    source: 'Fuel Pricing',
  };
  const toast = useToast(2200);
  const [open, setOpen] = useState<{ mode: Mode; i: number | null } | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [defOpen, setDefOpen] = useState(false);
  const def = useDefaultFuelPrice();

  const rows = useMemo<Row[]>(
    () =>
      rates.map((r, i) => ({
        i,
        no: i + 1,
        region: r.region,
        fuel: r.fuel || FUEL_TYPE,
        rate: Number(r.rate),
        fromIso: r.from || firstOfMonth(),
        time: r.time || '',
      })),
    [rates],
  );

  const columns = useMemo<GridColumn<Row>[]>(
    () => [
      {
        key: 'no',
        label: t('col.no'),
        width: 104,
        filter: 'number',
        value: (r) => String(r.no),
        sortValue: (r) => r.no,
      },
      // 18 Dec 2026 (the developer's screenshot): Date | Time | Country | City | Fuel Type | Price.
      {
        key: 'from',
        label: t('col.date'),
        width: 150,
        strong: true,
        value: (r) => fmtDate(r.fromIso),
        sortValue: (r) => `${r.fromIso} ${r.time || '00:00'}`,
      },
      {
        key: 'time',
        label: t('col.time'),
        width: 130,
        value: (r) => fmtTime(r.time),
        sortValue: (r) => r.time || '00:00',
      },
      { key: 'country', label: t('col.country'), width: 150, value: () => country() },
      { key: 'region', label: t('col.region'), width: 150, value: (r) => regionLabel(r.region) },
      {
        key: 'fuel',
        label: t('col.fuelType'),
        width: 140,
        value: (r) => fuelTypeLabel(r.fuel),
        render: (r) => (
          <span className="fp-fuel">
            <span className="fp-dot" />
            {fuelTypeLabel(r.fuel)}
          </span>
        ),
      },
      {
        key: 'price',
        label: t('col.price'),
        width: 170,
        value: (r) => perL(r.rate),
        sortValue: (r) => r.rate,
        render: (r) => <b>{perL(r.rate)}</b>,
      },
    ],
    [],
  );

  const remove = (r: Row) => {
    const gone = rates[r.i];
    saveRates(rates.filter((_, k) => k !== r.i));
    if (gone) recordPriceChange({ action: 'Deleted', before: snapshot(gone), after: null, ...who });
    setDeleting(null);
    toast.show(t('deleted', { region: regionLabel(r.region) }));
  };

  return (
    <SmartTrackPage scope="st-manage">
      <DataGrid
        rows={rows}
        rowKey={(r) => `${r.i}|${r.region}`}
        rowLabel={(r) => `${regionLabel(r.region)} · ${perL(r.rate)}`}
        columns={columns}
        plural={t('plural')}
        searchPlaceholder={t('search')}
        title={
          <>
            <span className="fp-note">
              <Icon name="Layers" size={14} />
              {t('note')}
            </span>
            {/* Default price (18 Dec 2026, the developer's screenshot): opens the Default Fuel Price drawer. */}
            <button
              type="button"
              className={def ? 'fp-def is-set' : 'fp-def'}
              onClick={() => setDefOpen(true)}
              disabled={!!readOnly && !def}
            >
              <Icon name="Wallet" size={14} />
              <span>{t('def.chip')}</span>
              <b>{def ? perL(def.rate) : t('def.notSet')}</b>
              {!readOnly && <em>{def ? t('def.edit') : t('def.set')}</em>}
            </button>
          </>
        }
        addLabel={readOnly ? undefined : t('add')}
        onAdd={readOnly ? undefined : () => setOpen({ mode: 'add', i: null })}
        onView={(r) => setOpen({ mode: 'view', i: r.i })}
        viewTitle={t('viewTitle')}
        onEdit={readOnly ? undefined : (r) => setOpen({ mode: 'edit', i: r.i })}
        onDelete={readOnly ? undefined : (r) => setDeleting(r)}
        emptyText={t('empty')}
      />
      {open && (
        <PriceDrawer
          key={`${open.mode}-${open.i ?? 'new'}`}
          mode={open.mode}
          index={open.i}
          rates={rates}
          readOnly={!!readOnly}
          who={who}
          onClose={() => setOpen(null)}
          onEdit={() => setOpen({ mode: 'edit', i: open.i })}
          onSaved={(msg) => {
            setOpen(null);
            toast.show(msg);
          }}
        />
      )}
      {defOpen && (
        <DefaultDrawer
          current={def}
          readOnly={!!readOnly}
          onClose={() => setDefOpen(false)}
          onSaved={() => {
            setDefOpen(false);
            toast.show(t('def.saved'));
          }}
        />
      )}
      {deleting && (
        <Confirm
          title={t('confirmTitle')}
          message={t('confirmMessage', { label: `${regionLabel(deleting.region)} · ${perL(deleting.rate)}` })}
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
  who,
  onClose,
  onEdit,
  onSaved,
}: {
  mode: Mode;
  index: number | null;
  rates: FuelRate[];
  readOnly: boolean;
  who: Who;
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
        time: row.time || '',
        note: row.note || '',
      }
    : { region: '', rate: '', from: today(), time: nowTime(), note: '' };
  const [v, setV] = useState<Draft>(start);
  const [err, setErr] = useState<Errors>({});
  // A city can have several prices over time (18 Dec 2026); only one per date and time.
  const regions = priceRegions();
  if (row && !regions.includes(row.region)) regions.unshift(row.region);
  const clash = (d: Draft) =>
    rates.some(
      (x, k) =>
        k !== index &&
        x.region === d.region &&
        (x.from || firstOfMonth()) === d.from &&
        (x.time || '00:00') === (d.time || '00:00'),
    );
  const set = (k: keyof Draft) => (val: string) => {
    setV((d) => ({ ...d, [k]: val }));
    setErr((e) => ({ ...e, [k]: undefined }));
  };

  const title = t(`title.${mode}`);
  const subtitle =
    mode === 'add'
      ? t('subtitleAdd')
      : row
        ? `${regionLabel(row.region)} · ${perL(Number(row.rate))}`
        : '';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const rate = v.rate.trim();
    const next: Errors = {
      region: !v.region
        ? t('err.region')
        : clash(v)
          ? t('err.regionTaken')
          : undefined,
      rate:
        rate === ''
          ? t('err.rate')
          : !(Number(rate) > 0)
            ? t('err.rateZero')
            : Number(rate) > fuelMarket().maxRate
              ? t('err.rateHigh', { max: SAR(fuelMarket().maxRate) })
              : undefined,
      from: !v.from ? t('err.from') : undefined,
      time: !v.time ? t('err.time') : undefined,
    };
    setErr(next);
    if (next.region || next.rate || next.from || next.time) return;
    const saved: FuelRate = {
      region: v.region,
      fuel: FUEL_TYPE,
      rate: Math.round(Number(rate) * 100) / 100,
      from: v.from,
      time: v.time,
      note: v.note.trim(),
    };
    const all = rates.slice();
    if (mode === 'add') all.push(saved);
    else if (index != null) all[index] = saved;
    saveRates(all);
    // The change log (Fuel Pricing Change Report): an Edit that changes nothing is not recorded.
    const before = row ? snapshot(row) : null;
    const after = snapshot(saved);
    if (!before || JSON.stringify(before) !== JSON.stringify(after))
      recordPriceChange({ action: mode === 'add' ? 'Added' : 'Edited', before, after, ...who });
    onSaved(
      t(mode === 'add' ? 'added' : 'updated', { region: regionLabel(v.region) }),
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
          v.time !== start.time ||
          v.note !== start.note)
      }
      onReset={() => {
        setV(start);
        setErr({});
      }}
      formId="fp-form"
      submitLabel={mode === 'add' ? t('add') : t('saveChanges')}
      footer={
        view ? (
          <>
            <button
              type="button"
              className="td-btn td-btn--ghost td-drawerx__reset"
              onClick={onClose}
            >
              {t('close')}
            </button>
            {!readOnly && (
              <button
                type="button"
                className="td-btn td-btn--primary td-drawerx__submit"
                onClick={onEdit}
              >
                {t('edit')}
              </button>
            )}
          </>
        ) : undefined
      }
    >
      <form id="fp-form" className="td-form" onSubmit={submit} noValidate>
        <FormSection title={t('section')} icon="Fuel" cols={3}>
          {/* 18 Dec 2026 (the developer's screenshot): Date | Time | Country, City | Price per Litre,
              Notes across the form. Fuel Type removed the same day (prompt P-0027); the price is
              still saved as the one fuel type and the grid keeps its Fuel Type column. */}
          <Fx label={t('field.from')} required error={err.from}>
            <input
              type="date"
              value={v.from}
              onChange={(e) => set('from')(e.target.value)}
              disabled={view}
            />
          </Fx>
          <Fx label={t('field.time')} required error={err.time}>
            <input
              type="time"
              value={v.time}
              onChange={(e) => set('time')(e.target.value)}
              disabled={view}
            />
          </Fx>
          <Fx label={t('field.country')}>
            <input value={country()} disabled />
          </Fx>
          <Fx label={t('field.region')} required error={err.region}>
            <Select
              value={v.region}
              onChange={set('region')}
              options={regions.map((g) => ({ value: g, label: regionLabel(g) }))}
              placeholder={t('regionPh')}
              disabled={view}
            />
          </Fx>
          <Fx label={t('field.price', { cur: currencyText() })} required error={err.rate}>
            <input
              type="number"
              min="0.01"
              max={fuelMarket().maxRate}
              step="0.01"
              placeholder={view ? '' : t('pricePh', { v: fuelMarket().ratePlaceholder })}
              value={v.rate}
              onChange={(e) => set('rate')(e.target.value)}
              disabled={view}
            />
          </Fx>
          <Fx label={t('field.notes')} className="fp-span3">
            <input
              placeholder={view ? '' : t('optional')}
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

/** Default Fuel Price drawer (18 Dec 2026, the developer's screenshot): used before the first price starts. */
function DefaultDrawer({
  current,
  readOnly,
  onClose,
  onSaved,
}: {
  current: DefaultFuelPrice | null;
  readOnly: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const start = { rate: current ? String(current.rate) : '', note: current?.note || '' };
  const [v, setV] = useState(start);
  const [err, setErr] = useState<string | undefined>();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const rate = v.rate.trim();
    const problem =
      rate === ''
        ? t('err.rate')
        : !(Number(rate) > 0)
          ? t('err.rateZero')
          : Number(rate) > fuelMarket().maxRate
            ? t('err.rateHigh', { max: SAR(fuelMarket().maxRate) })
            : undefined;
    setErr(problem);
    if (problem) return;
    saveDefaultPrice({ rate: Math.round(Number(rate) * 100) / 100, note: v.note.trim() });
    onSaved();
  };
  return (
    <Drawer
      title={t('def.title')}
      subtitle={t('def.subtitle')}
      icon="Pencil"
      onClose={onClose}
      outsideClose
      isDirty={() => !readOnly && (v.rate !== start.rate || v.note !== start.note)}
      onReset={() => {
        setV(start);
        setErr(undefined);
      }}
      formId="fp-def-form"
      submitLabel={t('saveChanges')}
      footer={
        readOnly ? (
          <button type="button" className="td-btn td-btn--ghost td-drawerx__reset" onClick={onClose}>
            {t('close')}
          </button>
        ) : undefined
      }
    >
      <form id="fp-def-form" className="td-form" onSubmit={submit} noValidate>
        <FormSection title={t('def.section')} icon="Fuel" cols={3}>
          <Fx label={t('field.country')}>
            <input value={country()} disabled />
          </Fx>
          <Fx label={t('field.fuelType')}>
            <input value={fuelTypeLabel(FUEL_TYPE)} disabled />
          </Fx>
          <Fx label={t('field.price', { cur: currencyText() })} required error={err}>
            <input
              type="number"
              min="0.01"
              max={fuelMarket().maxRate}
              step="0.01"
              placeholder={readOnly ? '' : t('pricePh', { v: fuelMarket().ratePlaceholder })}
              value={v.rate}
              onChange={(e) => {
                setV((d) => ({ ...d, rate: e.target.value }));
                setErr(undefined);
              }}
              disabled={readOnly}
            />
          </Fx>
          <Fx label={t('field.notes')} className="fp-span3">
            <input
              placeholder={readOnly ? '' : t('optional')}
              value={v.note}
              onChange={(e) => setV((d) => ({ ...d, note: e.target.value }))}
              disabled={readOnly}
            />
          </Fx>
        </FormSection>
      </form>
    </Drawer>
  );
}
