# Contract: Refund endpoints

All three are `adminBearer` only (never `apiKey` or `stationBearer`), run in the admin's tenant transaction, and return the usual `{ data: … }` envelope. Money in integer cents; timestamps UTC ISO. Field rules: [data-model.md](../data-model.md).

## `GET /api/v1/cart/refunds?id=<cart uuid>`

An order's refund state, for the cart page.

```jsonc
{ "data": {
  "cart_id": "uuid",
  "paid": true,
  "paid_total": 5450, "paid_subtotal": 5000, "sales_tax": 450,
  "refunded_total": 2180, "refundable": 3270,
  "refund_state": "partial",            // null | "partial" | "full"
  "service_running": true, "can_restock": true,
  "items": [
    { "cart_item_id": "uuid", "title": "Margherita", "qty": 2, "refunded_qty": 1, "refundable_qty": 1,
      "unit_amount": 2000, "is_pizza": true, "restocked_qty": 1 }
  ],
  "refunds": [
    { "id": "uuid", "kind": "items", "source": "admin", "amount": 2180, "tax": 180, "status": "succeeded",
      "reason": "Burnt", "restocked": true, "created_by_email": "owner@shop.com", "created_at": "…",
      "email_status": "sent", "stripe_refund_id": "re_…",
      "items": [ { "cart_item_id": "uuid", "title": "Margherita", "qty": 1, "amount": 2000, "tax": 180 } ] }
  ]
} }
```

`404` when the cart isn't this shop's.

## `POST /api/v1/cart/refund/preview`

The exact amount a refund would be, without making it (FR-010). Same body as below, minus `reason`, `restock` and `request_id`.

```jsonc
// request
{ "id": "cart uuid", "kind": "items", "items": [ { "cart_item_id": "uuid", "qty": 1 } ] }
// response
{ "data": { "amount": 2180, "tax": 180, "pre_tax": 2000, "refundable_after": 1090, "restockable_pizzas": 1 } }
```

## `POST /api/v1/cart/refund`

Makes the refund.

| Field | Type | Rules |
|---|---|---|
| `id` | uuid | The paid cart |
| `kind` | `full` \| `items` \| `custom` | |
| `items` | `[{ cart_item_id, qty }]` | Required for `items`; each qty 1..refundable_qty; not allowed for others |
| `amount` | int | Required for `custom` only; 1..refundable |
| `reason` | string ≤ 500 | Required for `custom`; optional otherwise |
| `restock` | bool | Optional; only honoured for `full`/`items` while the service runs; pizzas only |
| `request_id` | uuid | Required; a repeat returns the first result |

Response `200`: the refund as in the `refunds[]` entry above, plus `"restock_applied": bool` (false if the service ended before confirming) and the updated `refundable`.

| Status | `code` | When |
|---|---|---|
| `400` | `invalid_refund` | Bad shape: kind/items/amount mismatch, qty over refundable_qty, amount ≤ 0 |
| `409` | `not_paid` | The cart isn't paid, or is deleted |
| `409` | `exceeds_refundable` | Over what's left (including after a concurrent refund) |
| `409` | `nothing_refundable` | Already fully refunded |
| `409` | `stripe_refund_failed` | Stripe rejected it; nothing recorded, no stock change, no email. A 4xx, so the owner sees Stripe's reason (the server only passes error codes and messages through on 4xx). |

## Webhook additions: `POST /api/v1/stripe/webhook` (existing, Stripe-signed)

The endpoint now handles `charge.refunded`, `charge.refund.updated`, `refund.created`, `refund.updated` and `refund.failed`.
1. Take the `payment_intent` from the event object.
2. `app_payment_intent_cart(pi)` finds the cart and tenant; an unknown payment intent gets `200` and a log entry.
3. In that tenant's transaction, list the PaymentIntent's refunds from Stripe and upsert them by `stripe_refund_id` (research R4).
4. Recompute `refunded_total` and `refund_state`.

The response is always `200` once handled; `5xx` only on our own failure, so Stripe retries. **The Stripe webhook endpoint must have these event types enabled.**

## Dashboard contract change (spec 007, `GET /reports/dashboard`)

- `kpis.current|previous.revenue` and `.sales_tax` are net of refunds made in the period.
- Adds `kpis.current|previous.refunds` (total refunded, tax included) and `fully_refunded_orders`.
- `services[].revenue` is net of refunds on that service's orders.
- `top_products[].qty|revenue` are net of item refunds; `pizzas_sold` counts `qty − restocked_qty`.
