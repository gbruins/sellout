# Quickstart: Validating Refunds

## Prerequisites

- strawberry-server `.env` has Stripe **test** keys. Run `npm run knex:migrate`, which adds the refund tables and columns ([data-model.md](./data-model.md)).
- `npm run create-refund-template` once per Postmark server. This creates the `order-refund` email template.
- **Stripe webhook events.** Locally, run `stripe listen --forward-to https://strawberry.local:10000/api/v1/stripe/webhook --skip-verify` and set the printed secret as `STRIPE_WEBHOOK_SECRET`. On Render, enable the endpoint's `charge.refunded`, `charge.refund.updated`, `refund.created`, `refund.updated` and `refund.failed` events in the Stripe dashboard (test and live).
- strawberry-server, strawberry-admin and the storefront running locally; an open service with pizzas and a drink on its menu.

## Automated checks

| Repo | Command | Covers |
|---|---|---|
| strawberry-server | `npm test` | Amount rules (items adding up exactly, custom tax split, cap); concurrent refunds never over-refund; `request_id` and event replay idempotency; restock only while the service runs, pizzas only; the kitchen board drops fully refunded orders; webhook sync of unknown, known and failed refunds; dashboard net figures; access (store key and station → 401, other shop → 404) |
| strawberry-server | `STRIPE_E2E=1 npm test -- server/plugins/refunds/_tests/stripeLive.test.js` | A real test-mode payment refunded through Stripe |
| strawberry-admin | `npm run test:unit` | Refund dialog modes, server preview shown, restock option only when allowed, refunds list and remaining amount |
| strawberry-admin | `npm run type-check && npm run lint` | |

## Manual scenarios (map to the spec)

1. **US1, full with restock**: buy 2 pizzas + 1 drink in the storefront (card 4242). In the admin cart page: Refund… → Full, tick "Return pizzas to stock", confirm.
   - Stripe shows a full refund.
   - The order reads "Refunded".
   - The storefront's remaining count goes up by 2.
   - The kitchen board drops the ticket.
   - The billing email gets the refund email.
2. **US1, restock hidden**: on an order from a service that has ended, the restock option isn't shown.
3. **US1, Stripe failure**: use a card that can't be refunded (Stripe test card for refund failures). You see an error, and nothing is recorded or changed.
4. **US2, one item**: refund 1 of 2 pizzas.
   - The preview shows the pizza price plus its tax share, and Stripe's refund matches to the cent.
   - With restock ticked, remaining goes up by 1 only.
   - Refund the rest item by item: the total refunded equals what was paid.
5. **US3, custom**: refund $5.00 with the reason "Late".
   - Exactly $5.00 is refunded and stock is unchanged.
   - Trying more than what's left is refused.
6. **US4, Stripe dashboard**: refund a test payment in the Stripe dashboard.
   - Within a minute, the order shows a "Made in Stripe" refund.
   - Replaying the event (`stripe events resend`) adds nothing.
7. **US4, no double record**: after scenario 4, the admin-started refund appears once, even though Stripe also sent its events.
8. **US5, history and dashboard**: the cart page lists each refund with who, when, kind, items and restock.
   - Carts list badges read "Refunded" / "Partly refunded".
   - The dashboard's revenue and sales tax drop by the refunded pre-tax and tax amounts.
   - The Paid orders card notes fully refunded orders.
9. **Idempotency**: double-click Confirm. There's one Stripe refund and one record.
10. **Concurrency**: open the dialog in two tabs and refund the full remaining amount in both. One succeeds; the other gets "Exceeds what's left to refund".
