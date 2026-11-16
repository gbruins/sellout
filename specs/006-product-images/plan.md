# Implementation Plan: Product Images

**Branch**: `006-product-images` | **Date**: 2026-11-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-product-images/spec.md`

## Summary

Owners attach one picture per product in the admin product dialog. strawberry-server accepts the upload and checks it. It makes a 1200×900 card variant and a 160×160 thumbnail (WebP, auto-rotated) with `sharp`, stores both in a public Supabase Storage bucket under a per-tenant path, and saves the URLs on the product. The storefront, which already shows `products.image` on menu cards, gets a shared `ProductImage` component that falls back cleanly on missing or broken pictures, and shows thumbnails on cart lines. See [research.md](research.md) for the decisions behind this.

## Technical Context

**Language/Version**: Node 22+ (server, ESM JavaScript). TypeScript plus Vue 3 for both SPAs.

**Primary Dependencies**: Hapi 21, Joi, Knex, `@supabase/supabase-js` 2 (already present). **New: `sharp`** (server). Admin: Vue 3, vuelidate, shadcn-vue. Storefront: Vue 3, Pinia, Tailwind.

**Storage**: Postgres `products` (2 new columns) plus Supabase Storage bucket `product-images` (new, public read, server-only write).

**Testing**: Server `lab` live-request tests with Storage stubbed behind a small adapter. Admin and storefront use vitest.

**Target Platform**: Render web services. Supabase as the managed backend.

**Project Type**: Multi-repo web application (API, admin SPA, storefront SPA).

**Performance Goals**: Menu shows its first pictures within 2 s on mobile (SC-002). Each delivered picture is 300 KB or less (SC-003).

**Constraints**: Uploads of 10 MB or less. No secrets in the SPAs. Tenant isolation is enforced by the server.

**Scale/Scope**: Tens of products per tenant, a handful of tenants. One picture per product.

## Constitution Check

| Principle | Status | Notes |
|---|---|---|
| I. Server owns the truth | ✅ | The server checks, resizes and decides storage paths and URLs. The image columns can't be written through generic product updates. |
| II. Least-privilege store access | ✅ | Image write routes are admin-only (no `apiKey`). The storefront only reads public picture URLs on published products it can already see. The service-role key lives only on the server. |
| III. Cards only, Stripe-hosted | ✅ N/A | No checkout change. Stripe product images aren't synced (out of scope). |
| IV. Pickup only | ✅ N/A | |
| V. UTC / tenant time zone | ✅ N/A | |
| VI. Verify before done | ✅ | Server route tests plus vitest in both SPAs. See [quickstart.md](quickstart.md). |
| VII. Specs span repos | ✅ | Spec lives here. Changes per repo are listed below. |

No violations. *Post-design re-check: still passes.* The one new piece of infrastructure (a Storage bucket in the existing Supabase project, plus the `sharp` dependency) is justified in research #1–#3.

## Changes by Repo

### strawberry-server
- **Migration** `2026111512xxxx_product_images.js`: add `image_thumb` (text) and `image_alt` (varchar 255), and widen `image` to text ([data-model.md](data-model.md)).
- **`ProductModel.js`**: add `image_alt` to the schema. The image URL columns stay out of add/update validation.
- **New `server/plugins/products/ProductImageStorage.js`**: a lazily created supabase-js client using `SUPABASE_SERVICE_ROLE_KEY`, with `upload(path, buffer)`, `removeFolder(prefix)` and `publicUrl(path)`. It can be swapped out in tests.
- **New `server/plugins/products/ProductImageService.js`**: sharp pipeline (validate → card and thumb variants), then upload → update row → clean up old objects. Also remove and delete-cleanup.
- **`products/index.js`**: add `PUT /product/image` (multipart, `maxBytes` 10 MB) and `DELETE /product/image` ([contract](contracts/product-image-api.md)). `DELETE /product` calls cleanup.
- **`ServiceState.js`**: select `p.image_alt` for the menu.
- **`CartItemService.addRelationToCarts`**: select and merge `image_thumb` and `image_alt`.
- **Setup script** `scripts/ensureProductImageBucket.js` (idempotent create-bucket, public). `.env.example` gets `SUPABASE_SERVICE_ROLE_KEY`.
- **Tests**: `server/plugins/products/_tests/productImage.test.js` (all contract cases, isolation and auth) plus additions to the cart and checkout tests for the new fields.
- **CLAUDE.md**: note the image write path and the bucket.

### strawberry-admin
- **`src/api/product.ts`**: add `uploadImage(id, file)` (FormData) and `removeImage(id)`.
- **`src/types`**: product gets `image`, `image_thumb` and `image_alt`.
- **New `src/components/products/ProductImageField.vue`**: preview, choose, replace and remove, with client-side type and size checks ([contract](contracts/product-image-api.md#strawberry-admin-productimagefieldvue)).
- **`ProductUpsertModal.vue`**: add the field and the alt-text input. On submit, save the product, then upload or remove the picture, and handle a partial failure (research #7).
- **`ProductsPage.vue`**: thumbnail column in the product list (US1-2).
- **i18n strings** for labels and error codes.
- **Tests**: vitest for `ProductImageField` and the upsert flow.

### selloutPizza (storefront)
- **New `src/components/ProductImage.vue`**: card and thumb variants, hides on missing or broken src.
- **`MenuItemCard.vue`**: use `ProductImage` (alt = `image_alt ?? title`). The `pt-6` fallback follows whether the image actually rendered, not just whether `product.image` is set.
- **`CartLine.vue`**: leading thumbnail via `ProductImage variant="thumb"`. The grid changes to `auto 1fr auto` only when there's a thumb.
- **`src/api/types.ts`**: add `image_alt` to `MenuProduct`, and `image_thumb` and `image_alt` to `CartLineData.product`.
- **Tests**: `ProductImage.spec.ts`, plus updates to the `MenuItemCard` and `CartLine` specs.

### Deployment (`selloutPizza/render.yaml`)
- strawberry-server: add `SUPABASE_SERVICE_ROLE_KEY` (`sync: false`).
- Once per environment: run `ensureProductImageBucket.js` (or create the bucket in the dashboard) before the server deploy that adds the routes.

## Project Structure

### Documentation (this feature)

```text
specs/006-product-images/
├── spec.md
├── plan.md                         # this file
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/product-image-api.md
├── checklists/requirements.md
└── tasks.md                        # /speckit-tasks
```

### Source Code

```text
strawberry-server/server/
├── db/migrations/2026111512xxxx_product_images.js        (new)
└── plugins/
    ├── products/{index,ProductModel}.js                   (edit)
    ├── products/ProductImage{Service,Storage}.js          (new)
    ├── products/_tests/productImage.test.js               (new)
    ├── service/ServiceState.js                            (edit)
    └── cart/CartItemService.js                            (edit)
strawberry-server/scripts/ensureProductImageBucket.js      (new)

strawberry-admin/src/
├── api/product.ts                                         (edit)
├── components/products/ProductImageField.vue              (new)
├── components/products/ProductUpsertModal.vue             (edit)
└── pages/ProductsPage.vue                                 (edit)

selloutPizza/src/
├── components/ProductImage.vue                            (new)
├── components/{MenuItemCard,CartLine}.vue                 (edit)
└── api/types.ts                                           (edit)
```

**Structure Decision**: The existing three-repo layout is unchanged. Work lands server first, because both SPAs depend on the contract, then admin and storefront, which are independent of each other.

## Delivery Order

1. **Server** (blocks both SPAs): migration, storage adapter, image service, routes, response fields, tests.
2. **Admin** and **storefront** can then run in parallel, since they touch separate repos.
3. **Deploy**: secret and bucket, then server, then admin and storefront.

Each repo is committed on its own `006-product-images` branch. Nothing is pushed without your go-ahead (constitution workflow).
