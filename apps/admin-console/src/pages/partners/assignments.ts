// Partner ⇄ product assignments, worked out once for both screens that show them: the partner's
// Assigned Products tab and the Product Tree's Partners tab. Both read the same rows, so they can
// never disagree.
//   Direct   = a PLATFORM -> partner row in core.subscriptions (one per partner and product).
//   Included = a product the partner gets only through a directly assigned product that is Active
//              or Trial (a package's members, "includes"): the Product Tree's bundle rules
//              (rules.grantedBy), the same ones the Partner Portal uses (rules.dealerProducts).
// A product that is assigned directly is never listed again as included, so there are no
// duplicate rows.
import type { DeviceRow, SubscriptionsRow } from '@iotify/data';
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

/**
 * Can this direct assignment stop (removed, or set to a status other than Active / Trial)?
 * Refused while the partner still holds stock for the product: devices it owns
 * (owner_dealer_id) for that product that are not yet at a company. Devices already at a company
 * stay with the customer and don't block. A product the partner still gets through another
 * Active / Trial assignment (a package that includes it) never blocks.
 * Returns the message to show when refused, and a note about devices at companies otherwise.
 */
export function assignmentStopCheck(
  rules: R,
  subs: SubscriptionsRow[],
  devices: DeviceRow[],
  sub: SubscriptionsRow,
  partnerName: string,
): { refused?: string; note?: string } {
  const dealerId = sub.buyer_id ?? '';
  const productId = sub.product_id ?? '';
  const others = subs.filter(
    (s) =>
      s.id !== sub.id &&
      s.seller_id === 'PLATFORM' &&
      s.buyer_id === dealerId &&
      rules.isActiveSubscription(s),
  );
  if (rules.grantedBy(others.map((s) => s.product_id ?? '')).has(productId)) return {};
  const held = devices.filter((d) => d.owner_dealer_id === dealerId && d.product_id === productId);
  const inStock = held.filter((d) => d.company_id == null).length;
  const atCompany = held.length - inStock;
  if (inStock)
    return {
      refused: `${partnerName} still holds ${inStock} device${inStock === 1 ? '' : 's'} for this product. Return them to EIT stock or reallocate them first.`,
    };
  return atCompany
    ? {
        note: `${atCompany} device${atCompany === 1 ? '' : 's'} for this product already at ${partnerName}'s customers stay with those customers.`,
      }
    : {};
}
