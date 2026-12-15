# Feature Specification: Admin Dashboard Reporting

**Feature Branch**: `007-admin-dashboard`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "In the strawberry-admin project, the home page is the dashboard page. Today that page is blank, and it was intended to show some charts and reporting info. … show the high-level transactions that we have in our database. Maybe shopping cart transaction information." Spans two repos: server (one reporting endpoint, recording checkout attempts, a demo-data seed script) and admin (the dashboard page). The storefront is unchanged.

## Clarifications

### Session 2026-12-11

- Q: Should headline revenue include sales tax? → A: No. Revenue is the pre-tax subtotal. Sales tax is shown separately.
- Q: Is the checkout drop-off funnel in version 1? → A: Yes.
- Q: Add demo data for development? → A: Yes, a seed script that generates a few months of realistic services and orders for a demo shop.
- Q: Any other reports? → A: Yes: repeat customers (by billing email) and busiest ordering times.
- Q: Which charting library? → A: The owner prefers Apache ECharts, which they have used and liked. This is a constraint for the plan; the requirements below stay library-neutral. Confirmed compatible on 2026-12-11: `vue-echarts` 8.3.2 supports Vue ^3.3 (admin is on 3.5.22) and ECharts ^6 (latest 6.1.0).

## Current State

The admin's home page shows only its title. Orders can be browsed one at a time on the Carts page, but there is no summary of sales, no view per service night, and no way to see how quickly pizzas sell or where customers drop out of checkout.

The data for most reports already exists: every paid order records when it was paid, which service it belongs to, its items (with the price at the time of sale) and its sales tax. One gap: when a customer opens checkout and then cancels or lets it expire, nothing records that the attempt happened. The checkout funnel therefore needs checkout attempts to be recorded from now on.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sales at a glance (Priority: P1)

The owner signs in to the admin and immediately sees how the shop is doing over the last 30 days: pre-tax revenue, number of paid orders, average order value, pizzas sold and sell-through, each compared with the 30 days before. Below that, one bar per service night shows its revenue and paid orders, so a good or bad night stands out. They can switch the range to the last 90 days or all time.

**Why this priority**: This answers the first question every owner has ("how are sales?") and replaces a blank home page. On its own it is a useful dashboard.

**Independent Test**: With demo data loaded, open the admin home page and confirm the five headline figures and the per-service chart match totals worked out by hand from the paid orders in the range. Then switch ranges and confirm the figures change.

**Acceptance Scenarios**:

1. **Given** paid orders exist in the last 30 days, **When** the owner opens the dashboard, **Then** they see pre-tax revenue, paid orders, average order value, pizzas sold and sell-through for the last 30 days.
2. **Given** the previous 30 days also had orders, **When** the dashboard loads, **Then** each headline figure shows its change from the previous period (up, down or no change).
3. **Given** services ran in the range, **When** the dashboard loads, **Then** a chart shows one entry per service, in date order, with its pre-tax revenue and paid order count, labelled with the service's date in the shop's time zone.
4. **Given** the owner picks "Last 90 days" or "All time", **When** the range changes, **Then** every figure and chart on the page reflects the new range. "All time" shows no comparison.
5. **Given** a shop with no paid orders yet, **When** the owner opens the dashboard, **Then** they see a friendly empty state explaining that reports appear after the first paid order, not zeros presented as real results or a broken chart.

---

### User Story 2 - Plan inventory: sell-through and top products (Priority: P2)

The owner wants to know whether to make more or fewer pizzas. For each service night they see how many pizzas sold out of how many were offered, and how long it took to sell out when it did. They also see which products sell best, with pizzas and other items told apart.

**Why this priority**: Inventory is the main lever in a sell-out business. This turns the sales numbers into a decision.

**Independent Test**: With demo data that includes nights that sold out and nights that did not, confirm each service shows pizzas sold against pizzas offered, that only sold-out nights show a time to sell out, and that the top products list matches quantities counted by hand.

**Acceptance Scenarios**:

1. **Given** services ran in the range, **When** the dashboard loads, **Then** each service shows pizzas sold and pizzas offered, and its sell-through percentage.
2. **Given** a service sold out, **When** it is shown, **Then** it also shows how long after opening it sold out. The time matches the "Fastest sellouts" time the storefront shows for that night.
3. **Given** a service did not sell out, **When** it is shown, **Then** no sell-out time appears and its sell-through is below 100%.
4. **Given** a service is still running, **When** it is shown, **Then** it is marked as in progress so a partial result is not mistaken for a weak night.
5. **Given** paid orders in the range, **When** the dashboard loads, **Then** a top products list ranks products by quantity sold, shows whether each is a pizza or another item, and shows its pre-tax revenue.

