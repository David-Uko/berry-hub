create extension if not exists postgis with schema extensions;

-- ---------- enums ----------
create type public.user_role as enum ('buyer','seller','admin');
create type public.business_status as enum ('pending','active','paused','rejected');
create type public.member_role as enum ('owner','staff');
create type public.report_target as enum ('business','product','message','user');
create type public.report_status as enum ('open','reviewing','resolved','dismissed');
create type public.event_name as enum ('profile_view','product_view','save','message_start','call_tap','website_tap','directions_tap','search','impression');

-- ---------- generic updated_at ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  role public.user_role not null default 'buyer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)));
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- categories ----------
create table public.categories (
  id smallint generated always as identity primary key,
  slug text unique not null,
  name text not null,
  sort_order smallint not null default 0,
  requires_review boolean not null default false,
  is_enabled boolean not null default true
);
insert into public.categories (slug,name,sort_order,requires_review,is_enabled) values
 ('vegetables','Vegetables',1,false,true),
 ('fruit','Fruit & Berries',2,false,true),
 ('honey','Honey',3,false,true),
 ('baked-goods','Baked Goods',4,false,true),
 ('soaps','Soaps',5,false,true),
 ('candles','Candles',6,false,true),
 ('crafts','Local Crafts',7,false,true),
 ('eggs','Eggs',8,true,false),
 ('meat-poultry','Meat & Poultry',9,true,false),
 ('dairy','Dairy',10,true,false);

-- ---------- businesses ----------
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  slug text unique,
  story text,
  phone text,
  website text,
  contact_email text,
  address_line text,
  city text,
  province text default 'AB',
  postal_code text,
  location extensions.geography(Point,4326),
  pickup_info text,
  hours jsonb not null default '{}'::jsonb,
  service_radius_km numeric(5,1),
  logo_url text,
  cover_url text,
  status public.business_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index businesses_location_idx on public.businesses using gist (location);
create index businesses_status_idx on public.businesses (status);
create trigger businesses_updated before update on public.businesses for each row execute function public.set_updated_at();

create table public.business_members (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.member_role not null default 'staff',
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index business_members_user_idx on public.business_members (user_id);

create or replace function public.is_business_member(bid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.business_members where business_id = bid and user_id = auth.uid());
$$;

-- new business: force pending, add owner as member, promote profile to seller
create or replace function public.business_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.owner_id := auth.uid();
  if not public.is_admin() then new.status := 'pending'; end if;
  return new;
end; $$;
create trigger businesses_before_insert before insert on public.businesses for each row execute function public.business_before_insert();

create or replace function public.business_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.business_members (business_id,user_id,role) values (new.id,new.owner_id,'owner') on conflict do nothing;
  update public.profiles set role = 'seller' where id = new.owner_id and role = 'buyer';
  return new;
end; $$;
create trigger businesses_after_insert after insert on public.businesses for each row execute function public.business_after_insert();

-- only admins change status / owner; sellers may pause/unpause an active listing
create or replace function public.business_guard_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.is_admin() then return new; end if;
  if new.owner_id <> old.owner_id then raise exception 'owner cannot be changed'; end if;
  if new.status <> old.status and not (
       (old.status = 'active' and new.status = 'paused') or (old.status = 'paused' and new.status = 'active')
     ) then
    raise exception 'status change requires admin approval';
  end if;
  return new;
end; $$;
create trigger businesses_guard_update before update on public.businesses for each row execute function public.business_guard_update();

-- ---------- products ----------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  category_id smallint references public.categories(id),
  name text not null check (char_length(name) between 2 and 120),
  description text,
  price_cents integer check (price_cents >= 0),
  unit text,
  in_stock boolean not null default true,
  available_from date,
  available_to date,
  image_urls text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_business_idx on public.products (business_id);
create index products_category_idx on public.products (category_id);
create trigger products_updated before update on public.products for each row execute function public.set_updated_at();

-- ---------- saved businesses ----------
create table public.saved_businesses (
  user_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, business_id)
);

