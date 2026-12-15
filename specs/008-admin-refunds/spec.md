# Feature Specification: Refunds from the Admin

**Feature Branch**: `008-admin-refunds`

**Created**: 2026-12-13

**Status**: Draft

**Input**: User description: "Refunds from the admin, with an optional checkbox to return the pizzas to stock. Also, does it make sense to allow refunding either the entire amount or a partial amount?" Spans two repos: server (refund records, Stripe refunds, refund events from Stripe, stock, emails, dashboard figures) and admin (the refund dialog and history on the order page). The storefront is unchanged.

## Clarifications

### Session 2026-12-13

- Q: Full refunds only, or partial too? → A: Full, plus two kinds of partial: by item (the server works out the amount) and by custom amount (goodwill, up to what is left).
- Q: Email the customer about a refund? → A: Yes.
- Q: Record refunds made directly in the Stripe dashboard? → A: Yes, so the admin and the dashboard always match Stripe.

## Current State

An owner cannot refund an order from the admin. The only way is the Stripe dashboard, and the app never learns about it: the order still shows as fully paid, its pizzas still count as sold, the kitchen may still make it, and the admin dashboard (spec 007) still counts the money as revenue. When a customer pays twice for the same order, the second payment is only logged as needing a refund. Payment confirmation from Stripe is already received through a verified webhook, and order emails (receipt, "order ready") already go out through the shop's email provider.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Refund a whole order (Priority: P1)

A customer can't come in, so the owner opens the order in the admin and refunds it in full. The customer gets all their money back, including tax, and an email saying so. If that night's service is still running, the owner can tick "Return pizzas to stock" so the pizzas can be sold to someone else. The order disappears from the kitchen board so nobody makes it.

**Why this priority**: The most common refund, and today it can't be done in the app at all. It's a complete, useful feature on its own.

**Independent Test**: Pay for an order in test mode, refund it in full from the admin, and confirm the money was refunded in Stripe, the order shows as refunded, the customer was emailed, the order is off the kitchen board, and (with the box ticked during the service) the stock went back up.

**Acceptance Scenarios**:

