-- Existing House of JankiBallabh project. Replace the ONE UUID below with the
-- confirmed owner's UUID from Authentication > Users. Run once as project owner.
begin;
set local lock_timeout='5s';
create schema jb;
revoke all on schema jb from public,anon,authenticated;
grant usage on schema jb to service_role;
alter table public.admin_users add column role text not null default 'manager'
 check(role in ('super','manager','viewer'));
alter table public.products add column specs jsonb not null default '{}',
 add column archived boolean not null default false,
 add column revision int not null default 0,
 add constraint jb_archive check(not (archived and published));

alter table public.orders alter column user_id drop not null;
create index jb_orders_created on public.orders(created_at desc);
-- Old customer checkout keeps its own-order insert policy. These rows have
-- no trusted details and cannot trigger confirmation or stock movements.
-- Legacy reads and published listings remain. Only server mutations can
-- maintain inventory, validate files, and record the audit entries.
revoke insert,update,delete on public.products from public,anon,authenticated;
revoke all on public.admin_users from public,anon,authenticated;
grant select(user_id) on public.admin_users to authenticated;
create or replace function public.is_jb_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.admin_users where user_id=auth.uid() and role in ('manager','super'))
$$;
revoke all on function public.is_jb_admin() from public,anon;
grant execute on function public.is_jb_admin() to authenticated;
create policy jb_bucket_guard on storage.objects as restrictive for insert to anon,authenticated
 with check(bucket_id <> 'jb-product-media');
create policy jb_bucket_update_guard on storage.objects as restrictive for update to anon,authenticated
 using(bucket_id <> 'jb-product-media') with check(bucket_id <> 'jb-product-media');
create policy jb_bucket_delete_guard on storage.objects as restrictive for delete to anon,authenticated
 using(bucket_id <> 'jb-product-media');

grant select,insert,update,delete on public.products,public.admin_users to service_role;
grant select,insert,update on public.orders to service_role;
grant select on public.profiles to service_role;
create view jb.people as select id,email,email_confirmed_at,created_at from auth.users;
create view jb.active_sessions as select id,user_id from auth.sessions where not_after is null or not_after>now();
create table jb.sessions(id uuid primary key, actor uuid not null, expires timestamptz not null);
create table jb.limits(key text primary key, hits int not null, expires timestamptz not null);
create table jb.audit(id bigint generated always as identity primary key, actor uuid, action text not null,
 entity text not null, target text not null, changes jsonb not null, created_at timestamptz default now());
create index on jb.audit(created_at desc);
create table jb.collections(id uuid primary key, name text unique not null, description text not null,
 image text not null, position int not null, featured boolean not null, hidden boolean not null, members text[] not null);
create table jb.content(id bigint generated always as identity primary key, body jsonb not null, published boolean not null,
 actor uuid not null, created_at timestamptz default now());
create table jb.media(path text primary key, url text not null unique, label text not null, mime text not null, created_at timestamptz default now());
create view jb.bucket_files as select name, metadata->>'mimetype' mime from storage.objects where bucket_id='jb-product-media' and name ~ '^[a-zA-Z0-9_-]+/[a-f0-9-]+[.](jpg|jpeg|png|webp|avif|mp4|webm)$';
create table jb.promos(code text primary key, kind text not null check(kind in ('percent','fixed')),
 amount int not null check(amount>0), minimum int not null check(minimum>=0),
 product text references public.products(id), starts timestamptz, ends timestamptz,
 cap int check(cap>0), active boolean not null, check(kind<>'percent' or amount<=100),check(starts<ends));
create table jb.details(order_id uuid primary key references public.orders(id), phone text not null default '',
 customer text not null default '', notes text not null default '', courier text not null default '', tracking text not null default '',
 paid numeric(10,2) not null default 0 check(paid>=0), refunded numeric(10,2) not null default 0 check(refunded between 0 and paid),
 coupon text references jb.promos(code), discount numeric(10,2) not null default 0,
 validated boolean not null default false, reviewed boolean not null default false, confirmed_at timestamptz, revision int not null default 0);