---

### User Story 3 - See where checkout loses customers (Priority: P3)

The owner sees, for the selected range, how many carts had something in them, how many of those went on to open checkout, and how many paid. The drop between each step is shown as a count and a percentage.

**Why this priority**: It shows whether customers are lost at the menu or at payment, which point to different fixes. It needs checkout attempts to be recorded first, so its data starts from when this feature ships.

**Independent Test**: Create carts in three states (items only, checkout opened then cancelled, paid) and confirm each funnel step counts them correctly.

**Acceptance Scenarios**:

1. **Given** carts were created in the range, **When** the dashboard loads, **Then** the funnel shows three steps: carts with at least one item, carts that started checkout, and carts that paid, each with its count and its percentage of the step before.
2. **Given** a customer opened checkout and then cancelled, or let it expire, **When** the funnel is counted, **Then** that cart counts as "started checkout" even though nothing remains open.
3. **Given** a customer cancelled checkout and later paid for the same cart, **When** the funnel is counted, **Then** the cart counts once at each step, including paid.
4. **Given** the range includes time before checkout attempts were recorded, **When** the funnel is shown, **Then** it counts only carts from when recording began, and says so, rather than showing a misleadingly low "started checkout" step.

---

### User Story 4 - Know the customers and the rush (Priority: P4)

The owner sees how many paid orders came from returning customers, and when orders arrive: how many minutes after a service opens, and at which hours of the day in the shop's time zone.

**Why this priority**: It helps the owner judge loyalty and plan staffing and open times. It is useful but not needed to run the next service.

**Independent Test**: With demo data that includes customers who ordered more than once, confirm the returning-customer figures match a hand count by billing email, and that the timing chart puts each paid order in the right bucket.

**Acceptance Scenarios**:

1. **Given** paid orders in the range, **When** the dashboard loads, **Then** it shows how many distinct customers ordered, how many of them were returning customers, and what share of paid orders came from returning customers.
2. **Given** a customer's billing email had a paid order before the one being counted, at any time and not only in the range, **When** customers are counted, **Then** that order counts as a returning customer's order. Emails are compared ignoring letter case and surrounding spaces.
3. **Given** paid orders in the range, **When** the dashboard loads, **Then** a chart shows how many orders were paid in each time slot after the service opened, so the first-minutes rush is visible.
4. **Given** paid orders in the range, **When** the dashboard loads, **Then** a chart shows paid orders by hour of the day in the shop's time zone.

---

### User Story 5 - Jump from a summary to the orders (Priority: P5)

The owner sees the latest paid orders on the dashboard and can open any of them. From a service or a figure, they can jump to the Carts page already filtered to the matching orders.

**Why this priority**: It connects the summary to the details the owner already uses, but every other story works without it.

**Independent Test**: Click a recent order and confirm its detail page opens. Click a service's entry and confirm the Carts page lists exactly that service's paid orders.

**Acceptance Scenarios**:

1. **Given** paid orders exist, **When** the dashboard loads, **Then** it lists the 5 most recent paid orders with pickup code, paid time (shop time zone), item count and pre-tax total, and no billing addresses.
2. **Given** a recent order, **When** the owner selects it, **Then** that order's existing detail page opens.
3. **Given** a service on the per-service chart, **When** the owner selects it, **Then** the Carts page opens filtered to that service's paid orders.

---

### Edge Cases

