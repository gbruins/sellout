# Quickstart: Validating Product Images

## Prerequisites

- strawberry-server `.env` has `SUPABASE_URL` and the new `SUPABASE_SERVICE_ROLE_KEY` (Supabase → Project Settings → API → `service_role`). Never put this key in either SPA's env.
- The `product-images` bucket exists and is public. The one-time setup script from the tasks creates it idempotently, or create it in the Supabase dashboard under Storage.
- Migration applied: `npx knex migrate:latest` in strawberry-server.
- All three apps running locally, with one tenant that has a published menu on an open service.

## Automated checks

| Repo | Command | Covers |
|---|---|---|
| strawberry-server | `npm test` | Upload/replace/remove/delete routes, type and size rejection, store key → 401, cross-tenant → 404, cart and menu responses include the new fields. Storage is stubbed. |
| strawberry-admin | `npm run test:unit` | `ProductImageField` preview, client-side validation, create-then-upload flow, cancel keeps the old picture |
| selloutPizza | `npm run test:unit` | `ProductImage` hides on missing src and on `error`. `MenuItemCard` and `CartLine` render with and without pictures. |

## Manual scenarios (map to the spec)

1. **US1, add**: In the admin, edit a published product on the current menu, choose a JPEG, check the preview, then save. Load the storefront home page: the card shows the picture at 4:3.
2. **US1-4, new product**: Create a product with a picture chosen before the first save, then confirm both the product and its picture exist.
3. **FR-012, cart thumbnail**: Add the pictured product to the cart. The cart line shows a small thumbnail. A product with no picture has no empty box.
4. **US2, replace**: Upload a different picture. The storefront shows the new one after a reload, and in the Supabase Storage browser the product's folder holds only the new pair.
5. **US2, remove**: Remove the picture and save. The menu card and cart line go back to text only, and the folder is empty.
6. **US2-3, cancel**: Pick a new file, then close the dialog without saving. The old picture is unchanged.
7. **US3, phone photo**: Upload a portrait iPhone JPEG of 8 MB or more. It shows the right way up, and in devtools the network panel shows a card file of 300 KB or less (SC-003).
8. **Rejections**: Try a PDF, a `.heic` and an 11 MB file. Each gets a clear message, and the product is unchanged.
9. **Broken image**: Delete the card object by hand in Storage, then reload the storefront. The card shows text only, with no broken-image icon (SC-004).
10. **Isolation** (SC-005): With tenant B's admin token, `PUT /product/image?id=<tenant A product>` returns 404. With the storefront key, any image route returns 401.
