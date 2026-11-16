# Data Model: Product Images

## `products` (existing table, strawberry-server)

| Column | Type | Change | Notes |
|---|---|---|---|
| `image` | `varchar(255)` nullable | existing | Public URL of the 1200×900 `card` variant. Reused as-is, and hand-set values keep working. Widen to `text` in the same migration (Storage URLs with a tenant uuid, a product uuid and a random name are close to 255). |
| `image_thumb` | `text` nullable | **new** | Public URL of the 160×160 `thumb` variant, used by cart lines. Null for hand-set legacy images. The storefront then shows no thumbnail rather than a 1200px download. |
| `image_alt` | `varchar(255)` nullable | **new** | Optional owner alt text. When null, clients use the product title (FR-011). |

**Write rules**
- `image` and `image_thumb` are written **only** by `PUT /product/image` and `DELETE /product/image` (and cleared on product delete). They're absent from `ProductModel.schema` add/update validation, so `POST`/`PUT /product` reject them.
- `image_alt` is part of the normal `PUT /product` / `POST /product` schema: `Joi.string().max(255).allow(null, '')`, with `''` stored as null.
- Both URL columns are set or cleared together.

**Migration**: `server/db/migrations/2026111512xxxx_product_images.js`. It adds `image_thumb` and `image_alt` and changes `image` to `text`. Products are already tenant-scoped under RLS (`20251106123100_multi_tenant_foundation.js`), so no policy change is needed. Check that the `strawberry_app` grant covers the new columns. The existing table-level grant does.

## Storage objects (Supabase Storage, bucket `product-images`, public read)

```
{tenant_id}/{product_id}/{nanoid}-card.webp
{tenant_id}/{product_id}/{nanoid}-thumb.webp
```

- At most one `{nanoid}` pair per product once an upload finishes. Older pairs are deleted after the new URLs are saved.
- Written and deleted only by strawberry-server using the service-role key. There are no Storage RLS policies for anon or authenticated users, so there's no client write path at all.

## Lifecycle

```
none ──upload──▶ has picture ──upload──▶ has picture (new urls, old files deleted)
  ▲                  │
  └──remove/delete───┘   (columns nulled, folder deleted)
```

## Read shapes affected

| Endpoint | Caller | Product fields added |
|---|---|---|
| `GET /services/next` → `menu.products[]` (`ServiceState.js`) | storefront | `image_alt` (already returns `image`) |
| Cart responses → `cart_items[].product` (`CartItemService.addRelationToCarts`) | storefront | `image_thumb`, `image_alt` (from the current published product, alongside `title`/`base_price`) |
| `GET /products`, `GET /product` | admin, storefront | `image`, `image_thumb`, `image_alt` come with the full row, since `ProductModel.hidden` is empty |
