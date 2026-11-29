/**
 * Weight-based shipping (Australia Post Parcel Post, Australia only).
 *
 * Used by BOTH the cart drawer and the checkout function, so the two always
 * agree. All the numbers live in SHIPPING_CONFIG: change them there, not in
 * the logic below. Item weights live on each product in products.ts.
 *
 * Keep imports in this file relative and ending in .js: the Vercel function
 * loads it directly, and "@/..." paths don't work there.
 */
export const SHIPPING_CONFIG = {
  /** The satchel, added once per order. */
  satchelWeightGrams: 30,
  /** Shipping is free when the product subtotal is MORE than this. */
  freeShippingOverCents: 9900,
  /** The cart shows "Add $X more" once the customer is this close to free shipping. */
  freeShippingNudgeWithinCents: 4000,
  /** Lightest first. An order uses the first tier its packed weight fits in. */
  tiers: [
    { maxGrams: 500, amountCents: 1199, label: 'Up to 500 g' },
    { maxGrams: 1000, amountCents: 1599, label: '501 g to 1 kg' },
    { maxGrams: Number.POSITIVE_INFINITY, amountCents: 1999, label: 'Over 1 kg' },
  ],
};

export interface ShippingItem {
  /** Price per unit in cents, after any discounts. */
  unitPriceCents: number;
  weightGrams: number;
  quantity: number;
}

export interface ShippingQuote {
  weightGrams: number;
  amountCents: number;
  isFree: boolean;
  tierLabel: string;
}

export function calculateShipping(items: ShippingItem[]): ShippingQuote {
  // A missing or bad weight must fail loudly rather than quietly pick a price.
  if (items.some((item) => !(item.weightGrams > 0))) {
    throw new Error('Cannot price shipping: a product has no valid weight');
  }

  const itemGrams = items.reduce((sum, item) => sum + item.weightGrams * item.quantity, 0);
  const weightGrams = items.length > 0 ? itemGrams + SHIPPING_CONFIG.satchelWeightGrams : 0;
  const subtotalCents = items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);

  if (subtotalCents > SHIPPING_CONFIG.freeShippingOverCents) {
    return { weightGrams, amountCents: 0, isFree: true, tierLabel: 'Free shipping' };
  }

  const tier = SHIPPING_CONFIG.tiers.find((t) => weightGrams <= t.maxGrams);
  if (!tier) throw new Error(`No shipping tier covers ${weightGrams} g`);

  return { weightGrams, amountCents: tier.amountCents, isFree: false, tierLabel: tier.label };
}

/**
 * How much more the customer needs to spend to get free shipping, or null when
 * they already have it or aren't close. Free starts ABOVE the threshold, so the
 * target is one cent over it.
 */
export function freeShippingNudgeCents(subtotalCents: number): number | null {
  const remaining = SHIPPING_CONFIG.freeShippingOverCents + 1 - subtotalCents;
  return remaining > 0 && remaining <= SHIPPING_CONFIG.freeShippingNudgeWithinCents ? remaining : null;
}
