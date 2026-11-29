import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateShipping, freeShippingNudgeCents, type ShippingItem } from '../src/lib/shipping.js';
import { priceCart, shippingDisplayName, toShippingItem } from '../src/lib/checkout.js';
import { products } from '../src/lib/products.js';

// Fixed weights from the brief, so these rows still test the tier rules after
// the real products are weighed and their weightGrams change.
const tee = (quantity: number): ShippingItem => ({ unitPriceCents: 4000, weightGrams: 320, quantity });
const socks = (quantity: number): ShippingItem => ({ unitPriceCents: 1500, weightGrams: 130, quantity });

const rows: Array<[string, ShippingItem[], number, number, number]> = [
  // name, items, subtotal cents, packed grams, shipping cents
  ['1 sock pack', [socks(1)], 1500, 160, 1199],
  ['1 tee', [tee(1)], 4000, 350, 1199],
  ['1 tee + 1 sock pack', [tee(1), socks(1)], 5500, 480, 1199],
  ['2 tees', [tee(2)], 8000, 670, 1599],
  ['2 tees + 1 sock pack', [tee(2), socks(1)], 9500, 800, 1599],
  ['6 sock packs', [socks(6)], 9000, 810, 1599],
  ['3 tees', [tee(3)], 12000, 990, 0],
];

for (const [name, items, subtotal, grams, cents] of rows) {
  test(`brief table: ${name}`, () => {
    assert.equal(items.reduce((s, i) => s + i.unitPriceCents * i.quantity, 0), subtotal);
    const quote = calculateShipping(items);
    assert.equal(quote.weightGrams, grams);
    assert.equal(quote.amountCents, cents);
    assert.equal(quote.isFree, cents === 0);
  });
}

const one = (weightGrams: number, unitPriceCents = 4000): ShippingItem[] => [
  { unitPriceCents, weightGrams, quantity: 1 },
];

test('edge: exactly 500 g packed is the lowest tier', () => {
  const quote = calculateShipping(one(470));
  assert.equal(quote.weightGrams, 500);
  assert.equal(quote.amountCents, 1199);
  assert.equal(quote.tierLabel, 'Up to 500 g');
});

test('edge: 501 g and exactly 1 kg are the middle tier, 1001 g is the top', () => {
  assert.equal(calculateShipping(one(471)).amountCents, 1599);
  assert.equal(calculateShipping(one(970)).amountCents, 1599);
  assert.equal(calculateShipping(one(971)).amountCents, 1999);
  assert.equal(calculateShipping(one(20_000)).amountCents, 1999);
});

test('edge: exactly $99.00 still pays, $99.01 is free', () => {
  assert.equal(calculateShipping(one(320, 9900)).isFree, false);
  assert.equal(calculateShipping(one(320, 9900)).amountCents, 1199);
  assert.equal(calculateShipping(one(320, 9901)).amountCents, 0);
});

test('the satchel is added once per order, not once per item', () => {
  assert.equal(calculateShipping([tee(1), socks(1)]).weightGrams, 320 + 130 + 30);
});

test('a product with no valid weight is an error, not a cheap guess', () => {
  assert.throws(() => calculateShipping(one(0)));
  assert.throws(() => calculateShipping(one(Number.NaN)));
});

test('nudge shows only when close, and asks for enough to go over $99', () => {
  assert.equal(freeShippingNudgeCents(1500), null);
  assert.equal(freeShippingNudgeCents(8000), 1901);
  assert.equal(freeShippingNudgeCents(9900), 1);
  assert.equal(freeShippingNudgeCents(9901), null);
});

test('real products exist at the brief prices and every product has a weight', () => {
  assert.equal(products.find((p) => p.id === 'classic-tee')?.price, 40);
  assert.equal(products.find((p) => p.id === 'crew-socks-2pk')?.price, 15);
  for (const p of products) assert.ok(p.weightGrams > 0, `${p.id} needs weightGrams`);
});

test('tampered request: browser-sent prices, weights and shipping are ignored', () => {
  const cart = priceCart([
    {
      productId: 'classic-tee',
      size: 'M',
      quantity: 2,
      price: 0.01,
      unitPriceCents: 1,
      weightGrams: 1,
      shipping: 0,
      amountCents: 0,
    },
  ]);
  assert.ok(cart.ok);
  const teeProduct = products.find((p) => p.id === 'classic-tee')!;
  assert.equal(cart.lines[0].unitPriceCents, teeProduct.price * 100);
  assert.deepEqual(cart.shipping, calculateShipping([toShippingItem(teeProduct, 2)]));
  assert.ok(cart.shipping.amountCents > 0);
});

test('bad carts are rejected', () => {
  for (const bad of [
    undefined,
    [],
    [{ productId: 'nope', size: 'M', quantity: 1 }],
    [{ productId: 'classic-tee', size: 'XXXL', quantity: 1 }],
    [{ productId: 'classic-tee', size: 'M', quantity: -3 }],
    [{ productId: 'classic-tee', size: 'M', quantity: 1.5 }],
    [{ productId: 'classic-tee', size: 'M', quantity: 21 }],
  ]) {
    assert.equal(priceCart(bad).ok, false);
  }
});

test('Stripe display names', () => {
  assert.equal(shippingDisplayName(calculateShipping([tee(1)])), 'Standard shipping (Australia Post)');
  assert.equal(shippingDisplayName(calculateShipping([tee(3)])), 'Free shipping');
});
