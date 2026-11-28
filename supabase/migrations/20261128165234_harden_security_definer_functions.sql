create schema if not exists private;
grant usage on schema private to anon, authenticated;

-- RLS helpers: move out of the exposed API schema (policies reference by OID, so they keep working)
alter function public.is_admin() set schema private;
alter function public.is_business_member(uuid) set schema private;
alter function public.is_conversation_participant(uuid) set schema private;
alter function public.conversation_blocked(uuid) set schema private;

-- helpers call each other by schema-qualified name; recreate those bodies pointing at private.*
create or replace function private.is_conversation_participant(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversations c
    where c.id = cid and (c.buyer_id = auth.uid() or private.is_business_member(c.business_id))
  );
$$;

create or replace function public.business_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.owner_id := auth.uid();
  if not private.is_admin() then new.status := 'pending'; end if;
  return new;
end; $$;

create or replace function public.business_guard_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_admin() then return new; end if;
  if new.owner_id <> old.owner_id then raise exception 'owner cannot be changed'; end if;
  if new.status <> old.status and not (
       (old.status = 'active' and new.status = 'paused') or (old.status = 'paused' and new.status = 'active')
     ) then
    raise exception 'status change requires admin approval';
  end if;
  return new;
end; $$;

revoke all on function private.is_admin() from public;
revoke all on function private.is_business_member(uuid) from public;
revoke all on function private.is_conversation_participant(uuid) from public;
revoke all on function private.conversation_blocked(uuid) from public;
grant execute on function private.is_admin() to anon, authenticated;
grant execute on function private.is_business_member(uuid) to anon, authenticated;
grant execute on function private.is_conversation_participant(uuid) to authenticated;
grant execute on function private.conversation_blocked(uuid) to authenticated;

-- trigger functions: nobody calls these directly
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.business_before_insert() from public, anon, authenticated;
revoke execute on function public.business_after_insert() from public, anon, authenticated;
revoke execute on function public.business_guard_update() from public, anon, authenticated;
revoke execute on function public.touch_conversation() from public, anon, authenticated;
