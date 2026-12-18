-- Preserve the competition workspaces. New registrations choose their starting services.
alter table public.societies add column address text check(length(trim(address)) between 5 and 350),
 add column redevelopment boolean not null default true, add column sensor_water boolean not null default false;
alter table public.societies alter column redevelopment set default false;
create function public.register_society(title text, location_text text, underway boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare s uuid;
begin
 if not private.password_ready() or location_text is null then raise exception 'Password and confirmed address required'; end if;
 insert into public.societies(name,address,redevelopment) values(trim(title),trim(location_text),underway) returning id into s;
 insert into public.memberships values(s,auth.uid(),'admin');
 return s;
end $$;
create table public.service_requests(
 society_id uuid references public.societies not null, service text check(service in ('redevelopment','water')),
 requested_by uuid not null default auth.uid(), requested_at timestamptz default now(),primary key(society_id,service)
);
alter table public.service_requests enable row level security;
revoke all on public.service_requests from public,anon,authenticated;
grant select,insert(society_id,service) on public.service_requests to authenticated;
create policy requests on public.service_requests for all using(private.my_role(society_id)='admin') with check(private.my_role(society_id)='admin');

create table public.residency(
 society_id uuid,user_id uuid, occupancy text not null check(occupancy in ('owner','tenant')),
 position_title text check(length(trim(position_title)) between 1 and 60),
 rented boolean not null default false check(not rented or occupancy='owner'),
 primary key(society_id,user_id), foreign key(society_id,user_id) references public.memberships
);
alter table public.residency enable row level security;
revoke all on public.residency from public,anon,authenticated;
grant select on public.residency to authenticated;
create policy profile_read on public.residency for select using(user_id=auth.uid() or private.my_role(society_id)='admin');
create trigger residency_log after insert or update on public.residency for each row execute function private.log_insert();
alter table private.invitations add column occupancy text check(occupancy in ('owner','tenant')),
 add column position_title text check(length(trim(position_title)) between 1 and 60),
 add column rented boolean not null default false, add column sponsor uuid references auth.users;

create function public.set_residency(sid uuid, person uuid, tenure text, leased boolean, office text)
returns void language plpgsql security definer set search_path='' as $$
declare r public.society_role;
begin
 if private.my_role(sid) is distinct from 'admin' then raise exception 'Admin only'; end if;
 select role into r from public.memberships where society_id=sid and user_id=person;
 if leased and not exists(select from public.member_units where society_id=sid and user_id=person) then raise exception 'Assign a flat first'; end if;
 if r='committee' and nullif(trim(office),'') is null then raise exception 'Enter committee position'; end if;
 insert into public.residency values(sid,person,tenure,case when r='committee' then trim(office) end,leased)
 on conflict(society_id,user_id) do update set occupancy=excluded.occupancy,position_title=excluded.position_title,rented=excluded.rented;
 if not leased then update private.invitations set cancelled=true where society_id=sid and sponsor=person and accepted is null and not cancelled; end if;
end $$;
create function private.moved_owner() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (old.building_id,old.flat) is distinct from (new.building_id,new.flat) then
 update public.residency set rented=false where society_id=new.society_id and user_id=new.user_id;
 update private.invitations set cancelled=true where society_id=new.society_id and sponsor=new.user_id and accepted is null and not cancelled;
 end if;
 return new;
end $$;
create trigger moved_owner after update on public.member_units for each row execute function private.moved_owner();

create function private.can_lease(s uuid, person uuid, wing uuid, unit text) returns boolean language sql security definer stable set search_path='' as $$
 select exists(select from public.residency r join public.member_units m using(society_id,user_id)
 where r.society_id=s and r.user_id=person and r.rented and r.occupancy='owner' and m.building_id=wing and m.flat=unit)
$$;
revoke all on function private.can_lease(uuid,uuid,uuid,text) from public,anon,authenticated;
create function private.apply_residency() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.accepted is null and new.accepted is not null and new.occupancy is not null then
 if new.sponsor is not null and not private.can_lease(new.society_id,new.sponsor,new.building_id,new.flat) then raise exception 'Rental permission ended'; end if;
 insert into public.residency values(new.society_id,new.accepted,new.occupancy,new.position_title,new.rented);
 end if;
 return new;
end $$;
create trigger apply_residency after update of accepted on private.invitations for each row execute function private.apply_residency();

alter function public.member_desk(uuid,text,jsonb) set schema private;
revoke all on function private.member_desk(uuid,text,jsonb) from public,anon,authenticated;
create function public.member_desk(sid uuid,op text,details jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; title text:=nullif(trim(details->>'position_title'),''); lease boolean:=coalesce((details->>'rented')::boolean,false);
begin
 if op='invite' then
 if private.my_role(sid) is distinct from 'admin' then raise exception 'Admin only'; end if;
 if details->>'role'='committee' and title is null then raise exception 'Enter committee position'; end if;
 if lease and (details->>'occupancy' is distinct from 'owner' or details->>'flat' is null) then raise exception 'Choose an owner and assigned flat'; end if;
 end if;
 result:=private.member_desk(sid,op,details);
 if op='invite' then
 update private.invitations set occupancy=coalesce(details->>'occupancy','owner'),position_title=case when role='committee' then title end,rented=lease
 where society_id=sid and email=lower(trim(details->>'email')) and not cancelled and accepted is null;
 end if;
 if op in ('list','invite','cancel') and private.my_role(sid)='admin' then
 result:=result||jsonb_build_object('profiles',(select jsonb_object_agg(user_id,to_jsonb(r)-'society_id'-'user_id') from public.residency r where r.society_id=sid));
 end if;
 return result;
end $$;

create function public.tenant_invite(sid uuid,person_name text,address text) returns uuid language plpgsql security definer set search_path='' as $$
declare unit public.member_units; manager uuid; mail text:=lower(trim(address)); result uuid;
begin
 select * into unit from public.member_units where society_id=sid and user_id=auth.uid() for update;
 if not private.can_lease(sid,auth.uid(),unit.building_id,unit.flat) then raise exception 'Rental permission required'; end if;
 select user_id into manager from public.memberships where society_id=sid and role='admin' order by user_id limit 1;
 if exists(select from public.memberships m join auth.users u on u.id=m.user_id where m.society_id=sid and lower(u.email)=mail) then raise exception 'Already a member'; end if;
 update private.invitations set cancelled=true where society_id=sid and email=mail and expires_at<=now() and accepted is null and not cancelled;
 insert into private.invitations(society_id,issuer,email,full_name,role,building_id,flat,occupancy,sponsor)
 values(sid,manager,mail,trim(person_name),'member',unit.building_id,unit.flat,'tenant',auth.uid()) returning id into result;
 return result;
end $$;
revoke all on function public.register_society(text,text,boolean), public.set_residency(uuid,uuid,text,boolean,text),public.member_desk(uuid,text,jsonb),public.tenant_invite(uuid,text,text) from public,anon;
grant execute on function public.register_society(text,text,boolean), public.set_residency(uuid,uuid,text,boolean,text),public.member_desk(uuid,text,jsonb),public.tenant_invite(uuid,text,text) to authenticated;

create policy active_timeline on public.stage_updates as restrictive for select using(exists(select from public.societies s where s.id=society_id and s.redevelopment));
create policy active_board on public.board_entries as restrictive for all using(kind='Notice' or exists(select from public.societies s where s.id=society_id and s.redevelopment));
alter function public.post_stage(uuid,text,text,date,date,text,text,uuid) set schema private;
revoke all on function private.post_stage(uuid,text,text,date,date,text,text,uuid) from public,anon,authenticated;
create function public.post_stage(sid uuid,step text,progress text,due date,finished date,explanation text,summary text,attachment uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.societies where id=sid and redevelopment) then raise exception 'Redevelopment is not active'; end if;
 perform private.post_stage(sid,step,progress,due,finished,explanation,summary,attachment);
end $$;
revoke all on function public.post_stage(uuid,text,text,date,date,text,text,uuid) from public,anon;
grant execute on function public.post_stage(uuid,text,text,date,date,text,text,uuid) to authenticated;
alter function public.participation(uuid) set schema private;
revoke all on function private.participation(uuid) from public,anon,authenticated;
create function public.participation(sid uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.societies where id=sid and redevelopment) then raise exception 'Redevelopment is not active'; end if;
 return private.participation(sid);
end $$;
revoke all on function public.participation(uuid) from public,anon;
grant execute on function public.participation(uuid) to authenticated;
alter function public.record_participation(uuid,text,jsonb) set schema private;
revoke all on function private.record_participation(uuid,text,jsonb) from public,anon,authenticated;
create function public.record_participation(sid uuid,action text,input jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.societies where id=sid and redevelopment) then raise exception 'Redevelopment is not active'; end if;
 perform private.record_participation(sid,action,input);
end $$;
revoke all on function public.record_participation(uuid,text,jsonb) from public,anon;
grant execute on function public.record_participation(uuid,text,jsonb) to authenticated;
alter function public.status_links(uuid,text,uuid) set schema private;
revoke all on function private.status_links(uuid,text,uuid) from public,anon,authenticated;
create function public.status_links(sid uuid,op text,token uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.societies where id=sid and redevelopment) then raise exception 'Redevelopment is not active'; end if;
 return private.status_links(sid,op,token);
end $$;
revoke all on function public.status_links(uuid,text,uuid) from public,anon;
grant execute on function public.status_links(uuid,text,uuid) to authenticated;

create or replace function public.invite_recipient(sid uuid, invitation_id uuid)
returns text language plpgsql security definer set search_path='' as $$
declare address text;
begin
 if private.my_role(sid) is distinct from 'admin' and not exists (select from private.invitations x where x.id=invitation_id and x.society_id=sid and x.sponsor=auth.uid() and private.can_lease(sid,auth.uid(),x.building_id,x.flat)) then raise exception 'Admin only'; end if;
 select i.email into address from private.invitations i
 join public.memberships m on m.society_id=i.society_id and m.user_id=i.issuer and m.role='admin'
 where i.id=invitation_id and i.society_id=sid and not i.cancelled
 and i.accepted is null and i.expires_at>now();
 if address is null then raise exception 'Invitation unavailable'; end if;
 insert into private.invite_mail values(invitation_id,now())
 on conflict(invitation) do update set requested_at=now()
 where private.invite_mail.requested_at<=now()-interval '1 minute';
 if not found then raise exception 'Retry after a minute'; end if;
 return address;
end $$;
