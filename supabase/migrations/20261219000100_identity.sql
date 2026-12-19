create table private.society_names(
 society_id uuid, user_id uuid, label text not null check(length(trim(label)) between 1 and 60),
 primary key(society_id,user_id), foreign key(society_id,user_id) references public.memberships on delete cascade
);
revoke all on private.society_names from public,anon,authenticated;

create function private.resident_name(sid uuid, person uuid) returns text
language sql stable security definer set search_path='' as $$
 select coalesce(
  (select label from private.society_names where society_id=sid and user_id=person),
  (select full_name from private.invitations where society_id=sid and accepted=person order by expires_at desc limit 1),
  (select left(nullif(trim(to_jsonb(u)->'raw_user_meta_data'->>'display_name'),''),60) from auth.users u where u.id=person))
$$;
revoke all on function private.resident_name(uuid,uuid) from public,anon,authenticated;

create function public.save_identity(sid uuid, label text, office text, wing uuid, unit text, tenure text)
returns void language plpgsql security definer set search_path='' as $$
declare r public.society_role:=private.my_role(sid);
begin
 if r is null then raise exception 'Membership required'; end if;
 if r <> 'admin' and (office is not null or wing is not null or unit is not null) then raise exception 'Admin only'; end if;
 insert into private.society_names values(sid,auth.uid(),trim(label))
 on conflict(society_id,user_id) do update set label=excluded.label;
 if r='admin' then
  if wing is not null or unit is not null then perform public.assign_unit(sid,auth.uid(),wing,unit); end if;
  if tenure is not null then
   insert into public.residency(society_id,user_id,occupancy,position_title)
    values(sid,auth.uid(),tenure,nullif(trim(office),''))
   on conflict(society_id,user_id) do update set position_title=excluded.position_title,occupancy=excluded.occupancy,rented=public.residency.rented and excluded.occupancy='owner';
   if tenure='tenant' then update private.invitations set cancelled=true where society_id=sid and sponsor=auth.uid() and accepted is null and not cancelled; end if;
  end if;
 end if;
end $$;

create function public.society_identity(sid uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r public.society_role:=private.my_role(sid);
begin
 if r is null then raise exception 'Membership required'; end if;
 return jsonb_build_object(
 'name',private.resident_name(sid,auth.uid()),
 'members',(select jsonb_object_agg(m.user_id,private.resident_name(sid,m.user_id)) from public.memberships m where m.society_id=sid and r='admin'),
 'admins',(select jsonb_agg(jsonb_build_object('name',private.resident_name(sid,m.user_id),'office',p.position_title,'flat',b.name||' · '||u.flat))
   from public.memberships m left join public.residency p using(society_id,user_id)
   left join public.member_units u using(society_id,user_id)
   left join public.buildings b on b.society_id=m.society_id and b.id=u.building_id
   where m.society_id=sid and m.role='admin'),
 'authors',(select jsonb_object_agg(a.record->>'id',private.resident_name(sid,a.actor)) from public.activity a
   where a.society_id=sid and a.entity='board_entries' and a.record->>'kind'='Notice' and a.record->>'posted_by' is null));
end $$;
revoke all on function public.save_identity(uuid,text,text,uuid,text,text), public.society_identity(uuid) from public,anon;
grant execute on function public.save_identity(uuid,text,text,uuid,text,text), public.society_identity(uuid) to authenticated;

create or replace function private.notice_signature() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind='Notice' then
  new.posted_role:=private.my_role(new.society_id);
  new.posted_by:=private.resident_name(new.society_id,auth.uid());
  if new.posted_by is null then raise exception 'Save your name in My profile before posting.'; end if;
 end if;
 return new;
end $$;
create or replace function public.set_residency(sid uuid, person uuid, tenure text, leased boolean, office text)
returns void language plpgsql security definer set search_path='' as $$
declare r public.society_role;
begin
 if private.my_role(sid) is distinct from 'admin' then raise exception 'Admin only'; end if;
 select role into r from public.memberships where society_id=sid and user_id=person;
 if leased and not exists(select from public.member_units where society_id=sid and user_id=person) then raise exception 'Assign a flat first'; end if;
 if r='committee' and nullif(trim(office),'') is null then raise exception 'Enter committee position'; end if;
 insert into public.residency values(sid,person,tenure,case when r in ('admin','committee') then nullif(trim(office),'') end,leased)
 on conflict(society_id,user_id) do update set occupancy=excluded.occupancy,position_title=excluded.position_title,rented=excluded.rented;
 if not leased then update private.invitations set cancelled=true where society_id=sid and sponsor=person and accepted is null and not cancelled; end if;
end $$;
