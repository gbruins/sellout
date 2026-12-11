# Implementation Plan: Admin Dashboard Reporting

**Branch**: `007-admin-dashboard` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/007-admin-dashboard/spec.md`

## Summary

Turn the admin's blank home page into a reporting dashboard for the signed-in owner's shop.

- **Server**: one admin-only endpoint, `GET /reports/dashboard?range=30d|90d|all`, computes every figure in SQL under RLS.
  - Headline KPIs with the previous period, per-service revenue and sell-through (sell-out time reuses the storefront's derivation).
  - Top products, a checkout funnel, returning customers, order timing and recent orders.
- **Admin**: renders them with Apache ECharts (`vue-echarts`, the owner's choice) in small single-purpose components.
- **Checkout recording**: the funnel needs to know about abandoned checkouts, which the system forgets today, so checkout attempts are now recorded (`carts.checkout_started_at`, with a per-shop `checkout_tracking_since`).
- **Demo data**: a dev-only seed script builds a separate demo shop with about three months of realistic history.

## Technical Context

**Language/Version**: JavaScript (ESM, Node 25) in strawberry-server; TypeScript 5.9 + Vue 3.5 in strawberry-admin

**Primary Dependencies**:
- **Server**: Hapi, Knex 3 on Supabase Postgres (RLS), `date-fns-tz` (already installed)
- **Admin**: Vue Router 4, Pinia, vue-i18n, shadcn-vue/reka-ui, Tailwind 4, and new: `echarts` ^6.1 + `vue-echarts` ^8.3 ([research R1](./research.md#r1-charting-library-apache-echarts-via-vue-echarts))

**Storage**: PostgreSQL (Supabase). Two new columns and four new indexes ([data-model.md](./data-model.md)).

**Testing**: `@hapi/lab` live-request tests (server); Vitest + Vue Test Utils in jsdom (admin)

**Target Platform**: Render web service (server), Render static site (admin), desktop browsers

**Project Type**: Multi-repo web app: API server plus admin SPA. The storefront is unchanged.

**Performance Goals**: Dashboard fully drawn under 2 s on open and on range change (SC-003); report endpoint under 300 ms for 12 months at 3 services a week.

**Constraints**:
- Tenant-isolated through RLS, admin session only (no store key).
- Money in integer cents, pre-tax revenue.
- All returned timestamps are UTC, and the admin formats them in the shop's zone.
- One request per range change.

**Scale/Scope**: About 160 services and 10k carts per shop per year. Ten admin components, one page, one composable, two util modules. One server plugin, one migration, one seed script.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | How |
|---|---|---|
| I. Server owns the truth | ✅ | All money, counts and ratios are computed on the server from DB values. The admin only formats and computes display deltas from the server's two numbers. |
| II. Store access is least-privilege | ✅ | The route uses `adminBearer` only (default-deny). A store-key → 401 test is required. The response has no billing contact data. |
| III. Cards only, Stripe-hosted | ✅ | The checkout change only stamps `checkout_started_at` beside the existing `stripe_order_id` write. Order completion and the webhook are untouched. |
| IV. Pickup only | ✅ | No delivery concepts. |
| V. Stored in UTC, shown in tenant zone | ✅ (noted) | Storage and comparison stay UTC. The server uses `tenants.timezone` only to turn "whole local days" into UTC boundaries and to bucket hour-of-day, because aggregation must be server-side (FR-022). It returns UTC timestamps only, and the admin does all display formatting ([R4](./research.md#r4-range-boundaries-in-the-shops-time-zone)). |
| VI. Verify before done | ✅ | Lab tests for every reporting rule and for access; Vitest for admin logic; quickstart for manual checks. |
| VII. Specs span repos | ✅ | Specified here; per-repo changes listed below. |
| Workflow | ✅ | Small commits per repo on `007-admin-dashboard` branches; nothing pushed without the owner's go-ahead. |

**Post-design re-check (after Phase 1)**: still passes. The design adds no store-reachable route, no stored totals and no client-side money math. Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/007-admin-dashboard/
├── spec.md
├── plan.md                       # this file
├── research.md                   # R1–R14 decisions
├── data-model.md                 # schema changes + derived report entities
├── quickstart.md                 # validation guide
├── contracts/
│   └── dashboard-report.md       # GET /api/v1/reports/dashboard
├── checklists/requirements.md
└── tasks.md                      # next: /speckit-tasks
```

