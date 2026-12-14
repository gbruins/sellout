---

description: "Task list for refunds from the admin"
---

# Tasks: Refunds from the Admin

**Input**: Design documents from `/specs/008-admin-refunds/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/refunds.md](./contracts/refunds.md), [quickstart.md](./quickstart.md)

**Tests**: Included. Constitution VI requires verification: server routes by live request tests (`@hapi/lab`, `server.inject`), admin logic by Vitest. Money and race rules (SC-002–SC-004) need exact tests.

**Organization**: Grouped by user story (spec.md, P1–P5), so each story can be built and shown on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to (US1–US5)

## Path Conventions

- Paths are relative to each repo root (`strawberry-server/…`, `strawberry-admin/…`, `selloutPizza/…`).
- **Server tests.** Admin auth is `server.inject({ auth: { strategy: 'adminBearer', credentials: { tenant_id, role: 'owner', is_platform_staff: false } } })`. Fixtures come from `server/utils/testHelpers.js` (`createTestTenant({ withApiKey: true })`, `addProductType`, `ownerQuery`, `deleteTestTenant`). Paid carts are inserted directly, as `server/plugins/reports/_tests/dashboard.test.js` does: `closed_at`, `sales_tax`, `paid_total`, `paid_subtotal`, `stripe_payment_intent_id: 'pi_test_…'`, and cart_items with `charged_unit_amount`.
- **The Stripe stub.** Stripe is stubbed through `setStripeRefundClient(fake)`, the same pattern as `setProductImageStorage` in `server/plugins/products/ProductImageStorage.js`. The fake records each call, so a test can check what was sent.
- **Admin tests.** Mock `@/composables/useApi` per endpoint, as `src/pages/__tests__/CartsPage.spec.ts` does, and use `i18n()` from `@/plugins/i18n`.

---

## Phase 1: Setup

- [X] T001 Create branch `008-admin-refunds` in each repo:
  - strawberry-server, from `master`;
  - strawberry-admin, from `main`;
  - selloutPizza, from `main`, carrying over the untracked `specs/008-admin-refunds/` docs.

  Don't touch unrelated untracked files (for example selloutPizza's `.claude/launch.json`).
- [X] T002 [P] Create strawberry-server/scripts/createRefundTemplate.js, modelled on scripts/createReceiptTemplate.js. It creates or updates a Postmark template with alias `order-refund`, with a subject like "Refund for your order {{pickup_code}} from {{shop_name}}". The model holds `shop_name`, `pickup_code`, `amount` (formatted), `is_full`, an `items` list (`title`, `qty`) or `reason`, and `currency`. Add `"create-refund-template": "node --require dotenv/config ./scripts/createRefundTemplate.js"` to strawberry-server/package.json.
  - *2026-12-13*: Final model: `tenant_name`, `pickup_code`, `amount`, `is_full`, `items_heading` ("Refunded items" or ""), `items` [{ `quantity`, `name` }] and `reason` ("" when none). Postmark's `{{#value}}` sections change the context, so lists and the reason aren't wrapped in one. Created on the STAGING Postmark server (TemplateId 48990523). A full refund with items and a partial custom refund both render correctly through Postmark's validate API.

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: No user story work begins until this phase is complete.

### Server

- [X] T003 Create migration strawberry-server/server/db/migrations/YYYYMMDDHHMMSS_refunds.js per data-model.md, with `up` and `down`.

  **`refunds` table:**
  - `id` uuid PK default `uuid_generate_v4()`
  - `tenant_id` uuid not null → tenants
  - `cart_id` uuid not null → carts
  - `kind` enum `full | items | custom | stripe`
  - `source` enum `admin | stripe`
  - `amount` int not null with check `> 0`
  - `tax` int not null with check `tax >= 0 AND tax <= amount`
  - `status` enum `pending | succeeded | failed | canceled`
  - `reason` text null
  - `restocked` bool default false
  - `created_by` uuid null
  - `request_id` uuid null, unique (`tenant_id`, `request_id`)
  - `stripe_refund_id` text null unique
  - `email_status` enum `sent | skipped | failed` null
  - `created_at` / `updated_at` timestamptz
  - indexes `(tenant_id, cart_id)` and `(tenant_id, created_at)`

  **`refund_items` table:**
  - `id` uuid PK
  - `tenant_id` uuid not null
  - `refund_id` → refunds on delete cascade
  - `cart_item_id` → cart_items
  - `qty` int with check `> 0`
  - `amount` int with check `>= 0`
  - `tax` int with check `>= 0`

  **Both tables:** ENABLE + FORCE RLS, `tenant_isolation` policy (`tenant_id = app_current_tenant_id()`), and `GRANT SELECT, INSERT, UPDATE ON … TO APP_ROLE`. Copy the APP_ROLE block from 20261211140000_lookup_tables_definer_functions.js.

  **`carts` columns:**
  - `paid_total` int null
  - `paid_subtotal` int null
  - `refunded_total` int not null default 0
  - `refund_state` text null with check `IN ('partial','full')`

  **`cart_items` columns:**
  - `charged_unit_amount` int null
  - `restocked_qty` int not null default 0 with check `restocked_qty >= 0 AND restocked_qty <= qty`

  **Function:** `app_payment_intent_cart(p_payment_intent text) RETURNS TABLE (cart_id uuid, tenant_id uuid)`, SECURITY DEFINER, `SET search_path = public, pg_temp`, exact match on `stripe_payment_intent_id`, `LIMIT 1`. EXECUTE revoked from PUBLIC/anon/authenticated and granted to APP_ROLE (copy `restrictExecute`).

  Then run `npm run knex:migrate`, and roll back and re-apply once.
- [X] T004 [P] Create strawberry-server/server/plugins/refunds/stripeRefunds.js. It exports a client with:
  - `createRefund({ paymentIntent, amount, metadata, idempotencyKey })` → `stripe.refunds.create({ payment_intent, amount, reason: 'requested_by_customer', metadata }, { idempotencyKey })`
  - `listRefunds(paymentIntent)` → all pages of `stripe.refunds.list({ payment_intent, limit: 100 })`
  - `amountReceived(paymentIntent)` → `stripe.paymentIntents.retrieve(pi).amount_received`
  - `priceUnitAmount(priceId)` → `stripe.prices.retrieve(id).unit_amount`

  Also `getStripeRefundClient()` / `setStripeRefundClient(impl)`, which tests swap. Add strawberry-server/server/plugins/refunds/_tests/fakeStripeRefunds.js: an in-memory fake that records calls, honours idempotency keys (the same key returns the same refund), can be told to fail the next create or return `pending`, and `listRefunds` returns what it created plus injected "dashboard" refunds.
- [X] T005 Add tests to strawberry-server/server/plugins/cart/_tests/checkout.test.js:
  - after `POST /cart/checkout`, each cart item's `charged_unit_amount` equals the product's `base_price`, even when the snapshot `product.base_price` was stale (update the product price after add-to-cart);
  - after `completeCartFromSession`, `carts.paid_total` and `paid_subtotal` are set from the session (use the confirmation path the file already uses).
- [X] T006 Implement research R1 in strawberry-server/server/plugins/cart/CheckoutService.js:
  - **At checkout.** In `createCheckoutForCart`, while building `lineItems`, record each item's charged unit: `product.base_price` for `price_data` lines, or `getStripeRefundClient().priceUnitAmount(product.stripe_price_id)` for Price lines. Write it to `cart_items.charged_unit_amount` in the same update that saves the session.
  - **At payment.** In `completeCartFromSession`'s cart update, add `paid_total: session.amount_total` and `paid_subtotal: session.amount_subtotal`.

  Make T005 pass.
- [X] T007 [P] Create strawberry-server/server/plugins/refunds/refundAmounts.js: pure functions (no DB) per research R3 and data-model.md "Amount rules":
  - `unitAmount(item)` = `charged_unit_amount ?? product.base_price`
  - `itemsAmount({ items: [{ unit, qty }], salesTax, paidSubtotal, refundable, coversAllRemaining })` → `{ preTax, tax, amount }`, using `tax = Math.round(preTax * salesTax / paidSubtotal)`, and `amount = refundable` when `coversAllRemaining`
  - `customAmount({ amount, salesTax, paidTotal })` → `{ tax: Math.round(amount * salesTax / paidTotal), preTax }`
  - `splitTaxAcrossItems` returns a per-line `{ amount, tax }` that sums exactly to the totals; the remainder goes to the last line.
  - *2026-12-13*: Built as `splitAcrossLines(lines, { preTax, tax })`. `itemsAmount` takes `lines: [{ unit, qty }]`.
- [X] T008 [P] Create strawberry-server/server/plugins/refunds/_tests/amounts.test.js:
  - one pizza of 2 + drink with 9% tax gives the expected cents;
  - refunding every unit one at a time sums exactly to `paid_total` across 50 random orders (seeded PRNG);
  - custom tax split;
  - zero-tax orders;
  - `splitTaxAcrossItems` sums exactly.
- [X] T009 Add one sold-pizza quantity helper to strawberry-server/server/plugins/service/ServiceStock.js: `SOLD_QTY = '(ci.qty - ci.restocked_qty)'`. Use it in `countPaidPizzas` and `paidPizzaRunningTotals` (both `sum`/`over`), and in `getMostClaimedProductId`. Don't use it for holds (`countHeldPizzas`) or the per-order cap (`countCartPizzas`), which work on unpaid carts. Add a test to server/plugins/service/_tests/sellouts.test.js: a paid cart with `restocked_qty = 1` of 2 pizzas raises `remaining` by 1 and counts 1 sold toward the sell-out.
- [X] T010 Create the refunds plugin skeleton:
  - **Routes**, in strawberry-server/server/plugins/refunds/index.js, all `auth: { strategies: ['adminBearer'] }`:
    - `GET /cart/refunds` (query `id` uuid)
    - `POST /cart/refund/preview`
    - `POST /cart/refund`

    Joi payloads follow contracts/refunds.md exactly, including `kind` valid `full|items|custom`, `items` an array of `{ cart_item_id: uuid, qty: int ≥ 1 }`, `amount` int ≥ 1, `reason` ≤ 500, `restock` bool default false, and `request_id` uuid required.
  - **Controller**, strawberry-server/server/plugins/refunds/RefundController.js.
  - **Service**, strawberry-server/server/plugins/refunds/RefundService.js, with `getRefundState(cartId, ctx, trx)` returning the contract's GET shape:
    - the cart must be paid and not deleted, else 404/409 `not_paid`;
    - item `is_pizza` comes from `joinProductType`;
    - `service_running` is `start_at <= now < end_at`;
    - `refunds[].created_by_email` comes from Supabase auth (or null).
  - **Older orders.** When `paid_total` is null (an order paid before this feature), fetch `amountReceived(stripe_payment_intent_id)` and persist `paid_total` (and `paid_subtotal = paid_total - sales_tax`).
  - **Registration.** Register the plugin in strawberry-server/server/index.js.
- [X] T011 Create strawberry-server/server/plugins/refunds/_tests/refunds.test.js with:
  - fixture helpers: `makeShop()` with pizza and drink, `addService`, `paidCart({ service, items, tax })` setting `paid_total`/`paid_subtotal`/`charged_unit_amount`/`stripe_payment_intent_id`;
  - `setStripeRefundClient(fake)` in `before`, reset in `after`;
  - access tests: no auth → 401, store key → 401, kitchen station bearer → 401, another shop's cart → 404;
  - `GET /cart/refunds` shape for a fresh paid order (`refundable = paid_total`, items with `refundable_qty = qty`, `service_running`), an unpaid cart → 409 `not_paid`, and the older-order back-fill (paid_total null → fetched from the fake → persisted).

### Admin

- [X] T012 [P] Create strawberry-admin/src/types/refund.ts (`RefundState`, `RefundItem`, `Refund`, `RefundKind`, `RefundPreview`, `CreateRefund`, mirroring contracts/refunds.md). Add to strawberry-admin/src/api/cart.ts a `refunds` group: `read(id)` → `$get('cart/refunds', { id })`, `preview(body)` → `$post('cart/refund/preview', body)`, `create(body)` → `$post('cart/refund', body)`.
- [X] T013 Create strawberry-admin/src/composables/useRefund.ts: `useRefund(cartId)` exposes `state`, `isLoading`, `error`, `load()`, `preview(body)` (debounced 300 ms, latest-wins), `submit(body)` (adds a `request_id` from `crypto.randomUUID()`, made once per dialog opening and reused on retry), and `reset()`, which makes a new `request_id`. Add strawberry-admin/src/composables/__tests__/useRefund.spec.ts covering load, preview latest-wins, the same `request_id` on retry, and a new one after `reset()`.
- [X] T014 Create strawberry-admin/src/components/cart/RefundsSection.vue: a `SectionCard` titled "Refunds" showing paid / refunded / still refundable (`Money`), and a list of refunds:
  - date (`Format8601`), amount and tax, a kind badge (Full / Items / Custom / Made in Stripe), items, reason, who, "Returned to stock", and the status if not succeeded;
  - a "Refund…" button, disabled when `refundable = 0` (it opens the dialog from US1).

  Mount it in strawberry-admin/src/pages/CartPage.vue below the items card, only for paid carts. Add the strings to en-US.js, and strawberry-admin/src/components/cart/__tests__/RefundsSection.spec.ts for totals, the list and the disabled button.

**Checkpoint**:
- An order page shows the paid / refunded / refundable totals and the (empty) history.
- Checkout records charged prices, and payment records the total paid.
- The amount maths is proven.
- Stock counts honour `restocked_qty`.

---

## Phase 3: User Story 1 - Refund a whole order (Priority: P1) 🎯 MVP

**Goal**: Full refunds with optional return to stock, a customer email, and removal from the kitchen board.

**Independent Test**: quickstart 1–3.

### Tests for User Story 1

- [X] T015 [P] [US1] Add a "full refund" block to strawberry-server/server/plugins/refunds/_tests/refunds.test.js. `POST /cart/refund { kind: 'full' }`:
  - refunds `paid_total`;
  - the fake got `{ paymentIntent, amount, idempotencyKey: <refund id>, metadata: { refund_id, cart_id, tenant_id, kind } }`;
  - the row is `succeeded` with every item in `refund_items`;
  - `carts.refunded_total = paid_total` and `refund_state = 'full'`;
  - a second full refund → 409 `nothing_refundable`;
  - the same `request_id` twice → one Stripe call, one row, the same response;
  - the fake failing → 502 `stripe_refund_failed`, no row, cart unchanged;
  - 10 parallel full refunds with different `request_id`s → exactly one succeeds and the rest get 409 (SC-003).
- [X] T016 [P] [US1] Add a "return to stock" block to the same file:
  - with `restock: true` during the service, `cart_items.restocked_qty` rises for pizzas only, `GET /services/next` (store key) shows `remaining` up by that many, and `tenant_service_activity` was touched;
  - after the service ended, `restock: true` gives `restock_applied: false` and no change;
  - custom never restocks (asserted in US3).
- [X] T017 [P] [US1] Add effects tests:
  - `GET /kitchen/tickets` (station bearer, as server/plugins/kitchen/_tests/stationAuth.test.js does) omits a fully refunded order;
  - the refund email goes out after the response, through a stubbed `NotificationService` (spy) with the pickup code, amount, `is_full` and items;
  - no `billing_email` → `email_status = 'skipped'`;
  - the email throwing → the refund still succeeds and `email_status = 'failed'`.

### Implementation for User Story 1

- [X] T018 [US1] Implement `createRefund(body, ctx, trx)` in strawberry-server/server/plugins/refunds/RefundService.js for `kind: 'full'`, per research R2:
  1. **Repeats.** If a refund with this `request_id` exists, return it.
  2. **Lock.** `trx('carts').where({ id }).forUpdate().first()`, then 409 `not_paid` / `nothing_refundable`.
  3. **Compute.** Refundable and the full amount, with every item's remaining quantity (`refundAmounts`).
  4. **Record.** Insert the `refunds` row (`pending`, `source: 'admin'`, `created_by: ctx.adminUserId`) and its `refund_items`.
  5. **Refund.** `getStripeRefundClient().createRefund(...)`; on error throw Boom 502 `stripe_refund_failed` (the transaction rolls back).
  6. **Save.** Set `stripe_refund_id` and status from Stripe, then `recomputeCartRefundState(cartId, trx)` (`refunded_total` = Σ succeeded + pending; `refund_state`).
  7. **Restock.** If `restock` and the service is running under the lock, raise `restocked_qty` for pizza items by their refunded quantity (capped at `qty`), set `restocked = true`, and call `touchServiceActivity`.
  8. **Queue the email** on `request.app.refundEmails` (T020).

  Wire up `POST /cart/refund` in RefundController.js. `ctx.adminUserId` is `request.auth.credentials.id`. Make T015–T016 pass.
- [X] T019 [US1] In strawberry-server/server/plugins/kitchen/KitchenTicketController.js `listHandler`, add `.where((q) => q.whereNull('refund_state').orWhere('refund_state', '<>', 'full'))`. Make T017's kitchen case pass.
- [X] T020 [US1] Add `sendRefundEmail({ tenantName, billingEmail, pickupCode, currency, amount, isFull, items, reason })` to strawberry-server/server/plugins/notifications/NotificationService.js: `order-refund` template, `MessageStream: 'outbound'`, `From: process.env.EMAIL_ORDERS`. In the refunds plugin, register `server.ext('onPostResponse', sendQueuedRefundEmails)`, which sends `request.app.refundEmails` only when `request.response` is not an error (after the commit, like `runQueuedCleanup`). It updates each refund's `email_status` in a `withTenant` transaction and logs failures. Make T017's email cases pass.
  - *2026-12-13*: Server side done; 15/15 refund tests pass. Stripe refusals return **409** `stripe_refund_failed`, not 502, because the server only passes an error's code and message through on 4xx responses (contract updated). Admin emails are added to the request credentials (`AuthService.verifyAdminToken`) and stored on each refund (`refunds.created_by_email`).
- [X] T021 [US1] Create strawberry-admin/src/components/cart/RefundDialog.vue:
  - shadcn `Dialog` with tabs Full / Items / Custom (Items and Custom are filled in by US2/US3);
  - Full shows the refundable amount from a server preview;
  - "Return pizzas to stock" `Checkbox` only when `state.can_restock`;
  - an optional reason `Textarea`;
  - a Confirm button showing "Refund $X.XX", which calls `submit`.

  On success it closes, toasts, and reloads the state and the cart. On error it shows the server message; `exceeds_refundable` reloads the state. Open it from RefundsSection's button. Add strawberry-admin/src/components/cart/__tests__/RefundDialog.spec.ts: the restock box hidden when `can_restock` is false; the amount comes from the preview; Confirm sends `kind: 'full'` with `restock` and `request_id`; and a double click sends once.

**Checkpoint**: Full refunds work end to end (quickstart 1–3). This is the MVP.

---

## Phase 4: User Story 2 - Refund some items (Priority: P2)

**Goal**: A by-item refund priced by the server, refunding each quantity once, with optional stock return for those pizzas.

**Independent Test**: quickstart 4.

### Tests for User Story 2

- [X] T022 [P] [US2] Add an "items" block to refunds.test.js:
  - **Preview and price:** `POST /cart/refund/preview { kind: 'items', items: [{ pizza line, qty: 1 }] }` returns the unit price plus the rounded proportional tax; `POST /cart/refund` charges exactly that.
  - **No refunding twice:** refunding a quantity again past `refundable_qty` → 400 `invalid_refund`.
  - **Last item:** refunding the remaining units makes the total equal `paid_total`, with `refund_state` `full`.
  - **Stock:** `restock` raises only those pizzas; a drink line never changes stock.
  - **Cap:** after a custom refund has used most of the money, an items refund over `refundable` → 409 `exceeds_refundable`.

### Implementation for User Story 2

- [X] T023 [US2] Extend `RefundService` for `kind: 'items'`:
  - validate each `cart_item_id` belongs to the cart and `qty ≤ refundable_qty` (from `refund_items` of succeeded + pending refunds);
  - price it with `refundAmounts.itemsAmount`, setting `coversAllRemaining` when the selection covers every remaining unit;
  - store per-line `amount`/`tax` from `splitTaxAcrossItems`;
  - restock only the selected pizza quantities.

  Implement `previewRefund(body, ctx, trx)`, sharing the same calculation with no writes, and wire up `POST /cart/refund/preview`. Make T022 pass.
- [X] T024 [US2] Create strawberry-admin/src/components/cart/RefundItemPicker.vue: one row per item with title, unit price, refundable quantity, and a 0..`refundable_qty` stepper; zero-refundable rows are disabled, and it emits the selection. Fill the Items tab in RefundDialog.vue with it, sending `kind: 'items'`, with the restock box shown only when `can_restock` and a pizza is selected. Add tests: the picker never exceeds `refundable_qty`; the preview refreshes on change; Confirm stays disabled until something is selected.

**Checkpoint**: US1 and US2 both work; quickstart 4 passes.

---

## Phase 5: User Story 3 - Refund a custom amount (Priority: P3)

**Goal**: A typed goodwill amount with a reason, within what's left, with no stock change.

**Independent Test**: quickstart 5.

- [X] T025 [P] [US3] Add a "custom" block to refunds.test.js:
  - `kind: 'custom', amount: 500, reason: 'Late'` refunds exactly 500, with `tax = round(500 × sales_tax / paid_total)`;
  - no `refund_items`, and stock unchanged even with `restock: true`;
  - a missing reason, amount 0 or negative → 400 `invalid_refund`;
  - an amount over refundable → 409 `exceeds_refundable`.
- [X] T026 [US3] Extend `RefundService` (create and preview) for `kind: 'custom'`: a reason is required, the amount is capped, `refundAmounts.customAmount` gives the tax split, restock is ignored, and there are no items. Make T025 pass.
- [X] T027 [US3] Fill the Custom tab in RefundDialog.vue: a `MoneyInput` (cents) and a required reason. Confirm is disabled unless `0 < amount ≤ refundable` and there's a reason; the restock box is hidden. Add tests for those rules.
  - *2026-12-13*: Server: 23/23 refund tests (full, items, custom, restock, kitchen, email, races, repeats). Admin: `RefundsSection.spec.ts` 8/8 (all three tabs) and `useRefund.spec.ts` 5/5. RefundDialog has all three tabs; RefundsSection owns `useRefund` and the dialog.

**Checkpoint**: All three admin refund kinds work.

---

## Phase 6: User Story 4 - Refunds made in Stripe stay in sync (Priority: P4)

**Goal**: The webhook records refunds made outside the admin, once, and tracks their status changes.

**Independent Test**: quickstart 6–7.

- [X] T028 [P] [US4] Create strawberry-server/server/plugins/refunds/_tests/webhook.test.js. Call `RefundService.syncFromStripe(paymentIntent)` directly; also post a signed event through `/stripe/webhook` once, signing with `stripe.webhooks.generateTestHeaderString` and the test `STRIPE_WEBHOOK_SECRET`.
  - **Unknown refund:** a refund injected into the fake is recorded as `kind 'stripe'`, `source 'stripe'`, with no items, no stock change and no email; `refunded_total` updates.
  - **No duplicates:** an admin-started refund is not duplicated, matched by `stripe_refund_id` and also by `metadata.refund_id` when `stripe_refund_id` wasn't saved.
  - **Replay:** syncing the same refunds twice gives the same rows.
  - **Failure:** a refund turning `failed` sets the row `failed`, and `refunded_total` drops.
  - **Unknown payment intent:** returns quietly (webhook 200), with a log entry.
- [X] T029 [US4] Implement `syncFromStripe(paymentIntent)` in RefundService.js:
  1. Find the cart and tenant with `app_payment_intent_cart` on the bare `db`.
  2. Then, in `withTenant(tenantId, …)`, `forUpdate` the cart and call `listRefunds(paymentIntent)`. For each Stripe refund, upsert by `stripe_refund_id`, falling back to `metadata.refund_id`:
     - **new rows:** `kind: metadata.kind ?? 'stripe'`, `source: metadata.refund_id ? 'admin' : 'stripe'`, `tax` from `customAmount`, status mapped from Stripe;
     - **existing rows:** status only.
  3. `recomputeCartRefundState`.

  In strawberry-server/server/plugins/stripe/StripeController.js `webhookHandler`, route `charge.refunded`, `charge.refund.updated`, `refund.created`, `refund.updated` and `refund.failed` to `syncFromStripe(object.payment_intent)`; the object is a Charge or a Refund, and both carry `payment_intent`. Make T028 pass.

**Checkpoint**: Stripe-dashboard refunds appear on the order; nothing is double-counted.

---

## Phase 7: User Story 5 - History and reporting (Priority: P5)

**Goal**: Refund states in the Carts list, and the dashboard reporting net figures.

**Independent Test**: quickstart 8.

- [X] T030 [P] [US5] Add a "refunds" block to strawberry-server/server/plugins/reports/_tests/dashboard.test.js:
  - a full refund, an items refund (with restock) and a custom refund in range, plus one in the previous period;
  - `kpis.current.revenue` and `sales_tax` drop by exactly the refunds' pre-tax and tax amounts, dated by refund `created_at`;
  - `kpis.current.refunds` and `fully_refunded_orders`;
  - `orders` unchanged;
  - `pizzas_sold` and sell-through count `qty − restocked_qty`;
  - `services[].revenue` and `top_products` net of item refunds;
  - a `failed` refund is ignored.
- [X] T031 [US5] Update strawberry-server/server/plugins/reports/DashboardReport.js per research R8:
  - `kpisFor` adds conditional aggregates over succeeded `refunds` per period: `refunds`, `refunds_tax`, and `fully_refunded_orders` (carts with `refund_state = 'full'` whose latest succeeded refund falls in the period);
  - revenue and tax are net of them;
  - the `serviceStatsFor` items CTE subtracts the services' refund totals and uses `SOLD_QTY` for pizzas;
  - `topProductsFor` subtracts `refund_items` amounts and quantities per product.

  Update contracts in selloutPizza/specs/007-admin-dashboard/contracts/dashboard-report.md (the new KPI fields). Make T030 pass, and keep all 007 tests green.
- [X] T032 [P] [US5] Admin:
  - add `refunds` and `fully_refunded_orders` to `KpiSet` in strawberry-admin/src/types/report.ts;
  - DashboardPage's Paid orders card hint reads "{n} fully refunded" when > 0;
  - strawberry-admin/src/components/cart/CartStatusBadge.vue takes `refundState` and shows "Refunded" / "Partly refunded" (a `secondary` badge);
  - pass `row.refund_state` in strawberry-admin/src/pages/CartsPage.vue and CartPage.vue, and confirm `GET /carts` returns `refund_state` (add it to the cart model schema in strawberry-server/server/plugins/cart/CartModel.js if needed).

  Add tests to DashboardPage.spec.ts and a CartStatusBadge spec.
  - *2026-12-13*:
    - **Columns:** `CartModel` now lists `paid_total`, `paid_subtotal`, `refunded_total` and `refund_state`, so `GET /carts` returns them. `CartService` strips them from the add/update schemas, so the generic `PUT /cart` can't set them (tested: 400).
    - **Shared cleanup:** `deleteTestTenant` now also removes refunds.
    - **Dashboard:** revenue's hint reads "Pre-tax, after $X refunded" when there were refunds. Average order value stays on what was paid.
    - **Results:** server dashboard 29/29, refunds 25/25; admin 20/20 in the touched specs.

**Checkpoint**: All five stories work; quickstart 1–10 pass.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T033 [P] Create strawberry-server/server/plugins/refunds/_tests/stripeLive.test.js, skipped unless `STRIPE_E2E=1`:
  1. create a real test-mode PaymentIntent with `pm_card_visa`, confirmed;
  2. insert a paid cart for it;
  3. refund 1 item with the real Stripe client;
  4. check Stripe's refund amount equals the recorded amount, then `syncFromStripe` adds nothing new.
- [X] T034 [P] Document refunds in strawberry-server/CLAUDE.md:
  - the plugin and routes;
  - the amount rules;
  - `charged_unit_amount` / `paid_total`;
  - `restocked_qty` and `SOLD_QTY`;
  - the Stripe webhook events to enable;
  - `npm run create-refund-template`.

  Document RefundDialog and useRefund in strawberry-admin/CLAUDE.md. In selloutPizza/TODO.md, remove the price-drift and double-payment items (now handled), and refresh stale entries.
- [X] T035 Run all suites and fix anything they turn up: `npm test` (server), `npm run test:unit -- --run`, `npm run type-check`, `npm run lint` and `npm run build-only` (admin), and `npm run test:unit -- --run` (storefront, which should be unaffected).
- [X] T036 Walk through quickstart.md 1–10 against local apps with `stripe listen` forwarding, and record results here. Note the Stripe dashboard step for the owner: enable the five refund event types on the live and test webhook endpoints before deploying.
  - *2026-12-13*:
    - **Suites:**
      - server: 202 tests plus 1 skipped (the opt-in live test), no leaks;
      - admin: type-check, lint, 114/114 unit tests, production build;
      - storefront: 159/159.
    - **Live Stripe (T033):** `STRIPE_E2E=1` made a real test-mode payment and refunded one pizza. Stripe's refund was $21.80, equal to the recorded amount, and a sync added nothing.
    - **Browser:** the admin order page was rendered in Chromium (stand-in session, contract-shaped API data), with screenshots of the refunds section and the Items tab. That caught a selector clash: history rows also carried `data-kind`, so the dialog tabs now use `data-tab`.
    - **Not yet done:**
      - the full walkthrough of quickstart 1–10 with `stripe listen` against a running storefront and admin;
      - the five refund event types aren't enabled on the Stripe webhook endpoint yet.

      Both need the owner.
- [X] T037 Commit per repo on `008-admin-refunds`, staging only this feature's files. Don't push without the owner's go-ahead.
  - *2026-12-13*: Committed in all three repos on `008-admin-refunds`; not pushed.

---

## Dependencies & Execution Order

- **Setup (1)** → **Foundational (2)** → **US1** → US2 / US3 / US4 / US5 → **Polish (8)**.
- **Inside Foundational:**
  - T003 comes before everything that uses the new columns.
  - T004 comes before T006 and T010.
  - T007 comes before T018/T023/T026.
  - T009 is independent once T003 is done.
  - T012 → T013 → T014.
- **US1** builds `createRefund` (T018) and the dialog (T021). US2 and US3 extend both, so do them after US1. **US4** (sync) needs only T003/T004/T010. **US5** needs refunds to exist (T018).

### Parallel opportunities

- T002, T004, T007/T008 and T012 can run alongside one another.
- In each story, the test tasks are [P] with each other (separate `describe` blocks; write them sequentially if one person is editing that file).
- After US1, US4 (server) and US5 (dashboard) can proceed in parallel with US2/US3.

### Parallel example: after US1

```text
US2 T022–T024 (items)  ‖  US4 T028–T029 (Stripe sync)  ‖  US5 T030–T031 (dashboard server)
```

---

## Implementation Strategy

### MVP first (User Story 1)

1. **Phases 1–2:** the schema, charged prices, amount maths, stock helper, the refund state endpoint, and the refunds section.
2. **Phase 3:** full refunds with restock, email, and removal from the kitchen board.
3. **Stop and validate** with quickstart 1–3. The owner can already refund without opening Stripe.

### Incremental delivery

US2 (items) → US3 (custom) → US4 (Stripe sync) → US5 (reporting). Each is independently shippable.

### Notes

- **Money:** every amount is computed and capped on the server under the cart row lock. The admin only displays previews.
- **Idempotency:** the Stripe idempotency key is the refund row id, and `request_id` guards against repeated HTTP requests.
- **Deployment:** before deploying, enable the five refund event types on the Stripe webhook endpoint and run `npm run create-refund-template` against the production Postmark server.
