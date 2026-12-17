import { allOrders } from '../orders.js';

// Nightly revenue report. Finance treats subtotal_cents as the value of goods sold
// (the sum of line items), so it must never include discounts or tax.
export function revenueReport() {
  const rows = allOrders();
  const goodsCents = rows.reduce((sum, o) => sum + o.subtotal_cents, 0);
  const taxCents = rows.reduce((sum, o) => sum + o.tax_cents, 0);
  return { orders: rows.length, goodsCents, taxCents };
}
