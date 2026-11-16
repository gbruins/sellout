# Research: Product Images

## 1. Where pictures are stored

- **Decision**: Supabase Storage, in one public bucket `product-images`. Objects go under `{tenant_id}/{product_id}/{random}-{variant}.webp`.
- **Rationale**: The platform already runs on one Supabase project for Postgres, Auth and Realtime, so there's no new vendor or bill. A public bucket serves through Supabase's CDN with no signed URLs, which fits FR-010 (anyone who can see the product can see its picture). The tenant id at the front of the path keeps tenants apart, and only the server can write (see #2).
- **Alternatives considered**: S3 or Cloudflare R2 (a second vendor and set of credentials for no gain at this scale). Postgres `bytea` (bloats the DB, and every view goes through the API). A private bucket with signed URLs (expiring links break cached menus, and the pictures aren't secret).

## 2. Who uploads: the server, not the browser

- **Decision**: The admin sends the file to a new strawberry-server route. The server checks it, resizes it, and writes it to Storage with the service-role key. The browser never writes to Storage directly.
- **Rationale**: Constitution I (server owns the truth) and II (default-deny). The server already authenticates the owner and resolves `tenant_id` (`serverExtensions` onPreHandler), so tenant isolation comes from code that's already tested. It doesn't need new Storage RLS policies keyed on JWT claims. The server also decides the stored path, so a client can never choose another tenant's folder. Resizing happens once, at upload.
- **Alternatives considered**: Direct browser upload with Storage RLS (needs a new policy layer driven by `tenant_id` JWT claims, doesn't cover kitchen-station-style callers, and still needs a server call to record the URL). Server-issued signed upload URLs (two round trips and still no server-side resizing).
- **New secret**: `SUPABASE_SERVICE_ROLE_KEY` on strawberry-server only. Add it to `render.yaml` (`sync: false`) and `.env.example`. It must never reach either SPA.

## 3. Resizing, orientation and format

- **Decision**: Use `sharp` on the server. Each upload makes two WebP variants, auto-rotated from EXIF with metadata stripped:
  - `card`: 1200×900 (4:3), `fit: cover`, quality 80. Typically 80–200 KB, within SC-003 (≤ 300 KB).
  - `thumb`: 160×160, `fit: cover`, quality 75. About 10 KB, for cart lines (FR-012).
  The original isn't kept.
- **Rationale**: Meets FR-009 and SC-003 whatever the owner uploads. Cropping on the server matches the storefront's existing `aspect-4/3 object-cover` framing. Supabase's built-in image transformations need a paid plan and resize on every request, so they aren't used.
- **Alternatives considered**: Resize in the browser with canvas (inconsistent EXIF handling, and the client becomes trusted). Keep the original plus on-the-fly transforms (plan cost, and slower first loads).
- **HEIC**: Prebuilt `sharp` can't decode HEIC. iOS Safari and Chrome usually convert to JPEG when a file is picked from Photos. A real `.heic` upload is rejected with "use JPEG, PNG or WebP" (spec edge case).

## 4. Upload transport

- **Decision**: `PUT /product/image?id=<product id>`, `multipart/form-data` with one `file` field, using Hapi's `payload: { multipart: { output: 'data' }, maxBytes: 10 * 1024 * 1024 + overhead, parse: true }`. The server checks the content type from the file's magic bytes (sharp's metadata), not the client's MIME label.
- **Rationale**: Hapi handles multipart natively (`@hapi/pez`), so no extra dependency. 10 MB fits easily in memory for an owner-only, rate-limited route.
- **Alternatives considered**: Base64 JSON (+33% size, worse errors). Streaming to Storage (resizing needs the whole image anyway).

## 5. Replace, remove and delete cleanup

- **Decision**: Each upload writes new random filenames, saves the new URLs on the product, and only then deletes every other object under `{tenant_id}/{product_id}/`. Remove and product delete clear the columns and delete that folder. If a Storage delete fails, it's logged and doesn't fail the request.
- **Rationale**: New filenames mean CDN and browser caches never show a stale picture after a replace (US2-1). Writing first and deleting last means a failed upload never leaves a product pointing at nothing (spec edge case). Listing the folder instead of tracking old paths keeps the schema small and also sweeps up leftovers from crashed uploads.
- **Product delete is a soft delete** (`deleted_at`). Its pictures are still deleted at that point (FR-007). Cart lines for deleted products already fall back to their stored snapshot, and the thumbnail then just doesn't show (FR-012 clean layout).

## 6. Where the URLs live

- **Decision**: Reuse `products.image` for the card URL. Add `products.image_thumb` (thumb URL) and `products.image_alt` (optional owner alt text). The image columns are set only by the image routes, never through `POST`/`PUT /product`. `image_alt` is editable through `PUT /product`.
- **Rationale**: The storefront menu already reads `image` (`ServiceState.js` → `MenuItemCard.vue`), so hand-set rows keep working (spec assumption). Storing full public URLs keeps both SPAs free of Storage config.

## 7. Creating a product with a picture

- **Decision**: In the admin, the picked file is held in the form. On submit, it creates the product (`POST /product`) and then uploads the picture against the new id. If the upload fails, the product is still saved and the owner sees "Product saved, but the picture failed to upload. Try again." with the dialog left open.
- **Rationale**: Keeps the upload route single-purpose and keyed by an existing product. US1-4 works from the owner's point of view.

## 8. Storefront fallback and reuse

- **Decision**: Add one storefront component, `ProductImage.vue` (src, alt, variant). It hides itself when there's no src or the image fails to load (`@error`). Both `MenuItemCard` and `CartLine` use it.
- **Rationale**: FR-008's load-failure case isn't handled today (`MenuItemCard` only checks `v-if="product.image"`). Writing the fallback once avoids two copies, in line with the project preference for extracting shared components.
