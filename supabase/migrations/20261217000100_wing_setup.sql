-- One current administrative flat label per account and society. Multiple people may share a flat.
create table public.member_units(
 society_id uuid not null, user_id uuid not null,
 building_id uuid not null, flat text not null,
 primary key(society_id,user_id),
 foreign key(society_id,user_id) references public.memberships(society_id,user_id),
 foreign key(society_id,building_id,flat) references public.flats(society_id,building_id,number)
);
alter table public.member_units enable row level security;
revoke all on public.member_units from public,anon,authenticated;
grant select on public.member_units to authenticated;
create policy unit_read on public.member_units for select using(user_id=auth.uid() or private.my_role(society_id)='admin');
insert into public.member_units select society_id,accepted,building_id,flat from private.invitations
where accepted is not null and flat is not null on conflict do nothing;
create trigger unit_log after insert or update on public.member_units for each row execute function private.log_insert();
create function private.link_invited_unit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.accepted is not null and old.accepted is null and new.flat is not null then
  insert into public.member_units values(new.society_id,new.accepted,new.building_id,new.flat) on conflict do nothing;
 end if;
 return new;
end $$;
create trigger accept_unit after update of accepted on private.invitations for each row execute function private.link_invited_unit();

create function public.assign_unit(sid uuid,person uuid,wing uuid,unit text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if private.my_role(sid) is distinct from 'admin' then raise exception 'Admin only'; end if;
 insert into public.member_units values(sid,person,wing,unit)
 on conflict(society_id,user_id) do update set building_id=excluded.building_id,flat=excluded.flat;
end $$;

-- Pass floor counts, never client-generated IDs. Fail the whole batch on conflict.
create function public.setup_wings(sid uuid, wings jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare w jsonb; bid uuid; label text; floor_count int; per_floor int; first_floor int; total int:=0;
begin
 if private.my_role(sid) is distinct from 'admin' then raise exception 'Admin only'; end if;
 if jsonb_typeof(wings) is distinct from 'array' or jsonb_array_length(wings) not between 1 and 52 then raise exception 'Invalid wing count'; end if;
 perform 1 from public.societies where id=sid for update;
 for w in select value from jsonb_array_elements(wings) loop
  label:=trim(w->>'name');floor_count:=(w->>'floors')::integer;per_floor:=(w->>'perFloor')::integer;first_floor:=(w->>'start')::integer;
  if coalesce(length(label),0) not between 1 and 80 or coalesce(floor_count,0) not between 1 and 150
    or coalesce(per_floor,0) not between 1 and 99 or coalesce(first_floor,-1) not between 0 and 100 then raise exception 'Invalid layout'; end if;
  if exists(select from public.buildings where society_id=sid and lower(trim(name))=lower(label)) then raise exception 'Wing already exists: %',label; end if;
  total:=total+floor_count*per_floor;
  if total>5000 then raise exception 'Maximum 5000 flats per batch'; end if;
  insert into public.buildings(society_id,name) values(sid,label) returning id into bid;
  insert into public.flats(society_id,building_id,number)
    select sid,bid,(case when f=0 then 'G' else f::text end)||lpad(n::text,2,'0')
    from generate_series(first_floor,first_floor+floor_count-1) f cross join generate_series(1,per_floor) n;
 end loop;
 return total;
end $$;
revoke all on function public.assign_unit(uuid,uuid,uuid,text),public.setup_wings(uuid,jsonb) from public,anon;
grant execute on function public.assign_unit(uuid,uuid,uuid,text),public.setup_wings(uuid,jsonb) to authenticated;
