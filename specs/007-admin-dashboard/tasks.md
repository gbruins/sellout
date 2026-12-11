---

description: "Task list for the admin dashboard reporting feature"
---

# Tasks: Admin Dashboard Reporting

**Input**: Design documents from `/specs/007-admin-dashboard/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/dashboard-report.md](./contracts/dashboard-report.md), [quickstart.md](./quickstart.md)

**Tests**: Included. Constitution VI requires verification: server routes by live request tests (`@hapi/lab`, `server.inject`), admin logic by Vitest. SC-001 needs hand-computable fixtures.

**Organization**: Grouped by user story (spec.md, P1–P5), so each story can be built, tested and shown on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to (US1–US5)

## Path Conventions

- Paths are relative to each repo root: `strawberry-server/…`, `strawberry-admin/…`, and `selloutPizza/…` for the spec docs.
- Server tests run with `npm test` (lab, `-I logger`). Admin tests run with `npm run test:unit -- --run`.
- In server tests, admin auth is `server.inject({ …, auth: { strategy: 'adminBearer', credentials: { tenant_id, role: 'owner', is_platform_staff: false } } })`, as in `server/plugins/service/_tests/delete.test.js`. Store auth is `Basic store:<apiKey>`. Fixtures come from `server/utils/testHelpers.js` (`createTestTenant({ withApiKey: true })`, `addProductType`, `ownerQuery`, `deleteTestTenant`).
- In admin tests, mock `@/composables/useApi` as `src/pages/__tests__/ServicesPage.spec.ts` does, and stub `VChart` to assert the `option` prop.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Branches, dependencies and chart colours.

- [X] T001 Create branch `007-admin-dashboard` from each repo's default branch: `git switch -c 007-admin-dashboard` in strawberry-server (from `master`) and strawberry-admin (from `main`). In selloutPizza, create it from `main` and carry over the untracked `specs/007-admin-dashboard/` docs. Leave unrelated uncommitted changes untouched.
- [X] T002 Add `echarts@^6.1.0` and `vue-echarts@^8.3.2` to strawberry-admin/package.json (`npm install echarts vue-echarts`), and confirm `npm run type-check` still passes
- [X] T003 [P] Add dashboard chart tokens `--chart-revenue`, `--chart-pizza`, `--chart-other`, `--chart-muted`, `--chart-track` and `--chart-funnel-1…3` to `:root` (and matching values under `.dark`) in strawberry-admin/src/assets/main.css. Load the `dataviz` skill first, pick colours with its palette validator (distinct, accessible on `--card`), and leave the existing `--chart-1…5` tokens unchanged (research R2). *Done 2026-12-11: categorical blue/orange (slots 1–2) and a 3-step blue ordinal ramp; validator passes light on #fff and dark on #171717.*

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Schema, checkout recording, range maths, an empty but well-formed endpoint, the admin page shell, the shared chart wrapper and the demo data. Every story builds on these.

**⚠️ CRITICAL**: No user story work begins until this phase is complete.

### Server

- [X] T004 Create migration strawberry-server/server/db/migrations/YYYYMMDDHHMMSS_dashboard_reporting.js (timestamp = now, `up` and `down`). The header comment cites `selloutPizza/specs/007-admin-dashboard` and notes that the table-level grant to the app role already covers new columns, so no RLS change. It must:
  - add `carts.checkout_started_at` "timestamptz, nullable";
  - add `tenants.checkout_tracking_since` "timestamptz, not null, default `now()`";
  - set `checkout_tracking_since = now()` for existing tenants (covered by the default; state it explicitly);
  - backfill `carts.checkout_started_at = closed_at where closed_at is not null`;
  - add indexes `carts(tenant_id, closed_at)`, `carts(tenant_id, created_at)`, `carts(service_id)` and `cart_items(cart_id)`.

  `down` drops all of them. Run `npm run knex:migrate` against the dev database.
- [X] T005 Stamp checkout attempts in `createCheckoutForCart` in strawberry-server/server/plugins/cart/CheckoutService.js. In the update that saves `stripe_order_id`/`checkout_expires_at` (around line 287), also set `checkout_started_at: trx.raw('coalesce(checkout_started_at, now())')`. Confirm `clearSession` and `releaseCheckoutHold` never write `checkout_started_at` (data-model.md "State transitions touched")
- [X] T006 Add tests to strawberry-server/server/plugins/cart/_tests/checkout.test.js:
  - after `POST /cart/checkout`, `checkout_started_at` is set;
  - after `POST /cart/checkout/cancel` it is still set and unchanged;
  - a second checkout on the same cart keeps the first timestamp.

  Stripe is called as in the existing tests of that file.
- [X] T007 [P] Create strawberry-server/server/plugins/reports/reportRange.js, exporting `RANGE_KEYS = ['30d','90d','all']` and `resolveRange({ key, timezone, now, firstActivityAt })`. It returns `{ key, from, to, previous }` with UTC `Date`s, using `date-fns-tz`:
  - `to` is the start of tomorrow in `timezone`;
  - `from` is `to` minus N local days (30 or 90);
  - `previous` is `{ from: from − N local days, to: from }`;
  - for `all`: `from` = the start of the local day of `firstActivityAt` (or `to` minus 1 day when null) and `previous = null`.

  A missing timezone defaults to `America/Los_Angeles` (research R4).
- [X] T008 [P] Create strawberry-server/server/plugins/reports/_tests/reportRange.test.js covering:
  - 30d/90d boundaries land on local midnights;
  - an order at 23:30 local on the last day falls inside `[from, to)`;
  - a range across the US DST change (e.g. 2026-11-01) still spans 30 local days;
  - `all` with and without `firstActivityAt`;
  - an unknown timezone falls back to the default.
- [X] T009 Create the reports plugin:
  - strawberry-server/server/plugins/reports/index.js with route `GET /reports/dashboard`, `auth: { strategies: ['adminBearer'] }` only, and query validation `range: Joi.string().valid(...RANGE_KEYS).default('30d')`;
  - strawberry-server/server/plugins/reports/ReportController.js whose `dashboardHandler` calls `buildDashboardReport({ rangeKey, now: new Date() }, request.app.trx)` and returns `h.apiSuccess(report)`;
  - strawberry-server/server/plugins/reports/DashboardReport.js. `buildDashboardReport` reads the tenant's `timezone` and `checkout_tracking_since` from `tenants` (RLS-scoped), resolves the range, and returns the full contract shape with zero/empty values for every section: `kpis.current` zeros with `average_order_value: null` and `sell_through: null`; `previous` null for `all`, else zeros; `services: []`; `top_products: []`; the `funnel` counts at 0 with `tracking_since`, `counted_from` and `partial`; customer zeros; all 15 `after_open` buckets and all 24 `hour_of_day` entries at 0; `recent_orders: []`.
  - Give each section its own exported function (`kpisFor`, `servicesFor`, `topProductsFor`, `funnelFor`, `customersFor`, `timingFor`, `recentOrdersFor`), each taking `(range, ctx, knex)`, so later tasks fill them in place.
  - Register the plugin in strawberry-server/server/index.js beside the other plugins.
- [X] T010 Create strawberry-server/server/plugins/reports/_tests/dashboard.test.js with:
  - fixture helpers, modelled on `server/plugins/service/_tests/sellouts.test.js`: `addService(startOffsetMs, durationMs, inventory)`; `paidCart(service, items, paidAfterMs, { email, tax, createdAt, checkoutStartedAt, closed, deleted })` inserting carts and `cart_items` with `product: { id, title, base_price }`; and pizza / drink products via `createTestTenant` + `addProductType`;
  - access tests: no auth → 401; the store `apiKey` → 401; `range=7d` → 400; a fresh tenant → 200 with the zero report from T009 (every key present, 15 + 24 buckets);
  - an isolation test: tenant A's admin gets 0 orders while tenant B has paid carts.

  Clean up with `deleteTestTenant` in `after`.
  - *2026-12-11*: Each describe block builds its own shop through a `makeShop()` helper. The isolation test stays red until T021 fills in `kpisFor`.

### Admin

- [X] T011 [P] Create strawberry-admin/src/types/report.ts with `DashboardRangeKey = '30d' | '90d' | 'all'` and interfaces `DashboardReport`, `KpiSet`, `ServiceRow`, `ProductRow`, `Funnel`, `Customers`, `Timing` and `RecentOrder`, mirroring contracts/dashboard-report.md field for field (cents as `number`, ratios `number | null`, timestamps `string`)
- [X] T012 [P] Create strawberry-admin/src/api/report.ts (`report.dashboard(range: DashboardRangeKey, config?)` → `utils.$get('reports/dashboard', { range }, config)`), and register it as `report: Report(utils)` in strawberry-admin/src/plugins/api.ts beside `service`
- [X] T013 Create strawberry-admin/src/components/charts/EChart.vue, a wrapper around `vue-echarts`'s `VChart`:
  - register once with `use([SVGRenderer, BarChart, FunnelChart, GridComponent, TooltipComponent, LegendComponent, AriaComponent])` from `echarts/core`, `echarts/charts`, `echarts/components` and `echarts/renderers`;
  - props: `option: EChartsOption`, `height` (default `'280px'`) and `ariaLabel: string`;
  - build a theme object at mount from `getComputedStyle(document.documentElement)` for `--foreground`, `--muted-foreground`, `--border` and the T003 `--chart-*` tokens (text colour, axis and split lines, colour list);
  - `autoresize`, `aria: { enabled: true }`, and emit `click` with ECharts' event params (research R1, R2).
- [X] T014 [P] Create strawberry-admin/src/utils/dashboard.ts with pure helpers:
  - `delta(current, previous)` → `{ kind: 'up' | 'down' | 'same' | 'new' | 'none', ratio: number | null }`: `previous` null → `none`; 0 → >0 → `new`; both 0 → `same`;
  - `formatRatio(r)` → `"90%"`, or `"—"` for null;
  - `formatDuration(seconds)` → `m:ss` or `h:mm:ss`;
  - `centsToDollars(c)`.

  Add strawberry-admin/src/utils/__tests__/dashboard.spec.ts covering each branch, including the divide-by-zero cases from spec Edge Cases.
- [X] T015 Create strawberry-admin/src/composables/useDashboardReport.ts. It reads the range from `route.query.range` (valid keys only, default `'30d'`), exposes `range` (setting it does `router.replace({ query: { ...route.query, range } })`), `report`, `isLoading`, `error` and `retry()`, and loads through `useApi('report.dashboard')` on mount and on every range change. Add strawberry-admin/src/composables/__tests__/useDashboardReport.spec.ts covering: default range, an invalid query → `30d`, a range change refetches and updates the URL, and an error then `retry()` succeeds.
- [X] T016 Create strawberry-admin/src/components/dashboard/DashboardRangePicker.vue: a segmented control (shadcn `Button` group) for "Last 30 days" / "Last 90 days" / "All time", `v-model` of `DashboardRangeKey`, with `aria-pressed` on the active option
- [X] T017 Rebuild strawberry-admin/src/pages/DashboardPage.vue as the shell:
  - `PageTitle`, then `DashboardRangePicker` bound to `useDashboardReport().range`;
  - while loading, `Skeleton` placeholders for a KPI row and three chart cards;
  - on error, a `SectionCard` with the message and a "Try again" button calling `retry()`;
  - when `report.kpis.current.orders === 0 && report.services.length === 0`, one page-level empty state ("Reports appear after your first paid order");
  - otherwise, empty `<section>` slots, in order, for KPIs, service revenue, sell-through, top products, funnel, customers, timing and recent orders, which later stories fill.

  Add every new string to strawberry-admin/src/locales/en-US.js. Add strawberry-admin/src/pages/__tests__/DashboardPage.spec.ts for the loading, error/retry and empty states.

### Demo data

- [X] T018 Create strawberry-server/scripts/seedDashboardDemo.js and the npm script `"seed:dashboard-demo": "node --require dotenv/config ./scripts/seedDashboardDemo.js"` in strawberry-server/package.json (research R12). Arguments: `--owner-email` (required on first run), `--months` (default 3), `--seed` (default 42). The script must:
  - refuse to run when `NODE_ENV=production`;
  - find the tenant named exactly `Demo Pizza (dashboard)`, or create it with `onboardTenant({ name, timezone: 'America/Los_Angeles', email, supabaseAdmin, adminUrl })` from scripts/onboardTenant.js;
  - refuse to touch any other tenant;
  - delete only that tenant's `cart_items`, `carts`, `service_unavailable_products`, `service`, `service_menu_products`, `service_menus` and non-type `products`, then regenerate them with a seeded PRNG:
    - 5 pizzas and 3 other items (other type via `addProductType`-style insert) on one published menu;
    - about 2.5 services a week on varied weekday evenings (17:00–20:00 local), with `inventory_count` 30–60 and `max_per_order` 4, about 60% selling out;
    - paid carts with `billing_email` from a pool of about 120 emails, about 35% repeat, mixed case and padding on some to exercise normalisation;
    - `closed_at` weighted to the first 15 minutes after `start_at`, `sales_tax` about 9% of the subtotal, and `pickup_code`s;
    - about 20% item-only abandoned carts and about 10% carts with `checkout_started_at` that never paid;
    - one service in progress now and one later today.
  - set `tenants.checkout_tracking_since` to the start of the generated history;
  - print a summary of services, paid orders and revenue, using `closeOwnerDb`/`db.destroy` so the process exits.

  Run it twice against dev and confirm one demo tenant exists and the "Sellout Pizza" cart count is unchanged (SC-007).
  - *2026-12-11*: Changed from the plan: the shop can be created without an owner. Without `--owner-email` it creates the tenant, built-in types and API key itself (no email is sent), and `--owner-email` invites through Supabase the same way `onboardTenant.js` does. That keeps dev runs from emailing anyone. The script also repairs a half-created shop. Two runs gave 38 services, 743 paid orders and $32,333.00 pre-tax both times, 1 demo tenant, and "Sellout Pizza" unchanged at 28 carts.

**Checkpoint**:
- `GET /reports/dashboard` returns a well-formed zero report, guarded and isolated.
- The admin home page shows the range picker with loading, error and empty states.
- The demo shop exists with three months of data.

---

## Phase 3: User Story 1 - Sales at a glance (Priority: P1) 🎯 MVP

**Goal**: Headline KPIs with the previous period, and revenue and paid orders per service night, for 30d / 90d / all.

**Independent Test**: With the demo shop, the five KPI cards and each service bar match hand totals from that service's paid carts (pre-tax Σ qty × price). Switching ranges updates both. "All time" shows no comparison (quickstart 1–3).

### Tests for User Story 1

- [X] T019 [P] [US1] Add a "kpis" block to strawberry-server/server/plugins/reports/_tests/dashboard.test.js. Fixtures: 2 services in range (inventory 10 and 0) and 1 in the previous period, paid carts with pizzas and drinks, plus an unpaid hold, a deleted cart and a deleted item, none of which may count. Assert exact cents for `revenue` (pre-tax, from snapshot `base_price`), `sales_tax` separate, `orders`, `average_order_value` (rounded), `pizzas_sold` (drinks excluded), `pizzas_offered` (the 0-inventory service excluded), `sell_through`, the `previous` values, and `previous: null` for `range=all`
- [X] T020 [P] [US1] Add a "services" block to the same file: services sorted by `start_at`; per-service `revenue` and `orders`; `status` is `ended`, `in_progress` (`start_at <= now < end_at`) or `upcoming` (later today, zero values); a paid cart with `service_id = null` counts in KPIs but in no service row; a service outside the range is excluded

### Implementation for User Story 1

- [X] T021 [US1] Implement `kpisFor(period, ctx, knex)` in strawberry-server/server/plugins/reports/DashboardReport.js (research R5, R6). It:
  - takes paid carts (`closed_at` in `[from, to)`, `deleted_at is null`) and their non-deleted items;
  - computes `revenue = sum(ci.qty * coalesce((ci.product->>'base_price')::int, 0))` and `sales_tax = sum(coalesce(c.sales_tax,0))` (per cart, not per item);
  - takes `orders` as a count of distinct carts, with `average_order_value = orders ? Math.round(revenue/orders) : null`;
  - computes `pizzas_sold` by joining `products p` on `p.id = (ci.product->>'id')::uuid` (left join) and `product_types pt` via `joinProductType` from `server/plugins/service/ServiceStock.js` with `pt.slug = PIZZA_SLUG`;
  - computes `pizzas_offered` as the sum of `inventory_count` over services with `start_at` in range, `start_at <= now` and `inventory_count > 0`;
  - computes `sell_through` = paid pizzas of those services / `pizzas_offered`, or null.

  `buildDashboardReport` calls it for `range` and, unless `all`, for `range.previous`. It passes `firstActivityAt` (the min of the first paid `closed_at` and the first service `start_at`) to `resolveRange` for `all`.
- [X] T022 [US1] Implement `servicesFor(range, ctx, knex)` in DashboardReport.js. It returns one row per service with `start_at` in `[from, to)`, ordered by `start_at`, with `service_id`, `start_at`, `end_at` (UTC ISO), `status` (from `now`), `revenue` and `orders` from that service's paid carts. `pizzas_sold`, `pizzas_offered`, `sell_through` and `sold_out_after_seconds` are present with their real values from US2 onward; until then they are `0`/`null`. Make T019–T020 pass.
- [X] T023 [P] [US1] Create strawberry-admin/src/components/dashboard/KpiCard.vue:
  - props `label`, `value` (preformatted string), `delta` (from `utils/dashboard.ts`), and optional `hint`, e.g. "Sales tax: $X";
  - shows an up/down arrow with the percent, "New", or nothing for `none`;
  - colours come from the existing tokens.

  Add strawberry-admin/src/components/dashboard/__tests__/KpiCard.spec.ts.
- [X] T024 [P] [US1] Add `serviceRevenueOption(rows, { timezone, labels })` to strawberry-admin/src/utils/dashboardCharts.ts. It returns a bar chart: x-axis labels are service dates formatted in `timezone` with `formatInTimeZone` (e.g. `"Thu Dec 4"`); `revenue` bars use `--chart-revenue` with dollar labels; paid `orders` appear in the tooltip, not as a second y-axis (dataviz rule: never dual-axis); `in_progress`/`upcoming` bars use `--chart-muted` with a tooltip note; each data item carries `service_id` for the click handler. Add strawberry-admin/src/utils/__tests__/dashboardCharts.spec.ts for this builder (label formatting across midnight UTC, muted in-progress, one-service input).
- [X] T025 [US1] Create strawberry-admin/src/components/dashboard/ServiceRevenueChart.vue: an `EChart` with `serviceRevenueOption(report.services, …)`, a card title, and an empty state ("No services in this range") when `services` is empty. It emits `select-service(service_id)` on bar click (wired up in US5).
- [X] T026 [US1] Fill the KPI and service-revenue sections of strawberry-admin/src/pages/DashboardPage.vue:
  - five `KpiCard`s: Revenue (pre-tax, `Money` formatting, with a "Sales tax" hint), Paid orders, Average order value ("—" when null), Pizzas sold, Sell-through ("—" when null), each with `delta(current, previous)`;
  - then `ServiceRevenueChart`.

  Add the strings to en-US.js. Extend DashboardPage.spec.ts: the KPI values and deltas render from a fixture report, and "All time" shows no deltas.

**Checkpoint**: US1 works end to end against the demo shop, and quickstart scenarios 1–3 pass. This is the MVP.

*2026-12-11*:
- **Server**: 11/11 report tests pass.
- **Admin**: dashboard specs pass (35 tests).
- **Demo shop through the API**: 30d gives 210 paid orders and $9,154.00 pre-tax against 224 orders and $9,265.50 in the previous 30 days, over 12 services (one in progress, one upcoming); about 440 ms warm.
- **Extras beyond the tasks**: a shared `ChartCard.vue` frame, a `useMoney()` composable, and `pointsDelta()` so sell-through changes read in percentage points.
- **Browser check**: waits for a signed-in demo owner (T053).

---

## Phase 4: User Story 2 - Plan inventory: sell-through and top products (Priority: P2)

**Goal**: Per-service pizzas sold vs offered with sell-out time, and the top products split into pizza vs other.

**Independent Test**: Sold-out demo nights show 100% and a time equal to the storefront "Fastest sellouts" value. Other nights show no time. Top-product quantities match a hand count (quickstart 4–5).

### Tests for User Story 2

- [X] T027 [P] [US2] Add a "sell-through" block to dashboard.test.js:
  - a service that sells out exactly, one that over-fills, one that doesn't sell out, and one with `inventory_count = 0`;
  - unpaid holds never count;
  - each service's `sold_out_after_seconds` equals the value from `listFastestSellouts` (server/plugins/service/ServiceSellouts.js) for the same service (SC-006);
  - `sell_through` is null for the 0-inventory service.
- [X] T028 [P] [US2] Add a "top products" block:
  - ranks by `qty` desc, then `revenue` desc, then `product_id`, with at most 10;
  - `class` is `pizza` via the product's current type and `other` for drinks and for an item whose product row was deleted;
  - `title` is the current product title after a rename, falling back to the newest snapshot title when the product is gone;
  - revenue is pre-tax.

### Implementation for User Story 2

- [X] T029 [US2] Extend `servicesFor` in DashboardReport.js:
  - `pizzas_sold` = the paid pizza qty for the service;
  - `pizzas_offered` = `inventory_count`;
  - `sell_through` = sold/offered, or null when offered is 0;
  - `sold_out_after_seconds` from `paidPizzaRunningTotals(knex)` (ServiceStock.js) as a CTE: the min `closed_at` where `total >= inventory_count`, minus `start_at`, in whole seconds, else null. Mirror `listFastestSellouts`.

  Make T027 pass.
- [X] T030 [US2] Implement `topProductsFor(range, ctx, knex)` in DashboardReport.js. Group paid items in range by `ci.product->>'id'`, summing `qty` and revenue. `title = coalesce(p.title, newest snapshot title)` (`ci.product->>'title'` from the latest `ci.created_at`). `class = pt.slug = PIZZA_SLUG ? 'pizza' : 'other'` through left joins. Order as in T028, limit 10. Make T028 pass.
- [X] T031 [P] [US2] Add `sellThroughOption(rows, { timezone })` and `topProductsOption(rows)` to strawberry-admin/src/utils/dashboardCharts.ts:
  - **sell-through**: per service, a bar for pizzas sold (`--chart-pizza`) against a background/max bar for pizzas offered (`--chart-muted`); a label shows `formatRatio`, plus `formatDuration(sold_out_after_seconds)` when sold out; in-progress services are marked "In progress"; services with 0 offered are left out.
  - **top products**: horizontal bars by qty, coloured by `class` (`--chart-pizza` / `--chart-other`), with a legend; the tooltip shows qty and pre-tax revenue.

  Add cases to dashboardCharts.spec.ts.
- [X] T032 [P] [US2] Create strawberry-admin/src/components/dashboard/SellThroughChart.vue and strawberry-admin/src/components/dashboard/TopProductsChart.vue (`EChart` + card + empty states: "No pizzas were offered in this range" / "No products sold in this range"), add their sections to DashboardPage.vue, and add strings to en-US.js. Add a component test that stubs `VChart` and asserts the option series for a sold-out and a not-sold-out service.

**Checkpoint**: US1 and US2 both work on their own. Quickstart 4–5 pass.

---

## Phase 5: User Story 3 - See where checkout loses customers (Priority: P3)

**Goal**: The funnel of carts with items → started checkout → paid, with conversion percentages and an honest "counting since" note.

**Independent Test**: A cart with items only, a cart that opened checkout and cancelled, and a cart that cancelled then paid each land on the right steps. A range that starts before `checkout_tracking_since` is marked partial (quickstart 6–7).

### Tests for User Story 3

- [X] T033 [P] [US3] Add a "funnel" block to dashboard.test.js. Carts created in range:
  - 1 with no items (excluded);
  - 2 with items only;
  - 1 with `checkout_started_at` that never paid;
  - 1 with `checkout_started_at` that paid;
  - 1 deleted (excluded);
  - 1 created before `tenants.checkout_tracking_since` (excluded).

  Assert `with_items = 4`, `started_checkout = 2`, `paid = 1`, the monotonic guarantee, and `counted_from = max(range.from, tracking_since)` and `partial` for a range that starts before tracking.

### Implementation for User Story 3

- [X] T034 [US3] Implement `funnelFor(range, ctx, knex)` in DashboardReport.js. Over non-deleted carts with `created_at >= counted_from` and `< to` that have ≥ 1 non-deleted item, count all of them, those with `checkout_started_at is not null`, and those with `closed_at is not null` as well (so each step is a subset of the previous one). Return `tracking_since`, `counted_from` and `partial` (data-model.md "Funnel"). Make T033 pass.
- [X] T035 [P] [US3] Add `funnelOption(funnel, labels)` to strawberry-admin/src/utils/dashboardCharts.ts: an ECharts `funnel` series with three steps, sorted `none` so the order is fixed. Labels show the count and the conversion from the previous step (e.g. "172 · 82%"). Handle zero steps without NaN. Add cases to dashboardCharts.spec.ts.
- [X] T036 [US3] Create strawberry-admin/src/components/dashboard/CheckoutFunnelChart.vue (`EChart`, card, empty state "No carts in this range"). When `funnel.partial`, it shows "Counting since {date}" with `Format8601` in the shop zone. Add its section to DashboardPage.vue and its strings to en-US.js. Add a component test for the partial note and the empty state.

**Checkpoint**: US3 works on its own. Quickstart 6–7 pass.

*2026-12-11*: Found and fixed a tenant-scoping bug while building US3. The report read `tenants` (timezone, `checkout_tracking_since`) inside the request transaction, assuming RLS. But `tenants` has no RLS policy (the app role can read every row), so `first()` returned another shop's settings. It now reads by `request.app.tenantId`, as `ServiceState.buildState` does, and a regression test checks that two shops each get their own time zone and recording date.

---

## Phase 6: User Story 4 - Know the customers and the rush (Priority: P4)

**Goal**: Returning-customer counts and share, plus order arrival by minutes after opening and by local hour.

**Independent Test**: Returning-customer counts match a hand count by normalised billing email. The timing charts put each fixture order in the right bucket, and the local-hour chart reads in Los Angeles time (quickstart 8).

### Tests for User Story 4

- [X] T037 [P] [US4] Add a "customers" block to dashboard.test.js. Emails `" Ann@x.com "` and `ann@x.com` are the same customer. One customer's first order is before the range and their second is in it (returning). One customer orders twice in range (their second order is from a returning customer). One customer orders once. One paid cart has no email (`anonymous_orders`). Assert `customers`, `returning_customers`, `orders_with_email`, `orders_from_returning` and `anonymous_orders`.
- [X] T038 [P] [US4] Add a "timing" block. Orders paid 2, 7, 59, 61, 95 and 130 minutes after `start_at` land in `0-5`, `5-10`, `55-60`, `60-90`, `90-120` and `120+`. An order with no service is absent from `after_open` but counted in `hour_of_day`. An order paid at 03:30 UTC counts in the Los Angeles evening hour (19 or 20 depending on DST), not hour 3. Always 15 and 24 entries.

### Implementation for User Story 4

- [X] T039 [US4] Implement `customersFor(range, ctx, knex)` in DashboardReport.js (research R8). A CTE over all of the tenant's paid carts with `key = lower(trim(billing_email))` (null when blank) and `n = row_number() over (partition by key order by closed_at, id)`. Then aggregate over carts in range: distinct keys, distinct keys having `n > 1`, counts with a key, `n > 1` and without a key. Return counts only, never emails (FR-023). Make T037 pass.
- [X] T040 [US4] Implement `timingFor(range, ctx, knex)` in DashboardReport.js (research R9):
  - **`after_open`**: `greatest(0, extract(epoch from c.closed_at - s.start_at)/60)` for paid carts in range joined to their service, bucketed into the 15 fixed buckets in SQL (`case`) or JS, with zero-filled output in the fixed order.
  - **`hour_of_day`**: `extract(hour from c.closed_at at time zone ?)` with the tenant timezone as a bound parameter, zero-filled for 0–23.

  Make T038 pass.
- [X] T041 [P] [US4] Add `afterOpenOption(buckets)` and `hourOfDayOption(hours)` to strawberry-admin/src/utils/dashboardCharts.ts: column charts with the bucket labels as categories; hour labels as `5 pm` etc. via i18n; the peak bucket highlighted. Add cases to dashboardCharts.spec.ts.
- [X] T042 [US4] Create strawberry-admin/src/components/dashboard/CustomersCard.vue and strawberry-admin/src/components/dashboard/OrderTimingCharts.vue:
  - **CustomersCard**: stat tiles for customers, returning customers, and the share of orders from returning customers as `formatRatio(orders_from_returning / orders_with_email)`, or "—"; a footnote with `anonymous_orders` when > 0.
  - **OrderTimingCharts**: the two `EChart`s side by side, with empty states.

  Add their sections to DashboardPage.vue and their strings to en-US.js, plus a test for the share calculation and the "—" case.

**Checkpoint**: US4 works on its own. Quickstart 8 passes.

---

## Phase 7: User Story 5 - Jump from a summary to the orders (Priority: P5)

**Goal**: Recent paid orders that link to their cart page, and service bars that open the Carts list filtered to that service.

**Independent Test**: Clicking a recent order opens `/cart/:id`. Clicking a service bar opens `/carts?service_id=…`, which lists exactly that service's paid orders with a removable filter (quickstart 9).

### Tests for User Story 5

- [X] T043 [P] [US5] Add a "recent orders" block to dashboard.test.js: the latest 5 paid orders newest first, not limited to the range (an order older than 30 days still appears when it is among the latest 5), with `item_count` = Σ qty of non-deleted items and pre-tax `revenue`. Assert no `billing_*` field appears anywhere in the response body (FR-023), by walking the JSON keys.
- [X] T044 [P] [US5] Add strawberry-admin/src/pages/__tests__/CartsPage.spec.ts:
  - with route query `?service_id=<uuid>`, `cart.search` is called with `service_id` and `closed_at: '{"is_null":false}'` and a "Service" filter chip shows;
  - removing the chip clears the query and refetches;
  - without the query, behaviour is unchanged.

### Implementation for User Story 5

- [X] T045 [US5] Implement `recentOrdersFor(range, ctx, knex)` in DashboardReport.js: the 5 latest paid non-deleted carts by `closed_at desc, id desc`, returning `id`, `pickup_code`, `closed_at` (ISO), `item_count` and `revenue` only. Make T043 pass.
- [X] T046 [US5] Create strawberry-admin/src/components/dashboard/RecentOrdersTable.vue: the shadcn `Table` with columns pickup code, paid (`Format8601`), items and total (`Money`), with rows as `RouterLink`s to `{ name: 'cart', params: { id } }` and an empty state. Add its section to DashboardPage.vue and its strings to en-US.js.
- [X] T047 [US5] Make the Carts page accept the drill-down in strawberry-admin/src/pages/CartsPage.vue. Read `route.query.service_id` (uuid only). When present, merge `{ service_id, closed_at: JSON.stringify({ is_null: false }) }` into `useListPage`'s `params` and show a removable "Service: {date}" chip (the service date from `service.read`, or the short id while loading). Removing the chip does `router.replace` without `service_id`. Make T044 pass.
- [X] T048 [US5] Wire `ServiceRevenueChart`'s `select-service` event in DashboardPage.vue to `router.push({ name: 'carts', query: { service_id } })`, and add a test asserting the navigation from a stubbed chart click.

**Checkpoint**: All five stories work. Quickstart 1–9 pass.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T049 [P] Document in strawberry-server/CLAUDE.md:
  - `GET /reports/dashboard` (adminBearer only, `reports` plugin, sections in `DashboardReport.js`);
  - `carts.checkout_started_at` (set once in `createCheckoutForCart`, never cleared) and `tenants.checkout_tracking_since`;
  - the reporting rules (pre-tax revenue from the item snapshot, pizza via the current type);
  - `npm run seed:dashboard-demo`.
- [X] T050 [P] Document in strawberry-admin/CLAUDE.md: charts use ECharts through `src/components/charts/EChart.vue` only (tree-shaken registration, theme from `--chart-*` tokens); option builders live in `src/utils/dashboardCharts.ts` and are unit-tested; the dashboard range lives in `?range=`.
- [X] T051 Run the full suites and fix anything they turn up: `npm test` (strawberry-server), `npm run test:unit -- --run`, `npm run type-check` and `npm run lint` (strawberry-admin). Confirm that no other server test broke from the migration's new columns or indexes.
  - *2026-12-11*: Server 143/143 (was 106), no leaks. Admin: type-check clean, lint 0 problems, 97/97 unit tests. The `EChart` prop was renamed `ariaLabel` → `label`: vue-tsc treats a bound `aria-label` as a plain attribute, not the prop.
- [X] T052 Performance check (SC-003): `npm run seed:dashboard-demo -- --months 12`. Time `GET /reports/dashboard?range=all` (target < 300 ms server time) and a range change in the browser (< 2 s to fully drawn). If slow, add `EXPLAIN ANALYZE` findings and fixes here.
  - *2026-12-11*: Measured on 12 months of demo data: 139 services, 2,694 paid orders, $117,728.00 pre-tax. Timings are `server.inject`, warm, median of 5, from a dev laptop to the hosted Supabase database, where one round trip (`select 1`) takes 22.6 ms.
    - **First version** (about 20 sequential statements): 30d 665 ms, 90d 813 ms, all 753 ms.
    - **Round trips cut** to about 9 statements:
      - both KPI periods in one statement with `filter`;
      - per-service stats, including the sell-out time, in one statement that KPI sell-through reuses;
      - both timing charts in one `grouping sets` query;
      - recent orders with a lateral join;
      - the "all time" start folded into the `tenants` read.
    - **Per-service correlated subqueries** (`serviceStats` 167 ms on "all") replaced by grouped CTE joins (93 ms).
    - **Now**: 30d 352 ms, 90d 408 ms, all 478 ms. That is about 12 round trips (≈270 ms) plus roughly 80–210 ms of SQL.
    - **Not met**: the 300 ms server target, from this machine. On Render the server-to-database round trip should be much shorter if both are in the same region (assumed, not measured), so re-check against production.
    - **Met**: SC-003 (drawn within 2 s); the payload is 6–39 KB.
- [X] T053 Walk through selloutPizza/specs/007-admin-dashboard/quickstart.md scenarios 1–12 against the local apps as the demo owner, recording results under this task. Take Playwright screenshots of the dashboard at 1280px for the owner.
  - *2026-12-11*: Partly done, because the demo shop has no owner login yet. The dashboard was rendered in Chromium (Playwright) from the admin dev build, with a stand-in Supabase session and the demo shop's **real** `/reports/dashboard` JSON (12 months of data), at 1280px and 390px. No console errors.
  - **Fixed after looking at the render** (the dataviz skill's "render it and look" step):
    - ECharts was given `fontFamily: 'inherit'`, which it can't measure with, so labels were clipped. It now gets the page's real font list.
    - Funnel labels overlapped and ran off the edge on phones: they now have line height and wrap, with a narrower funnel.
    - Sell-out labels collided over long ranges: only the 3 fastest sell-outs are labelled now (`fastestSellouts`).
    - The KPI change line wrapped badly.
    - The peak label had no thousands separator.
    - The seed's customer pool now grows with the months (with 12 months, 120 emails made every customer "returning").
  - **Quickstart status**:
    - 1, 2, 4, 5, 8: checked in the render and against the API.
    - 3 and 10: covered by automated tests (empty shop, isolation, store key → 401).
    - 9: the drill-down is unit-tested, not clicked in a live session.
    - 11 and 12: done (T052, T018).
    - **Still open**: 6–7 (a live storefront checkout counted in the funnel) and a walkthrough signed in as a real owner. Run `npm run seed:dashboard-demo -- --owner-email <address>`, accept the invite, sign in.
- [X] T054 Commit per repo on `007-admin-dashboard`, staging only this feature's files: the spec docs in selloutPizza, the server changes, the admin changes. Don't push without the owner's go-ahead (constitution, Development Workflow).
  - *2026-12-11*: Committed in all three repos on `007-admin-dashboard`; not pushed.

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (1)** → **Foundational (2)** → user stories → **Polish (8)**.
- Foundational blocks every story. Inside it, T004 → T005 → T006; T007 → T008; T007 → T009 → T010; T011/T012 → T015 → T017; T013 needs T002 + T003; T018 needs T004.
- **US1 (P1)** is the MVP and the base for the page layout.
- **US2–US5** depend only on Foundational. Each adds its own section function on the server and its own component on the admin, so they can run in any order or in parallel.
  - US2's T029 extends `servicesFor` from US1 (T022), so do US1 first if they overlap.
  - US5's T048 wires the chart from US1 (T025).

### Within each story

Tests first (they should fail against the zero report), then the server section, then the chart option builder, then the component and page wiring.

### Parallel opportunities

- **Setup**: T003 can run beside T002.
- **Foundational**: T007/T008 (server range) ‖ T011/T012/T014 (admin types, API, helpers). T013 runs once T002/T003 are done.
- **Per story**: the two test tasks are [P] with each other, and the admin builder task (T024/T031/T035/T041) is [P] with the server implementation.
- **Across stories**: once Phase 2 is done, US3 and US4 can be built in parallel with US2.

### Parallel example: User Story 2

```text
T027 sell-through tests  ‖  T028 top products tests      (same file, separate describe blocks — write sequentially if one editor)
T031 sellThroughOption + topProductsOption (admin)  ‖  T029/T030 server sections
T032 components + page wiring (after T031)
```

---

## Implementation Strategy

### MVP first (User Story 1)

1. Phases 1–2: schema, checkout recording, range maths, guarded empty endpoint, page shell, `EChart.vue`, demo data.
2. Phase 3 (US1): KPIs and per-service revenue.
3. **Stop and validate** with quickstart 1–3 against the demo shop. That already replaces the blank home page.

### Incremental delivery

US2 (inventory) → US3 (funnel) → US4 (customers, timing) → US5 (drill-down). Each is a separate, demonstrable increment, and each section has its own empty state, so a partly built dashboard never shows a broken chart.

### Notes

- Keep every reporting rule in its section function in `DashboardReport.js`. The admin never recomputes money or counts (constitution I).
- All timestamps leave the server as UTC ISO. The admin formats them in `appStore.timezone` (constitution V).
- Commit after each task or logical group, per repo.
