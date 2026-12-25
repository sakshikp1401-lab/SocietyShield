-- Household requests do not confer membership. Approved invitations use the
-- existing email, password, membership and flat assignment checks.
create table private.family_requests (
 id uuid primary key default gen_random_uuid(),
 sid uuid not null, host uuid not null, wing uuid not null, unit text not null,
 label text not null check(length(label) between 1 and 60),
 email text not null check(length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 relation text not null check(relation in ('Partner','Parent','Adult child','Sibling','Other relative')),
 created timestamptz not null default now(), closed text check(closed in ('Declined','Cancelled')),
 invitation uuid unique references private.invitations,
 foreign key(sid,host) references public.memberships,
 foreign key(sid,wing,unit) references public.flats
);
create unique index family_pending on private.family_requests(sid,host,email) where closed is null and invitation is null;
create table private.contact_cards (
 sid uuid not null, person uuid not null, phone text, emergency_name text, emergency_phone text,
 primary key(sid,person), foreign key(sid,person) references public.memberships,
 check(phone ~ '^[+]?[0-9]{7,15}$'), check(emergency_phone ~ '^[+]?[0-9]{7,15}$'),
 check(length(emergency_name) between 1 and 60),
 check((emergency_name is null)=(emergency_phone is null))
);
alter table private.family_requests enable row level security;
alter table private.contact_cards enable row level security;
revoke all on private.family_requests,private.contact_cards from public,anon,authenticated;

create function private.family_host(s uuid,person uuid,wing uuid,unit text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from public.member_units m join public.residency r using(society_id,user_id)
 where m.society_id=s and m.user_id=person and m.building_id=wing and m.flat=unit and not r.rented)
$$;
revoke all on function private.family_host(uuid,uuid,uuid,text) from public,anon,authenticated;

create function private.close_family_requests() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update private.family_requests f set closed='Cancelled'
 where f.sid=old.society_id and f.host=old.user_id and f.closed is null
 and not exists(select from private.invitations i where i.id=f.invitation and i.accepted is not null);
 update private.invitations i set cancelled=true from private.family_requests f
 where f.invitation=i.id and f.host=old.user_id and f.sid=old.society_id and f.closed='Cancelled'
 and i.accepted is null and not i.cancelled;
 return null;
end $$;
create trigger family_move after update on public.member_units for each row
 when ((old.building_id,old.flat) is distinct from (new.building_id,new.flat)) execute function private.close_family_requests();
create trigger family_rented after update on public.residency for each row
 when (new.rented and not old.rented) execute function private.close_family_requests();
create trigger family_unassign after delete on public.member_units for each row execute function private.close_family_requests();

create function private.verify_family() returns trigger language plpgsql security definer set search_path='' as $$
declare f private.family_requests;
begin
 select * into f from private.family_requests where invitation=new.id;
 if found and (f.closed is not null or not private.family_host(f.sid,f.host,f.wing,f.unit)
  or (new.society_id,new.building_id,new.flat,new.email) is distinct from (f.sid,f.wing,f.unit,f.email)
  or new.role<>'member' or new.occupancy is not null) then raise exception 'Family invitation no longer valid'; end if;
 return new;
end $$;
create trigger family_accept before update of accepted on private.invitations for each row
 when (new.accepted is not null and old.accepted is null) execute function private.verify_family();

create function public.family_desk(sid uuid,op text default 'list',details jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); manager boolean:=private.my_role(sid)='admin';
 u public.member_units; f private.family_requests; i private.invitations;
 mail text:=lower(trim(details->>'email')); delivery uuid; contact private.contact_cards;
begin
 if private.my_role(sid) is null or not private.password_ready() then raise exception 'Membership required'; end if;
 if op='review' and not manager then raise exception 'Admin only'; end if;
 select * into u from public.member_units where society_id=sid and user_id=me for share;
 if op='contact' then
  contact.phone:=nullif(trim(details->>'phone'),'');
  contact.emergency_name:=nullif(trim(details->>'emergency_name'),'');
  contact.emergency_phone:=nullif(trim(details->>'emergency_phone'),'');
  if contact.phone is null and contact.emergency_name is null and contact.emergency_phone is null then
   delete from private.contact_cards where contact_cards.sid=$1 and person=me;
  else
   insert into private.contact_cards values($1,me,contact.phone,contact.emergency_name,contact.emergency_phone)
   on conflict on constraint contact_cards_pkey do update set phone=excluded.phone,emergency_name=excluded.emergency_name,emergency_phone=excluded.emergency_phone;
  end if;
 elsif op='request' then
  if not private.family_host(sid,me,u.building_id,u.flat) then raise exception 'Resident owner or tenant required'; end if;
  if exists(select from public.memberships m join auth.users a on a.id=m.user_id where m.society_id=$1 and lower(a.email)=mail) then raise exception 'Already a member'; end if;
  if exists(select from private.family_requests x where x.sid=$1 and x.host=me and x.email=mail and x.closed is null and x.invitation is null) then raise exception 'Family request already pending'; end if;
  insert into private.family_requests(sid,host,wing,unit,label,email,relation)
  values($1,me,u.building_id,u.flat,trim(details->>'name'),mail,details->>'relation') returning * into f;
 elsif op in ('approve','decline','cancel','resend') then
  select * into f from private.family_requests x where x.id=(details->>'id')::uuid and x.sid=$1 and x.closed is null for update;
  if not found or not (manager or (op='cancel' and f.host=me)) then raise exception 'Request unavailable'; end if;
  if f.invitation is not null then
   select * into i from private.invitations where id=f.invitation for update;
   if i.accepted is not null or i.cancelled or op not in ('cancel','resend') then raise exception 'Invitation already processed'; end if;
  end if;
  if op in ('approve','resend') then
   if not private.family_host(sid,f.host,f.wing,f.unit) then raise exception 'Check flat assignment'; end if;
   if op='resend' then
    if i.id is null or i.expires_at<=now() then raise exception 'Invitation expired'; end if;
    delivery:=i.id;
   else
    if exists(select from public.memberships m join auth.users a on a.id=m.user_id where m.society_id=$1 and lower(a.email)=f.email) then raise exception 'Already a member'; end if;
    update private.invitations set cancelled=true where society_id=$1 and email=f.email and accepted is null and not cancelled and expires_at<=now();
    if exists(select from private.invitations where society_id=$1 and email=f.email and accepted is null and not cancelled) then raise exception 'Invitation already pending'; end if;
    insert into private.invitations(society_id,issuer,email,full_name,role,building_id,flat)
    values($1,me,f.email,f.label,'member',f.wing,f.unit) returning id into delivery;
    update private.family_requests set invitation=delivery where id=f.id;
   end if;
  else
   if i.id is not null then update private.invitations set cancelled=true where id=i.id; end if;
   update private.family_requests set closed=case when op='cancel' then 'Cancelled' else 'Declined' end where id=f.id;
  end if;
 elsif op is null or op not in ('list','review') then raise exception 'Unknown action';
 end if;
 if op in ('request','approve','decline','cancel') then
  insert into public.activity(society_id,actor,entity,record) values($1,me,'family',jsonb_build_object('action',op,'request',f.id));
 end if;
 return jsonb_build_object('delivery',delivery,'eligible',private.family_host(sid,me,u.building_id,u.flat),
 'contact',(select to_jsonb(c)-'sid'-'person' from private.contact_cards c where c.sid=$1 and c.person=me),
 'contacts',case when op='review' and manager then coalesce((select jsonb_agg(jsonb_build_object(
 'name',private.resident_name($1,c.person),'phone',c.phone,'emergency_name',c.emergency_name,'emergency_phone',c.emergency_phone,
 'flat',concat_ws(' · ',b.name,m.flat))) from private.contact_cards c left join public.member_units m on m.society_id=c.sid and m.user_id=c.person
 left join public.buildings b on b.society_id=m.society_id and b.id=m.building_id where c.sid=$1),'[]') else '[]'::jsonb end,
 'family',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'host',private.resident_name($1,x.host),
 'flat',b.name||' · '||x.unit,'name',coalesce(private.resident_name($1,v.accepted),x.label),
 'email',case when x.host=me or manager then x.email end,'relation',x.relation,
 'state',case when v.accepted is not null then case when exists(select from public.member_units m where m.society_id=x.sid and m.user_id=v.accepted and m.building_id=x.wing and m.flat=x.unit) then 'Joined' else 'Moved' end
 when x.closed is not null then x.closed when v.cancelled then 'Cancelled' when v.expires_at<=now() then 'Expired'
 when v.id is not null then 'Invited' else 'Pending' end) order by x.created desc)
 from private.family_requests x join public.buildings b on b.society_id=x.sid and b.id=x.wing left join private.invitations v on v.id=x.invitation
 where x.sid=$1 and ((manager and op='review') or x.host=me or v.accepted=me)),'[]'));
end $$;
revoke all on function public.family_desk(uuid,text,jsonb) from public,anon;
grant execute on function public.family_desk(uuid,text,jsonb) to authenticated;
