-- auth.uid() is null for service_role / direct SQL. Anon has no insert/update policies, so null uid here means trusted server.
create or replace function public.business_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.owner_id := auth.uid();
    if not private.is_admin() then new.status := 'pending'; end if;
  end if;
  return new;
end; $$;

create or replace function public.business_guard_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.is_admin() then return new; end if;
  if new.owner_id <> old.owner_id then raise exception 'owner cannot be changed'; end if;
  if new.status <> old.status and not (
       (old.status = 'active' and new.status = 'paused') or (old.status = 'paused' and new.status = 'active')
     ) then
    raise exception 'status change requires admin approval';
  end if;
  return new;
end; $$;

revoke execute on function public.business_before_insert() from public, anon, authenticated;
revoke execute on function public.business_guard_update() from public, anon, authenticated;
