-- 1. Sign up via /account and VERIFY the email first.
-- 2. Replace the placeholder email below with the actual client's admin email.
-- 3. Run this in Supabase SQL Editor using the project OWNER dashboard account.
--    This grants admin rights only to that EXISTING auth user.
insert into public.admin_users (user_id)
select id from auth.users where lower(email) = lower('REPLACE_WITH_ADMIN_EMAIL@example.com')
on conflict (user_id) do nothing;

-- Check that exactly one expected row is returned (if none, the account/email does not exist):
select u.email, a.user_id from public.admin_users a
join auth.users u on u.id = a.user_id;