- **No orders at all** (new shop): every section shows an empty state. The page never errors.
- **Sparse data** (only one or two services): the charts still read correctly; one bar is not stretched into a misleading trend.
- **Previous period had no orders**: the comparison shows "new" (or no comparison), never a division-by-zero or an infinite percentage.
- **Service that did not sell out**: shown with its sell-through and no sell-out time.
- **Service still running**: marked in progress; its numbers count toward the range, but it is not judged as finished.
- **Services with no pizzas offered** (other items only): excluded from sell-through. If every service in the range has none, sell-through reads "—" instead of a percentage.
- **Orders with only other items**: count toward revenue, orders and average order value, but not pizzas sold.
- **Paid order with no service** (older data): counts in the headline figures but appears in no per-service entry.
- **Unpaid holds**: an order whose checkout is open but not yet paid never counts as revenue, a paid order or a sold pizza.
- **Deleted carts and deleted items**: never counted.
- **Missing billing email**: the order counts as a paid order but not toward customer figures.
- **Range boundaries**: ranges are calendar days in the shop's time zone, so an order paid at 11:30 pm local time falls on that local day even though it is the next day in UTC.
- **Price changes over time**: revenue uses each item's price at the time of sale, not today's product price.
- **Loading or failure**: while loading, the page shows placeholders. If loading fails, the page shows a clear error with a retry action and keeps the page usable.

## Requirements *(mandatory)*

### Functional Requirements

**Reporting rules**

- **FR-001**: The system MUST treat an order as paid only once its payment is confirmed. Unpaid, open, held or deleted carts never count as sales.
- **FR-002**: Revenue MUST be the pre-tax subtotal: the sum of each paid item's quantity times its price at the time of sale. Sales tax MUST NOT be included in revenue anywhere. The total sales tax collected MAY be shown as a separate, clearly labelled figure.
- **FR-003**: Average order value MUST be revenue divided by paid orders, in the same pre-tax terms.
- **FR-004**: Pizzas sold MUST count only items of the shop's pizza product type. Other items count toward revenue and orders but not toward pizzas sold or sell-through.
- **FR-005**: Sell-through MUST be pizzas sold divided by pizzas offered, over services that started in the range and offered pizzas.
- **FR-006**: A service's sell-out time MUST be derived the same way as the storefront's "Fastest sellouts" board: the elapsed time from the service's start until paid pizzas reach its pizza count. Holds never count.
- **FR-007**: The date range MUST be "Last 30 days" (default), "Last 90 days" or "All time", made of whole calendar days in the shop's configured time zone and ending today. Paid orders are placed in the range by when they were paid. Per-service entries cover services that started in the range.
- **FR-008**: For the 30- and 90-day ranges, each headline figure MUST show its change from the immediately preceding period of the same length. "All time" MUST show no comparison.
- **FR-009**: All dates and times on the dashboard MUST be shown in the shop's configured time zone (default America/Los_Angeles), never the viewer's local zone.

**Dashboard content**

- **FR-010**: The dashboard MUST show headline figures for the range: pre-tax revenue, paid orders, average order value, pizzas sold and sell-through.
- **FR-011**: The dashboard MUST show, per service in the range and in date order, its pre-tax revenue and paid order count.
- **FR-012**: The dashboard MUST show, per service in the range, pizzas sold against pizzas offered, the sell-through percentage, the sell-out time when it sold out, and an in-progress marker while it is running.
- **FR-013**: The dashboard MUST rank the top products in the range by quantity sold (at least the top 10), showing each product's type (pizza or other) and pre-tax revenue. A product is identified by its stable identity, so a product renamed during the range appears once, under its current name.
- **FR-014**: The dashboard MUST show a checkout funnel for carts created in the range: carts with at least one item, carts that started checkout at least once, and carts that paid, with each step's count and its conversion from the previous step.
- **FR-015**: The system MUST durably record that a cart started checkout, so the record survives the checkout being cancelled, expiring or being retried. The funnel MUST count only carts created after recording began, and MUST say so when the range starts earlier.
- **FR-016**: The dashboard MUST show, for paid orders in the range, the number of distinct customers, the number of returning customers, and the share of paid orders placed by returning customers. A customer is identified by billing email, compared ignoring case and surrounding whitespace. A returning customer had a paid order before the order being counted, at any time.
- **FR-017**: The dashboard MUST show when paid orders arrive: a distribution by minutes after the service opened, and a distribution by hour of the day in the shop's time zone.
- **FR-018**: The dashboard MUST list the 5 most recent paid orders with pickup code, paid time, item count and pre-tax total, each opening that order's existing detail page.
- **FR-019**: Selecting a service on the per-service chart MUST open the Carts page filtered to that service's paid orders.
- **FR-020**: Every section MUST have an empty state for when its data is empty, and the page MUST show loading placeholders and a retryable error state.

**Access and data**

