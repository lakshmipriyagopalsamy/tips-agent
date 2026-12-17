# TIPS demo shop

A tiny checkout service (Node, zero dependencies) for practising TIPS on a realistic ticket.

```
src/server.js           POST /checkout → validates, quotes, stores an order
src/checkout.js         quote(): subtotal + tax, all integer cents
src/tax.js              8% tax
src/orders.js           in-memory orders store
src/reports/revenue.js  Finance's revenue report (depends on subtotal_cents!)
tickets/                the ticket to plan: SHOP-482 coupon codes
reference/              a reference plan to compare yours with
```

`npm test` runs the tests. `npm start` serves on http://localhost:3000.

Follow the walkthrough in the TIPS Playbook, section "Try it: the demo shop".
