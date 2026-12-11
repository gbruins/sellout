---

description: "Task list for Product Images (006)"
---

# Tasks: Product Images

**Input**: Design documents from `/specs/006-product-images/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/product-image-api.md](contracts/product-image-api.md), [quickstart.md](quickstart.md)

**Tests**: Included. Constitution VI requires server routes to be verified by live request tests and storefront logic by vitest. The plan also lists admin vitest coverage.

**Organization**: Tasks are grouped by user story so each story can be built and tested on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1 / US2 / US3 from spec.md

## Path Conventions

Three sibling repos under `~/Sites/`. Every path starts with its repo:

- `strawberry-server/`: Hapi API (`lab` tests: `npm test`)
- `strawberry-admin/`: owner SPA (`npm run test:unit`)
- `selloutPizza/`: storefront SPA (`npm run test:unit`)

Create a `006-product-images` branch in **each** repo before touching it. Commit per repo, staging only this feature's files. Don't push without the owner's go-ahead. selloutPizza and strawberry-server have unrelated uncommitted changes: leave them unstaged.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dependencies, secrets and the bucket.

- [X] T001 Create branch `006-product-images` in strawberry-server, strawberry-admin and selloutPizza (`git switch -c 006-product-images` in each repo, without touching their uncommitted changes)
- [X] T002 Add `sharp` as a dependency in strawberry-server/package.json (`npm install sharp`), and confirm `import sharp from 'sharp'` loads under the repo's Node version
- [X] T003 [P] Document `SUPABASE_SERVICE_ROLE_KEY` in strawberry-server/.env.example: "Project Settings → API → service_role. Server only, never put in either SPA. Used to write product images to Supabase Storage."
- [X] T004 [P] Add `SUPABASE_SERVICE_ROLE_KEY` (`sync: false`) to the strawberry-server service's env vars in selloutPizza/render.yaml, with a comment that it must never be added to the admin or storefront services
- [X] T005 Create strawberry-server/scripts/ensureProductImageBucket.js: an idempotent script that uses supabase-js with `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` to `getBucket('product-images')` and, if it's missing, `createBucket('product-images', { public: true, fileSizeLimit: '10MB', allowedMimeTypes: ['image/webp'] })`. Log whether it was created or already present. Add an npm script `ensure:image-bucket` in strawberry-server/package.json

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Schema, storage adapter and image pipeline that every story needs.

**⚠️ CRITICAL**: No story work starts until this phase is done.

- [X] T006 Create migration strawberry-server/server/db/migrations/20261115120000_product_images.js (check that the timestamp sorts after the latest existing migration). `up`: on `products`, change `image` to `text` nullable, add `image_thumb` `text` nullable and `image_alt` `varchar(255)` nullable. `down`: drop `image_thumb` and `image_alt` and change `image` back to `string(255)`. Confirm the existing `strawberry_app` table-level grant covers the new columns (no new RLS policy needed)
- [X] T007 Update strawberry-server/server/plugins/products/ProductModel.js: add `image_alt: Joi.string().max(255).allow(null, '')` to `schema`. Do **not** add `image` or `image_thumb` to the add/update schemas, so `POST`/`PUT /product` reject them. Store `''` as null (normalize in ProductService before insert/update)
- [X] T008 [P] Create strawberry-server/server/plugins/products/ProductImageStorage.js: a lazily created supabase-js client (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `auth: { persistSession: false }`) exposing `upload(path, buffer, contentType)`, `publicUrl(path)`, `listFolder(prefix)` and `removePaths(paths)`, all against bucket `product-images`. Export a `setProductImageStorage(impl)` / `getProductImageStorage()` pair so tests can swap in a fake. Throw a clear error if the key is missing, but only when called, never at module load
- [X] T009 [P] Create the in-memory fake strawberry-server/server/plugins/products/_tests/fakeProductImageStorage.js, which implements the same 4 methods over a `Map` with `https://storage.test/product-images/<path>` public URLs, for use by all image tests
- [X] T010 Create strawberry-server/server/plugins/products/ProductImageService.js with `processImage(buffer)`: decode with sharp and reject anything whose detected `format` isn't `jpeg`, `png` or `webp` with `Boom.unsupportedMediaType('…', { code: 'image_unsupported_type' })`, including decode failures. Return `{ card, thumb }` buffers: `card` = `.rotate().resize(1200, 900, { fit: 'cover' }).webp({ quality: 80 })`, `thumb` = `.rotate().resize(160, 160, { fit: 'cover' }).webp({ quality: 75 })`, with metadata stripped (sharp's default). Add `folderFor(tenantId, productId)` returning `${tenantId}/${productId}/` (depends on T008)