create index on jb.details(coupon);
create table jb.inventory(product text references public.products(id), variant text, stock int check(stock>=0), threshold int check(threshold>=0),primary key(product,variant));
create table jb.events(day date not null, product text not null, kind text not null check(kind in ('view','add','checkout')), hits int not null check(hits>0), primary key(day,product,kind));
create table jb.preferences(singleton boolean primary key default true check(singleton), threshold int not null check(threshold>=0));
insert into jb.preferences(threshold) values(5);

alter table jb.media add column removed boolean not null default false;
alter table jb.details add column deductions jsonb not null default '[]';
do $$
declare owner_id uuid := '2554ef29-ec06-4612-b28a-54ec470d357c';
begin
 update public.admin_users a set role='super' from auth.users u
 where a.user_id=owner_id and u.id=owner_id and u.email_confirmed_at is not null;
 if not found then raise exception 'Owner must already be a confirmed member of admin_users'; end if;
 insert into jb.audit(action,entity,target,changes) values('owner provisioned','administrator',owner_id::text,'{"role":"super"}');
end $$;
grant select on all tables in schema jb to service_role;
grant insert on jb.audit,jb.content to service_role;
grant insert,update,delete on jb.sessions,jb.limits,jb.media,jb.inventory to service_role;
grant insert,update on jb.events,jb.details,jb.promos,jb.collections to service_role;
grant update on jb.preferences to service_role;
revoke all on all tables in schema jb from public,anon,authenticated;
do $$ declare n text; begin
 for n in select tablename from pg_tables where schemaname='jb' loop
  execute format('alter table jb.%I enable row level security',n);
  execute format('create policy backend on jb.%I to service_role using(true) with check(true)',n);
 end loop;
end $$;

-- Functions execute only under the server API role. No arbitrary SQL input.
create function jb.staff(input jsonb, opening boolean default false) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
 select jsonb_build_object('id',a.user_id,'role',a.role,'email',u.email) into result
 from public.admin_users a join jb.people u on u.id=a.user_id
 join jb.active_sessions s on s.user_id=a.user_id
 where u.email_confirmed_at is not null and a.user_id=(input->>'actor')::uuid and s.id=(input->>'sid')::uuid
 and (opening or exists(select from jb.sessions j where j.actor=a.user_id and j.id=s.id and j.expires>now())) for share of a;
 if result is null then raise exception 'Access denied.'; end if;
 return result;
end $$;
create function jb.log_event(who uuid, op text, kind text, key text, delta jsonb default '{}')
returns void language sql security invoker set search_path='' as $$
 insert into jb.audit(actor,action,entity,target,changes) values(who,op,kind,key,delta)
$$;

