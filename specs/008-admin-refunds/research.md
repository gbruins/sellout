# Research: Refunds from the Admin

Decisions behind [plan.md](./plan.md). Each: decision, rationale, alternatives considered.

## R1. What the customer actually paid (the refund cap and item prices)

- **Decision**:
  1. **Record the charged price at checkout.** `createCheckoutForCart` records the unit amount Stripe will charge on each cart item: `cart_items.charged_unit_amount`. That's `product.base_price` for `price_data` lines, or the Stripe Price's `unit_amount` (`stripe.prices.retrieve`) for products with `stripe_price_id`. The cart is locked from checkout to payment, so this is exactly what is charged.
  2. **Record the paid total.** `completeCartFromSession` stores `carts.paid_total = session.amount_total`, `paid_subtotal = session.amount_subtotal` and `sales_tax` (already stored).
  3. **Older orders.** Paid before this feature, they have none of these columns. The refund service fetches the PaymentIntent's `amount_received` once from Stripe, stores it as `paid_total`, and prices items from the snapshot `base_price`. It always caps by `paid_total − refunded_total`.
- **Rationale**: Checkout charges the *current* product price, or a Stripe Price, not the cart's stored snapshot. `completeCartFromSession` already logs when the two differ ("paid amount differs from current cart contents"), and selloutPizza/TODO.md lists the drift as open. Refunds must be based on what was charged (constitution I: server owns money). Recording it at checkout costs one column and no extra Stripe call, except for products priced through a Stripe Price.
- **Alternatives considered**:
  - **Read the session's line items from Stripe at payment** (`listLineItems`): an extra API call on every payment, and line items can't be matched back to cart items for Price-based products.
  - **Trust the snapshot**: wrong whenever a price changed between add-to-cart and checkout.

## R2. Calling Stripe safely: locking, idempotency, ordering

- **Decision**: `POST /cart/refund` runs in the request's tenant transaction, in this order:
  1. **Lock and check.** `SELECT … FOR UPDATE` the cart row, which serializes refunds per order. Recompute what's refundable. Reject if the request is over the cap or the order isn't paid.
  2. **Record.** Insert the `refunds` row as `pending`, with its `refund_items`.
  3. **Call Stripe.** `stripe.refunds.create({ payment_intent, amount, reason: 'requested_by_customer', metadata: { refund_id, cart_id, tenant_id, kind } }, { idempotencyKey: refund_id })`.
  4. **Store the result.** Write `stripe_refund_id` and the returned status (`succeeded` or `pending`) to the row. Update `carts.refunded_total` and `refund_state`. Apply the stock return.
  5. **Commit, then email.** The response commits the transaction, and only then does the email go out.

  The client sends a `request_id` (a UUID made when the dialog opens). It's unique per tenant on `refunds`, so a retried submit returns the existing refund instead of making a new one.
- **Rationale**:
  - **No over-refunding (FR-004, SC-003):** the row lock makes simultaneous refunds queue up, so their total can't pass the cap.
  - **No double refund (FR-016):** the Stripe idempotency key stops a retried call from refunding twice, and `request_id` stops a retried HTTP request from doing the same.
  - **Failures leave nothing behind:** if Stripe rejects the refund, the error rolls back the transaction, so nothing is recorded, no stock changes and no email goes out (US1 scenario 6).
- **Known gap**: if Stripe succeeds but the commit then fails, Stripe has a refund the app didn't save. The webhook (R4) then records it from Stripe, with its kind taken from metadata but no item breakdown. This is acceptable and is noted in data-model.md.
- **Alternatives considered**:
  - **Call Stripe outside the transaction, then record**: a lost response would leave a refund with no record and no lock.
  - **A job queue**: no queue infrastructure exists here, and it would need more work than this feature justifies.

## R3. Refund amounts and rounding

- **Decision**: All amounts are integer cents, computed on the server (FR-005).
  - **By item**: `pre_tax = Σ unit × qty` over the chosen items. `tax = round(pre_tax × sales_tax / paid_subtotal)`. Amount = `pre_tax + tax`.
  - **Last items**: when a by-item refund covers every remaining refundable unit, the amount is `paid_total − refunded_total` instead. That absorbs rounding, so refunding everything item by item adds up to exactly what was paid (SC-002).
  - **Custom**: the owner gives the amount. `tax = round(amount × sales_tax / paid_total)`; pre-tax is the rest.
  - **Full**: everything still refundable, split the same way. All items become refunded, quantities included.
  - **Every kind**: capped at `paid_total − refunded_total`. An item refund over the cap is refused with code `exceeds_refundable` (spec edge case: custom refund followed by item refund).
  - **Per-item split**: each `refund_items` row stores its own pre-tax and tax, so the dashboard's top products can subtract by item.
