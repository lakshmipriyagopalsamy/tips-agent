// In-memory order store (stands in for a database table `orders`).
const orders = [];

export function createOrder({ cartId, subtotalCents, taxCents, totalCents }) {
  const order = {
    id: orders.length + 1,
    cart_id: cartId,
    subtotal_cents: subtotalCents,
    tax_cents: taxCents,
    total_cents: totalCents,
    created_at: new Date().toISOString(),
  };
  orders.push(order);
  return order;
}

export const allOrders = () => orders.map((o) => ({ ...o }));
export const resetOrders = () => { orders.length = 0; };