1. **Given** a paid order, **When** the owner chooses "Refund in full" and confirms, **Then** the customer is refunded everything they paid, tax included, and the order shows as fully refunded.
2. **Given** that order's service is still running, **When** the owner ticks "Return pizzas to stock" and refunds, **Then** that order's pizzas become available again for that service.
3. **Given** that order's service has ended (or hasn't started), **When** the owner opens the refund dialog, **Then** the "Return pizzas to stock" option is not offered.
4. **Given** a full refund, **When** it completes, **Then** the customer receives an email saying how much was refunded and for which order.
5. **Given** an order on the kitchen board, **When** it is fully refunded, **Then** it no longer appears on the board.
6. **Given** the refund fails at the payment provider (for example, the payment can't be refunded), **When** the owner confirms, **Then** they see a clear error, nothing is recorded as refunded, no stock changes, and no email is sent.

---

### User Story 2 - Refund some items (Priority: P2)

One of two pizzas came out burnt. The owner opens the order, picks that one pizza, and refunds it. The app works out the amount: that pizza's price at the time of sale plus its share of the tax. The owner can return just that pizza to stock while the service is running. The customer is emailed about the partial refund.

**Why this priority**: It keeps money and stock consistent for the most common partial case, without the owner doing arithmetic.

**Independent Test**: Refund one of two pizzas on a paid order; confirm the refunded amount equals that pizza's price plus its proportional tax, only that pizza returns to stock (when ticked), and the order shows as partly refunded with the rest still refundable.

**Acceptance Scenarios**:

1. **Given** a paid order with 2 pizzas and 1 drink, **When** the owner picks 1 pizza, **Then** the dialog shows the amount to refund (that pizza's price plus its share of the order's tax) before confirming.
2. **Given** an item was already refunded, **When** the owner opens the dialog again, **Then** that item (or its refunded quantity) can't be picked again.
3. **Given** "Return pizzas to stock" is ticked during the service, **When** a pizza is refunded, **Then** only the refunded pizzas return to stock; a refunded drink never changes stock.
4. **Given** every item ends up refunded across several refunds, **When** the last one completes, **Then** the order is fully refunded and leaves the kitchen board.

---

### User Story 3 - Refund a custom amount (Priority: P3)

The order was ready 20 minutes late, so the owner gives the customer $5 back as a goodwill gesture. They type the amount and a reason, and the customer is emailed. No items or stock are involved.

**Why this priority**: Useful for goodwill, but less common than refunding items, and it involves no stock.

**Independent Test**: Refund a typed amount on a paid order; confirm exactly that amount is refunded, the order's refundable balance drops by it, and stock is unchanged.

**Acceptance Scenarios**:

1. **Given** a paid order, **When** the owner enters an amount up to what is still refundable and confirms, **Then** exactly that amount is refunded.
2. **Given** the owner enters more than is still refundable (or zero, or a negative amount), **When** they try to confirm, **Then** the refund is refused with a clear message and nothing happens.
3. **Given** a custom-amount refund, **When** it completes, **Then** stock is unchanged and the order's items are not marked refunded.

---

### User Story 4 - Refunds made in the Stripe dashboard stay in sync (Priority: P4)

The owner (or someone with Stripe access) refunds an order directly in the Stripe dashboard. The app records it automatically, so the order page and the admin dashboard still match Stripe.

**Why this priority**: It prevents silent drift between the app and the money, but the admin refund (US1–3) is the main path.

**Independent Test**: Refund a test-mode payment in Stripe; confirm the order in the admin shows that refund (marked as made in Stripe), and the dashboard's revenue drops by its pre-tax portion.

**Acceptance Scenarios**:

1. **Given** a paid order refunded in the Stripe dashboard, **When** Stripe reports the refund, **Then** the order shows the refund as made outside the admin, with its amount and time, and no item breakdown.
2. **Given** a refund started from the admin, **When** Stripe reports that same refund, **Then** it is recorded once, not twice.
3. **Given** Stripe reports the same refund event more than once, **When** each report arrives, **Then** it is still recorded once.
4. **Given** a Stripe-dashboard refund, **When** it is recorded, **Then** stock does not change and no customer email is sent by the app (Stripe handles its own receipt if enabled).

---

### User Story 5 - Refunds show in the order history and the dashboard (Priority: P5)

On an order's page, the owner sees every refund (when, how much, what for, who did it, whether pizzas went back to stock) and how much can still be refunded. The admin dashboard's figures account for refunds.

**Why this priority**: It makes refunds auditable and keeps reporting honest; everything else works without it, but the numbers would drift.

**Independent Test**: Make a full, an item and a custom refund on different orders; confirm each order's history and remaining balance, and that the dashboard's revenue and tax figures drop by exactly the refunded pre-tax and tax portions.

**Acceptance Scenarios**:

1. **Given** an order with refunds, **When** the owner opens it, **Then** they see each refund's date, amount, tax portion, kind (full, items, custom, or made in Stripe), items and quantities if any, reason, who made it, and whether stock was returned, plus the amount still refundable.
2. **Given** refunds in a dashboard range, **When** the dashboard loads, **Then** pre-tax revenue drops by each refund's pre-tax portion and sales tax by its tax portion, counted by when the refund was made.
3. **Given** a fully refunded order, **When** the dashboard counts paid orders, **Then** the order is still counted as paid (it was paid) but the dashboard shows how many orders were fully refunded.
4. **Given** the Carts list, **When** an order has been refunded, **Then** its status shows "Refunded" or "Partly refunded".

---

### Edge Cases

- **Double-clicking Refund, or a network retry**: the customer is refunded once, and one refund is recorded.
- **Two admins refunding the same order at once**: together they can never refund more than was paid; the second sees an error if the first used up the balance.
- **Rounding**: tax split across items is rounded to whole cents so that refunding every item one by one adds up to exactly what was paid, never a cent more.
- **Custom refund then item refund**: the item refund is capped by what is still refundable; if a custom refund already used up most of the money, a later item refund is refused (or capped) with a clear message.
- **Order not paid** (open cart, checkout in progress, or deleted): cannot be refunded.
- **Stock return when the service is over**: the option isn't offered; if the service ends between opening the dialog and confirming, the refund still goes through but stock is not returned, and the owner is told.
- **Stock return can't exceed what was sold**: returned pizzas never push the service's available stock above its pizza count.
- **Customer has no email**: the refund still succeeds; no email is sent, and the owner sees that.
- **Email sending fails**: the refund still stands; the failure is logged and shown, never undoing the refund.
- **Stripe refund that later fails** (Stripe sometimes reports a refund as failed after first accepting it): the record shows it as failed and it no longer counts as refunded.
- **Refund event for an order the app doesn't know** (or another shop's payment): ignored safely and logged.
- **A pizza type changed after the sale**: whether a refunded item returns to stock follows the same "is this a pizza" rule used everywhere else for stock.

## Requirements *(mandatory)*

### Functional Requirements

**Who and what**

- **FR-001**: Only signed-in admin users of a shop MAY refund that shop's orders. Kitchen stations and the storefront MUST NOT be able to refund.
- **FR-002**: Only paid orders MAY be refunded. Open, in-checkout and deleted carts MUST NOT be.
- **FR-003**: The system MUST support three kinds of refund: **full** (everything still refundable), **by item** (chosen items and quantities), and **custom amount** (a typed amount with no items).
- **FR-004**: An order MAY receive several refunds over time. The total refunded MUST NEVER exceed the amount the customer paid, including when refunds happen at the same moment.

**Amounts**

