-- Run in the owner SQL editor once, after independently verifying the account UUID and email.
do $$
declare owner_id uuid := 'REPLACE_WITH_VERIFIED_UUID';
owner_email text := 'REPLACE_WITH_CONFIRMED_OWNER_EMAIL';
begin
 lock table public.admin_users in exclusive mode;
 if exists(select from public.admin_users where role='super') then raise exception 'Owner already configured'; end if;
 if not exists(select from auth.users where id=owner_id and lower(email)=lower(owner_email) and email_confirmed_at is not null)
 then raise exception 'Verify the account first'; end if;
 insert into public.admin_users(user_id,role) values(owner_id,'super') on conflict(user_id) do update set role='super';
 insert into jb.audit(actor,action,entity,target,changes) values(null,'owner provisioned','administrator',owner_id::text,'{"role":"super"}');
end $$;
