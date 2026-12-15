// IT-0089. "Fuel Price per Litre" pop-up, shared by the Dashboard's Fuel tab and Grid View: the
// approved fuel design's EIT_FUEL_RATES_EDIT, same markup and styles, in React. The region price
// table is a demo setting kept in this browser (shared/fuel.ts); a vehicle's own price is its
// Cost/Liter in gps.vehicle_details, saved through the caller's onSaveOwn.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '@iotify/ui';
import { useAuth } from '@iotify/auth';
import { recordRateDiff, ROLE_WORDS } from './fuelPriceLog';
import { NS } from './locales';
import { Dropdown, ScopeAs } from '../smart-track/kit';
import '../grid/dropdown.css';
import './fuel-price-dialog.css';
import {
  currencyText,
  FUEL_TYPE,
  fuelCost,
  fuelRegions,
  fuelTypeLabel,
  loadRates,
  regionLabel,
  regionOf,
  saveRates,
  SAR,
  type FuelRate,
} from './fuel';

/** A vehicle as the pop-up needs it: for the Vehicles column and the own-price box. */
export interface PriceVehicle {
  id: string;
  plate: string;
  fuelType: string;
  ownRate?: number | null;
}

const font = '"Instrument Sans","Inter",-apple-system,"Segoe UI",sans-serif';
/** The pop-up's Fuel column: always Diesel, greyed out (11 Dec 2026, the developer's request).
 *  Display only: the stored rows keep their fuel value (prices match on region only). */
const POPUP_FUEL = 'Diesel';
// One text scale (11 Dec 2026, the developer's rule for the fuel screens): title 14px bold, sub text
// 12px regular, column labels 12px semibold, fields and buttons 13px, all Instrument Sans.
const row5 = {
  display: 'grid',
  gridTemplateColumns: '1.3fr 1fr 1fr 100px 40px',
  gap: 8,
  alignItems: 'center',
} as const;