-- ---------- blocks ----------
create table public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- ---------- messaging ----------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (business_id, buyer_id)
);
create index conversations_buyer_idx on public.conversations (buyer_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  body text not null check (char_length(body) between 1 and 4000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

create or replace function public.is_conversation_participant(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversations c
    where c.id = cid and (c.buyer_id = auth.uid() or public.is_business_member(c.business_id))
  );
$$;

-- true if anyone on either side has blocked the other
create or replace function public.conversation_blocked(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversations c
    join public.business_members m on m.business_id = c.business_id
    join public.blocks b on (b.blocker_id = m.user_id and b.blocked_id = c.buyer_id)
                         or (b.blocker_id = c.buyer_id and b.blocked_id = m.user_id)
    where c.id = cid
  );
$$;

create or replace function public.touch_conversation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end; $$;
create trigger messages_touch after insert on public.messages for each row execute function public.touch_conversation();

-- ---------- reports ----------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type public.report_target not null,
  target_id uuid not null,
  reason text not null,
  details text,
  status public.report_status not null default 'open',
  resolved_by uuid references public.profiles(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- analytics (server-only; written by the Node API with the service key) ----------
create table public.analytics_events (
  id uuid primary key,                -- client-generated event id => natural dedupe
  event_name public.event_name not null,
  occurred_at timestamptz not null,
  received_at timestamptz not null default now(),
  business_id uuid references public.businesses(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  campaign_id uuid,
  source text,                        -- e.g. search, map, category, profile_link, qr
  session_id text,
  user_id uuid references public.profiles(id) on delete set null,
  platform text,
  is_internal boolean not null default false
);
create index analytics_business_time_idx on public.analytics_events (business_id, occurred_at);

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.products enable row level security;
alter table public.saved_businesses enable row level security;
alter table public.blocks enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.reports enable row level security;
alter table public.analytics_events enable row level security;  -- no policies: clients cannot touch it

-- profiles: signed-in users can see names/avatars; users edit only their own name/avatar
create policy "profiles readable by signed-in users" on public.profiles for select to authenticated using (true);
create policy "users update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "admins update any profile" on public.profiles for update to authenticated using (public.is_admin());
revoke update on public.profiles from authenticated, anon;
grant update (display_name, avatar_url) on public.profiles to authenticated;

-- categories: public read
create policy "categories public read" on public.categories for select to anon, authenticated using (is_enabled or public.is_admin());
create policy "admins manage categories" on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- businesses
create policy "active businesses public" on public.businesses for select to anon, authenticated
  using (status = 'active' or public.is_business_member(id) or public.is_admin());
create policy "signed-in users create a business" on public.businesses for insert to authenticated with check (true);
create policy "members update business" on public.businesses for update to authenticated
  using (public.is_business_member(id) or public.is_admin()) with check (public.is_business_member(id) or public.is_admin());
create policy "owner or admin deletes business" on public.businesses for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

-- business members
create policy "members see their team" on public.business_members for select to authenticated
  using (user_id = auth.uid() or public.is_business_member(business_id) or public.is_admin());
create policy "admins manage members" on public.business_members for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- products
create policy "products public when listed" on public.products for select to anon, authenticated
  using (
    (is_active and exists (select 1 from public.businesses b where b.id = business_id and b.status = 'active'))
    or public.is_business_member(business_id) or public.is_admin()
  );
create policy "members insert products" on public.products for insert to authenticated with check (public.is_business_member(business_id));
create policy "members update products" on public.products for update to authenticated
  using (public.is_business_member(business_id) or public.is_admin()) with check (public.is_business_member(business_id) or public.is_admin());
create policy "members delete products" on public.products for delete to authenticated using (public.is_business_member(business_id) or public.is_admin());

-- saved businesses
create policy "own saves" on public.saved_businesses for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- blocks
create policy "own blocks" on public.blocks for all to authenticated using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

-- conversations
create policy "participants read conversations" on public.conversations for select to authenticated
  using (buyer_id = auth.uid() or public.is_business_member(business_id) or public.is_admin());
create policy "buyers start conversations with active businesses" on public.conversations for insert to authenticated
  with check (
    buyer_id = auth.uid()
    and not public.is_business_member(business_id)
    and exists (select 1 from public.businesses b where b.id = business_id and b.status = 'active')
  );

-- messages
create policy "participants read messages" on public.messages for select to authenticated
  using (public.is_conversation_participant(conversation_id) or public.is_admin());
create policy "participants send messages" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_conversation_participant(conversation_id) and not public.conversation_blocked(conversation_id));
create policy "participants mark read" on public.messages for update to authenticated
  using (public.is_conversation_participant(conversation_id) and sender_id <> auth.uid());
revoke update on public.messages from authenticated, anon;
grant update (read_at) on public.messages to authenticated;

-- reports
create policy "users file reports" on public.reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "reporters and admins read reports" on public.reports for select to authenticated using (reporter_id = auth.uid() or public.is_admin());
create policy "admins handle reports" on public.reports for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- Nearby search (runs with caller's permissions, so RLS still applies)
-- =====================================================================
create or replace function public.nearby_businesses(
  lat double precision,
  lng double precision,
  radius_km double precision default 25,
  category_slug text default null,
  search text default null
) returns table (
  id uuid, name text, slug text, city text, logo_url text, cover_url text,
  pickup_info text, lat double precision, lng double precision, distance_km double precision
)
language sql stable security invoker set search_path = '' as $$
  with origin as (select extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography as g)
  select b.id, b.name, b.slug, b.city, b.logo_url, b.cover_url, b.pickup_info,
         extensions.st_y(b.location::extensions.geometry), extensions.st_x(b.location::extensions.geometry),
         round((extensions.st_distance(b.location, o.g) / 1000)::numeric, 1)::double precision
  from public.businesses b, origin o
  where b.status = 'active'
    and b.location is not null
    and extensions.st_dwithin(b.location, o.g, radius_km * 1000)
    and (category_slug is null or exists (
          select 1 from public.products p join public.categories c on c.id = p.category_id
          where p.business_id = b.id and p.is_active and c.slug = category_slug))
    and (search is null or b.name ilike '%' || search || '%' or exists (
          select 1 from public.products p
          where p.business_id = b.id and p.is_active and p.name ilike '%' || search || '%'))
  order by extensions.st_distance(b.location, o.g)
  limit 100;
$$;

-- realtime for chat
alter publication supabase_realtime add table public.messages, public.conversations;
