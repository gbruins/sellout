# Research: Admin Dashboard Reporting

Decisions behind [plan.md](./plan.md). Each one is: decision, rationale, alternatives considered.

## R1. Charting library: Apache ECharts via vue-echarts

- **Decision**: Use `echarts` 6 with the `vue-echarts` 8 wrapper in strawberry-admin. Import from `echarts/core` and register only what the dashboard uses: `BarChart`, `FunnelChart`, `GridComponent`, `TooltipComponent`, `LegendComponent`, `AriaComponent` and the `SVGRenderer`. Wrap it once in a `components/charts/EChart.vue` component, so every dashboard chart passes only an option object.
- **Rationale**: The owner's stated preference (spec Clarifications). `vue-echarts` 8.3.2 declares peers `vue ^3.3` (admin: 3.5.22) and `echarts ^6` (latest 6.1.0), confirmed on 2026-12-11. ECharts has a built-in funnel series (US3), stacked and horizontal bars (US1, US2, US4), and an `aria` component that generates a text description for screen readers. Tree-shaken imports keep the dashboard chunk small, and the page is lazy-loaded by the router already. The SVG renderer gives crisp text at any zoom and is cheap for the few dozen points each chart has.
- **Alternatives considered**: shadcn-vue charts (Unovis), which match the admin's component kit, but the owner prefers ECharts. Chart.js has no funnel chart. Importing the full `echarts` bundle works with no setup but ships every chart type.

## R2. Chart colours and theming

- **Decision**: Define a small dashboard palette as CSS custom properties in `src/assets/main.css` (`--chart-revenue`, `--chart-orders`, `--chart-pizza`, `--chart-other`, `--chart-muted`), chosen with the dataviz skill's palette validator. `EChart.vue` reads them at mount via `getComputedStyle`, together with `--foreground`, `--muted-foreground` and `--border`, and builds an ECharts theme, so axis text and grid lines match the admin. Pizza vs other items always use the same two colours across charts.
- **Rationale**: The admin's existing `--chart-1…5` tokens are five greys from shadcn's neutral preset, which can't tell series apart. The admin has a `.dark` variant but nothing turns it on today. Reading tokens at mount means dark mode works if it is ever enabled.
- **Alternatives considered**: Re-tinting the shared `--chart-*` tokens would change any future shadcn component that uses them. Hard-coded hex values in option builders would drift from the theme.

## R3. One admin-only report endpoint

- **Decision**: `GET /api/v1/reports/dashboard?range=30d|90d|all`, using the `adminBearer` strategy only. A new `reports` plugin in strawberry-server with `ReportController` and a `DashboardReport.js` service that runs its queries in the request's tenant transaction (`request.app.trx`), so RLS scopes every row to the admin's tenant. Contract: [contracts/dashboard-report.md](./contracts/dashboard-report.md).
- **Rationale**: FR-021/022 and constitution I (the server owns the truth) and II (default-deny, store key never allowed). One response per range change keeps the page a single loading state. Taking `range` as an enum rather than raw dates matches FR-007 exactly and leaves no room for half-day or wrong-zone ranges. A later custom range can add `from`/`to` without breaking clients.
- **Alternatives considered**: One endpoint per chart lets each section load on its own, but repeats range parsing six times and breaks FR-022's "single request". Client-side aggregation of `/carts` breaks FR-022 and constitution I.

## R4. Range boundaries in the shop's time zone

- **Decision**: The server reads `tenants.timezone` (default America/Los_Angeles) and uses `date-fns-tz` (already a dependency) to turn "the last N whole local days, ending today" into a UTC `[from, to)` pair. The previous period is the N local days before `from`. For `all`, `from` is the tenant's first paid order, or its first service if there are no orders, and there is no previous period. Hour-of-day buckets use `closed_at AT TIME ZONE <tz>` in SQL. The response returns only UTC ISO timestamps plus integer buckets.
- **Rationale**: FR-007/FR-009 and constitution V. Timestamps stay stored and compared in UTC. The server derives local-day boundaries and local-hour buckets only because aggregation has to happen server-side (FR-022), and every timestamp it returns is UTC for the admin to format. Using local days avoids the 11:30 pm edge case in the spec.
- **Alternatives considered**: UTC days put late-evening orders on the wrong day for a pizza shop. Having the admin send its own boundaries would let a browser in another zone change the numbers.

## R5. Money and item rules