### Source Code: changes per repo

```text
strawberry-server/
├── server/db/migrations/
│   └── YYYYMMDDHHMMSS_dashboard_reporting.js   # carts.checkout_started_at, tenants.checkout_tracking_since,
│                                               # backfill paid carts, 4 indexes
├── server/plugins/reports/                     # NEW plugin, registered in server/index.js
│   ├── index.js                                # GET /reports/dashboard (adminBearer, Joi range enum)
│   ├── ReportController.js
│   ├── reportRange.js                          # range key + tenant tz → UTC [from,to) and previous
│   ├── DashboardReport.js                      # builds the report; one function per section
│   └── _tests/
│       ├── dashboard.test.js                   # rules, boundaries, isolation, 401 for store key
│       └── reportRange.test.js                 # DST and midnight edges
├── server/plugins/service/ServiceStock.js      # reuse paidPizzaRunningTotals / joinProductType (no change expected)
├── server/plugins/cart/CheckoutService.js      # stamp checkout_started_at once (createCheckoutForCart)
├── server/plugins/cart/_tests/checkout.test.js # + started-at survives cancel/expiry
├── scripts/seedDashboardDemo.js                # NEW dev-only demo shop generator (reuses onboardTenant)
├── package.json                                # + "seed:dashboard-demo"
└── CLAUDE.md                                   # document the endpoint, checkout_started_at, the seed script

strawberry-admin/
├── package.json                                # + echarts, vue-echarts
├── src/api/report.ts                           # report.dashboard(range); registered in plugins/api.ts
├── src/types/report.ts                         # DashboardReport types mirroring the contract
├── src/composables/useDashboardReport.ts       # range ⇄ ?range=, load, error, retry
├── src/utils/dashboard.ts                      # deltas ("New"/"—"), percent, duration helpers
├── src/utils/dashboardCharts.ts                # pure ECharts option builders per chart
├── src/assets/main.css                         # + --chart-revenue/orders/pizza/other/muted tokens
├── src/components/charts/EChart.vue            # vue-echarts wrapper: tree-shaken use(), theme from tokens, aria, autoresize
├── src/components/dashboard/
│   ├── DashboardRangePicker.vue
│   ├── KpiCard.vue
│   ├── ServiceRevenueChart.vue                 # click → Carts filtered by service
│   ├── SellThroughChart.vue
│   ├── TopProductsChart.vue
│   ├── CheckoutFunnelChart.vue                 # + "counting since" note when partial
│   ├── CustomersCard.vue
│   ├── OrderTimingCharts.vue
│   ├── RecentOrdersTable.vue
│   └── __tests__/…
├── src/pages/DashboardPage.vue                 # composes the above; loading skeletons, error + retry
├── src/pages/CartsPage.vue                     # read ?service_id= into filters, removable chip
├── src/locales/en-US.js                        # all new strings
└── CLAUDE.md                                   # charts convention (ECharts via EChart.vue)

selloutPizza/ (storefront)                      # no code changes; this spec lives here
```

**Structure Decision**: The feature spans two repos. The server gets a new `reports` plugin, following the existing per-plugin layout (`index.js` routes, Controller, service module, `_tests`), plus one migration and one script. The admin keeps its page/component/composable/utils layout, adds a `dashboard/` component folder, and adds one shared `charts/EChart.vue` so future charts reuse the same setup.

## Implementation order (for /speckit-tasks)

1. **Server foundation**
   - The migration and the checkout stamp, with their tests.
   - `reportRange` with tests.
   - The plugin skeleton returning an empty, well-formed report, with the 401/isolation tests.
2. **US1 (P1)**: server KPIs and per-service revenue. Admin: ECharts setup, `EChart.vue`, tokens, range picker, KPI cards, service revenue chart, page states. This is the MVP.
3. **Demo seed script**: lands with US1, so every later story is built against real-looking data.
4. **US2**: sell-through, sell-out time and top products (server and admin).
5. **US3**: funnel (server and admin), including the partial-history note.
6. **US4**: customers and timing.
7. **US5**: recent orders and the Carts `?service_id=` drill-down.
8. **Polish**: CLAUDE.md updates in both repos, the full quickstart, the performance check at 12 months.

## Complexity Tracking

No constitution violations to justify.
