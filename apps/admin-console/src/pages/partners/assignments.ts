// Partner ⇄ product assignments, worked out once for both screens that show them: the partner's
// Assigned Products tab and the Product Tree's Partners tab. Both read the same rows, so they can
// never disagree.
//   Direct   = a PLATFORM -> partner row in core.subscriptions (one per partner and product).
//   Included = a product the partner gets only through a directly assigned product that is Active
//              or Trial (a package's members, "includes"): the Product Tree's bundle rules
//              (rules.grantedBy), the same ones the Partner Portal uses (rules.dealerProducts).
// A product that is assigned directly is never listed again as included, so there are no
// duplicate rows.
import type { SubscriptionsRow } from '@iotify/data';
import type { R } from '../product-tree/stats';

export interface Assignment {
  /** Unique row key: the subscription id, or `inc:<partner>:<product>`. */
  key: string;
  dealerId: string;
  productId: string;
  /** The PLATFORM -> partner row; only for a direct assignment. */
  sub?: SubscriptionsRow;
  /** Included only: the directly assigned products that bring it. */
  through: string[];
}

export function partnerAssignments(rules: R, subs: SubscriptionsRow[]): Assignment[] {
  const platform = subs.filter((s) => s.seller_id === 'PLATFORM' && s.buyer_id && s.product_id);
  const out: Assignment[] = platform.map((s) => ({
    key: s.id,
    dealerId: s.buyer_id!,
    productId: s.product_id!,
    sub: s,
    through: [],
  }));
  const byDealer = new Map<string, SubscriptionsRow[]>();
  platform.forEach((s) => byDealer.set(s.buyer_id!, [...(byDealer.get(s.buyer_id!) ?? []), s]));
  byDealer.forEach((rows, dealerId) => {
    const direct = new Set(rows.map((s) => s.product_id!));
    const included = new Map<string, string[]>();
    rows
      .filter((s) => rules.isActiveSubscription(s))
      .forEach((s) =>
        rules.grantedBy([s.product_id!]).forEach((p) => {
          if (direct.has(p) || rules.node(p)?.type === 'Group') return;
          included.set(p, [...(included.get(p) ?? []), s.product_id!]);
        }),
      );
    included.forEach((through, productId) =>
      out.push({ key: `inc:${dealerId}:${productId}`, dealerId, productId, through }),
    );
  });
  return out;
}