- **Decision**: Item revenue = `ci.qty * coalesce((ci.product->>'base_price')::int, 0)` over non-deleted items of non-deleted paid carts (`closed_at IS NOT NULL`). This is the same rule as `CartItemService.addVirtuals`. Sales tax is summed separately from `carts.sales_tax`. Pizza vs other uses the product's current type through `joinProductType`, the same join `ServiceStock.js` uses for inventory, so pizzas sold and sell-through agree with the storefront. Items whose product row no longer exists count as "other". Products are grouped by `ci.product->>'id'` and labelled with the current product title, falling back to the newest snapshot title.
- **Rationale**: FR-002/004/013. Reusing the inventory rule means the dashboard's pizza counts can never disagree with what the storefront enforced.
- **Alternatives considered**: Classifying by a type snapshot is not possible, because the snapshot has no type field. Storing totals on carts is not needed for this data size and would be a second source of truth.

## R6. Sell-through and sell-out time

- **Decision**: Per service started in the range: pizzas sold = paid pizza quantity, pizzas offered = `inventory_count`, sell-through = sold / offered (skipped when offered is 0). Sell-out time reuses `paidPizzaRunningTotals` from `ServiceStock.js`: the first `closed_at` where the running total reaches `inventory_count`, minus `start_at`. That is the same derivation as `listFastestSellouts`, so SC-006 holds by construction. A service is `in_progress` when `start_at <= now < end_at`. The KPI sell-through is total sold / total offered across services that have started and offer pizzas.
- **Rationale**: FR-005/006/012. One derivation shared with the storefront.
- **Alternatives considered**: Averaging per-service percentages would let a 10-pizza night weigh as much as a 60-pizza night.

## R7. Recording checkout attempts

- **Decision**: Add `carts.checkout_started_at` (nullable timestamptz). `createCheckoutForCart` sets it to `coalesce(checkout_started_at, now())` in the same update that saves `stripe_order_id`. `clearSession` (on cancel or expiry) never clears it. A `tenants.checkout_tracking_since` column (timestamptz, not null, default `now()`) records when recording began for each shop. The migration sets it to the migration time for existing tenants, and also sets `checkout_started_at = closed_at` for already-paid carts, which by definition started checkout. The funnel counts only carts created on or after `checkout_tracking_since`, and the response includes that date so the admin can say so (US3 scenario 4).
- **Rationale**: FR-014/015. Today `clearSession` sets `stripe_order_id` back to null, so abandoned attempts leave no trace (checked in `CheckoutService.js`). A per-tenant marker, rather than one global date, lets the demo seed backdate recording for its own shop, so the seeded funnel shows three months.
- **Alternatives considered**: A `checkout_attempts` event table records every retry, but the funnel only needs "ever started" (FR-014). Counting `stripe_order_id IS NOT NULL` misses every cancelled or expired attempt. Reading the start date from `knex_migrations` is global and not readable by the app role.

## R8. Repeat customers

- **Decision**: A customer key is `lower(trim(billing_email))`, and paid carts without one are skipped. Over all of the tenant's paid carts, `row_number() over (partition by key order by closed_at, id)` numbers each customer's orders. In the range, a paid order is a returning customer's order when its number is above 1. A returning customer is a distinct key in the range with at least one such order. The response holds three counts (`customers`, `returning_customers`, `orders_from_returning`) and the share, and never emails.
- **Rationale**: FR-016/023. Numbering over all history makes "ordered before, at any time" exact.
- **Alternatives considered**: Counting only within the range would undercount loyal customers in short ranges.

## R9. Order timing buckets

- **Decision**: Minutes after opening (`closed_at - service.start_at`, floored at 0) go into 5-minute slots for the first hour (12 slots), then `60–90`, `90–120` and `120+`. Hour of day is 0–23 in the shop's zone, always returning all 24 hours (zeros included). Orders with no service are left out of the minutes chart but kept in the hour chart.
- **Rationale**: FR-017. The opening rush is the interesting part, and fixed slots make charts comparable between ranges.
- **Alternatives considered**: Per-minute buckets are too spiky for 2–3 services a week. Percentiles alone are harder to read for a shop owner.

## R10. Comparisons and division by zero

- **Decision**: The server returns `kpis.current` and `kpis.previous`, or `previous: null` for `all`. The admin computes each change in a pure helper (`utils/dashboard.ts`). When the previous value is 0 and the current value is above 0, it shows "New". When both are 0 it shows no change. Averages and sell-through are `null` when their denominator is 0, and the UI shows "—".
- **Rationale**: SC-005 and the edge cases. Keeping the raw numbers on the server and the presentation logic in the admin keeps the contract simple.

