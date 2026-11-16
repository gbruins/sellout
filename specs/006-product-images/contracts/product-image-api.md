# Contract: Product image routes (strawberry-server)

Both routes use the default admin auth (`adminBearer`), with **no** `apiKey` strategy, so the storefront key gets 401 (FR-006). They run inside the per-request tenant transaction, so a product id from another tenant isn't found (404), never written. Rate limited like other admin writes.

## `PUT /product/image?id=<uuid>`

Upload or replace a product's picture.

**Request**: `multipart/form-data`
| Field | Required | Notes |
|---|---|---|
| `file` | yes | JPEG, PNG or WebP, ≤ 10 MB. The type is detected from the file contents, not the filename or MIME label. |

**Success `200`**: `{ data: Product }`. The full product row, with new `image` and `image_thumb` URLs.

**Errors** (`Boom`, with `data.code` for the admin to translate):
| Status | `code` | When |
|---|---|---|
| 400 | `image_missing` | No `file` part |
| 413 | `image_too_large` | Over 10 MB (Hapi `maxBytes`) |
| 415 | `image_unsupported_type` | Not decodable as JPEG/PNG/WebP (includes HEIC, PDF, renamed files) |
| 404 | — | No such product for this tenant, or soft-deleted |
| 502 | `image_storage_failed` | Storage write failed. The product is unchanged. |

**Behavior**
1. Load the product (tenant-scoped). 404 if it's missing.
2. Decode with sharp. Reject anything else with 415.
3. Make the `card` (1200×900 cover, WebP q80) and `thumb` (160×160 cover, WebP q75) variants, auto-rotated, with metadata stripped.
4. Upload both under `{tenant_id}/{product_id}/{nanoid}-{variant}.webp`.
5. Update `products.image` and `image_thumb` and commit.
6. Delete the other objects under `{tenant_id}/{product_id}/` (best effort, logged on failure).

## `DELETE /product/image?id=<uuid>`

Remove a product's picture.

**Success `200`**: `{ data: Product }`, with `image` and `image_thumb` set to null. Idempotent: removing a picture that isn't there returns 200.

**Behavior**: Null both columns, commit, then delete the folder (best effort).

## Changes to existing routes

| Route | Change |
|---|---|
| `POST /product`, `PUT /product` | Accept `image_alt` (`string ≤ 255`, `null`, or `''` → null). Still reject `image` and `image_thumb`. |
| `DELETE /product` | After the soft delete, delete the product's Storage folder (best effort). |
| `GET /services/next` | `menu.products[]` also returns `image_alt`. |
| Cart responses (`POST/GET /cart…`, item add/update) | `cart_items[].product` also returns `image_thumb` and `image_alt` for current published products. |

# Contract: UI components

## strawberry-admin: `ProductImageField.vue`

Used inside `ProductUpsertModal.vue`.

- Props: `modelValue: { file: File | null, remove: boolean }`, `currentUrl: string | null`.
- Shows the current picture, or a preview of the picked file (object URL, revoked when it changes or the field unmounts), plus "Choose picture", "Replace" and "Remove" buttons.
- Checks type (JPEG, PNG or WebP) and size (≤ 10 MB) on the client before submit, as a first line of defense. The server still decides.
- Nothing is uploaded until the form is saved (US2-3 cancel keeps the old picture).

## selloutPizza: `ProductImage.vue`

- Props: `src: string | null | undefined`, `alt: string`, `variant: 'card' | 'thumb'`.
- `card`: `aspect-4/3 w-full object-cover`, `loading="lazy"`. `thumb`: `size-14 rounded object-cover`.
- Renders nothing when `src` is empty **or** the image fires `error` (FR-008, SC-004). The parent's layout must not depend on it being present.