- **Rationale**: The proportional tax split is the spec's rule. The "last items" rule is the standard way to stop rounding from leaving or over-taking a cent.
- **Alternatives considered**:
  - **Stripe's per-line tax amounts**: they need line items fetched (see R1), and Stripe Tax may be off (`STRIPE_AUTOMATIC_TAX`), in which case there's no per-line tax.

## R4. Refunds made in Stripe (and confirming our own)

- **Decision**:
  1. **Events.** Handle `charge.refunded`, `charge.refund.updated`, `refund.created`, `refund.updated` and `refund.failed` on the existing signature-verified webhook. Each carries a `payment_intent`.
  2. **Find the order.** A new SECURITY DEFINER lookup, `app_payment_intent_cart(payment_intent) → (cart_id, tenant_id)`, finds the order before tenant context exists. It follows the `app_auth_*` pattern: EXECUTE for the app role only.
  3. **Sync from Stripe.** In that tenant's transaction, list all refunds for the PaymentIntent (`stripe.refunds.list({ payment_intent })`) and upsert each by `stripe_refund_id`:
     - unknown ones become `kind: 'stripe'`, `source: 'stripe'`, with no items;
     - known ones only get their status updated.
  4. **Recompute.** Recompute `refunded_total` and `refund_state` from succeeded and pending refunds.
- **Rationale**:
  - **Version-proof:** a stored set of event names, synced from Stripe's own list, handles duplicates, out-of-order events and API-version differences. `charge.refunds` isn't expanded in newer API versions, and this account's version isn't pinned in code.
  - **Recorded once (FR-021):** a refund started in the admin is matched by its `stripe_refund_id`, already stored synchronously, or failing that by `metadata.refund_id`.
  - **Failed or cancelled (FR-022):** a status change updates the row, and the totals recompute.
- **Deployment**: these event types must be enabled on the Stripe webhook endpoint, in test and live. That goes in the quickstart and the deploy notes.
- **Alternatives considered**:
  - **Trust each event's payload**: fragile across API versions.
  - **Poll Stripe**: slower than SC-005's one minute, and wasteful.

## R5. Returning pizzas to stock

- **Decision**:
  - **New column.** `cart_items.restocked_qty` (int, default 0) is raised when a full or by-item refund returns stock. That's only allowed while the service is running (`start_at ≤ now < end_at`, checked again under the row lock at confirm time), and only for pizza items, by the `joinProductType` rule.
  - **Every pizza count uses it.** Each sold-pizza count switches from `ci.qty` to `ci.qty − ci.restocked_qty`, through one helper in `ServiceStock.js`. That covers `countPaidPizzas`, `paidPizzaRunningTotals` (sell-out time), `getMostClaimedProductId`, and the dashboard's pizzas sold and sell-through.
  - **Tell clients to refetch.** `touchServiceActivity(tenantId, trx)` runs after a stock return, so storefronts and kitchen boards reload, as an expired hold does today.
  - **Bounded.** Availability can't exceed the pizza count, because `restocked_qty ≤ qty` and remaining is `inventory − (paid − restocked) − held`.
- **Rationale**: One stored number per item, used by the one shared pizza-count helper, keeps every stock figure consistent (FR-012, SC-007). That includes the storefront's "Fastest sellouts", which then no longer counts returned pizzas toward selling out.
- **Alternatives considered**:
  - **Compute returns from `refund_items` in every query**: the same result, but a join in hot paths (`getRemaining` runs on every add-to-cart).
  - **Lower `inventory_count`**: wrong direction; returned pizzas should be sellable again.

## R6. Order refund state, kitchen board and Carts list

- **Decision**:
  - **Order columns.** `carts.refunded_total` and `carts.refund_state` (`null | 'partial' | 'full'`) are kept in the same transaction as every refund change. `full` means `refunded_total ≥ paid_total`.
  - **Kitchen board.** Its list adds `whereRaw("coalesce(refund_state, '') <> 'full'")`, and `touchServiceActivity` makes boards refetch (FR-017).
  - **Carts list.** `CartStatusBadge` shows "Refunded" or "Partly refunded" from `refund_state`.
  - **Partial refunds** leave `kitchen_status` as it is (spec assumption).