## R11. Performance and indexes

- **Decision**: Add indexes `carts(tenant_id, closed_at)`, `carts(tenant_id, created_at)`, `carts(service_id)` and `cart_items(cart_id)`. Today `carts` and `cart_items` are indexed only on `id`. The report runs about 8 small aggregate queries in one transaction. Target: under 300 ms server time for 12 months at 3 services a week (about 160 services and 10k carts), checked against the demo seed at that size.
- **Rationale**: SC-003 (under 2 s fully drawn) leaves ample room. The new indexes also help the existing sellouts and stock queries.
- **Alternatives considered**: Materialized views or nightly rollups are not needed at this size, and they would make "data loads when the page opens" stale.

## R12. Demo seed script

- **Decision**: `strawberry-server/scripts/seedDashboardDemo.js` (`npm run seed:dashboard-demo -- --owner-email <email> [--months 3] [--seed 42]`), dev only.
  - It finds or creates a tenant named exactly **"Demo Pizza (dashboard)"**. On first run it reuses `onboardTenant()` to create the tenant, invite the given email as its owner, add the built-in types and an API key.
  - It then deletes and regenerates only that tenant's products, menus, services, carts and items, and sets `checkout_tracking_since` to the start of the generated history.
  - A seeded PRNG makes the data reproducible.
  - It refuses to touch any tenant with a different name, and refuses to run when `NODE_ENV=production`.
  - Generated data: about 2.5 services a week with 30–60 pizzas each (about 60% sell out), 5 pizzas and 3 other items, a pool of about 120 emails where about 35% order again, and arrival times weighted to the first 15 minutes. About 20% of item-filled carts are abandoned before checkout and about 10% abandon at checkout.
- **Rationale**: FR-024/025 and SC-007. An admin login belongs to exactly one tenant (`admin_users.id` is the Supabase user, with one `tenant_id`), so the demo shop needs its own owner login. A second address works, for example a `+demo` alias of the owner's email. Reusing `onboardTenant()` avoids a second invite path.
- **Alternatives considered**:
  - Seeding into the existing "Sellout Pizza" dev tenant breaks FR-025.
  - A knex seed file under `server/db/seeds` runs with every `knex:seed`, which is too easy to trigger by accident.
  - A platform-staff "view as tenant" switch would be a new auth feature, out of scope.

## R13. Admin page structure

- **Decision**: `DashboardPage.vue` composes single-purpose components:
  - `DashboardRangePicker`, `KpiCard` (×5), `ServiceRevenueChart`, `SellThroughChart`, `TopProductsChart`, `CheckoutFunnelChart`, `CustomersCard`, `OrderTimingCharts` and `RecentOrdersTable`, each with its own empty state.
  - `useDashboardReport(range)` owns loading, error and retry, and keeps `?range=` in the URL so a reload or a shared link keeps the range.
  - Pure option builders in `utils/dashboardCharts.ts` turn report data into ECharts options, and `utils/dashboard.ts` holds the deltas and formatting.
  - The Carts page reads `?service_id=` and adds it, with `closed_at` not null, to its search params, showing a removable "Service: <date>" filter. The server's cart search already accepts `service_id` (`CartModel` schema).
- **Rationale**: Follows the owner's standing preference to extract components and composables, keeps logic unit-testable in jsdom (ECharts itself doesn't render there), and the Carts drill-down needs no server change.
- **Alternatives considered**: One large page component is harder to test and review.

## R14. Testing approach

- **Decision**:
  - **Server (lab)**: `server/plugins/reports/_tests/dashboard.test.js` builds a fixture tenant with hand-computable carts. It covers each rule: paid vs held vs deleted, pre-tax revenue, pizza vs other, sell-through and in-progress, sell-out time against `listFastestSellouts`, the funnel including cancel-then-pay, returning customers, timing buckets, local-day boundaries across midnight, and `all` vs previous period. Access tests: another tenant's admin sees only their own data, and the store key gets 401. The checkout test adds an assertion that `checkout_started_at` survives a cancel.
  - **Admin (vitest)**: covers the option builders and delta helpers, `useDashboardReport` (range in the URL, retry), the empty and error states, and the Carts page `service_id` filter. Chart components are tested with a stubbed `VChart`, checking the options passed.
  - **Manual**: the quickstart walks the demo shop in a browser.
- **Rationale**: Constitution VI. Exact hand-checked numbers satisfy SC-001.
