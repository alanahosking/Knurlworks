/**
 * Prices a cart from product IDs, sizes and quantities ONLY. Prices, weights
 * and shipping always come from our own product data, so anything else the
 * browser sends (a price, a shipping amount, a weight) is ignored.
 *
 * Used by api/create-checkout-session.ts and the cart drawer.
 * Keep imports relative and ending in .js.
 */
import { products } from './products.js';
import { calculateShipping, type ShippingItem, type ShippingQuote } from './shipping.js';

const MAX_QUANTITY_PER_LINE = 20;

interface CheckoutLine {
  productId: string;
  size: string;
  quantity: number;
}

export interface PricedLine {
  name: string;
  unitPriceCents: number;
  quantity: number;
}

export type PricedCart =
  | { ok: true; lines: PricedLine[]; shipping: ShippingQuote }
  | { ok: false; reason: string };

function isCheckoutLine(value: unknown): value is CheckoutLine {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.productId === 'string' &&
    typeof v.size === 'string' &&
    typeof v.quantity === 'number' &&
    Number.isInteger(v.quantity) &&
    v.quantity >= 1 &&
    v.quantity <= MAX_QUANTITY_PER_LINE
  );
}

/** The one way a product becomes a shipping item, in the cart and at checkout. */
export function toShippingItem(product: { price: number; weightGrams: number }, quantity: number): ShippingItem {
  return { unitPriceCents: Math.round(product.price * 100), weightGrams: product.weightGrams, quantity };
}

export function priceCart(rawLines: unknown): PricedCart {
  if (!Array.isArray(rawLines) || rawLines.length === 0 || !rawLines.every(isCheckoutLine)) {
    return { ok: false, reason: 'cart lines are empty or malformed' };
  }

  const lines: PricedLine[] = [];
  const shippingItems: ShippingItem[] = [];

  for (const line of rawLines) {
    const product = products.find((p) => p.id === line.productId);
    if (!product) {
      return { ok: false, reason: `unknown product ${line.productId}` };
    }
    if (!product.variants.some((v) => v.size === line.size)) {
      return { ok: false, reason: `invalid size ${line.size} for ${product.id}` };
    }

    const item = toShippingItem(product, line.quantity);
    shippingItems.push(item);
    lines.push({
      name: `${product.name} (${line.size})`,
      unitPriceCents: item.unitPriceCents,
      quantity: line.quantity,
    });
  }

  return { ok: true, lines, shipping: calculateShipping(shippingItems) };
}

export function shippingDisplayName(shipping: ShippingQuote): string {
  return shipping.isFree ? 'Free shipping' : 'Standard shipping (Australia Post)';
}