- **Rationale**: Lists and the kitchen board filter cheaply without summing refunds per row.
- **Alternatives considered**:
  - **Clear `kitchen_status`**: it would lose the ticket history.
  - **Derive the state on every read**: an aggregate on every list.

## R7. Customer email

- **Decision**:
  - **Template.** A new Postmark template, `order-refund`, created by `scripts/createRefundTemplate.js` (same pattern as `createReceiptTemplate.js`).
  - **Sender.** `NotificationService.sendRefundEmail()` on the `outbound` (transactional) stream, from `EMAIL_ORDERS`. The model holds the shop name, pickup code, amount, items (title × qty) or the custom reason, and whether it's full or partial.
  - **Timing.** Admin refunds queue the email on `request.app` and send it in an `onPostResponse` hook, but only when the response succeeded, which is after the commit. This is the same pattern as `runQueuedCleanup`. A failure is logged and reported as `email: 'failed'` on the refund record, and never undoes the refund (FR-018).
  - **Stripe-dashboard refunds** send no email (spec assumption).
  - **Copy.** The email states the amount and what it was for.
- **Rationale**: Reuses the existing email setup, and the email never goes out for a refund that rolled back.
- **Alternatives considered**: **Send inside the transaction**: it would email even if the commit failed afterwards.

## R8. Dashboard (spec 007) changes

- **Decision**:
  - **Revenue and tax.** In `kpisFor`, pre-tax revenue subtracts `Σ (amount − tax)` and sales tax subtracts `Σ tax`, over succeeded refunds whose `created_at` is in the period. That's one more conditional aggregate in the same statement as the existing figures.
  - **New figure.** `kpis.current.fully_refunded_orders` counts orders whose state is `full` and whose last refund falls in the period.
  - **Per-service revenue** subtracts refunds on that service's orders.
  - **Top products** subtract `refund_items` pre-tax amounts and restocked quantities per product.
  - **Pizzas sold and sell-through** use `qty − restocked_qty` (R5).
  - **The admin** shows the new count as a hint on the Paid orders card.
- **Rationale**: FR-019, with each refund dated by when it was made. The order still counts as paid, since it was.
- **Alternatives considered**: **Date refunds by the original order**: that would rewrite past periods after they were reported.

## R9. Admin UX

- **Decision**:
  - **A "Refunds" section on the cart page** (`CartPage.vue`): amount paid, amount refunded and amount still refundable, a list of refunds, and a "Refund…" button. The button is hidden when nothing is refundable or the order isn't paid.
  - **A `RefundDialog.vue`** with three tabs (Full / Items / Custom amount):
    - **Items**: a quantity picker per line, up to each line's refundable quantity.
    - **Custom amount**: a `MoneyInput` and a required reason.
    - **"Return pizzas to stock"**: shown only when the server says the service is running and the selection includes pizzas.
    - **Preview and confirm**: a debounced server preview (`POST /cart/refund/preview`) shows the exact amount and tax before the Confirm button.
  - **A `useRefund(cartId)` composable** owns loading the refund state, the preview, submitting with a `request_id`, and refreshing.
- **Rationale**: The preview always comes from the server, never computed in the browser (FR-010, constitution I). Splitting the dialog and composable follows the owner's component/composable preference.
- **Alternatives considered**: **A separate refunds page**: one more click away from the order.

## R10. Testing

- **Decision**:
  - **Server (lab).** Most tests use a stubbed Stripe (`setStripeRefundClient`, like `setProductImageStorage`), so the tests are deterministic and can force failures, pending statuses and duplicate events. One test makes a real Stripe test-mode refund of a real test-mode payment, behind an opt-in env flag (like the storefront's Stripe e2e test).
  - **Coverage**: the amount rules, including that refunding every item adds up exactly; the cap under concurrent requests; idempotency by `request_id` and by event replay; restocking only while the service runs; the kitchen filter; webhook sync of unknown, known and failed refunds; and the dashboard's net figures.
  - **Admin (Vitest)**: the dialog modes, the restock option shown only when allowed, preview rendering, and the refunds list.
- **Rationale**: Constitution VI. Stripe failures and races can't be produced reliably against the live API, so a stub covers those.
