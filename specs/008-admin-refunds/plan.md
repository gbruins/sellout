# Implementation Plan: Refunds from the Admin

**Branch**: `008-admin-refunds` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/008-admin-refunds/spec.md`

## Summary

Owners refund paid orders from the admin's order page: in full, by item (the server prices the items plus their share of the tax), or by a custom amount. While the service is running, they can return refunded pizzas to stock.

- **Refunds and records.** A new `refunds` plugin in strawberry-server makes each refund through Stripe. It locks the order row, uses an idempotency key and a client `request_id`, and records each refund with its items and tax split.
- **Effects.** Stock is returned through a new per-item `restocked_qty`, which every pizza count now uses. A fully refunded order drops off the kitchen board, and the customer gets an `order-refund` email after the commit.
- **Refunds made in Stripe.** The existing webhook records them by syncing that payment's refunds from Stripe.
- **Charged prices.** Checkout now records the price actually charged per item, and payment records the total paid. This closes the price-drift gap that made the stored item prices unreliable for refunds ([research R1](./research.md#r1-what-the-customer-actually-paid-the-refund-cap-and-item-prices)).
- **Dashboard.** The spec 007 dashboard reports revenue and tax net of refunds.

## Technical Context

**Language/Version**: JavaScript ESM on Node 25 (server); TypeScript 5.9 + Vue 3.5 (admin)

**Primary Dependencies**:
- **Server**: Hapi, Knex on Supabase Postgres with RLS, the `stripe` SDK (refunds, prices, refund listing), `postmark`.
- **Admin**: shadcn-vue, vue-i18n, the existing `Money`/`MoneyInput` components.
- **No new packages.**

**Storage**: PostgreSQL. Two new tables (`refunds`, `refund_items`), four `carts` columns, two `cart_items` columns, and one SECURITY DEFINER lookup function ([data-model.md](./data-model.md)).

**Testing**: `@hapi/lab` with a swappable Stripe refund client (a stub for determinism, plus one opt-in live test-mode test); Vitest for the admin.

**Target Platform**: Render web service (server) and static site (admin).

**Project Type**: Multi-repo web app (server and admin; the storefront is unchanged).

**Performance Goals**: A refund finishes in under 3 s, Stripe call included (SC-001). Stripe-dashboard refunds appear within 1 minute (SC-005).

**Constraints**:
- **Never over-refund**, even with refunds at the same moment.
- **No double refunds**, under retries or repeated events.
- **Money computed on the server.**
- **Shop isolation by RLS.**
- **Email only after commit.**

**Scale/Scope**: A handful of refunds per service night. Three endpoints, webhook additions, one migration, about 6 admin components.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | How |
|---|---|---|
| I. Server owns the truth | ✅ | Every amount is computed and capped on the server from the recorded charged prices and Stripe's paid total. The admin only previews server answers. |
| II. Store access is least-privilege | ✅ | Refund endpoints are `adminBearer` only. The webhook's payment-intent lookup is a narrow SECURITY DEFINER function, executable only by the app role. |
| III. Cards only, Stripe-hosted | ✅ | Refunds go back to the original card through Stripe. Webhook handling stays signature-verified and idempotent (upsert by `stripe_refund_id`). |
| IV. Pickup only | ✅ | No delivery concepts. |
| V. Time in UTC | ✅ | Timestamps are stored and returned UTC. "Service running" compares UTC instants. |
| VI. Verify before done | ✅ | Lab tests for every amount, race and idempotency rule; Vitest for the dialog; the quickstart for live Stripe. |
| VII. Specs span repos | ✅ | Per-repo changes below. |
| Workflow | ✅ | Per-repo commits on `008-admin-refunds`; nothing pushed without the owner's go-ahead. |

**Post-design re-check**: still passes. One deliberate trade-off is recorded in data-model.md: a refund that Stripe later reports as failed does not take back pizzas already returned to stock, since they may have been resold. It is logged for the owner instead.

## Project Structure

### Documentation (this feature)

```text
specs/008-admin-refunds/
├── spec.md
├── plan.md                    # this file
├── research.md                # R1–R10
├── data-model.md
├── quickstart.md
├── contracts/refunds.md       # GET /cart/refunds, POST /cart/refund/preview, POST /cart/refund, webhook, dashboard change
├── checklists/requirements.md
└── tasks.md                   # next: /speckit-tasks
```

### Source Code: changes per repo

```text
strawberry-server/
├── server/db/migrations/YYYYMMDDHHMMSS_refunds.js    # refunds, refund_items (+RLS), carts.paid_total/paid_subtotal/
│                                                     # refunded_total/refund_state, cart_items.charged_unit_amount/
│                                                     # restocked_qty, app_payment_intent_cart()
├── server/plugins/refunds/                           # NEW plugin
│   ├── index.js                                      # GET /cart/refunds, POST /cart/refund/preview, POST /cart/refund
│   ├── RefundController.js
│   ├── RefundService.js                              # refund state, amount rules (R3), create (R2), sync (R4)
│   ├── refundAmounts.js                              # pure amount maths (unit-tested on its own)
│   ├── stripeRefunds.js                              # thin Stripe client: create, list, retrieve PaymentIntent; swappable in tests
│   └── _tests/{amounts,refunds,webhook,stock,stripeLive}.test.js
├── server/plugins/cart/CheckoutService.js            # record charged_unit_amount at checkout; paid_total/paid_subtotal at payment
├── server/plugins/stripe/StripeController.js         # route refund events to RefundService.syncFromStripe
├── server/plugins/service/ServiceStock.js            # one sold-pizza quantity helper: qty − restocked_qty
├── server/plugins/kitchen/KitchenTicketController.js # exclude refund_state = 'full'
├── server/plugins/notifications/NotificationService.js # sendRefundEmail (order-refund template)
├── server/plugins/reports/DashboardReport.js         # revenue/tax net of refunds; refunds + fully_refunded_orders
├── scripts/createRefundTemplate.js + package.json    # "create-refund-template"
└── CLAUDE.md                                         # refunds section