**Checkpoint**: Migration runs (`npx knex migrate:latest`), and `processImage` turns a JPEG into two WebP buffers.

---

## Phase 3: User Story 1 - Add a picture to a product (Priority: P1) 🎯 MVP

**Goal**: The owner picks a photo in the admin and customers see it on the menu card and as a cart thumbnail.

**Independent Test**: Upload a JPEG to a published product on the current menu in the admin. The storefront card shows it at 4:3, and adding it to the cart shows a thumbnail (quickstart scenarios 1–3).

### Tests for User Story 1

- [X] T011 [P] [US1] Write strawberry-server/server/plugins/products/_tests/productImage.test.js (lab, using the fake from T009 and the existing test-tenant helpers): `PUT /product/image?id=` with a small generated JPEG (make it with sharp in the test) returns 200 with `image` and `image_thumb` URLs under `<tenant_id>/<product_id>/`, and both objects exist in the fake. No `file` part → 400 `image_missing`. A PDF buffer → 415 `image_unsupported_type`. An 11 MB payload → 413. The storefront `apiKey` auth → 401. Tenant B's admin with tenant A's product id → 404, and the fake is untouched. A soft-deleted product → 404. `PUT /product` with `image` in the payload → 400
- [X] T012 [P] [US1] Extend strawberry-server/server/plugins/cart/_tests/checkout.test.js (next to the existing `GET /services/next … product images` test): `menu.products[0].image_alt` is returned, and a cart response's `cart_items[].product` includes `image_thumb` and `image_alt` for a published product
- [X] T013 [P] [US1] Write selloutPizza/src/components/__tests__/ProductImage.spec.ts: with no `src` it renders nothing. With `src` it renders an `<img>` with the given `alt` and `loading="lazy"`. `variant="card"` vs `"thumb"` apply their classes. After an `error` event the img is removed (FR-008)
- [X] T014 [P] [US1] Write strawberry-admin/src/components/products/__tests__/ProductImageField.spec.ts: choosing a valid JPEG shows a preview (`URL.createObjectURL` stubbed) and emits `{ file, remove: false }`. A `.pdf` or a file over 10 MB shows the right i18n error and emits nothing. `currentUrl` is shown when no file is picked. The object URL is revoked on change and unmount

### Implementation for User Story 1 (server)