- **FR-021**: Only signed-in admin users of a shop MAY see its dashboard, and they MUST see only their own shop's data. The storefront's public access MUST NOT be able to request any report.
- **FR-022**: All figures MUST be computed on the server from stored data. The admin page MUST load everything it shows in a single request per range change, not by downloading individual orders and adding them up.
- **FR-023**: The dashboard MUST NOT show customers' billing addresses or phone numbers. Returning-customer figures are counts, not lists of people.

**Demo data**

- **FR-024**: A development seed script MUST create a demo shop with about three months of realistic history. That covers roughly two or three service nights a week, a mix of nights that sold out and nights that did not, pizzas and other items, repeat and one-time customers, abandoned carts and abandoned checkouts, and a range of order times after opening.
- **FR-025**: The seed script MUST NOT modify any existing shop's data, MUST be safe to run again (it replaces its own demo shop), and MUST be removable cleanly. It MUST be for development only and never run as part of a deploy.

### Key Entities

- **Paid order**: an order whose payment was confirmed. Has a paid time, an optional service, items with quantity and price at the time of sale, sales tax, an optional billing email and a pickup code.
- **Service**: one ordering night for a shop, with a start and end time and a pizza count. Its sell-out moment is derived from its paid pizzas.
- **Product type**: a shop's category for products. The built-in "pizza" type is what inventory and pizzas sold count.
- **Checkout attempt**: the fact that a cart opened payment at least once (new). It persists after the checkout is cancelled or expires.
- **Reporting range**: a span of whole days in the shop's time zone, plus the preceding period of equal length for comparison.
- **Dashboard report**: the computed summary for one shop and one range: headline figures with comparisons, per-service rows, top products, the funnel, customer figures, timing distributions and recent orders.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On demo data, every headline figure and per-service value matches a hand calculation from the underlying paid orders exactly, to the cent and to the unit.
- **SC-002**: An owner can answer "how did last week's services do, and did they sell out?" from the dashboard alone, within 30 seconds of opening the admin and without visiting another page.
- **SC-003**: The dashboard is fully drawn within 2 seconds of opening, and within 2 seconds of a range change, for a shop with 12 months of history at three services a week.
- **SC-004**: An admin user of one shop sees none of another shop's figures, and a storefront key gets no report at all (verified by automated access tests).
- **SC-005**: A shop with no orders, a shop with a single service, and a range containing a running service all render without errors and without misleading numbers (no NaN, no infinite or blank percentages).
- **SC-006**: Every sell-out time shown matches the storefront "Fastest sellouts" time for the same night.
- **SC-007**: Running the demo seed script twice in a row leaves exactly one demo shop with about three months of data, and no other shop's data changes.

## Assumptions

- The dashboard is the admin's existing home page, which stays the landing page after sign-in.
- Any signed-in admin user of a shop may see its dashboard. There are no finer roles today, and the admin does not branch on role.
- "Customer" means a billing email address on a paid order. Orders without one are anonymous for customer figures. People who use several emails count as several customers.
- Revenue figures are as charged at checkout: there are no discounts, refunds or chargebacks in the system today. If refunds are added later, reports will need revisiting.
- Stripe processing fees are not stored and are not shown.
- Range options are fixed (30 days, 90 days, all time). A custom date picker is out of scope for version 1.
- Data is loaded when the page opens and when the range changes. Live updates during a service, exporting and printing are out of scope for version 1.
- "Minutes after opening" is measured from the service's scheduled start. Slots are short enough to show the opening rush (for example, 5-minute slots for the first hour, then wider ones). The exact slots are a design choice for the plan.
- The checkout funnel's history starts when checkout-attempt recording ships. Earlier carts are not reconstructed.
- The demo seed script targets development databases only, following the existing pattern of scripts that create and remove their own test shop.

## Addendum (2026-12-14): Refund figures

After refunds shipped (spec 008), the owner asked for two more headline figures, shown on their own row under the five sales figures:

- **Refunds**: the total refunded in the range, tax included, and the number of refunds, compared with the previous period. Refunds count in the period they were made, the same rule that already nets them out of revenue.
- **Refund rate**: of the orders paid in the range, the share that had any refund (compared with the previous period in percentage points), and the pre-tax money refunded in the range as a share of pre-tax revenue before refunds. Both read "—" when there's nothing to divide by.

Both are computed on the server (`kpis.*.refund_count`, `refunded_orders`, `refund_rate`, `revenue_refunded_share`, `gross_revenue`; see contracts/dashboard-report.md) and need no extra database round trips.

