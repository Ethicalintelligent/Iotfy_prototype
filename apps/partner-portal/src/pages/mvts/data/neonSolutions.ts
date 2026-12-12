// Partner Admin › Customers › Plan and solutions → Neon. The design's solutions live in this browser
// (store.ts), but the customer apps read a company's products from core.subscriptions. So adding,
// renewing or removing a solution that the customer apps act on writes that subscription for the
// real company paired with the design company (REAL_COMPANY). Today: GPS Fuel Monitoring = the
// Fuel Monitoring add-on N005 of GPS Vehicle Tracking (fuel dashboard, fuel details, fuel alerts,
// reports and Fuel Pricing in the customer app only when it is Active).
import { useCallback } from 'react';
import { useSaveBatch, useSubscriptions } from '@iotify/data';
import { nextId } from '@iotify/app-kit';
import { DEALER_PARTNER, PARTNER, REAL_COMPANY } from './store';

/** Design solution key → the core.nodes product the customer apps check. */
export const SOLUTION_PRODUCT: Record<string, string> = { fm: 'N005' };

/** The signed-in partner's dealer (seller of a new subscription): EIT Direct DL1, Falcon DL2. */
const seller = () =>
  Object.entries(DEALER_PARTNER).find(([, p]) => p === PARTNER)?.[0] ?? 'DL1';

/**
 * `sync(companyId, solution, active, start?)` sets the real company's subscription Active or Ended.
 * Resolves to null when nothing needs writing (solution not tied to a product, company not paired),
 * else to true once saved. Rejects with Neon's error when the save fails.
 */
export function useSolutionSync() {
  const subs = useSubscriptions();
  const save = useSaveBatch();
  const rows = subs.data;
  const { mutateAsync } = save;
  return useCallback(
    async (companyId: string, solution: string, active: boolean, start?: string) => {
      const product = SOLUTION_PRODUCT[solution];
      const buyer = REAL_COMPANY[companyId];
      if (!product || buyer == null) return null;
      const all = rows ?? [];
      const mine = all.filter(
        (r) => r.buyer_id === String(buyer) && r.product_id === product && r.asset_id == null,
      );
      const status = active ? 'Active' : 'Ended';
      if (mine.length) {
        if (mine.every((r) => r.status === status)) return null;
        await mutateAsync({
          updates: [{ table: 'subscriptions', rows: mine.map((r) => ({ id: r.id, status })) }],
        });
        return true;
      }
      if (!active) return null;
      await mutateAsync({
        upserts: [
          {
            table: 'subscriptions',
            rows: [
              {
                id: nextId('SUB', all),
                seller_id: seller(),
                buyer_id: String(buyer),
                product_id: product,
                qty: 1,
                start: start || new Date().toISOString().slice(0, 10),
                status: 'Active',
              },
            ],
          },
        ],
      });
      return true;
    },
    [rows, mutateAsync],
  );
}