- [X] T015 [US1] In strawberry-server/server/plugins/products/ProductImageService.js, add `uploadForProduct({ trx, tenantId, productId, buffer })`: load the product with `trx` (`whereNull('deleted_at')`, otherwise `Boom.notFound`), `processImage`, upload `${folder}${nanoid}-card.webp` and `-thumb.webp` (use `crypto.randomUUID()` if nanoid isn't installed), and on upload failure throw `Boom.badGateway(…, { code: 'image_storage_failed' })` with the product unchanged. Then `update({ image, image_thumb, updated_at })` and return the updated row. Old-object cleanup comes in US2
- [X] T016 [US1] In strawberry-server/server/plugins/products/index.js, add route `PUT /product/image` with the default admin auth only (no `apiKey` strategy), `validate.query: { id: Joi.string().uuid().required() }` and `payload: { output: 'data', parse: true, multipart: { output: 'data' }, maxBytes: 10 * 1024 * 1024 + 64 * 1024 }`. In the handler, require `request.payload.file` (otherwise 400 `image_missing`) and call `uploadForProduct` with `request.app.trx` and `credentials.tenant_id`. Return `{ data: product }`. Map Hapi's 413 to `code: 'image_too_large'` (`failAction` or an `onPreResponse` check on this route). Apply the same rate limit as other admin writes
- [X] T017 [P] [US1] In strawberry-server/server/plugins/service/ServiceState.js, add `'p.image_alt'` to the menu product select (next to `'p.image'`, line ~61)
- [X] T018 [P] [US1] In strawberry-server/server/plugins/cart/CartItemService.js `addRelationToCarts`, select `'image_thumb', 'image_alt'` along with `'id', 'title', 'base_price'`, and merge them into `item.product` in the same spread (line ~209)

### Implementation for User Story 1 (admin)

- [X] T019 [P] [US1] In strawberry-admin/src/api/product.ts, add `uploadImage(id: string, file: File)` (FormData with field `file`, `PUT /product/image?id=`) and `removeImage(id: string)` (`DELETE /product/image?id=`), following how `ApiUtils` sends authenticated requests. Make sure no JSON `Content-Type` is forced for the FormData call. Add `image`, `image_thumb` and `image_alt` (all `string | null`) to the product type in strawberry-admin/src/api/types.ts or the product type file the admin uses
- [X] T020 [P] [US1] Create strawberry-admin/src/components/products/ProductImageField.vue per the [contract](contracts/product-image-api.md#strawberry-admin-productimagefieldvue): `v-model` `{ file: File | null, remove: boolean }`, prop `currentUrl`, a hidden `<input type="file" accept="image/jpeg,image/png,image/webp">`, a 4:3 preview, and "Choose picture" / "Replace" buttons (Remove comes in US2). Validate type and size ≤ 10 MB on the client. Use the existing shadcn `Button` and i18n `t()`
- [X] T021 [US1] In strawberry-admin/src/components/products/ProductUpsertModal.vue, add `ProductImageField` (state `imageChange` reset on `show`, with `currentUrl` from the edited row's `image`) and an "Alt text (optional)" `Input` bound to `upsert.form.image_alt`. Extend the submit flow so that after `useUpsertForm` saves, it gets the product id (the created or edited row; extend `useUpsertForm` in strawberry-admin/src/composables/useUpsertForm.ts to pass the saved row to `onSaved` if needed), and if `imageChange.file` is set, calls `api.product.uploadImage`. If the upload fails, keep the dialog open and show the toast "Product saved, but the picture failed to upload. Try again." with the server's `code` translated, and don't close the dialog (research #7)
- [X] T022 [P] [US1] Add a picture thumbnail column (40×40 `object-cover`, empty cell when there's no `image_thumb`) to the product list in strawberry-admin/src/pages/ProductsPage.vue (US1-2)
- [X] T023 [P] [US1] Add admin i18n strings for the picture field labels, alt text, client errors (`unsupported type`, `over 10 MB`) and server codes `image_missing`, `image_too_large`, `image_unsupported_type`, `image_storage_failed`, plus the partial-failure toast, in the admin's locale file (find the existing `t('Product saved successfully')` source)

### Implementation for User Story 1 (storefront)

- [X] T024 [P] [US1] In selloutPizza/src/api/types.ts, add `image_alt?: string | null` to `MenuProduct`, and `image_thumb?: string | null` and `image_alt?: string | null` to `CartLineData.product`
- [X] T025 [US1] Create selloutPizza/src/components/ProductImage.vue per the [contract](contracts/product-image-api.md#sellout-pizza-productimagevue): props `src`, `alt`, `variant: 'card' | 'thumb'`. `card` → `aspect-4/3 w-full object-cover`, `thumb` → `size-14 shrink-0 rounded-sm object-cover`, `loading="lazy"`, `data-test="product-image"`. A local `failed` ref is set on `@error` and reset when `src` changes. Render nothing when `!src || failed`. Emit `visible: boolean` so parents can adjust layout
- [X] T026 [US1] In selloutPizza/src/components/MenuItemCard.vue, replace the inline `<img>` (lines ~40–47) with `<ProductImage variant="card" :src="product.image" :alt="product.image_alt || product.title" @visible="…">`, and drive the `pt-6` class on `CardContent` from that visible state rather than `product.image`. Keep `data-test="product-image"` working for the existing specs
- [X] T027 [US1] In selloutPizza/src/components/CartLine.vue, add a leading `<ProductImage variant="thumb" :src="line.product.image_thumb" :alt="line.product.image_alt || line.product.title">`, and switch the `<li>` grid from `grid-cols-[minmax(0,1fr)_auto]` to `grid-cols-[auto_minmax(0,1fr)_auto]` only while the thumb is visible, so lines without a picture keep today's layout (FR-012)
- [X] T028 [P] [US1] Update selloutPizza/src/components/__tests__/MenuItemCard.spec.ts (or create it if missing) and add or extend a CartLine spec in selloutPizza/src/components/__tests__/CartLine.spec.ts: with an image, the img renders with alt = `image_alt` or the title. Without one, there's no img and the layout class falls back (`pt-6` on the card, two-column grid on the cart line)

**Checkpoint**: All three test suites pass, and quickstart scenarios 1–3 work by hand. **This is the MVP.**

---

## Phase 4: User Story 2 - Replace or remove a picture (Priority: P2)

**Goal**: Owners can replace or remove a picture. Old files are never served again and never left orphaned.

**Independent Test**: Replace a picture: the storefront shows the new one and the Storage folder holds only the new pair. Remove it: the storefront shows text only and the folder is empty. Cancel a pending change: nothing changes (quickstart 4–6).

### Tests for User Story 2

- [X] T029 [P] [US2] Extend strawberry-server/server/plugins/products/_tests/productImage.test.js: uploading twice leaves only the second pair in the fake, with different URLs. `DELETE /product/image` nulls `image` and `image_thumb` and empties the folder, and it's idempotent (200 on a product with no picture). `DELETE /product` empties the product's folder. A fake whose `removePaths` throws still returns 200 on upload and remove (best effort, logged). A fake whose `upload` throws returns 502 `image_storage_failed` and keeps the previous URLs and objects
- [X] T030 [P] [US2] Extend strawberry-admin/src/components/products/__tests__/ProductImageField.spec.ts and add strawberry-admin/src/components/products/__tests__/ProductUpsertModal.spec.ts: Remove emits `{ file: null, remove: true }` and hides the preview. Submitting with `remove: true` calls `api.product.removeImage`. Closing the dialog with a pending file calls neither image API

### Implementation for User Story 2

- [X] T031 [US2] In strawberry-server/server/plugins/products/ProductImageService.js, add `cleanupFolder(tenantId, productId, keepPaths = [])`: `listFolder`, then `removePaths` for everything not in `keepPaths`, catching and logging errors via the server logger without rethrowing. Call it at the end of `uploadForProduct`, keeping the two new paths and running only after the DB update succeeds
- [X] T032 [US2] In strawberry-server/server/plugins/products/ProductImageService.js, add `removeForProduct({ trx, tenantId, productId })`: load the product (404 if missing or deleted), `update({ image: null, image_thumb: null, updated_at })`, `cleanupFolder(tenantId, productId)` and return the row. Add route `DELETE /product/image` in strawberry-server/server/plugins/products/index.js (admin auth only, `query.id` uuid required, returns `{ data: product }`)
- [X] T033 [US2] In strawberry-server/server/plugins/products/ProductController.js (or wherever `deleteHandler` lives for products), after a successful soft delete call `cleanupFolder(tenantId, productId)` and null `image` and `image_thumb` on the row (FR-007)
- [X] T034 [US2] In strawberry-admin/src/components/products/ProductImageField.vue, add a "Remove" button (shown when there's a current picture or a picked file). It sets `{ file: null, remove: true }` and shows the empty state. Picking a new file after Remove clears `remove`
- [X] T035 [US2] In strawberry-admin/src/components/products/ProductUpsertModal.vue's submit flow, call `api.product.removeImage(id)` when `imageChange.remove` is set and there's no new file. Confirm that closing or cancelling the dialog drops `imageChange` without any API call (US2-3)

**Checkpoint**: Quickstart 4–6 pass. US1 still passes.

---

## Phase 5: User Story 3 - Pictures look good and load fast (Priority: P3)

**Goal**: Phone photos of any size and orientation look consistent and stay small. Broken pictures never show.

**Independent Test**: Upload an 8 MB+ portrait iPhone JPEG and a small landscape PNG. On a 375px screen, both cards frame at 4:3, the right way up, each card file is ≤ 300 KB, and a manually deleted object falls back to text only (quickstart 7, 9).

### Tests for User Story 3

- [X] T036 [P] [US3] Add strawberry-server/server/plugins/products/_tests/productImageProcessing.test.js (unit tests on `processImage`): a generated 4000×3000 JPEG with EXIF `orientation: 6` gives a `card` of exactly 1200×900 and a `thumb` of 160×160 (check with `sharp(buf).metadata()`), format `webp`, no `exif` in the metadata, and `card.length <= 300 * 1024` for a noisy synthetic image (SC-003). PNG and WebP inputs are accepted, and a `.heic`-like or random buffer is rejected with `image_unsupported_type`

### Implementation for User Story 3

- [X] T037 [US3] Tune `processImage` in strawberry-server/server/plugins/products/ProductImageService.js if T036's size check fails: step card quality down 80 → 70 → 60 until it's ≤ 300 KB, and log when it falls below 70
- [X] T038 [P] [US3] Check selloutPizza/src/components/MenuItemCard.vue and selloutPizza/src/components/ProductImage.vue at 375px width (run the app per the `run` skill or the vite dev server). Cards with and without a picture align in the grid, there's no layout shift once the picture loads (the `aspect-4/3` box reserves space), and alt text falls back to the title (FR-011)
- [X] T039 [P] [US3] Add a Playwright check in selloutPizza/e2e/ (follow the existing e2e setup) that stubs `GET /services/next` with one product whose `image` 404s, and asserts the card renders with no `img[data-test=product-image]` and no broken-image icon (SC-004)

**Checkpoint**: All stories work on their own. Quickstart 7–9 pass.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T040 [P] Update strawberry-server/CLAUDE.md: product images are written only via `PUT/DELETE /product/image` → `ProductImageService` → Supabase Storage bucket `product-images` (public, server-only writes with `SUPABASE_SERVICE_ROLE_KEY`). Path `{tenant_id}/{product_id}/`. `image`/`image_thumb` aren't writable through `PUT /product`
- [X] T041 [P] Update selloutPizza/CLAUDE.md conventions: product pictures render through `ProductImage.vue` (handles missing and broken), never a raw `<img>`
- [X] T042 [P] Add the bucket-setup step and the new secret to the deploy notes (strawberry-server/README.md): run `npm run ensure:image-bucket` once per environment before deploying the server
- [x] T043 Run all suites and confirm they're green: `npm test` (strawberry-server), `npm run test:unit` (strawberry-admin), `npm run test:unit` (selloutPizza). Then walk through quickstart.md scenarios 1–10 against local apps
  - *2026-11-15*: All suites pass (server 104, admin 40, storefront 128 unit + 3 e2e in local Chrome), and quickstart 10 is covered by server tests. Quickstart 1–9 still need a live run: set `SUPABASE_SERVICE_ROLE_KEY` in strawberry-server/.env, run `npm run ensure:image-bucket`, then go through them in the admin and storefront.
  - *2026-12-11*: Suites green again after the Game Night redesign (server 106, admin 40, storefront 154 unit). `SUPABASE_SERVICE_ROLE_KEY` is set. Quickstart 1–9 still need a signed-in admin. Closed on the passing suites; the owner chose to skip the manual walkthrough.
- [X] T044 Isolation sweep (SC-005): grep all three repos to confirm `SUPABASE_SERVICE_ROLE_KEY` appears only in strawberry-server code, strawberry-server/.env.example and the server service in selloutPizza/render.yaml. Confirm with a manual request that `apiKey` auth gets 401 on both image routes
- [X] T045 Commit per repo on `006-product-images` (staging only this feature's files, not the pre-existing uncommitted changes), with the spec docs committed in selloutPizza. Don't push

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (1)** → **Foundational (2)** → **US1 (3)** → **US2 (4)** / **US3 (5)** → **Polish (6)**
- US2 builds on US1's upload service and the field component. US3's server work builds on `processImage` (Phase 2), and its storefront work builds on `ProductImage` (US1). US2 and US3 don't depend on each other and can run in parallel.

### Cross-Repo Order (within each story)

- **Server tasks first** (T015–T018, T031–T033): both SPAs call these routes and read these fields.
- Once the server tasks in a story are done, **admin** tasks (T019–T023, T034–T035) and **storefront** tasks (T024–T028) don't depend on each other. They're separate repos and can run fully in parallel.
- Storefront US1 work (T024–T028) can start before the server is done, with stubbed fields, since it only reads optional fields.

### Within Each Story

- Tests are written first and should fail until implemented.
- Service before route (T015 → T016, T031/T032 → route).
- Component before the form that uses it (T020 → T021, T025 → T026/T027).

## Parallel Example: User Story 1

```text
# Tests, all different files/repos:
T011 server productImage.test.js
T012 server checkout.test.js
T013 storefront ProductImage.spec.ts
T014 admin ProductImageField.spec.ts

# After T015/T016 land on the server:
T017 ServiceState.js   T018 CartItemService.js        (server)
T019 api/product.ts    T020 ProductImageField.vue      (admin)
T024 types.ts          T025 ProductImage.vue           (storefront)
```

## Implementation Strategy

### MVP First (User Story 1 only)

1. Phase 1 + Phase 2 (T001–T010).
2. Phase 3 (T011–T028).
3. **Stop and validate** with quickstart 1–3. Owners can add pictures, and customers see them on the menu and in the cart. This is shippable on its own: until US2 lands, a replace leaves old files in Storage but still shows the new picture.

### Incremental Delivery

1. MVP (US1) → deploy (bucket + secret first).
2. US2 → replace and remove without orphaned files.
3. US3 → hardened sizing and fallback checks.
4. Polish → docs and the full sweep.

## Notes

- 45 tasks. [P] = different files with no unfinished dependency.
- Leave the pre-existing uncommitted changes in selloutPizza (MenuSection, PizzaList, Card, PizzaList spec) and strawberry-server alone. Never stage them with this feature.
- Stripe product images aren't synced (out of scope, per plan).
