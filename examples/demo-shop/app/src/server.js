import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { quote } from './checkout.js';
import { createOrder } from './orders.js';

// POST /checkout  { cartId, items: [{ sku, priceCents, quantity }] }
export async function handleCheckout(body) {
  if (!body || typeof body.cartId !== 'string' || !Array.isArray(body.items)) {
    return { status: 400, json: { code: 'BAD_REQUEST', message: 'cartId and items are required' } };
  }
  const totals = quote({ id: body.cartId, items: body.items });
  const order = createOrder({ cartId: body.cartId, ...totals });
  return { status: 201, json: order };
}

export function createServer() {
  return http.createServer(async (req, res) => {
    if (req.method !== 'POST' || req.url !== '/checkout') { res.writeHead(404).end(); return; }
    let raw = '';
    for await (const chunk of req) raw += chunk;
    let body;
    try { body = JSON.parse(raw || '{}'); } catch { body = null; }
    const { status, json } = await handleCheckout(body);
    res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(json));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createServer().listen(3000, () => console.log('shop listening on http://localhost:3000'));
}
