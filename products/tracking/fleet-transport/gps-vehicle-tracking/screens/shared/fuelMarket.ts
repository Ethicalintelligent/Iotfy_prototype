// Fuel and currency follow the company's country (14 Dec 2026, dev/irfan, the developer's request).
// The company's country is core.company.country_code (set in the Admin Console / Partner Portal).
// It decides the fuel price country, its regions, the default region prices, the price limit and
// the currency every fuel cost is shown in. Two markets exist: Saudi Arabia (SA, the original
// design) and India (IN). Any other country, or none, keeps Saudi Arabia (the look before this change).
//
// Loaded once per screen (screens/lazy.tsx, as the No Transmission threshold) and read synchronously
// by shared/fuel.ts, so no screen needs to pass it around. Kept free of heavy imports: lazy.tsx loads it.
import { useEffect } from 'react';
import { useCompany } from '@iotify/data';

export type MarketCode = 'SA' | 'IN';

export interface FuelMarket {
  code: MarketCode;
  /** ISO 4217 code, the key of the money texts in shared/locales (`fuel.money.<currency>`). */
  currency: 'SAR' | 'INR';
  /** Number grouping of amounts (India writes 1,23,456). */
  numberLocale: string;
  /** The three demo regions vehicles are spread over (shared/fuel.ts `regionOf`), most vehicles first. */
  regions: [string, string, string];
  /** Regions offered when adding a price (Fuel Pricing form). */
  priceRegions: string[];
  /** Region prices until the company sets its own (demo values, per litre, in the market's currency). */
  defaultRates: number[];
  /** Highest price per litre the Fuel Pricing form accepts. */
  maxRate: number;
  /** Placeholder of the price field. */
  ratePlaceholder: string;
  /** Browser key of the region price table (demo setting, no Neon table yet). */
  rateKey: string;
}

export const FUEL_MARKETS: Record<MarketCode, FuelMarket> = {
  SA: {
    code: 'SA',
    currency: 'SAR',
    numberLocale: 'en-US',
    regions: ['Riyadh', 'Dammam', 'Jeddah'],
    priceRegions: [
      'Riyadh',
      'Dammam',
      'Jeddah',
      'Makkah',
      'Madinah',
      'Khobar',
      'Dhahran',
      'Taif',
      'Tabuk',
      'Abha',
      'Buraidah',
      'Hail',
      'Jazan',
      'Najran',
      'Yanbu',
      'Al Jubail',
    ],
    defaultRates: [1.66, 1.68, 1.69],
    maxRate: 20,
    ratePlaceholder: '1.66',
    // v2: one price per region (v1 had a Diesel and a Petrol price per region). Unchanged name, so
    // prices already saved in this browser for Saudi Arabia stay.
    rateKey: 'iotify-fuel-rates-v2',
  },
  IN: {
    code: 'IN',
    currency: 'INR',
    numberLocale: 'en-IN',
    regions: ['Delhi', 'Mumbai', 'Chennai'],
    priceRegions: [
      'Delhi',
      'Mumbai',
      'Chennai',
      'Kolkata',
      'Bengaluru',
      'Hyderabad',
      'Pune',
      'Ahmedabad',
      'Jaipur',
      'Lucknow',
      'Kochi',
      'Chandigarh',
      'Bhopal',
      'Patna',
      'Bhubaneswar',
      'Guwahati',
    ],
    defaultRates: [87.62, 90.03, 92.39],
    maxRate: 200,
    ratePlaceholder: '87.62',
    rateKey: 'iotify-fuel-rates-v2-IN',
  },
};

/** The market of a company country code (SA when unknown or empty). */
export const marketOf = (countryCode: string | null | undefined): FuelMarket =>
  FUEL_MARKETS[String(countryCode ?? '').trim().toUpperCase() as MarketCode] ?? FUEL_MARKETS.SA;

let current: FuelMarket = FUEL_MARKETS.SA;

/** The market now in force. */
export const fuelMarket = (): FuelMarket => current;

/** Puts a company's country in force (tests, and the loader below). */
export function setFuelMarket(countryCode: string | null | undefined): void {
  current = marketOf(countryCode);
}

/**
 * Loads the company's country and puts its market in force. `ready` is false until it is read (or
 * could not be read: then Saudi Arabia is used), so a screen can wait before it shows any price.
 */
export function useCompanyMarket(companyId: string | number | null | undefined): {
  code: MarketCode;
  ready: boolean;
} {
  const id = companyId == null || companyId === '' ? null : Number(companyId);
  const usable = id != null && Number.isFinite(id);
  const q = useCompany(usable ? { id } : undefined, { enabled: usable });
  const code = (q.data?.[0]?.country_code ?? null) as string | null;
  const done = !usable || !!q.data || !!q.error;
  // set during render too, so the first render of the page already uses the loaded country
  if (done) setFuelMarket(code);
  useEffect(() => {
    if (done) setFuelMarket(code);
  }, [done, code]);
  return { code: marketOf(code).code, ready: done };
}