create function public.jb_limit(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 
 
 
 delete from jb.limits where expires<now();
 insert into jb.limits values(x->>'hash',1,now()+interval '10 minutes')
 on conflict(key) do update set hits=jb.limits.hits+1 where jb.limits.hits<(x->>'max')::int;
 return to_jsonb(found);
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_limit(jsonb) from public, anon, authenticated;
grant execute on function public.jb_limit(jsonb) to service_role;

create function public.jb_session(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 
 me:=jb.staff(input,false);
 
 return me;
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_session(jsonb) from public, anon, authenticated;
grant execute on function public.jb_session(jsonb) to service_role;

create function public.jb_login(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,true);
 
 delete from jb.sessions where expires<=now();
 insert into jb.sessions values(sid,who,least((x->>'expires')::timestamptz,now()+interval '1 hour'));
 perform jb.log_event(who,'login','security',who::text);
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_login(jsonb) from public, anon, authenticated;
grant execute on function public.jb_login(jsonb) to service_role;

create function public.jb_failed_login(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 
 
 
 perform jb.log_event(null,'failed login','security','admin');
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_failed_login(jsonb) from public, anon, authenticated;
grant execute on function public.jb_failed_login(jsonb) to service_role;

create function public.jb_logout(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 
 delete from jb.sessions j where actor=who and ((x->>'all')::boolean or j.id=sid);
 perform jb.log_event(who,'logout','security',who::text,x);
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_logout(jsonb) from public, anon, authenticated;
grant execute on function public.jb_logout(jsonb) to service_role;

create function public.jb_security(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 
 if x->>'op'<>'enroll' then delete from jb.sessions where actor=who; end if;
 perform jb.log_event(who,x->>'op','security',who::text);
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_security(jsonb) from public, anon, authenticated;
grant execute on function public.jb_security(jsonb) to service_role;

create function public.jb_failure(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 
 perform jb.log_event(who,'failed operation','security',x->>'op');
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_failure(jsonb) from public, anon, authenticated;
grant execute on function public.jb_failure(jsonb) to service_role;

create function public.jb_event(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 
 
 
 insert into jb.events(day,product,kind,hits)
 select (now() at time zone 'UTC')::date,x->>'product',x->>'kind',1
 where x->>'product'='' or exists(select from public.products where id=x->>'product' and published)
 on conflict(day,product,kind) do update set hits=jb.events.hits+1;
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_event(jsonb) from public, anon, authenticated;
grant execute on function public.jb_event(jsonb) to service_role;
create view jb.order_list as
 select o.id,o.user_id,o.reference,o.created_at,
 case when d.validated then o.items else coalesce((
   select jsonb_agg(jsonb_build_object('id',item->>'id','name',left(item->>'name',300),
     'price',item->'price','quantity',item->'quantity'))
   from jsonb_array_elements(o.items) item
   where jsonb_typeof(item->'name')='string' and jsonb_typeof(item->'price')='number'
     and jsonb_typeof(item->'quantity')='number'
 ),'[]'::jsonb) end as items,o.total,o.status,
 coalesce(nullif(d.customer,''),p.full_name,u.email,'Guest') customer,coalesce(nullif(d.phone,''),p.phone,'') phone,
 coalesce(d.paid,0) paid,coalesce(d.refunded,0) refunded,d.courier,d.tracking,d.notes,d.coupon,
 coalesce(d.discount,0) discount,d.confirmed_at,d.validated,d.reviewed,coalesce(d.revision,0) revision
 from public.orders o left join jb.details d on d.order_id=o.id left join public.profiles p on p.id=o.user_id left join jb.people u on u.id=o.user_id;
grant select on jb.order_list to service_role;

create function public.jb_board(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; result jsonb;
begin
 
 me:=jb.staff(input,false);
 
 result:=jsonb_build_object('me',me,
 'registered',(select count(*) from jb.people u where not exists(select from public.admin_users a where a.user_id=u.id)),
 'events',coalesce((select jsonb_agg(to_jsonb(r)) from (select e.day,coalesce(p.name,nullif(e.product,''),'Store') as name,e.kind,e.hits from jb.events e left join public.products p on p.id=e.product order by e.day desc) r),'[]'::jsonb),
 'reports',coalesce((select jsonb_agg(to_jsonb(r)) from (select created_at,status,total,paid,refunded,case when validated then items else '[]'::jsonb end as items from jb.order_list) r),'[]'::jsonb));
 if me->>'role'='viewer' then
   return result || '{"products":[],"inventory":[],"orders":[],"customers":[],"staff":[],"media":[],"audit":[],"versions":[],"collections":[],"promos":[],"threshold":0}'::jsonb;
 end if;
 insert into jb.media(path,url,label,mime) select name,(x->>'base')||name,name,mime from jb.bucket_files
 where mime in ('image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm') on conflict do nothing;
 return result||jsonb_build_object(
 'products',coalesce((select jsonb_agg(to_jsonb(r)) from (select * from public.products order by position,name) r),'[]'::jsonb),
 'orders',coalesce((select jsonb_agg(to_jsonb(r)) from (select * from jb.order_list order by created_at desc) r),'[]'::jsonb),
 'customers',coalesce((select jsonb_agg(to_jsonb(r)) from (select u.id,u.email,u.created_at,p.full_name,p.phone from jb.people u left join public.profiles p on p.id=u.id where not exists(select from public.admin_users a where a.user_id=u.id) order by u.created_at desc) r),'[]'::jsonb),
 'staff',coalesce((select jsonb_agg(to_jsonb(r)) from (select a.user_id id,u.email,a.role from public.admin_users a join jb.people u on u.id=a.user_id where me->>'role'='super') r),'[]'::jsonb),
 'media',coalesce((select jsonb_agg(to_jsonb(r)) from (select * from jb.media where not removed order by created_at desc) r),'[]'::jsonb),
 'audit',coalesce((select jsonb_agg(to_jsonb(r)) from (select * from jb.audit order by id desc limit 2000) r),'[]'::jsonb),
 'versions',coalesce((select jsonb_agg(to_jsonb(r)) from (select * from jb.content where id in (select id from jb.content order by id desc limit 100) or id=(select max(id) from jb.content where published) order by id desc) r),'[]'::jsonb),
 'collections',coalesce((select jsonb_agg(to_jsonb(r)) from (select * from jb.collections order by position,name) r),'[]'::jsonb),
 'inventory',coalesce((select jsonb_agg(to_jsonb(r)) from (select * from jb.inventory) r),'[]'::jsonb),'threshold',(select threshold from jb.preferences),
 'promos',coalesce((select jsonb_agg(to_jsonb(r)) from (select * from jb.promos order by code) r),'[]'::jsonb));
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_board(jsonb) from public, anon, authenticated;
grant execute on function public.jb_board(jsonb) to service_role;

create function public.jb_site(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 
 
 
 return jsonb_build_object('site',(select body from jb.content where published order by id desc limit 1),
 'collections',coalesce((select jsonb_agg(to_jsonb(r)) from (select c.id,c.name,c.image,c.description,c.featured,c.position,c.hidden,
 array(select p.id from public.products p where p.published and p.id=any(c.members)) members from jb.collections c where not hidden and exists(select from public.products p where p.published and p.id=any(c.members)) order by position,name) r),'[]'::jsonb));
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_site(jsonb) from public, anon, authenticated;
grant execute on function public.jb_site(jsonb) to service_role;

create function public.jb_preview(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 
 me:=jb.staff(input,false);
 if me->>'role'='viewer' then raise exception 'Access denied.'; end if;
 return jsonb_build_object('site',(select body from jb.content  order by id desc limit 1),
 'collections',coalesce((select jsonb_agg(to_jsonb(r)) from (select c.id,c.name,c.image,c.description,c.featured,c.position,c.hidden,
 array(select p.id from public.products p where p.published and p.id=any(c.members)) members from jb.collections c where not hidden and exists(select from public.products p where p.published and p.id=any(c.members)) order by position,name) r),'[]'::jsonb));
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_preview(jsonb) from public, anon, authenticated;
grant execute on function public.jb_preview(jsonb) to service_role;
create function jb.asset_check(link text,video boolean default false) returns void language plpgsql set search_path='' as $$
begin
 if coalesce(link,'')='' or (not video and link ~ '^/products/[a-z0-9-]+/[a-z0-9-]+[.]webp$') then return; end if;
 if not exists(select from jb.media where url=link and not removed and mime like (case when video then 'video/%' else 'image/%' end)) then raise exception 'Select a matching library asset.'; end if;
end $$;

create function public.jb_asset(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'='viewer' then raise exception 'Access denied.'; end if;
 insert into jb.media(path,url,label,mime) values(x->>'path',x->>'url',x->>'label',x->>'mime') on conflict(path) do update set removed=false,label=excluded.label;
 perform jb.log_event(who,'upload','media',x->>'path');
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_asset(jsonb) from public, anon, authenticated;
grant execute on function public.jb_asset(jsonb) to service_role;

create function public.jb_unlink(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; link text:=x->>'url'; result jsonb;
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'<>'super' then raise exception 'Access denied.'; end if;
 if exists(select from public.products where image=link or video=link or link=any(images))
 or exists(select from jb.collections where image=link) or exists(select from jb.content where link in (body->>'hero',body->>'giftImage',body->>'logo')) then raise exception 'Used in a product or saved content.'; end if;
 update jb.media m set removed=true where url=link and not removed returning to_jsonb(m) into result;
 if result is null then raise exception 'Unknown file.'; end if;
 perform jb.log_event(who,'delete','media',result->>'path'); return result;
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_unlink(jsonb) from public, anon, authenticated;
grant execute on function public.jb_unlink(jsonb) to service_role;

create function public.jb_label(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'='viewer' then raise exception 'Access denied.'; end if;
 update jb.media set label=x->>'label' where url=x->>'url';
 perform jb.log_event(who,'rename','media',x->>'url');
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_label(jsonb) from public, anon, authenticated;
grant execute on function public.jb_label(jsonb) to service_role;

create function public.jb_content(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; doc jsonb:=x->'body'; live boolean:=(x->>'publish')::boolean; previous jsonb;k text;version_id bigint;
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'='viewer' then raise exception 'Access denied.'; end if;
 if me->>'role'<>'super' then
 select body into previous from jb.content where published order by id desc limit 1;
 foreach k in array array['store','logo','contact','whatsapp','social','policies','shipping'] loop
 doc:=doc-k;
 if previous ? k then doc:=doc||jsonb_build_object(k,previous->k); end if;
 end loop;
 end if;
 foreach k in array array['destination','secondaryLink','giftLink','editorialLink','eveningLink'] loop
 if doc->>k like '/shop/%' and not exists(select from public.products where published and slug=substr(doc->>k,7)) then raise exception 'Destination must be published.';end if;
 end loop;
 perform jb.asset_check(doc->>'hero');perform jb.asset_check(doc->>'giftImage');perform jb.asset_check(doc->>'logo');
 insert into jb.content(body,published,actor) values(doc,live,who) returning id into version_id;
 perform jb.log_event(who,case when live then 'publish' else 'draft' end,'content',version_id::text);
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_content(jsonb) from public, anon, authenticated;
grant execute on function public.jb_content(jsonb) to service_role;

create function public.jb_category(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'='viewer' then raise exception 'Access denied.'; end if;
 update public.products set category=x->>'to',revision=revision+1,updated_at=now() where category=x->>'from'; perform jb.log_event(who,'rename','category',x->>'from',x);
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_category(jsonb) from public, anon, authenticated;
grant execute on function public.jb_category(jsonb) to service_role;

create function public.jb_collection(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; c jb.collections;
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'='viewer' then raise exception 'Access denied.'; end if;
 c:=jsonb_populate_record(null::jb.collections,x);perform jb.asset_check(c.image);
 if cardinality(c.members)<>(select count(*) from public.products where id=any(c.members)) then raise exception 'Check collection products.';end if;
 insert into jb.collections select c.* on conflict(id) do update set name=c.name,description=c.description,image=c.image,position=c.position,featured=c.featured,hidden=c.hidden,members=c.members;
 perform jb.log_event(who,'save','collection',c.id::text,x-'image');
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_collection(jsonb) from public, anon, authenticated;
grant execute on function public.jb_collection(jsonb) to service_role;

create function public.jb_promo(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; p jb.promos;
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'='viewer' then raise exception 'Access denied.'; end if;
 p:=jsonb_populate_record(null::jb.promos,x);
 insert into jb.promos select p.* on conflict(code) do update set kind=p.kind,amount=p.amount,minimum=p.minimum,product=p.product,starts=p.starts,ends=p.ends,cap=p.cap,active=p.active;
 perform jb.log_event(who,'save','promotion',p.code,x);
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_promo(jsonb) from public, anon, authenticated;
grant execute on function public.jb_promo(jsonb) to service_role;

create function public.jb_threshold(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'<>'super' then raise exception 'Access denied.'; end if;
 update jb.preferences set threshold=x::int;perform jb.log_event(who,'threshold','settings','stock',x);
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_threshold(jsonb) from public, anon, authenticated;
grant execute on function public.jb_threshold(jsonb) to service_role;

create function public.jb_role(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; target_id uuid;old_role text;
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'<>'super' then raise exception 'Access denied.'; end if;
 select u.id,a.role into target_id,old_role from jb.people u left join public.admin_users a on a.user_id=u.id where lower(u.email)=lower(x->>'email') and email_confirmed_at is not null;
 if target_id is null or target_id=who then raise exception 'Select a different verified account.';end if;
 if x->>'role'='remove' then delete from public.admin_users where user_id=target_id;
 else insert into public.admin_users(user_id,role) values(target_id,x->>'role') on conflict(user_id) do update set role=excluded.role;end if;
 delete from jb.sessions where actor=target_id;
 perform jb.log_event(who,'role','administrator',target_id::text,jsonb_build_object('before',old_role,'after',x->>'role'));
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_role(jsonb) from public, anon, authenticated;
grant execute on function public.jb_role(jsonb) to service_role;
create function jb.refresh_pack(pid text) returns void language plpgsql set search_path='' as $$
declare packs jsonb;
begin
 select jsonb_agg(v||jsonb_build_object('empty',coalesce(i.stock=0,false)) order by n) into packs
 from public.products p cross join lateral jsonb_array_elements(p.variants) with ordinality as a(v,n)
 left join jb.inventory i on i.product=p.id and i.variant=v->>'id' where p.id=pid;
 update public.products set variants=packs,revision=revision+1,updated_at=now(),
 price=(select coalesce(min((v->>'price')::numeric) filter(where not (v @> '{"empty":true}' or v @> '{"disabled":true}')),min((v->>'price')::numeric)) from jsonb_array_elements(packs) v)
 where id=pid;
end $$;

create function public.jb_product(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; p public.products;oldrow public.products;pack jsonb;link text;
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'='viewer' then raise exception 'Access denied.'; end if;
 p:=jsonb_populate_record(null::public.products,x);
 select * into oldrow from public.products where id=p.id for update;
 if oldrow.revision is distinct from p.revision then raise exception 'Product changed. Refresh before saving.'; end if;
 if p.published and p.image='' then raise exception 'Cover required.';end if;
 perform jb.asset_check(p.image);perform jb.asset_check(p.video,true);
 foreach link in array p.images loop perform jb.asset_check(link);end loop;
 for pack in select jsonb_array_elements(oldrow.variants) loop
 if not exists(select from jsonb_array_elements(p.variants) v where v->>'id'=pack->>'id') then
 if exists(select from public.orders where status not in ('completed','cancelled') and items @> jsonb_build_array(jsonb_build_object('id',p.id,'variantId',pack->>'id')))
 or exists(select from jb.inventory where product=p.id and variant=pack->>'id' and stock>0) then raise exception 'Resolve stock or open orders before removing this pack.';end if;
 delete from jb.inventory where product=p.id and variant=pack->>'id';
 end if;end loop;
 insert into public.products(id,name,slug,category,notes,description,image,images,video,shade,featured,published,position,availability,specs,variants,price)
 values(p.id,p.name,p.slug,p.category,p.notes,p.description,p.image,p.images,p.video,p.shade,p.featured,p.published,p.position,p.availability,p.specs,p.variants,(p.variants->0->>'price')::numeric)
 on conflict(id) do update set name=p.name,slug=p.slug,category=p.category,notes=p.notes,description=p.description,image=p.image,images=p.images,video=p.video,shade=p.shade,featured=p.featured,published=p.published,position=p.position,availability=p.availability,specs=p.specs,variants=p.variants,archived=false;
 perform jb.refresh_pack(p.id);
 perform jb.log_event(who,case when oldrow.id is null then 'create' else 'edit' end,'product',p.id,jsonb_build_object('previous',oldrow.variants,'variants',p.variants,'wasPublished',oldrow.published,'published',p.published));
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_product(jsonb) from public, anon, authenticated;
grant execute on function public.jb_product(jsonb) to service_role;

create function public.jb_bulk(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; mode text:=x->>'mode';pid text;p public.products;
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'='viewer' then raise exception 'Access denied.'; end if;
 for pid in select jsonb_array_elements_text(x->'ids') loop
 select * into p from public.products where id=pid for update;
 if p.id is null or (mode='publish' and p.image='') then raise exception 'Missing product or cover.';end if;
 if mode='delete' then
 if me->>'role'<>'super' or not p.archived or exists(select from public.orders where items @> jsonb_build_array(jsonb_build_object('id',pid)))
 or exists(select from jb.collections where pid=any(members)) or exists(select from jb.inventory where product=pid and stock>0)
 then raise exception 'Requires owner, archive and no dependencies.';end if;
 delete from jb.inventory where product=pid;delete from public.products where id=pid;
 else update public.products set published=mode='publish',archived=mode='archive',revision=revision+1,updated_at=now() where id=pid;
 end if;
 perform jb.log_event(who,mode,'product',pid,jsonb_build_object('wasPublished',p.published,'wasArchived',p.archived));end loop;
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_bulk(jsonb) from public, anon, authenticated;
grant execute on function public.jb_bulk(jsonb) to service_role;

create function public.jb_stock(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; i jb.inventory;prev int;
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'='viewer' then raise exception 'Access denied.'; end if;
 i:=jsonb_populate_record(null::jb.inventory,x);
 if not exists(select from public.products where id=i.product and variants @> jsonb_build_array(jsonb_build_object('id',i.variant))) then raise exception 'Unknown pack.'; end if;
 select stock into prev from jb.inventory where product=i.product and variant=i.variant for update;
 if prev is distinct from (x->>'previous')::int then raise exception 'Stock changed. Refresh first.';end if;
 if i.stock is null and exists(select from jb.details d join public.orders o on d.order_id=o.id where o.status not in ('completed','cancelled') and d.deductions @> jsonb_build_array(jsonb_build_object('id',i.product,'variantId',i.variant))) then raise exception 'Close tracked orders first.';end if;
 insert into jb.inventory select i.* on conflict(product,variant) do update set stock=i.stock,threshold=i.threshold;
 perform jb.refresh_pack(i.product);perform jb.log_event(who,'adjust','inventory',i.product,x);
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_stock(jsonb) from public, anon, authenticated;
grant execute on function public.jb_stock(jsonb) to service_role;
create function jb.basket(x jsonb,who uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
declare p public.products;v jsonb;line jsonb;qty int;items_snapshot jsonb:='[]';subtotal numeric:=0;eligible numeric:=0;
 code_in text:=nullif(x->>'coupon','');offer jb.promos;discount_sum numeric:=0;due numeric;result jsonb;oid uuid;ref text;contact text;
begin
 if code_in is not null then
 select * into offer from jb.promos where code=code_in and active and (starts is null or starts<=now()) and (ends is null or ends>now());
 if not found or offer.cap<=(select count(*) from jb.details where coupon=code_in and confirmed_at is not null) then raise exception 'Code unavailable.'; end if;
 end if;
 if jsonb_array_length(x->'lines') not between 1 and 80 then raise exception 'Invalid basket.';end if;
 for line in select jsonb_array_elements(x->'lines') loop
 qty:=(line->>'quantity')::int;
 select * into p from public.products where id=line->>'id' and published and not archived and availability<>'sold_out' for share;
 select value into v from jsonb_array_elements(p.variants) where value->>'id'=line->>'variantId';
 if v is null or v @> '{"disabled":true}' or qty not between 1 and 20
 or exists(select from jb.inventory where product=p.id and variant=v->>'id' and stock<qty)
 or items_snapshot @> jsonb_build_array(jsonb_build_object('id',p.id,'variantId',v->>'id')) then raise exception 'Pack unavailable, duplicated or insufficient stock.';end if;
 subtotal:=subtotal+qty*(v->>'price')::numeric;
 if offer.product is null or offer.product=p.id then eligible:=eligible+qty*(v->>'price')::numeric;end if;
 items_snapshot:=items_snapshot||jsonb_build_array(line||jsonb_build_object('name',p.name||' — '||(v->>'label'),'price',v->'price'));
 end loop;
 if code_in is not null then
 if subtotal<offer.minimum or eligible<=0 then raise exception 'Coupon requirements not met.';end if;
 discount_sum:=least(eligible,case when offer.kind='percent' then round(eligible*offer.amount/100,2) else offer.amount end);
 end if;
 due:=subtotal-discount_sum;
 result:=jsonb_build_object('items',items_snapshot,'total',due,'discount',discount_sum,'coupon',code_in);
 if who is null then
 if (x->>'preview')::boolean then return result;end if;
 if due is distinct from (x->>'expected')::numeric then raise exception 'Total changed. Review your bag.';end if;
 select body->>'whatsapp' into contact from jb.content where published order by id desc limit 1;
 contact:=coalesce(nullif(contact,''),x->>'defaultNumber');
 if coalesce(contact,'')!~'^[0-9]{8,15}$' then raise exception 'WhatsApp unavailable.';end if;
 end if;
 ref:='JB-'||upper(left(gen_random_uuid()::text,13));
 insert into public.orders(user_id,reference,items,total) values((x->>'customerId')::uuid,ref,items_snapshot,due) returning id into oid;
 insert into jb.details(order_id,phone,customer,coupon,discount,validated) values(oid,coalesce(x->>'phone',''),coalesce(x->>'customer',''),code_in,discount_sum,true);
 if who is not null then perform jb.log_event(who,'manual enquiry','order',ref,jsonb_build_object('total',due));end if;
 return result||jsonb_build_object('reference',ref,'number',contact);
end $$;

create function public.jb_manual(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'='viewer' then raise exception 'Access denied.'; end if;
 return jb.basket(x,who);
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_manual(jsonb) from public, anon, authenticated;
grant execute on function public.jb_manual(jsonb) to service_role;

create function public.jb_checkout(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; 
begin
 perform pg_advisory_xact_lock(78239416);
 
 
 return jb.basket(x,null);
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_checkout(jsonb) from public, anon, authenticated;
grant execute on function public.jb_checkout(jsonb) to service_role;

create function public.jb_order(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare x jsonb:=input->'payload'; who uuid:=(input->>'actor')::uuid; sid uuid:=(input->>'sid')::uuid; me jsonb; o public.orders;d jb.details;stage text:=x->>'status';receipts numeric:=(x->>'paid')::numeric;refunds numeric:=(x->>'refunded')::numeric;confirming boolean;line jsonb;pid text;vid text;prev int;remaining int;
begin
 perform pg_advisory_xact_lock(78239416);
 me:=jb.staff(input,false);
 if me->>'role'='viewer' then raise exception 'Access denied.'; end if;
 select * into o from public.orders where id=(x->>'id')::uuid for update;
 if not found then raise exception 'Order missing.';end if;
 insert into jb.details(order_id) values(o.id) on conflict do nothing;
 select * into d from jb.details where order_id=o.id for update;
 if d.revision<>(x->>'revision')::int then raise exception 'Order changed. Refresh first.';end if;
 if stage<>o.status and not (case o.status when 'awaiting_whatsapp' then stage in ('confirmed','cancelled') when 'confirmed' then stage in ('packed','cancelled') when 'packed' then stage in ('shipped','cancelled') when 'shipped' then stage in ('completed','cancelled') else false end) then raise exception 'Invalid transition.';end if;
 if receipts<d.paid or receipts>o.total or refunds<d.refunded or refunds>receipts then raise exception 'Check cumulative payments and refunds.';end if;
 confirming:=stage='confirmed' and o.status='awaiting_whatsapp';
 if confirming and not d.validated then raise exception 'Recreate legacy enquiry with verified packs.';end if;
 if confirming and exists(select from jb.promos where code=d.coupon and cap<=(select count(*) from jb.details where coupon=d.coupon and confirmed_at is not null)) then raise exception 'Coupon limit reached.';end if;
 if confirming or (stage='cancelled' and o.status<>stage) then
 for line in select jsonb_array_elements(case when confirming then o.items else d.deductions end) loop
 pid:=line->>'id';vid:=line->>'variantId';
 if confirming and not exists(select from public.products p cross join lateral jsonb_array_elements(p.variants) v where p.id=pid and p.published and p.availability<>'sold_out' and v->>'id'=vid and not v @> '{"disabled":true}') then raise exception 'Unavailable pack.';end if;
 select stock into prev from jb.inventory where product=pid and variant=vid for update;
 if prev is not null then
 remaining:=prev+(case when confirming then -1 else 1 end)*(line->>'quantity')::int;
 if remaining<0 then raise exception 'Insufficient stock.';end if;
 update jb.inventory set stock=remaining where product=pid and variant=vid;
 if confirming then d.deductions:=d.deductions||jsonb_build_array(line);end if;
 perform jb.refresh_pack(pid);
 perform jb.log_event(who,case when confirming then 'deduct' else 'return' end,'inventory',pid,jsonb_build_object('variant',vid,'reference',o.reference,'previous',prev,'stock',remaining));
 end if; end loop;end if;
 update public.orders set status=stage where id=o.id;
 update jb.details set reviewed=(x->>'reviewed')::boolean,paid=receipts,refunded=refunds,courier=x->>'courier',tracking=x->>'tracking',notes=x->>'notes',phone=x->>'phone',customer=x->>'customer',deductions=d.deductions,confirmed_at=case when confirming then now() else confirmed_at end,revision=revision+1 where order_id=o.id;
 perform jb.log_event(who,'update','order',o.reference,jsonb_build_object('from',o.status,'to',stage,'previousPaid',d.paid,'paid',receipts,'refunded',refunds));
 return '{}'::jsonb;
end $$;
revoke all on function public.jb_order(jsonb) from public, anon, authenticated;
grant execute on function public.jb_order(jsonb) to service_role;

revoke all on all functions in schema jb from public,anon,authenticated;
grant execute on all functions in schema jb to service_role;
notify pgrst,'reload schema';
commit;
