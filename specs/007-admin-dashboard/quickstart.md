# Quickstart: Validating the Admin Dashboard

## Prerequisites

- strawberry-server `.env` is set for the dev database, including `SUPABASE_SERVICE_ROLE_KEY`, which the demo seed's owner invite needs.
- Migrations applied: `npm run knex:migrate` in strawberry-server. This adds `carts.checkout_started_at`, `tenants.checkout_tracking_since` and the reporting indexes ([data-model.md](./data-model.md)).
- The demo shop seeded and its owner signed in:
  1. `npm run seed:dashboard-demo -- --owner-email <a second address you control>` in strawberry-server. On the first run this invites that address as owner of **Demo Pizza (dashboard)**. Re-running only regenerates the demo data.
  2. Accept the invite email, set a password, and sign in to the admin with it.
- strawberry-server and strawberry-admin running locally.

## Automated checks

| Repo | Command | Covers |
|---|---|---|
| strawberry-server | `npm test` | `reports/_tests/dashboard.test.js`: every rule in data-model.md on hand-computable fixtures, local-day boundaries, `all` vs previous period, store key → 401, tenant isolation. The checkout tests check that `checkout_started_at` survives cancel and expiry. |
| strawberry-admin | `npm run test:unit` | Option builders, delta and "New"/"—" helpers, `useDashboardReport` (range in URL, retry), empty and error states, Carts `?service_id=` filter |
| strawberry-admin | `npm run type-check && npm run lint` | — |

## Manual scenarios (map to the spec)

1. **US1, headline figures**: Open the admin home page as the demo owner. Five KPI cards show the last 30 days with a change against the previous 30. Pick one service bar and check its revenue against `GET /carts?service_id=…&closed_at={"is_null":false}` added up by hand (pre-tax: Σ qty × price; sales tax not included).
2. **US1, ranges**: Switch to 90 days, then All time. Every section updates. All time shows no comparisons. Reloading keeps the range (`?range=` in the URL).
3. **US1, empty shop**: Sign in as an owner of a shop with no orders (or point the admin at a fresh tenant). Every section shows its empty state and nothing reads NaN or ∞ (SC-005).
4. **US2, sell-through**: Sold-out nights show 100% and a sell-out time equal to the storefront's "Fastest sellouts" time for that night (SC-006). Nights that didn't sell out show no time. If a demo service is running now, it is marked in progress.
5. **US2, top products**: Pizzas and other items have distinct colours. Quantities match a hand count for one product.
6. **US3, funnel**: In the storefront (pointed at the demo shop's API key), add an item and leave; add an item, open checkout and cancel; add an item and pay with 4242. Reload the dashboard: each step goes up by the expected amount, and the cancelled-then-paid case counts once per step.
7. **US3, partial history**: On the existing dev shop ("Sellout Pizza"), the funnel shows the "counting since <date>" note, because its recording began at the migration.
8. **US4, customers and timing**: Returning-customer counts are plausible for the seed (about a third return). The after-open chart peaks in the first 15 minutes. The hour-of-day chart peaks at the demo's opening hour in Los Angeles time, not UTC.
9. **US5, drill-down**: Click a recent order and its cart page opens. Click a service bar and the Carts page opens filtered to that service's paid orders, with a removable service filter.
10. **Isolation (SC-004)**: Signed in as the "Sellout Pizza" dev owner, the dashboard shows none of the demo shop's figures. `curl` with the storefront key returns 401.
11. **Performance (SC-003)**: Re-seed with `--months 12`. With the network panel open, a range change returns and draws in under 2 seconds.
12. **Seed safety (SC-007)**: Run the seed twice. There is exactly one "Demo Pizza (dashboard)" tenant, and the "Sellout Pizza" carts count is unchanged.
