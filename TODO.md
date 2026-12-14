# Deferred items

Open:

- **Per-IP rate limiting on Render** (spec 001 T056): `TRUSTED_PROXY_HOPS=1` resolves a rotating Render/Cloudflare proxy address, not the caller, so per-caller limits (checkout, kitchen PIN login) don't hold. Log the real `X-Forwarded-For` chain on the live server once, then set the hop count.
- **Double payment**: a second payment for an already-paid cart is still only logged as "refund required". Admin refunds (spec 008) refund the order's own payment, not a duplicate, so refund the duplicate in the Stripe dashboard. The app ignores it, since it isn't the order's recorded payment.
- **Cart snapshot prices**: `cart_items.product` still keeps the price from when the item was added. What was actually charged is now recorded at checkout (`cart_items.charged_unit_amount`, spec 008), and refunds use it, but the snapshot itself isn't updated.
- **Stripe Tax**: enable and configure (`STRIPE_AUTOMATIC_TAX`).
- **Refund webhook events** (spec 008): enable `charge.refunded`, `charge.refund.updated`, `refund.created`, `refund.updated` and `refund.failed` on the Stripe webhook endpoint (test and live), and run `npm run create-refund-template` against the production Postmark server.

Done (kept for history):

- Order confirmation and "order ready" emails (Postmark).
- Render deploy of all three apps (`render.yaml`), with the webhook and environment set.
- The SSE status stream, replaced by Supabase Realtime (see CLAUDE.md "Realtime precedent").

Follow-up specs:

- `002-menu-management`: built (server, admin). Fully verified.
- `003-cart-checkout-ui`: built (server, storefront, admin note display). Verified in the browser.
- `007-admin-dashboard`: built and deployed.
- `008-admin-refunds`: built; see its tasks.md for the deploy steps.
