# Store Studio setup

Use the existing project with the original products, profiles, orders and user_id-only admin_users tables. Back up the database and Storage bucket before changing production.

1. Copy the confirmed owner's UUID from Supabase Authentication → Users. In [001_store.sql](supabase/migrations/001_store.sql) replace REPLACE_WITH_OWNER_UUID with that UUID. Run the whole file once in SQL Editor. The account must already be listed in public.admin_users. All other existing admins become managers. No database login or password change is required.
2. Keep the original public Supabase, WhatsApp and Turnstile settings. Set SUPABASE_SERVICE_ROLE_KEY only on the server. Set JB_SITE_URL to the exact site origin in each environment. Use ignored .env.development.local locally. Never put secrets in the tracked .env.local. Allow your localhost and production hostnames in Turnstile. Keep CAPTCHA enabled in Supabase Auth.
3. Restart Next.js locally and release the updated code with the same project settings on the host. Visit /admin/login. Additional admins can be granted roles through Administrators after signup and email verification.

The migration preserves existing catalogue data, customer access and legacy checkout requests. It retires direct browser writes for products and product media, so coordinate the release with the migration. Old admin tools will lose editing access. Previous enquiries retain their history and require manual recreation before stock confirmation. Do not rerun older setup scripts. The private jb schema must remain outside exposed Data API schemas.

Back up bucket files separately from the database and test recovery in isolation. Run npm test for isolated database and Auth integration tests.