strawberry-admin/
├── src/api/cart.ts                                   # refunds.read / preview / create
├── src/types/refund.ts
├── src/composables/useRefund.ts                      # state, preview, submit with request_id, refresh
├── src/components/cart/RefundDialog.vue              # Full / Items / Custom tabs, restock box, server preview, confirm
├── src/components/cart/RefundItemPicker.vue          # per-line qty within refundable_qty
├── src/components/cart/RefundsSection.vue            # paid / refunded / refundable + history list
├── src/components/cart/CartStatusBadge.vue           # Refunded / Partly refunded
├── src/pages/CartPage.vue                            # mount RefundsSection
├── src/components/dashboard/…                        # Paid orders hint: fully refunded count; types for new KPI fields
├── src/locales/en-US.js
└── src/**/__tests__/…

selloutPizza/                                         # spec docs only; TODO.md: drop the price-drift and double-payment items
```

**Structure Decision**:
- **Server.** Refunds get their own plugin, following the existing per-plugin layout. Small hooks go into checkout, the webhook, stock, the kitchen board and the dashboard, because each of those owns a rule this feature changes.
- **Admin.** The refund UI is split into a composable plus three single-purpose components on the existing cart page.

## Implementation order (for /speckit-tasks)

1. **Foundation.**
   - The migration, the payment-intent lookup function, and the swappable Stripe refund client.
   - Recording charged prices at checkout and the paid total at payment, with tests.
   - `refundAmounts.js` with its tests.
   - The plugin skeleton and refund state (`GET /cart/refunds`), with access tests.
2. **US1, full refund (MVP).**
   - `POST /cart/refund` for `full`, with locking, idempotency and the stock return.
   - The kitchen filter and the refund email.
   - The admin dialog (Full tab) and refunds section.
3. **US2, by-item refunds.** Preview endpoint and the items picker.
4. **US3, custom amount.**
5. **US4, Stripe sync.** Webhook events and the sync.
6. **US5, reporting.** Dashboard net figures and the Carts list badge.
7. **Polish.** CLAUDE.md and TODO.md, the live Stripe test, the quickstart walkthrough, per-repo commits.

## Complexity Tracking

No constitution violations to justify.
