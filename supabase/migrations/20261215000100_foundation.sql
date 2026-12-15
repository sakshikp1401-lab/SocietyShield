create schema if not exists private;
create type public.society_role as enum ('admin','committee','member');
create table public.societies(
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 2 and 120)
);
create table public.memberships(
 society_id uuid references public.societies not null,
 user_id uuid references auth.users not null,
 role public.society_role not null,
 primary key(society_id,user_id)
);
create table public.buildings(
 society_id uuid references public.societies not null,
 id uuid default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 80),
 primary key(society_id,id), unique(society_id,name)
);
create table public.flats(
 society_id uuid not null,
 building_id uuid not null,
 number text not null check(length(trim(number)) between 1 and 20),
 primary key(society_id,building_id,number),
 foreign key(society_id,building_id) references public.buildings
);
create table public.activity(
 id bigint generated always as identity primary key,
 society_id uuid not null references public.societies,
 actor uuid not null, entity text not null, recorded_at timestamptz not null default now(),
 record jsonb not null
);
create function private.log_insert() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.activity(society_id,actor,entity,record)
 values(coalesce((to_jsonb(new)->>'society_id')::uuid,(to_jsonb(new)->>'id')::uuid),auth.uid(),tg_table_name,to_jsonb(new));
 return new;
end $$;
do $$
declare t text;
begin
 foreach t in array array['societies','memberships','buildings','flats','activity'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 if t <> 'activity' then
 execute format('create trigger audit_insert after insert on public.%I for each row execute function private.log_insert()',t);
 end if;
 end loop;
end $$;
create function private.my_role(s uuid) returns public.society_role language sql stable security definer set search_path='' as $$
 select role from public.memberships where society_id=s and user_id=auth.uid()
$$;
revoke all on function private.my_role(uuid) from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.my_role(uuid) to authenticated;
create policy mine on public.societies for select using(private.my_role(id) is not null);
create policy roster on public.memberships for select using(user_id=auth.uid() or private.my_role(society_id)='admin');
create policy audit on public.activity for select using(private.my_role(society_id)='admin');
create policy buildings_read on public.buildings for select using(private.my_role(society_id) is not null);
create policy flats_read on public.flats for select using(private.my_role(society_id) is not null);
grant insert on public.buildings,public.flats,public.memberships to authenticated;
create policy buildings_add on public.buildings for insert with check(private.my_role(society_id)='admin');
create policy flats_add on public.flats for insert with check(private.my_role(society_id)='admin');
create policy members_add on public.memberships for insert with check(private.my_role(society_id)='admin' and role <> 'admin');
create function public.create_society(title text) returns uuid language plpgsql security definer set search_path='' as $$
declare sid uuid;
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 insert into public.societies(name) values(trim(title)) returning id into sid;
 insert into public.memberships values(sid,auth.uid(),'admin');
 return sid;
end $$;
revoke all on function public.create_society(text) from public,anon;
grant execute on function public.create_society(text) to authenticated;
