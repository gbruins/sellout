# Contract: `GET /api/v1/reports/dashboard`

The admin dashboard's single data source (FR-022). Field rules are in [data-model.md](../data-model.md).

## Request

| | |
|---|---|
| Method / path | `GET /api/v1/reports/dashboard` |
| Auth | `adminBearer` only (Supabase owner session). The storefront `apiKey` strategy is **not** accepted. |
| Tenant | Taken from the admin's session, never from the request. RLS scopes every query. |
| Query | `range`: `30d` (default) \| `90d` \| `all`. Anything else → `400`. |

## Responses

| Status | When |
|---|---|
| `200` | Report body below. A shop with no data gets a well-formed report full of zeros and empty arrays, never `404`. |
| `400` | Invalid `range` |
| `401` | No or invalid admin session, or a storefront API key |
| `403` | Signed-in user with no `admin_users` row (existing auth behavior) |

## Body

All money values are integer **cents**, pre-tax unless the field is named `sales_tax`. All timestamps are UTC ISO-8601; the admin formats them in `timezone` (constitution V). Ratios are numbers from 0 to 1, or `null` when their denominator is 0.

```jsonc
{
  "data": {
    "range": {
      "key": "30d",
      "from": "2026-11-11T08:00:00.000Z",   // start of the first local day (inclusive)
      "to": "2026-12-12T08:00:00.000Z",     // start of tomorrow, local (exclusive)
      "previous": { "from": "2026-10-12T07:00:00.000Z", "to": "2026-11-11T08:00:00.000Z" } // null for "all"
    },
    "timezone": "America/Los_Angeles",
    "generated_at": "2026-12-11T18:04:05.000Z",

    "kpis": {
      // Since spec 008: revenue and sales_tax are net of refunds made in the period; refunds is the
      // total refunded (tax included) and fully_refunded_orders counts orders whose last refund
      // fell in the period. average_order_value stays on what customers paid.
      // Refunds card and refund rate (added after spec 008): gross_revenue is pre-tax before
      // refunds; refund_count counts refunds made in the period; refunded_orders counts orders
      // paid in the period that had any refund; refund_rate = refunded_orders / orders;
      // revenue_refunded_share = pre-tax refunded in the period / gross_revenue (null when 0).
      "current":  { "revenue": 412300, "gross_revenue": 417259, "sales_tax": 37107, "refunds": 5400, "refund_count": 3, "fully_refunded_orders": 1,
                    "refunded_orders": 3, "refund_rate": 0.0199, "revenue_refunded_share": 0.0119, "orders": 151, "average_order_value": 2730,
                    "pizzas_sold": 298, "pizzas_offered": 330, "sell_through": 0.903 },
      "previous": { "revenue": 388100, "sales_tax": 34929, "orders": 140, "average_order_value": 2772,
                    "pizzas_sold": 281, "pizzas_offered": 330, "sell_through": 0.852 } // null for "all"
    },

    "services": [
      { "service_id": "uuid", "start_at": "…", "end_at": "…", "status": "ended",   // ended | in_progress | upcoming
        "revenue": 98000, "orders": 36, "pizzas_sold": 60, "pizzas_offered": 60,
        "sell_through": 1, "sold_out_after_seconds": 1834 }
    ],

    "top_products": [
      { "product_id": "uuid", "title": "Margherita", "class": "pizza", "qty": 112, "revenue": 246400 }
    ],

    "funnel": {
      "tracking_since": "2026-12-11T17:00:00.000Z",
      "counted_from": "2026-12-11T17:00:00.000Z",   // max(range.from, tracking_since)
      "partial": true,                               // tracking_since > range.from
      "with_items": 210, "started_checkout": 172, "paid": 151
    },

    "customers": {
      "customers": 118, "returning_customers": 31,
      "orders_with_email": 151, "orders_from_returning": 44, "anonymous_orders": 0
    },

    "timing": {
      "after_open": [ { "bucket": "0-5", "orders": 41 }, { "bucket": "5-10", "orders": 30 } /* … "120+" */ ],
      "hour_of_day": [ { "hour": 0, "orders": 0 } /* … 23, always 24 entries */ ]
    },

    "recent_orders": [
      { "id": "uuid", "pickup_code": 142, "closed_at": "…", "item_count": 3, "revenue": 5400 }
    ]
  }
}
```

### Guarantees

- `services` is sorted by `start_at` ascending. `top_products` holds at most 10, sorted by `qty` desc, then `revenue` desc, then `product_id`. `recent_orders` holds at most 5, newest first, and is not limited to the range.
- `after_open` always has the 15 buckets `0-5 … 55-60, 60-90, 90-120, 120+` in that order. `hour_of_day` always has 24 entries.
- `funnel.with_items >= funnel.started_checkout >= funnel.paid`.
- `sold_out_after_seconds` equals the value `GET /services/sellouts` reports for the same service.
- No billing names, emails, addresses or phone numbers appear anywhere (FR-023).

## Related existing contract used by the drill-down (unchanged)

`GET /api/v1/carts?service_id=<uuid>&closed_at={"is_null":false}` already filters carts by service (`CartModel` schema includes `service_id`). The admin Carts page adds a `?service_id=` URL parameter that feeds this.
