# Data Model: Refunds from the Admin

All money is integer cents. New tables are tenant-scoped with the standard `tenant_isolation` RLS policy (FORCE) and grants to the app role. One migration in strawberry-server: `YYYYMMDDHHMMSS_refunds.js`.

## New tables

### `refunds`

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | Also the Stripe idempotency key and `metadata.refund_id` |
| `tenant_id` | uuid, not null, → tenants | RLS |
| `cart_id` | uuid, not null, → carts | A paid cart (`closed_at` not null) |
| `kind` | enum `full` \| `items` \| `custom` \| `stripe` | `stripe` = made outside the admin |
| `source` | enum `admin` \| `stripe` | Who started it |
| `amount` | int, not null, > 0 | Total refunded, tax included |
| `tax` | int, not null, ≥ 0, ≤ amount | Its sales-tax portion (research R3) |
| `status` | enum `pending` \| `succeeded` \| `failed` \| `canceled` | From Stripe |
| `reason` | text, null | Required when `kind = 'custom'` |
| `restocked` | bool, default false | Pizzas were returned to stock |
| `created_by` | uuid, null | `admin_users.id` (the Supabase user); null for `source = 'stripe'` |
| `request_id` | uuid, null | Client idempotency key; unique per (`tenant_id`, `request_id`) |
| `stripe_refund_id` | text, null, unique | `re_…`; set as soon as Stripe answers |
| `email_status` | enum `sent` \| `skipped` \| `failed`, null | Admin refunds only |
| `created_at`, `updated_at` | timestamptz | Refunds count in reports by `created_at` |

Indexes: `(tenant_id, cart_id)`, `(tenant_id, created_at)`, plus the unique constraints above.

### `refund_items`

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | |
| `tenant_id` | uuid, not null | RLS |
| `refund_id` | uuid, not null, → refunds (cascade) | |
| `cart_item_id` | uuid, not null, → cart_items | Same cart as the refund |
| `qty` | int, > 0 | Σ over succeeded/pending refunds ≤ the item's `qty` |
| `amount` | int, ≥ 0 | Pre-tax portion for these units |
| `tax` | int, ≥ 0 | Tax portion for these units |

## Changed tables

| Table.column | Type | Meaning |
|---|---|---|
| `carts.paid_total` | int, null | What the customer paid (`session.amount_total`). Back-filled from the PaymentIntent on first refund for older orders. |
| `carts.paid_subtotal` | int, null | Pre-tax paid (`session.amount_subtotal`) |
| `carts.refunded_total` | int, not null, default 0 | Σ amount of `succeeded` + `pending` refunds |
| `carts.refund_state` | text, null: `partial` \| `full` | null = not refunded; `full` when `refunded_total ≥ paid_total` |
| `cart_items.charged_unit_amount` | int, null | Unit price Stripe charged, recorded at checkout (research R1). Null on older orders, which fall back to the snapshot `product.base_price`. |
| `cart_items.restocked_qty` | int, not null, default 0 | Pizzas returned to stock; 0 ≤ restocked_qty ≤ qty |

## New database function

`app_payment_intent_cart(p_payment_intent text) RETURNS TABLE (cart_id uuid, tenant_id uuid)`: SECURITY DEFINER, exact match on `carts.stripe_payment_intent_id`, at most one row. EXECUTE for the app role only (revoked from PUBLIC/anon/authenticated). Same pattern as the `app_auth_*` functions. Used by the webhook to set tenant context before syncing refunds.

## Derived per order (the "refund state" the admin reads)

| Field | Rule |
|---|---|
| `paid_total` | `carts.paid_total` |
| `refunded_total` | Σ amount of succeeded + pending refunds |
| `refundable` | `paid_total − refunded_total` (never negative) |
| item `unit_amount` | `charged_unit_amount ?? product->>'base_price'` |
| item `refunded_qty` | Σ `refund_items.qty` of succeeded + pending refunds for that item |
| item `refundable_qty` | `qty − refunded_qty` |
| item `is_pizza` | Current product type is the tenant's pizza type (`joinProductType`) |
| `service_running` | The order's service has `start_at ≤ now < end_at` |
| `can_restock` | `service_running` and some refundable pizza remains |

## Amount rules (research R3)

- **Items:** `pre_tax = Σ unit_amount × qty`; `tax = round(pre_tax × sales_tax / paid_subtotal)`; amount = `pre_tax + tax`. If the selection covers every remaining refundable unit, amount = `refundable`, and the tax is the order's remaining tax.
- **Custom:** owner amount, 1 ≤ amount ≤ `refundable`; `tax = round(amount × sales_tax / paid_total)`.
- **Full:** amount = `refundable`; every item's remaining quantity is included in `refund_items`.
- **Every refund:** amount ≤ `refundable` at confirm time, checked under the cart row lock.

## State transitions

```text
refund (admin):  [insert pending] ──Stripe ok──▶ succeeded | pending ──event──▶ succeeded | failed | canceled
                 [insert pending] ──Stripe error──▶ (transaction rolled back: no row)
refund (stripe): event ──sync──▶ inserted as succeeded | pending | failed (kind 'stripe')
cart.refund_state:  null ──partial refund──▶ partial ──more refunds──▶ full
                    any ──refund failed/canceled──▶ recomputed (may go back to partial or null)
cart_items.restocked_qty: += qty on a restocking refund (pizzas only, service running). A refund that
                    later fails does NOT un-return stock; the pizzas may already be resold. It is logged
                    for the owner instead.
```

## Gap (research R2)

If Stripe accepts an admin refund and the commit then fails, the webhook sync records it from Stripe with `kind` from `metadata.kind` and no items, and stock is not returned. This is logged as needing review.
