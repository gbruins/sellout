# Feature Specification: Product Images

**Feature Branch**: `006-product-images`

**Created**: 2026-11-15

**Status**: Draft

**Input**: User description: "I want to be able to add a picture to a product." Spans all three repos: server (storing images and linking them to products), admin (upload, replace and remove on the product form), storefront (showing images to customers, with a fallback when a product has none).

## Clarifications

### Session 2026-11-15

- Q: Where should pictures appear besides menu cards? → A: Also as thumbnails in the cart. Not on the order-complete page.

## Current State

Products already have an optional image reference. The storefront menu already shows it on the product card when present, and uses a text-only card when it is not. There is no way to set it except editing the database by hand: no upload, no image storage, and nothing in the admin. This feature adds the missing path from "owner has a photo" to "customers see it".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add a picture to a product (Priority: P1)

The owner opens a product in the admin, chooses a photo from their computer or phone, sees a preview, and saves. Customers browsing the storefront menu then see that photo on the product.

**Why this priority**: This is the whole point of the feature. On its own, it delivers the value the owner asked for.

**Independent Test**: In the admin, upload a JPEG to a published product on the current service's menu. Then load the storefront home page and confirm the photo appears on that product's card.

**Acceptance Scenarios**:

1. **Given** a product with no picture, **When** the owner picks an image file on the product form, **Then** they see a preview before saving.
2. **Given** the owner has picked an image, **When** they save the product, **Then** the picture is stored and the product shows it in the admin product list.
3. **Given** a published product with a picture on the current service's menu, **When** a customer loads the storefront menu, **Then** the picture appears on that product's card.
4. **Given** the owner is creating a brand-new product, **When** they add a picture before the first save, **Then** the product is created with that picture.

---

### User Story 2 - Replace or remove a picture (Priority: P2)

The owner swaps a product's picture for a better one, or removes it entirely.

**Why this priority**: Photos get reshot and recipes change. It's needed soon after the first upload, but the owner can manage without it at first.

**Independent Test**: Replace a product's picture and confirm the storefront shows the new one. Then remove it and confirm the storefront shows the text-only card.

**Acceptance Scenarios**:

1. **Given** a product with a picture, **When** the owner uploads a different one and saves, **Then** customers see the new picture and the old one is no longer served.
2. **Given** a product with a picture, **When** the owner removes it and saves, **Then** the storefront shows the product without a picture and without a broken-image icon or empty gap.
3. **Given** the owner has picked a new picture but not saved, **When** they cancel or leave the form, **Then** the product keeps its previous picture.

---

### User Story 3 - Pictures look good and load fast for customers (Priority: P3)

However large or oddly shaped the owner's photo is, customers on phones see a consistently framed picture that loads quickly and doesn't slow down the menu.

**Why this priority**: Owners will upload straight from phone cameras (large files, mixed orientations). Without this, the menu works but looks uneven and loads slowly on mobile data.

**Independent Test**: Upload a 10 MB portrait phone photo and a small landscape photo. On a phone-sized screen, confirm both cards are framed the same way and the menu stays responsive.

**Acceptance Scenarios**:

1. **Given** pictures of different shapes, **When** shown on the menu, **Then** every card frames its picture at the same aspect ratio, cropped to fill.
2. **Given** a large original photo, **When** a customer loads the menu, **Then** they receive an image sized for display, not the full-resolution original.
3. **Given** a photo taken in portrait on a phone, **When** shown, **Then** it appears the right way up.

---

### Edge Cases

- The owner picks a file that isn't an image (PDF, HEIC the system can't read, a renamed file): it's rejected with a clear message before upload, and the product is unchanged.
- The owner picks an image over the size limit: they're told the limit, and nothing is uploaded.
- The upload fails partway (connection drops): the owner sees an error and can retry, and the product keeps its previous picture.
- A product's picture can't be loaded on the storefront (deleted or unreachable): the card falls back to the text-only layout, not a broken-image icon.
- A product is deleted: its stored picture is cleaned up too, not left orphaned.
- Two tenants upload files with the same name: they never overwrite or see each other's pictures.
- Products that already have an image reference set by hand keep working unchanged.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Owners MUST be able to attach one picture to a product from the admin product form, both when creating and when editing a product.
- **FR-002**: The admin MUST show a preview of the chosen picture before it is saved, and the current picture when editing.
- **FR-003**: Owners MUST be able to replace a product's picture and to remove it.
- **FR-004**: The system MUST accept JPEG, PNG and WebP images up to 10 MB, and MUST reject other file types and larger files with a message saying why.
- **FR-005**: The system MUST store pictures so that one tenant can never overwrite, delete or list another tenant's pictures.
- **FR-006**: Only signed-in admin users MUST be able to upload, replace or remove pictures. The storefront's store key MUST NOT be able to change pictures.
- **FR-007**: When a picture is replaced or removed, or its product is deleted, the system MUST stop serving the old picture and clean up the stored file.
- **FR-008**: The storefront MUST show a product's picture on its menu card, framed at a consistent aspect ratio, and MUST show the text-only card when there is no picture or it fails to load.
- **FR-009**: Customers MUST receive pictures sized for display (no wider than needed for the largest card), with correct orientation, rather than the original upload.
- **FR-010**: Pictures MUST be publicly viewable by anyone who can see the product on the storefront, without the customer signing in.
- **FR-011**: Pictures MUST have meaningful alternative text for screen readers, derived from the product name unless the owner provides their own.
- **FR-012**: Pictures MUST appear on storefront menu cards and as small thumbnails next to each line in the cart. Cart lines without a picture MUST keep a clean layout, with no empty placeholder box. The order-complete page is unchanged.

### Key Entities

- **Product**: An existing item on a menu. Gains at most one picture, and optionally alt text for it.
- **Cart Line**: An existing item in a customer's cart. Shows its product's picture as a thumbnail when one exists.
- **Product Picture**: An image owned by one tenant and attached to one product. It has a publicly viewable display version and is removed when its product drops it or is deleted.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An owner can add a picture to an existing product in under 1 minute, without developer help.
- **SC-002**: On a mid-range phone over a typical mobile connection, the storefront menu with 12 pictured products shows its first screen of pictures within 2 seconds.
- **SC-003**: No picture the storefront delivers to a customer is larger than 300 KB.
- **SC-004**: 100% of products without a picture, or whose picture fails to load, show a clean text-only card with no broken-image icon.
- **SC-005**: In testing, no tenant can read, replace or delete another tenant's pictures through any admin or storefront action.

## Assumptions

- **One picture per product** for v1. A gallery of several photos per product is out of scope.
- Owners upload pictures in the existing admin product form. There is no separate media library, and pictures aren't shared between products.
- Cropping and editing in the admin are out of scope. The storefront crops to fill its frame, centered.
- The existing optional image reference on products is reused. Products that already have one keep working, and no migration of existing images is required.
- Pictures are stored with the platform's existing hosting provider. Choosing the storage mechanism is a planning decision.
- Per Constitution VII, this spec covers all three repos. The plan will list changes per repo (server, admin, storefront).
