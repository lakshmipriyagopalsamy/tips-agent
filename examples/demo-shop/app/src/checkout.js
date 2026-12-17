import { computeTax } from './tax.js';

// Price a cart. All money is integer cents.
// cart: { id: string, items: [{ sku, priceCents, quantity }] }
export function quote(cart) {
  if (!cart || !Array.isArray(cart.items)) {
    throw new TypeError('cart.items must be an array');
  }
  let subtotalCents = 0;
  for (const item of cart.items) {
    subtotalCents += item.priceCents * item.quantity;
  }
  const taxCents = computeTax(subtotalCents);
  return { subtotalCents, taxCents, totalCents: subtotalCents + taxCents };
}
