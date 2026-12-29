-- UNCLE.B | Apply as the project database owner. Safe to re-run.
begin;
create schema if not exists ub_private;
revoke all on schema ub_private from public, anon;
grant usage on schema ub_private to authenticated;

create table if not exists public.site_settings (
  id int primary key default 1 check(id=1),
  loyalty_enabled boolean not null default true,
  registration_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.site_settings(id) values (1) on conflict do nothing;

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  ledger_ref uuid unique not null default gen_random_uuid(),
  client_id char(5) unique not null check(client_id ~ '^[1-9][0-9]{4}$'),
  code_name text not null check(length(trim(code_name)) between 2 and 28
    and code_name !~ '[@[:cntrl:]]|[0-9٠-٩][0-9٠-٩ .()+-]{5,}[0-9٠-٩]'),
  gold_balance integer not null default 0 check(gold_balance>=0),
  lifetime_spent_egp integer not null default 0 check(lifetime_spent_egp>=0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists idx_profiles_created_at on public.profiles(created_at);

create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users on delete set null,
  email text unique not null, display_name text not null check(length(trim(display_name)) between 1 and 48),
  role text not null check(role in ('owner','staff')), is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(), title_en text not null, title_ar text not null,
  description_en text not null default '', description_ar text not null default '',
  gold_cost integer not null check(gold_cost>0), is_active boolean not null default true,
  sort_order integer not null default 0, created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- The public gallery bucket also holds offer art, outside the gallery catalog.
alter table public.offers add column if not exists photo_path text
  check (photo_path ~ ('^offers/' || id::text || '/[0-9a-f-]{36}[.](jpeg|png|webp)$'));
create table if not exists public.gold_transactions (
  id uuid primary key default gen_random_uuid(), request_id uuid unique not null,
  ledger_ref uuid not null, member_id uuid references public.profiles on delete set null,
  client_id char(5), member_code_name_snapshot text,
  type text not null check(type in ('earn','redeem','adjustment')),
  gold_delta integer not null check(gold_delta<>0),
  egp_amount integer not null default 0 check(egp_amount>=0),
  offer_id uuid references public.offers on delete set null, original_offer_id uuid,
  offer_title_snapshot text, offer_title_ar text,
  note text not null default '' check(length(note)<=100 and note !~ '[@[:cntrl:]]|[0-9٠-٩][0-9٠-٩ .()+-]{5,}[0-9٠-٩]'),
  performed_by_id uuid references public.admin_users on delete set null,
  performed_by_name text not null, created_at timestamptz not null default now()
);
create index if not exists idx_gold_tx_member_created on public.gold_transactions(member_id,created_at desc);
create index if not exists idx_gold_tx_created on public.gold_transactions(created_at desc);
create index if not exists idx_gold_tx_client_id on public.gold_transactions(client_id);
create table if not exists public.site_content (
  key text primary key, section text not null check(section in ('arrival','code','services','brotherhood')),
  value_en text not null, value_ar text not null, updated_at timestamptz not null default now()
);
create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(), source_type text not null check(source_type in ('builtin','uploaded')),
  builtin_index integer unique check(builtin_index between 1 and 16), storage_path text,
  public_url text not null, caption_en text not null default '', caption_ar text not null default '',
  sort_order integer not null default 0, is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  check ((source_type='builtin' and builtin_index is not null and storage_path is null)
     or (source_type='uploaded' and builtin_index is null and storage_path is not null and public_url like 'https://%'))
);

-- One-time seeds. Reapplying the schema must not resurrect removed offers.
create table if not exists ub_private.seed_versions (version int primary key);
do $seed$
begin
  insert into ub_private.seed_versions values(1) on conflict do nothing;
  if found then
insert into public.offers (id, title_en, title_ar, description_en, description_ar, gold_cost, sort_order, is_active) values
  ('00000000-0000-4000-8000-000000000000', 'Free Beard Trim & Lineup', 'تهذيب وتحديد الدقن مجاناً', 'A sharp edge and a clean finish.', 'تحديد متقن ولمسة أخيرة نضيفة.', 600, 0, true),
  ('00000000-0000-4000-8000-000000000001', 'Classic Haircut on the House', 'قصّة شعر على حسابنا', 'Your signature cut, finished and styled.', 'قصّتك المفضلة مع التصفيف.', 1200, 1, true),
  ('00000000-0000-4000-8000-000000000002', 'Hot Towel & Facial Ritual', 'فوطة سخنة وعناية بالبشرة', 'A hot towel and deep cleansing treatment.', 'فوطة سخنة وتنظيف عميق للبشرة.', 2000, 2, true),
  ('00000000-0000-4000-8000-000000000003', 'The Full Outlaw Package', 'باقة الخارج عن القانون', 'Hair, beard and a full facial ritual.', 'قصّ الشعر وتهذيب الدقن وعناية كاملة بالبشرة.', 3500, 3, true)
on conflict (id) do nothing;
insert into public.gallery_items (source_type, builtin_index, storage_path, public_url, caption_en, caption_ar, sort_order, is_visible) values
  ('builtin', 2, null, '/gallery/02-1440.webp', 'Mirror and chair', 'المراية والكرسي', 0, true),
  ('builtin', 4, null, '/gallery/04-1440.webp', 'Scissor work', 'تفاصيل القص', 1, true),
  ('builtin', 11, null, '/gallery/11-1440.webp', 'Mist in profile', 'الرذاذ من الجانب', 2, true),
  ('builtin', 1, null, '/gallery/01-1440.webp', 'The barber chairs', 'كراسي الحلاقة', 3, true),
  ('builtin', 13, null, '/gallery/13-1440.webp', 'Clipper detail', 'تفاصيل التحديد', 4, true),
  ('builtin', 5, null, '/gallery/05-1440.webp', 'A quiet rinse', 'غسيل الشعر', 5, true),
  ('builtin', 6, null, '/gallery/06-1440.webp', 'The crew', 'فريق المكان', 6, true),
  ('builtin', 8, null, '/gallery/08-1440.webp', 'Light across the shop', 'ضوء في المكان', 7, true),
  ('builtin', 9, null, '/gallery/09-1440.webp', 'The waiting area', 'ركن الانتظار', 8, true),
  ('builtin', 10, null, '/gallery/10-1440.webp', 'The finishing mist', 'رذاذ خفيف', 9, true),
  ('builtin', 7, null, '/gallery/07-1440.webp', 'In the chair', 'على الكرسي', 10, true),
  ('builtin', 3, null, '/gallery/03-1440.webp', 'The grooming station', 'ركن الحلاقة', 11, true),
  ('builtin', 14, null, '/gallery/14-1440.webp', 'The newspaper', 'الجريدة', 12, true),
  ('builtin', 15, null, '/gallery/15-1440.webp', 'The morning read', 'قراءة الصبح', 13, true),
  ('builtin', 16, null, '/gallery/16-1440.webp', 'A moment to read', 'لحظة للقراءة', 14, true),
  ('builtin', 12, null, '/gallery/12-1440.webp', 'The last spray', 'اللمسة الأخيرة', 15, true)
on conflict (builtin_index) do nothing;
  end if;
end $seed$;

create or replace function ub_private.touch_row() returns trigger language plpgsql set search_path='' as $$
begin
  new.updated_at=now();
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['profiles','offers','admin_users','site_settings','site_content'] loop
    execute format('drop trigger if exists touch_row on public.%I',t);
    execute format('create trigger touch_row before update on public.%I for each row execute function ub_private.touch_row()',t);
  end loop;
end $$;

create or replace function ub_private.guard_profile() returns trigger language plpgsql set search_path='' as $$
begin
  if current_user in ('anon','authenticated') and
    (to_jsonb(new)-'code_name'-'updated_at') is distinct from (to_jsonb(old)-'code_name'-'updated_at')
  then raise exception 'PROTECTED_PROFILE'; end if;
  new.code_name=btrim(new.code_name);
  return new;
end $$;
drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles for each row execute function ub_private.guard_profile();

create or replace function ub_private.erase_identity() returns trigger language plpgsql security definer set search_path='' as $$
begin
  update public.gold_transactions set member_id=null, client_id=null, member_code_name_snapshot=null, note=''
  where member_id=old.id;
  return old;
end $$;
drop trigger if exists erase_identity on public.profiles;
create trigger erase_identity before delete on public.profiles for each row execute function ub_private.erase_identity();

create or replace function ub_private.guard_owner() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if old.role='owner' and old.is_active and old.auth_user_id is not null and
     (tg_op='DELETE' or not new.is_active or new.role<>'owner' or new.auth_user_id is null) then
    perform 1 from public.site_settings where id=1 for update;
    if not exists(select from public.admin_users where id<>old.id and is_active and role='owner' and auth_user_id is not null)
    then raise exception 'LAST_ACTIVE_OWNER'; end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists guard_owner on public.admin_users;
create trigger guard_owner before delete or update on public.admin_users for each row execute function ub_private.guard_owner();

create or replace function ub_private.helper_admin_role() returns text language sql stable security definer set search_path='' as $$
  select role from public.admin_users where auth_user_id=auth.uid() and is_active
$$;

-- Keep internal allocation and the actual balance mutation off the Data API.
create or replace function ub_private.generate_unique_client_id() returns char(5)
language plpgsql security definer set search_path='' as $$
declare candidate char(5); start_at int := floor(random()*90000)::int;
begin
  for i in 0..89999 loop
    candidate := (10000+(start_at+i)%90000)::text;
    if not exists(select from public.profiles where client_id=candidate) then return candidate; end if;
  end loop;
  raise exception 'ID_CAPACITY_REACHED';
end $$;

create or replace function ub_private.create_member_profile(p_code_name text) returns public.profiles
language plpgsql security definer set search_path='' as $$
declare m public.profiles; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'SIGN_IN_REQUIRED'; end if;
  perform 1 from public.site_settings where id=1 and registration_enabled and loyalty_enabled for share;
  if not found then raise exception 'REGISTRATION_DISABLED'; end if;
  loop
    select * into m from public.profiles where id=uid;
    if found then return m; end if;
    insert into public.profiles(id,client_id,code_name)
    values(uid,ub_private.generate_unique_client_id(),trim(p_code_name))
    on conflict do nothing returning * into m;
    if found then return m; end if;
  end loop;
end $$;

create or replace function ub_private.counter(p_client_id text,p_type text,p_amount int,p_offer uuid,p_note text,p_request_id uuid)
returns public.gold_transactions language plpgsql security definer set search_path='' as $$
declare a public.admin_users; m public.profiles; o public.offers; tx public.gold_transactions;
  delta int:=p_amount; paid int:=0; reason text:=trim(coalesce(p_note,''));
begin
  select * into a from public.admin_users where auth_user_id=auth.uid() and is_active for share;
  if not found then raise exception 'STAFF_REQUIRED'; end if;
  perform 1 from public.site_settings where id=1 and loyalty_enabled for share;
  if not found then raise exception 'LOYALTY_DISABLED'; end if;
  if p_request_id is null then raise exception 'REQUEST_REQUIRED'; end if;
  select * into m from public.profiles where client_id=p_client_id for update;
  if not found then raise exception 'MEMBER_NOT_FOUND'; end if;
  select * into tx from public.gold_transactions where request_id=p_request_id;
  if found then
    if tx.member_id is distinct from m.id or tx.performed_by_id is distinct from a.id or tx.type<>p_type
       or tx.original_offer_id is distinct from p_offer or tx.note<>reason
       or (p_type<>'redeem' and tx.gold_delta is distinct from p_amount)
    then raise exception 'REQUEST_CONFLICT'; end if;
    return tx;
  end if;
  case p_type
    when 'earn' then
      if p_amount is null or p_amount<=0 then raise exception 'INVALID_AMOUNT'; end if;
      paid:=p_amount;
    when 'redeem' then
      select * into o from public.offers where id=p_offer and is_active for share;
      if not found then raise exception 'OFFER_UNAVAILABLE'; end if;
      delta:=-o.gold_cost;
    when 'adjustment' then
      if reason='' or p_amount is null or p_amount=0 then raise exception 'ADJUSTMENT_REASON_REQUIRED'; end if;
    else raise exception 'INVALID_TYPE';
  end case;
  if m.gold_balance+delta<0 then raise exception 'INSUFFICIENT_GOLD'; end if;
  update public.profiles set gold_balance=gold_balance+delta,lifetime_spent_egp=lifetime_spent_egp+paid where id=m.id;
  insert into public.gold_transactions(request_id,ledger_ref,member_id,client_id,member_code_name_snapshot,
    type,gold_delta,egp_amount,offer_id,original_offer_id,offer_title_snapshot,offer_title_ar,note,performed_by_id,performed_by_name)
  values(p_request_id,m.ledger_ref,m.id,m.client_id,m.code_name,p_type,delta,paid,o.id,o.id,o.title_en,o.title_ar,reason,a.id,a.display_name)
  returning * into tx;
  return tx;
end $$;

create or replace function ub_private.lookup_member(p_client_id text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare m public.profiles;
begin
  if ub_private.helper_admin_role() is null then raise exception 'STAFF_REQUIRED'; end if;
  select * into m from public.profiles where client_id=p_client_id and p_client_id ~ '^[1-9][0-9]{4}$';
  if not found then return null; end if;
  return jsonb_build_object('profile',to_jsonb(m)-'ledger_ref'-'id','history',
    (select coalesce(jsonb_agg(to_jsonb(t)-'member_id'-'ledger_ref'-'request_id'),'[]') from
      (select * from public.gold_transactions where member_id=m.id order by created_at desc limit 8) t));
end $$;

create or replace function ub_private.counter_log() returns setof jsonb
language plpgsql security definer set search_path='' as $$
begin
  if ub_private.helper_admin_role() is null then raise exception 'STAFF_REQUIRED'; end if;
  return query select to_jsonb(t)-'member_id'-'ledger_ref'-'request_id' from public.gold_transactions t
    order by t.created_at desc limit 50;
end $$;

create or replace function ub_private.get_brotherhood_analytics() returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  if ub_private.helper_admin_role() is distinct from 'owner' then raise exception 'OWNER_REQUIRED'; end if;
  return (select jsonb_build_object(
    'total_members',count(*),'new_members_7d',count(*) filter(where created_at>=now()-interval '7 days'),
    'new_members_30d',count(*) filter(where created_at>=now()-interval '30 days'),
    'total_gold_outstanding',coalesce(sum(gold_balance),0),
    'rank_distribution',jsonb_build_object(
      'prospect',count(*) filter(where lifetime_spent_egp<1500),
      'outlaw',count(*) filter(where lifetime_spent_egp between 1500 and 4999),
      'desperado',count(*) filter(where lifetime_spent_egp between 5000 and 11999),
      'legend',count(*) filter(where lifetime_spent_egp>=12000))
  ) from public.profiles)
  || (select jsonb_build_object(
    'active_members_30d',count(distinct member_id) filter(where created_at>=now()-interval '30 days'),
    'total_egp_spent',coalesce(sum(egp_amount),0),
    'total_gold_issued',coalesce(sum(gold_delta) filter(where gold_delta>0),0),
    'total_gold_redeemed',coalesce(-sum(gold_delta) filter(where type='redeem'),0),
    'total_redemptions',count(*) filter(where type='redeem')
  ) from public.gold_transactions)
  || jsonb_build_object('top_offers',(select coalesce(jsonb_agg(t),'[]') from (
    select original_offer_id offer_id, offer_title_snapshot title_en,-gold_delta gold_cost,
      count(*) redemptions_count,-sum(gold_delta) total_gold_spent
    from public.gold_transactions where type='redeem' group by 1,2,3 order by 4 desc limit 10) t),
  'daily_activity_14d',(select jsonb_agg(t) from (
    select d.day,count(*) filter(where type='earn') visits,count(*) filter(where type='redeem') redemptions,
      coalesce(sum(egp_amount),0) egp_logged
    from (select (now() at time zone 'Africa/Cairo')::date-i as day from generate_series(0,13) i) d
    left join public.gold_transactions g on (g.created_at at time zone 'Africa/Cairo')::date=d.day
    group by 1 order by 1) t));
end $$;

-- A single transaction swaps positions, including when two editors are open.
create or replace function ub_private.move_gallery(p_id uuid,p_step int) returns void
language plpgsql security definer set search_path='' as $$
declare a int; b public.gallery_items;
begin
  if ub_private.helper_admin_role() is distinct from 'owner' or p_step not in (-1,1)
    then raise exception 'OWNER_REQUIRED'; end if;
  lock table public.gallery_items in share row exclusive mode;
  with r as (select id,row_number() over(order by sort_order,created_at,id) pos from public.gallery_items)
    update public.gallery_items g set sort_order=r.pos from r where g.id=r.id;
  select sort_order into a from public.gallery_items where id=p_id;
  select * into b from public.gallery_items where sort_order=a+p_step;
  if found then update public.gallery_items set sort_order=case when id=p_id then b.sort_order else a end where id in (p_id,b.id); end if;
end $$;

revoke execute on all functions in schema ub_private from public,anon,authenticated;
grant execute on function ub_private.helper_admin_role() to authenticated;

-- Only invoker entry points are in the API schema.
create or replace function public.create_member_profile(p_code_name text) returns public.profiles
language sql security invoker set search_path='' as $$ select ub_private.create_member_profile(p_code_name) $$;
revoke execute on function public.create_member_profile(text) from public,anon;
grant execute on function public.create_member_profile(text), ub_private.create_member_profile(text) to authenticated;

create or replace function public.lookup_member(p_client_id text) returns jsonb
language sql security invoker set search_path='' as $$ select ub_private.lookup_member(p_client_id) $$;
revoke execute on function public.lookup_member(text) from public,anon;
grant execute on function public.lookup_member(text), ub_private.lookup_member(text) to authenticated;

create or replace function public.counter_log() returns setof jsonb
language sql security invoker set search_path='' as $$ select * from ub_private.counter_log() $$;
revoke execute on function public.counter_log() from public,anon;
grant execute on function public.counter_log(), ub_private.counter_log() to authenticated;

create or replace function public.get_brotherhood_analytics() returns jsonb
language sql security invoker set search_path='' as $$ select ub_private.get_brotherhood_analytics() $$;
revoke execute on function public.get_brotherhood_analytics() from public,anon;
grant execute on function public.get_brotherhood_analytics(), ub_private.get_brotherhood_analytics() to authenticated;

create or replace function public.move_gallery(p_id uuid,p_step int) returns void
language sql security invoker set search_path='' as $$ select ub_private.move_gallery(p_id,p_step) $$;
revoke execute on function public.move_gallery(uuid,int) from public,anon;
grant execute on function public.move_gallery(uuid,int), ub_private.move_gallery(uuid,int) to authenticated;

-- Publish one complete gallery draft. Compare the original rows while holding
-- the write lock so a second editor cannot silently overwrite a newer save.
create or replace function public.save_gallery(p_original jsonb, p_items jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare current_rows jsonb; expected_rows jsonb;
begin
  if ub_private.helper_admin_role() is distinct from 'owner' then raise exception 'OWNER_REQUIRED'; end if;
  if jsonb_typeof(p_original) is distinct from 'array' or jsonb_typeof(p_items) is distinct from 'array'
    then raise exception 'INVALID_GALLERY'; end if;
  lock table public.gallery_items in share row exclusive mode;
  select jsonb_agg(to_jsonb(g)-'created_at' order by id) into current_rows from public.gallery_items g;
  select jsonb_agg(to_jsonb(g)-'created_at' order by id) into expected_rows
    from jsonb_populate_recordset(null::public.gallery_items,p_original) g;
  if current_rows is distinct from expected_rows then
    raise exception 'Gallery changed elsewhere. Discard this draft and review the latest version.';
  end if;
  delete from public.gallery_items g where not exists
    (select from jsonb_array_elements(p_items) p where (p->>'id')::uuid=g.id);
  insert into public.gallery_items as g
    (id,source_type,builtin_index,storage_path,public_url,caption_en,caption_ar,sort_order,is_visible)
    select id,source_type,builtin_index,storage_path,public_url,caption_en,caption_ar,sort_order,is_visible
    from jsonb_populate_recordset(null::public.gallery_items,p_items)
  on conflict(id) do update set caption_en=excluded.caption_en,caption_ar=excluded.caption_ar,
    sort_order=excluded.sort_order,is_visible=excluded.is_visible
  where (g.caption_en,g.caption_ar,g.sort_order,g.is_visible) is distinct from
    (excluded.caption_en,excluded.caption_ar,excluded.sort_order,excluded.is_visible);
end $$;
revoke execute on function public.save_gallery(jsonb,jsonb) from public,anon;
grant execute on function public.save_gallery(jsonb,jsonb) to authenticated;

create or replace function ub_private.record_member_spend(p_client_id text,p_egp_amount int,p_request_id uuid,p_note text default '') returns public.gold_transactions
language sql security definer set search_path='' as $$ select ub_private.counter(p_client_id,'earn',p_egp_amount,null,p_note,p_request_id) $$;
create or replace function public.record_member_spend(p_client_id text,p_egp_amount int,p_request_id uuid,p_note text default '') returns public.gold_transactions
language sql security invoker set search_path='' as $$ select ub_private.record_member_spend(p_client_id,p_egp_amount,p_request_id,p_note) $$;
revoke execute on function public.record_member_spend(text,int,uuid,text) from public,anon;
grant execute on function public.record_member_spend(text,int,uuid,text), ub_private.record_member_spend(text,int,uuid,text) to authenticated;

create or replace function ub_private.redeem_member_offer(p_client_id text,p_offer_id uuid,p_request_id uuid,p_note text default '') returns public.gold_transactions
language sql security definer set search_path='' as $$ select ub_private.counter(p_client_id,'redeem',null,p_offer_id,p_note,p_request_id) $$;
create or replace function public.redeem_member_offer(p_client_id text,p_offer_id uuid,p_request_id uuid,p_note text default '') returns public.gold_transactions
language sql security invoker set search_path='' as $$ select ub_private.redeem_member_offer(p_client_id,p_offer_id,p_request_id,p_note) $$;
revoke execute on function public.redeem_member_offer(text,uuid,uuid,text) from public,anon;
grant execute on function public.redeem_member_offer(text,uuid,uuid,text), ub_private.redeem_member_offer(text,uuid,uuid,text) to authenticated;

create or replace function ub_private.adjust_member_gold(p_client_id text,p_gold_delta int,p_request_id uuid,p_note text) returns public.gold_transactions
language sql security definer set search_path='' as $$ select ub_private.counter(p_client_id,'adjustment',p_gold_delta,null,p_note,p_request_id) $$;
create or replace function public.adjust_member_gold(p_client_id text,p_gold_delta int,p_request_id uuid,p_note text) returns public.gold_transactions
language sql security invoker set search_path='' as $$ select ub_private.adjust_member_gold(p_client_id,p_gold_delta,p_request_id,p_note) $$;
revoke execute on function public.adjust_member_gold(text,int,uuid,text) from public,anon;
grant execute on function public.adjust_member_gold(text,int,uuid,text), ub_private.adjust_member_gold(text,int,uuid,text) to authenticated;

alter table public.profiles enable row level security;
revoke all on public.profiles from anon,authenticated,public;
grant select on public.profiles to authenticated;
drop policy if exists ub_read on public.profiles;
create policy ub_read on public.profiles for select to authenticated using (id=auth.uid() or ub_private.helper_admin_role()='owner');

alter table public.gold_transactions enable row level security;
revoke all on public.gold_transactions from anon,authenticated,public;
grant select on public.gold_transactions to authenticated;
drop policy if exists ub_read on public.gold_transactions;
create policy ub_read on public.gold_transactions for select to authenticated using (member_id=auth.uid() or ub_private.helper_admin_role()='owner');

alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon,authenticated,public;
grant select on public.admin_users to authenticated;
drop policy if exists ub_read on public.admin_users;
create policy ub_read on public.admin_users for select to authenticated using (auth_user_id=auth.uid() or ub_private.helper_admin_role()='owner');
grant update,delete,insert on public.admin_users to authenticated;
drop policy if exists ub_owner on public.admin_users;
create policy ub_owner on public.admin_users for all to authenticated
  using (ub_private.helper_admin_role()='owner') with check (ub_private.helper_admin_role()='owner');

alter table public.offers enable row level security;
revoke all on public.offers from anon,authenticated,public;
grant select on public.offers to authenticated;
drop policy if exists ub_read on public.offers;
create policy ub_read on public.offers for select to authenticated using (is_active or ub_private.helper_admin_role() is not null);
grant insert,update,delete on public.offers to authenticated;
drop policy if exists ub_owner on public.offers;
create policy ub_owner on public.offers for all to authenticated
  using (ub_private.helper_admin_role()='owner') with check (ub_private.helper_admin_role()='owner');

alter table public.site_content enable row level security;
revoke all on public.site_content from anon,authenticated,public;
grant select on public.site_content to anon,authenticated;
drop policy if exists ub_read on public.site_content;
create policy ub_read on public.site_content for select to anon,authenticated using (true);
grant insert,update,delete on public.site_content to authenticated;
drop policy if exists ub_owner on public.site_content;
create policy ub_owner on public.site_content for all to authenticated
  using (ub_private.helper_admin_role()='owner') with check (ub_private.helper_admin_role()='owner');

alter table public.gallery_items enable row level security;
revoke all on public.gallery_items from anon,authenticated,public;
grant select on public.gallery_items to anon,authenticated;
drop policy if exists ub_read on public.gallery_items;
create policy ub_read on public.gallery_items for select to anon,authenticated using (is_visible);
grant insert,update,delete on public.gallery_items to authenticated;
drop policy if exists ub_owner on public.gallery_items;
create policy ub_owner on public.gallery_items for all to authenticated
  using (ub_private.helper_admin_role()='owner') with check (ub_private.helper_admin_role()='owner');

alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon,authenticated,public;
grant select on public.site_settings to anon,authenticated;
drop policy if exists ub_read on public.site_settings;
create policy ub_read on public.site_settings for select to anon,authenticated using (true);
grant update on public.site_settings to authenticated;
drop policy if exists ub_owner on public.site_settings;
create policy ub_owner on public.site_settings for all to authenticated
  using (ub_private.helper_admin_role()='owner') with check (ub_private.helper_admin_role()='owner');

grant update(code_name) on public.profiles to authenticated;
drop policy if exists ub_rename on public.profiles;
create policy ub_rename on public.profiles for update to authenticated
  using(id=auth.uid()) with check(id=auth.uid());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('gallery','gallery',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists ub_view_gallery on storage.objects;
create policy ub_view_gallery on storage.objects for select to anon,authenticated using(bucket_id='gallery');
drop policy if exists ub_manage_gallery on storage.objects;
create policy ub_manage_gallery on storage.objects for all to authenticated
  using(bucket_id='gallery' and ub_private.helper_admin_role()='owner')
  with check(bucket_id='gallery' and ub_private.helper_admin_role()='owner');

-- Publish only public content. Member balances refresh independently.
do $$
declare t text;
begin
  if exists(select from pg_publication where pubname='supabase_realtime') then
    foreach t in array array['site_settings','site_content','gallery_items','offers'] loop
      if not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t)
      then execute format('alter publication supabase_realtime add table public.%I',t); end if;
    end loop;
  end if;
end $$;
commit;