export function FuelPriceDialog({
  vehicles,
  plate,
  onClose,
  onSaved,
  onSaveOwn,
}: {
  /** The company's vehicles (for how many use each price). */
  vehicles: PriceVehicle[];
  /** Opened for one vehicle: also shows its rate and its own price. */
  plate?: string | null;
  onClose: () => void;
  onSaved?: () => void;
  /** Saves the vehicle's own price (null = use the region price). */
  onSaveOwn?: (vehicleId: string, rate: number | null) => Promise<void>;
}) {
  const [rows, setRows] = useState(() => loadRates().map((r) => ({ ...r, rate: String(r.rate) })));
  const veh = plate ? (vehicles.find((v) => v.plate === plate) ?? null) : null;
  const [own, setOwn] = useState(veh?.ownRate ? String(veh.ownRate) : '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const t = useT(NS);
  const auth = useAuth();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Esc in an open dropdown list closes only the list
      if ((e.target as Element | null)?.closest?.('.td-pop__menu')) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey, true);
    root.current?.querySelector<HTMLInputElement>('[data-own], [data-k="rate"]')?.focus();
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const parsed = (): FuelRate[] => rows.map((r) => ({ ...r, rate: Number(r.rate) }));
  const pr = parsed();
  const used = pr.map(() => 0);
  vehicles.forEach((v) => {
    if (v.ownRate && v.ownRate > 0) return;
    const c = fuelCost(v, v.fuelType, pr, true);
    if (c.row != null && c.row >= 0) used[c.row]!++;
  });
  const set = (i: number, k: 'region' | 'fuel' | 'rate', val: string) => {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: val } : r)));
    setErr('');
  };
  const save = async () => {
    const seen = new Set<string>();
    let bad = '';
    rows.forEach((r) => {
      const k = r.region;
      if (seen.has(k)) bad = t('priceDialog.errTwice', { region: regionLabel(r.region) });
      seen.add(k);
      if (!(Number(r.rate) > 0)) bad = bad || t('priceDialog.errPrice');
    });
    if (own !== '' && !(Number(own) > 0))
      bad = bad || t('priceDialog.errOwn');
    if (bad) return setErr(bad);
    setBusy(true);
    try {
      if (veh && onSaveOwn) {
        const next = own === '' ? null : Number(own);
        if (next !== (veh.ownRate ?? null)) await onSaveOwn(veh.id, next);
      }
      const before = loadRates();
      saveRates(parsed());
      // The change log (Reports › Fuel Pricing Change Report).
      recordRateDiff(before, parsed(), {
        byName: auth.user?.name || auth.user?.email || '',
        byEmail: auth.user?.email || '',
        byRole: (auth.role && ROLE_WORDS[auth.role]) || '',
        source: 'Fuel price pop-up',
      });
      onClose();
      onSaved?.();
    } catch (e) {
      // Neon's exact error text (root CLAUDE.md §4).
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  let vehBox = null;
  if (veh) {
    const c2 =
      own && Number(own) > 0
        ? { rate: Number(own), basis: t('priceDialog.basisOwnHere') }
        : fuelCost(veh, veh.fuelType, pr, true);
    vehBox = (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0,1fr) 220px',
          gap: 14,
          alignItems: 'end',
          padding: 14,
          borderRadius: 12,
          background: '#E6F5EF',
          boxShadow: 'inset 0 0 0 1px #C6EBD8',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>{veh.plate}</div>
          <div style={{ fontSize: 12, color: '#2B3644', marginTop: 2 }}>
            {regionLabel(regionOf(veh))} · {fuelTypeLabel(POPUP_FUEL)}
          </div>
          <div style={{ fontSize: 12, marginTop: 8 }}>
            {t('priceDialog.rateInUse')}{' '}
            <b>{c2.rate ? t('fuel.perL', { v: SAR(c2.rate) }) : t('priceDialog.notSet')}</b>{' '}
            <span style={{ color: '#4B5563' }}>({c2.basis})</span>
          </div>
        </div>
        <label
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 5,
            fontSize: 12,
            fontWeight: 600,
            color: '#2B3644',
          }}
        >
          {t('priceDialog.ownRate', { cur: currencyText() })}
          <input
            data-own="1"
            type="number"
            min="0"
            step="0.01"
            value={own}
            placeholder={t('priceDialog.useRegion')}
            onChange={(e) => {
              setOwn(e.target.value);
              setErr('');
            }}
            disabled={!onSaveOwn}
            style={{
              height: 36,
              padding: '0 10px',
              border: 'none',
              borderRadius: 8,
              background: '#fff',
              boxShadow: 'inset 0 0 0 1px #A9D8C3',
              fontFamily: font,
              fontSize: 13,
              fontWeight: 600,
              color: '#0B1B2B',
            }}
          />
        </label>
      </div>
    );
  }

  // ScopeAs: the dropdown lists open in Grid's portal with Grid's themed look (grid/dropdown.css),
  // wherever the pop-up is opened from (Dashboard, Grid View, Alerts).
  return createPortal(
    <ScopeAs scope="st-grid">
    <div
      ref={root}
      id="eit-fuel-rates-pop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9500,
        display: 'grid',
        placeItems: 'center',
        fontFamily: font,
        color: '#0B1B2B',
      }}
    >
      <div
        onClick={onClose}
        style={{ position: 'absolute', inset: 0, background: 'rgba(1,21,44,.5)' }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('priceDialog.aria')}
        style={{
          position: 'relative',
          width: 'min(860px, calc(100vw - 32px))',
          maxHeight: 'calc(100vh - 48px)',
          display: 'flex',
          flexDirection: 'column',
          background: '#fff',
          borderRadius: 16,
          boxShadow: '0 24px 60px rgba(1,21,44,.35)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '16px 18px',
            borderBottom: '1px solid #EEF0F3',
          }}
        >
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: '#E6F5EF',
              color: '#0B9467',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18" />
              <path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5" />
            </svg>
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, lineHeight: '18px', fontWeight: 700 }}>
              {t('priceDialog.title')}
            </div>
            <div style={{ fontSize: 12, lineHeight: '16px', fontWeight: 400, color: '#4B5563' }}>
              {t('priceDialog.subtitle')}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('priceDialog.close')}
            style={{
              width: 36,
              height: 36,
              border: 'none',
              borderRadius: 10,
              background: '#fff',
              boxShadow: 'inset 0 0 0 1px #D5DAE0',
              cursor: 'pointer',
              fontSize: 17,
              lineHeight: 1,
              color: '#0B1B2B',
            }}
          >
            ×
          </button>
        </div>
        <div
          style={{
            padding: '16px 18px',
            overflow: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          {vehBox}
          <div
            style={{
              ...row5,
              fontSize: 12,
              fontWeight: 600,
              color: '#4B5563',
              padding: '0 2px',
            }}
          >
            <span>{t('priceDialog.colRegion')}</span>
            <span>{t('priceDialog.colFuel')}</span>
            <span>{t('priceDialog.colAvg', { cur: currencyText() })}</span>
            <span>{t('priceDialog.colVehicles')}</span>
            <span />
          </div>
          {rows.map((r, i) => (
            <div key={i} style={row5}>
              {/* The page's own themed dropdown, not the browser's list (11 Dec 2026; fuel-price-dialog.css). */}
              <Dropdown
                value={r.region}
                onChange={(v) => set(i, 'region', v)}
                options={[...new Set([...fuelRegions(), r.region])].map((x) => ({
                  value: x,
                  label: regionLabel(x),
                }))}
                block
                fit
                searchable={false}
                menuClassName="fp-menu"
                aria-label={t('priceDialog.ariaRegion')}
              />
              <Dropdown
                value={POPUP_FUEL}
                onChange={() => {}}
                options={[{ value: POPUP_FUEL, label: fuelTypeLabel(POPUP_FUEL) }]}
                disabled
                block
                aria-label={t('priceDialog.ariaFuelType')}
                title={t('priceDialog.fixedType', { t: fuelTypeLabel(POPUP_FUEL) })}
              />
              <input
                data-k="rate"
                type="number"
                min="0"
                step="0.01"
                value={r.rate}
                aria-label={t('priceDialog.ariaRate', { cur: currencyText() })}
                onChange={(e) => set(i, 'rate', e.target.value)}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  height: 34,
                  padding: '0 8px',
                  border: 'none',
                  borderRadius: 8,
                  background: '#fff',
                  boxShadow: `inset 0 0 0 1px ${Number(r.rate) > 0 ? '#D5DAE0' : '#F2A3A3'}`,
                  fontFamily: font,
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#0B1B2B',
                }}
              />
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: used[i] ? '#0B9467' : '#8A94A6',
                }}
              >
                {used[i]
                  ? t(used[i]! > 1 ? 'priceDialog.vehicleMany' : 'priceDialog.vehicleOne', { n: used[i] })
                  : t('priceDialog.none')}
              </span>
              <button
                type="button"
                onClick={() => {
                  setRows((rs) => rs.filter((_, j) => j !== i));
                  setErr('');
                }}
                aria-label={t('priceDialog.deletePrice')}
                title={t('priceDialog.deletePrice')}
                style={{
                  width: 34,
                  height: 34,
                  border: 'none',
                  borderRadius: 8,
                  background: '#FDECEC',
                  color: '#E1181B',
                  cursor: 'pointer',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                </svg>
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              setRows((rs) => [
                ...rs,
                {
                  region: veh ? regionOf(veh) : fuelRegions()[0]!,
                  fuel: FUEL_TYPE,
                  from: new Date().toISOString().slice(0, 10),
                  rate: '',
                },
              ]);
              setErr('');
            }}
            style={{
              alignSelf: 'flex-start',
              height: 34,
              padding: '0 14px',
              border: 'none',
              borderRadius: 8,
              background: '#E6F5EF',
              boxShadow: 'inset 0 0 0 1.5px #A9D8C3',
              color: '#0B6E58',
              fontFamily: font,
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {t('priceDialog.addRegion')}
          </button>
          <div style={{ fontSize: 12, lineHeight: '16px', fontWeight: 400, color: '#4B5563' }}>
            {t('priceDialog.note')}
          </div>
          {err && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: '#FDECEC',
                color: '#B42318',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {err}
            </div>
          )}
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
            padding: '14px 18px',
            borderTop: '1px solid #EEF0F3',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              height: 38,
              padding: '0 18px',
              border: 'none',
              borderRadius: 10,
              background: '#fff',
              boxShadow: 'inset 0 0 0 1.5px #D7DAE0',
              fontFamily: font,
              fontSize: 13,
              fontWeight: 600,
              color: '#0B1B2B',
              cursor: 'pointer',
            }}
          >
            {t('priceDialog.cancel')}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={busy}
            style={{
              height: 38,
              padding: '0 22px',
              border: 'none',
              borderRadius: 10,
              background: 'linear-gradient(90deg,#009863,#005965)',
              boxShadow: 'inset 0 0 0 1.5px #03AD86',
              fontFamily: font,
              fontSize: 13,
              fontWeight: 600,
              color: '#fff',
              cursor: 'pointer',
            }}
          >
            {t('priceDialog.save')}
          </button>
        </div>
      </div>
    </div>
    </ScopeAs>,
    document.body,
  );
}
