# House of JankiBallabh

**Current installation and administration** — follow [STORE_SETUP.md](STORE_SETUP.md) for the new store studio. It supersedes the original setup and test notes below. Running the old grants or bootstrap files after the new migration can reopen direct writes.

## Historical notes for the original storefront

This is a working source-code update for the existing Next.js starter. The product catalog is **no longer defined in `lib/catalog.ts`**. It is fetched from the Supabase `products` table. Admins manage it at `/admin`; customers see published listings at `/shop`.

## What is included
- Existing home, shop, product detail pages, account, cart and WhatsApp enquiries.
- Private `/admin` page with add/edit/delete, draft/publish, featured, availability, category, text descriptions, pack variants, pricing, cover images, gallery images, video upload.
- Secure Supabase policies for authorized admin users; ordinary customers can't write products or upload media.
- SQL seed for **only the eight products** in `JBPDF2.pdf` pages 2–11. Pages 3 and 5 are additional photos; they're not extra listings.
- Temporary brochure-derived images at `public/products/<slug>/cover.webp`. Replace them through the admin panel with original high-quality client images.

## Installation in an existing project
1. **Back up** your current Next.js folder.
2. Copy the `app`, `components`, `lib`, and `public` folders from this archive into the project, merging/replacing matching files. **Never replace your current `.env.local`.** If you have custom homepage animations or CSS, back them up; either migrate your animations back into `app/page.tsx` or copy just the new admin-related changes.
3. Ensure `.env.local` includes `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (your publishable key) and `NEXT_PUBLIC_WHATSAPP_NUMBER`. No new secret key is required.
4. Supabase Dashboard → SQL Editor: run `supabase/admin_products.sql` **FIRST**. This creates the products table, admin role lookup and media bucket/policies. It does **not** affect the existing `profiles` and `orders` tables.
5. Run `supabase/SEED_ONLY_8_PDF_PRODUCTS.sql` **SECOND**. It seeds the eight PDF products with the brochure prices. Uses `ON CONFLICT DO NOTHING` so it won't overwrite saved edits if run again.
6. Go to `http://localhost:3000/account`, create/sign into the account your client will use for administration and verify its email. It must exist under Supabase Authentication → Users.
7. Open `supabase/GRANT_ADMIN_AFTER_SIGNUP.sql`, replace `REPLACE_WITH_ADMIN_EMAIL@example.com` with that account's actual email, and run it in Supabase SQL Editor as project owner. **Verify exactly which email was granted.** Never let a user set their own admin status in browser code.
8. In VS Code run `npm install` (if needed), then `npm run dev`. Visit `http://localhost:3000/admin`. Refresh after logging in. Create/edit products and click **Save product**. Only published items show to customers.
9. Check `http://localhost:3000/shop`, product detail pages, pack choice, cart totals, navbar search and WhatsApp checkout.

### When using the smaller *patch* ZIP
Instead of overwriting `app/globals.css`, copy only the contents of `ADMIN_STYLES_APPEND.css` to the **bottom** of your current `app/globals.css`. Product gallery and pack styling from the earlier eight-product patch must still exist; if not, append the `GALLERY_AND_PACK_STYLES.txt` contents too.

## Images and videos
- Existing eight covers are local file paths, such as `/products/golden-petals/cover.webp`, **only because they came from the brochure**.
- **For newly uploaded products you do NOT add pictures to `public`**. Choose an image in `/admin`, which uploads it to the public `jb-product-media` bucket in Supabase Storage; the returned URL is saved to the product row.
- You can upload a cover, multiple gallery images and a video (MP4/WebM). Accepted images: JPG/PNG/WebP/AVIF. Max 20 MB per file; compress videos before uploading.
- Changing an image in admin updates the product record. Old Supabase Storage objects are not automatically deleted. Remove unused objects manually in Storage when appropriate. Deleting a product from the admin panel does not delete its media.

## How product data is organized
- `lib/catalog.ts`: TypeScript types and `formatPrice()` / `getVariant()` helpers. **Not a hardcoded product list.**
- `components/Providers.tsx`: loads public products from Supabase and gives pages `useProducts()`.
- `app/admin/page.tsx`: the private product editor screen.
- `supabase/admin_products.sql`: database + Storage RLS rules.
- `supabase/SEED_ONLY_8_PDF_PRODUCTS.sql`: exactly eight initial PDF products.
- `supabase/GRANT_ADMIN_AFTER_SIGNUP.sql`: manual grant to an existing signed-in admin account.
- `app/shop/page.tsx`, `app/shop/[slug]/page.tsx`, `components/Header.tsx`, `app/page.tsx`, `app/cart/page.tsx`, `lib/whatsapp.ts`: updated to consume the live catalog.

## Safety and limitations
- **Never** copy Supabase `service_role` or secret keys to `.env.local` if prefixed `NEXT_PUBLIC_` or to any browser code. Only use the Supabase project publishable key.
- RLS policies enforce admin-only writes even if a visitor guesses `/admin`. The admin lookup table can only be updated in SQL Editor by the project owner.
- Anyone can view the media URLs in the public Storage bucket once they know them; don't upload confidential files.
- WhatsApp checkout creates a **draft message**. Customers must press Send, and your client must confirm payment, shipping and actual stock manually. Prices in the cart are a convenience and should be confirmed with the seller.
- Product changes appear when visitors reload the website or refocus the tab. This is not a real-time push subscription.
- When a product is deleted/unpublished, items already in old carts may no longer be available; the cart must be reviewed. Order history stores snapshots of product names/prices.
- The brochure says *Peaches & Promises — pack of six, ₹130*. This was deliberately preserved, but confirm it with the client before publishing.

## Quick testing checklist
- SQL editor runs cleanly and `public.products` has exactly eight rows.
- Normal account sees `Access restricted` at `/admin` and cannot write to `products`/Storage.
- Approved client account sees the editor and can save a draft, publish it and upload a photo.
- Homepage, shop, search, cart, pack options and WhatsApp all display the saved product details.
- Change a product's price in admin, reload the shop and verify the price changes.

## Troubleshooting
- **Relation `public.products` does not exist:** run `admin_products.sql` before the seed SQL.
- **Access restricted:** sign into the intended account and run `GRANT_ADMIN_AFTER_SIGNUP.sql` with the exact email; confirm it under Authentication → Users.
- **new row violates row-level security policy:** check admin grant and that you are logged in with that account, not the customer's account.
- **Upload fails:** inspect Storage → `jb-product-media` and Storage policies; keep the allowed image/video format and file size.
- **Old TypeScript errors about `product.variants` or `products` imports:** ensure you've replaced **all** updated components, pages, `lib/catalog.ts`, `lib/whatsapp.ts`, and `Providers.tsx` from the same archive.

Build note: source files passed a TypeScript **syntax/transpile** check. This environment could not finish downloading dependencies for a full `next build`, so run `npx tsc --noEmit` and `npm run build` locally before launch.