- **FR-005**: All refund amounts MUST be calculated or checked on the server from stored order data; the admin's numbers are only a preview.
- **FR-006**: A full refund MUST be everything still refundable on the order (all of it, if nothing was refunded before).
- **FR-007**: A by-item refund MUST be, for each chosen item, its price at the time of sale times the quantity refunded, plus that amount's proportional share of the order's sales tax, rounded to whole cents so that refunding all items adds up to exactly the amount paid.
- **FR-008**: An item quantity MUST NOT be refunded more than once: each item's refundable quantity is its ordered quantity minus what earlier by-item refunds already covered.
- **FR-009**: A custom-amount refund MUST be greater than zero and no more than what is still refundable. Its tax portion MUST be its proportional share of the order's tax, so reports can split it into pre-tax and tax.
- **FR-010**: The owner MUST see the exact amount (and its tax portion) before confirming any refund.

**Stock**

- **FR-011**: For full and by-item refunds, the owner MUST be able to choose to return the refunded pizzas to stock, but only while that order's service is running. Only pizza items count; other items never change stock.
- **FR-012**: Returning pizzas to stock MUST make them available to customers again for that service immediately, the same way an expired checkout releases pizzas, and MUST NEVER raise availability above the service's pizza count.
- **FR-013**: Custom-amount refunds and refunds made in the Stripe dashboard MUST NEVER change stock.

**Records and history**

- **FR-014**: Each refund MUST be recorded with: amount, tax portion, kind, items and quantities (if any), reason (optional for full and item, required for custom), who made it (or "made in Stripe"), when, whether stock was returned, its status (succeeded, pending, failed), and the payment provider's refund reference.
- **FR-015**: The order's page MUST list its refunds and show the amount still refundable, and the order MUST show as "Partly refunded" or "Refunded".
- **FR-016**: Refunding MUST be safe to retry: a repeated request or a repeated provider event MUST NOT refund the customer twice or record a refund twice.

**Effects**

- **FR-017**: A fully refunded order MUST leave the kitchen board and not come back.
- **FR-018**: When a refund made from the admin succeeds, the customer MUST be emailed (if they gave an email) with the order's pickup code, the amount refunded, and what it was for (items, or the reason for a custom refund). An email failure MUST NOT undo the refund.
- **FR-019**: The admin dashboard (spec 007) MUST subtract refunds: pre-tax revenue by each refund's pre-tax portion and sales tax by its tax portion, dated by when the refund was made. It MUST show how many orders in the range were fully refunded. Paid order counts, average order value inputs, the checkout funnel and pizzas sold are otherwise unchanged by partial refunds. Sell-through MUST count pizzas returned to stock as not sold.

**Refunds made in Stripe**

- **FR-020**: The system MUST record refunds made outside the admin (for example in the Stripe dashboard) when the payment provider reports them, as "made in Stripe" with no item breakdown.
- **FR-021**: A refund started from the admin MUST be recorded once, even when the payment provider also reports it.
- **FR-022**: When the provider reports that a refund failed or was cancelled, its record MUST change to that status and stop counting as refunded.

### Key Entities

- **Paid order**: a cart whose payment was confirmed. Has items (each with quantity and price at the time of sale), sales tax, the total paid, a pickup code, an optional customer email, and the payment it was made with.
- **Refund**: money returned for one paid order. Kind (full, items, custom, made in Stripe), amount, tax portion, status, reason, who made it, when, whether stock was returned, and the provider's refund reference.
- **Refunded item**: within a by-item or full refund, which order item and how many of it.
- **Order refund state**: derived. Amount paid, amount refunded (succeeded and pending), amount still refundable, and "not refunded / partly refunded / refunded".

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An owner can refund a whole order, or one item of it, from the admin in under 30 seconds, without opening the payment provider's dashboard.
- **SC-002**: In every test, the amount refunded by the provider equals the amount the app recorded, to the cent; refunding every item one by one returns exactly what the customer paid.
- **SC-003**: No order can be refunded more than it was paid, including under 10 simultaneous refund attempts.
- **SC-004**: Repeating any refund request or provider event produces no second refund and no duplicate record.
- **SC-005**: A refund made in the provider's dashboard appears on the order page within one minute.
- **SC-006**: After refunds, the admin dashboard's pre-tax revenue and sales tax for a range equal the provider's net amounts for those orders, to the cent.
- **SC-007**: A pizza returned to stock during a service can be ordered by another customer straight away.

## Assumptions

- Refunds go back to the customer's original card through the payment provider; there are no store credits, cash refunds or vouchers.
- Any admin user of the shop may refund; there are no finer roles today. An approval step or refund limit is out of scope.
- Payment-provider fees are not returned by refunds and are not tracked, as in spec 007.
- The tax portion of a refund is its proportional share of the tax the order was charged; the shop's tax filing is outside the app.
- The customer email for an admin refund is the app's own; for refunds made in the provider's dashboard, the app sends nothing and relies on the provider's receipt settings.
- "Service is running" means the current time is between the service's start and end, the same rule used for selling.
- Disputes and chargebacks are out of scope; only refunds are handled.
- The order's kitchen status is not changed by a partial refund; the kitchen still makes the remaining items.
