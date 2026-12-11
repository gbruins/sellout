# Data Model: Admin Dashboard Reporting

Schema changes are small: two columns and four indexes. Everything else is derived at request time from existing tables (see `strawberry-server/CLAUDE.md` for the full model).

## Schema changes (strawberry-server migration `YYYYMMDDHHMMSS_dashboard_reporting.js`)

### `carts` (existing, tenant-scoped under RLS)

| Column | Type | Notes |
|---|---|---|
| `checkout_started_at` | timestamptz, nullable | **New.** First time this cart opened Stripe checkout. Set in `createCheckoutForCart` with `coalesce(checkout_started_at, now())`. Never cleared: `clearSession` (cancel or expiry) leaves it alone. Backfilled to `closed_at` for already-paid carts. |

New indexes: `(tenant_id, closed_at)`, `(tenant_id, created_at)`, `(service_id)`.

The table-level grant to the app role already covers new columns, as in migration `20261115120000_product_images.js`, so no RLS policy changes.

### `cart_items`

New index: `(cart_id)`.

### `tenants`

| Column | Type | Notes |
|---|---|---|
| `checkout_tracking_since` | timestamptz, not null, default `now()` | **New.** When checkout attempts started being recorded for this shop. Migration sets it to the migration time for existing rows. New tenants get their creation time. The demo seed backdates it for its own tenant. The funnel counts only carts created at or after it. |

## Derived entities (not stored)

### Reporting range

| Field | Rule |
|---|---|
| `key` | `30d` (default), `90d` or `all` |
| `from`, `to` | UTC instants for whole local days in `tenants.timezone`. For `30d`/`90d`: `to` = the start of tomorrow, local; `from` = `to` − N local days. For `all`: `from` = the earliest of the first paid order and the first service, and `to` = the start of tomorrow, local. |
| `previous` | `[from − N days, from)` for `30d`/`90d`; none for `all` |

Paid orders fall in a range by `closed_at`. Services fall in a range by `start_at`. Carts fall in the funnel by `created_at` (and `>= checkout_tracking_since`).

### Paid order

A `carts` row with `closed_at IS NOT NULL AND deleted_at IS NULL`.

- **Items**: non-deleted `cart_items`.
- **Revenue (pre-tax)**: Σ `qty × product.base_price` (snapshot).
- **Tax**: `sales_tax`.
- **Customer key**: `lower(trim(billing_email))`, or none.

### Item class

- **Pizza**: the item's product (by `product->>'id'`) currently has the tenant's built-in pizza type, joined with `joinProductType`.
- **Other**: anything else, including products that no longer exist.

### KPI set (per period)

| Field | Rule |
|---|---|
| `revenue` | Σ item revenue of paid orders in the period (cents) |
| `sales_tax` | Σ `sales_tax` of those orders (cents), shown separately |
| `orders` | count of paid orders |
| `average_order_value` | `revenue / orders`, rounded to cents; null when `orders = 0` |
| `pizzas_sold` | Σ pizza qty in those orders |
| `pizzas_offered` | Σ `inventory_count` of services started in the period with `inventory_count > 0` |
| `sell_through` | sold pizzas of those services / `pizzas_offered`, as 0–1; null when offered is 0 |

### Service row

One per service with `start_at` in the range, ordered by `start_at`.

| Field | Rule |
|---|---|
| `service_id`, `start_at`, `end_at` | from `service` |
| `status` | `upcoming` (start in the future), `in_progress` (`start_at ≤ now < end_at`) or `ended` |
| `revenue`, `orders` | of its paid orders |
| `pizzas_sold`, `pizzas_offered` | paid pizza qty; `inventory_count` |
| `sell_through` | as above; null when offered is 0 |
| `sold_out_after_seconds` | from `paidPizzaRunningTotals`: the first `closed_at` with running total ≥ `inventory_count`, minus `start_at`; null if not sold out |

Upcoming services are included only when they start before `to` (so today's later service shows) and are drawn as "upcoming" with zero values.

### Product row

Grouped by product id, over paid orders in the range. Ordered by `qty` desc, then `revenue` desc, then id. Top 10.

`product_id`, `title` (current product title, else the latest snapshot title), `class` (`pizza` | `other`), `qty`, `revenue`.

### Funnel

Over non-deleted carts with `created_at` in the range and `created_at >= tenants.checkout_tracking_since`:

| Step | Rule |
|---|---|
| `with_items` | carts with ≥ 1 non-deleted item |
| `started_checkout` | … and `checkout_started_at IS NOT NULL` |
| `paid` | … and `closed_at IS NOT NULL` |

Each step is a subset of the step before. A cart that cancelled and then paid counts once at each step. `tracking_since` is returned so the UI can note a range that starts earlier.

### Customers

Over paid orders in the range with a customer key. Each order's sequence number `n` comes from all of the tenant's paid orders for that key, ordered by `(closed_at, id)`.

| Field | Rule |
|---|---|
| `customers` | distinct keys |
| `returning_customers` | distinct keys with at least one order `n > 1` in range |
| `orders_with_email` | paid orders in range with a key |
| `orders_from_returning` | those with `n > 1` |
| `anonymous_orders` | paid orders in range with no key |

### Timing

- `after_open`: fixed buckets `0–5 … 55–60, 60–90, 90–120, 120+` (minutes from `service.start_at` to `closed_at`, floored at 0), with paid-order counts. Orders with no service are skipped.
- `hour_of_day`: 24 entries (0–23, in the shop's zone) with paid-order counts.

### Recent order

The latest 5 paid orders (any date, not limited to the range):

`id`, `pickup_code`, `closed_at`, `item_count` (Σ qty), `revenue`.

No billing name, email, address or phone (FR-023).

## State transitions touched

```text
cart: open ──(createCheckoutForCart)──▶ checkout open      [sets checkout_started_at once]
checkout open ──(cancel / expiry: clearSession)──▶ open    [checkout_started_at kept]
checkout open ──(paid: completeCartFromSession)──▶ paid    [closed_at set]
```

## Seed data entity (dev only)

**Demo tenant** "Demo Pizza (dashboard)".

- **Owned by**: the email passed to the seed script.
- **Contents**: about 3 months of services, products, menus, carts and items generated from a fixed PRNG seed.
- **Regeneration**: re-running wipes and regenerates only this tenant's data. It never touches the tenant row's owner or API key.
