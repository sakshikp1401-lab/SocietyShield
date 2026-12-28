-- A slot is reserved for a flat independently of physical occupancy.
alter table public.societies add column parking_enabled boolean not null default true;
create table private.parking_slots(
 sid uuid references public.societies, id uuid default gen_random_uuid(),
 label text not null check(length(label) between 1 and 30), visitor boolean not null,
 wing uuid, unit text, primary key(sid,id), unique(sid,label),
 foreign key(sid,wing,unit) references public.flats,
 check((wing is null)=(unit is null) and (not visitor or wing is null))
);
create table private.parking_entries(
 sid uuid not null, id uuid default gen_random_uuid(), primary key(sid,id),
 plate text not null check(plate ~ '^[A-Z0-9]{4,16}$' and plate ~ '[0-9]'),
 wheels int not null check(wheels in (2,4)), owner_id uuid,
 wing uuid not null, unit text not null, slot uuid, arrival timestamptz, departed timestamptz,
 foreign key(sid,slot) references private.parking_slots,
 foreign key(sid,wing,unit) references public.flats,
 foreign key(sid,owner_id) references public.memberships,
 check(owner_id is not null or (slot is not null and arrival is not null))
);
create unique index parking_active_plate on private.parking_entries(sid,plate) where departed is null;
create unique index parking_active_space on private.parking_entries(sid,slot) where departed is null;
alter table private.parking_slots enable row level security;
alter table private.parking_entries enable row level security;
revoke all on private.parking_slots,private.parking_entries from public,anon,authenticated;

-- A vehicle cannot keep using its former flat's allocation after a move.
create function private.parking_move() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and old.building_id=new.building_id and old.flat=new.flat then return null; end if;
 update private.parking_entries set departed=now() where sid=old.society_id and owner_id=old.user_id and departed is null;
 return null;
end $$;
create trigger parking_move after delete or update of building_id,flat on public.member_units
 for each row execute function private.parking_move();

create function public.parking_desk(sid uuid,op text default 'list',details jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); r public.society_role:=private.my_role($1);
 s private.parking_slots; v private.parking_entries; home public.member_units;
 space_id uuid:=(details->>'slot')::uuid; entry_id uuid:=(details->>'entry')::uuid;
 w uuid:=(details->>'wing')::uuid; f text:=details->>'unit';
 reg text:=upper(regexp_replace(details->>'plate','[ -]','','g'));
 reason text:=details->>'reason'; event_id uuid:=gen_random_uuid();
begin
 if r is null or not private.password_ready() then raise exception 'Membership required'; end if;
 if not exists(select from public.societies where id=$1 and parking_enabled) then raise exception 'Parking unavailable'; end if;
 if op='locate' then return to_jsonb(exists(select from private.alerts a where a.sid=$1 and a.recipient=me and a.notice=(details->>'id')::uuid and a.kind='parking')); end if;
 select * into home from public.member_units u where u.society_id=$1 and u.user_id=me for share;
 if op='list' then
 return jsonb_build_object('home',home.flat,
 'flats',case when r in ('admin','committee') then coalesce((select jsonb_agg(jsonb_build_object('wing',b.id,'unit',x.number,'label',b.name||' · '||x.number) order by b.name,x.number)
 from public.flats x join public.buildings b on b.id=x.building_id where x.society_id=$1),'[]') else '[]'::jsonb end,
 'slots',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'label',p.label,'visitor',p.visitor,'reserved',p.wing is not null,
 'mine',p.wing=home.building_id and p.unit=home.flat,'occupied',e.id is not null,
 'flat',case when r in ('admin','committee') or (p.wing=home.building_id and p.unit=home.flat) then b.name||' · '||p.unit end) order by p.label)
 from private.parking_slots p left join private.parking_entries e on e.sid=p.sid and e.slot=p.id and e.departed is null
 left join public.buildings b on b.id=p.wing where p.sid=$1),'[]'),
 'vehicles',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'plate',e.plate,'wheels',e.wheels,'slot',e.slot,'arrival',e.arrival,'departed',e.departed,
 'flat',b.name||' · '||e.unit,'owner',private.resident_name($1,e.owner_id),'occupancy',a.occupancy,'visitor',e.owner_id is null) order by e.departed nulls first,e.plate)
 from private.parking_entries e join public.buildings b on b.id=e.wing left join public.residency a on a.society_id=e.sid and a.user_id=e.owner_id
 where e.sid=$1 and ((e.owner_id is not null and e.departed is null and (e.owner_id=me or r='admin')) or
 (e.owner_id is null and r in ('admin','committee') and (e.departed is null or e.departed>now()-interval '7 days')))),'[]'));
 end if;
 if op='add' and r='admin' then
 insert into private.parking_slots(sid,label,visitor) values($1,upper(trim(details->>'label')),coalesce((details->>'visitor')::boolean,false)) returning * into s;
 return to_jsonb(s.id);
 elsif op='register' and home.flat is not null then
 insert into private.parking_entries(sid,plate,wheels,owner_id,wing,unit)
 values($1,reg,(details->>'wheels')::int,me,home.building_id,home.flat) returning * into v;
 return to_jsonb(v.id);
 elsif op in ('leave','remove','checkout','park') then
 select * into v from private.parking_entries e where e.sid=$1 and e.id=entry_id and e.departed is null for update;
 if not found then raise exception 'Vehicle unavailable'; end if;
 if op='checkout' and v.owner_id is null and r in ('admin','committee') then
 update private.parking_entries e set departed=now() where e.sid=$1 and e.id=v.id;
 return to_jsonb(v.id);
 end if;
 if v.owner_id is null or (v.owner_id<>me and r<>'admin') then raise exception 'Vehicle unavailable'; end if;
 if op='leave' and v.slot is not null then
 update private.parking_entries e set slot=null,arrival=null where e.sid=$1 and e.id=v.id;
 return to_jsonb(v.id);
 elsif op='remove' and v.slot is null then
 delete from private.parking_entries e where e.sid=$1 and e.id=v.id;
 return to_jsonb(v.id);
 end if;
 end if;
 select * into s from private.parking_slots p where p.sid=$1 and p.id=space_id for update;
 if not found then raise exception 'Slot unavailable'; end if;
 if op='report' and reason in ('Blocked access','Unauthorised vehicle','Damage') then
 select * into v from private.parking_entries e where e.sid=$1 and e.slot=s.id and e.departed is null;
 insert into private.alerts(sid,recipient,notice,kind,summary,snippet)
 select $1,m.user_id,event_id,'parking','Parking · '||s.label||' · '||reason,null
 from public.memberships m left join public.member_units u using(society_id,user_id)
 left join private.alert_preferences a on a.sid=m.society_id and a.recipient=m.user_id
 where m.society_id=$1 and m.user_id<>me and (m.role='admin' or (u.building_id=coalesce(s.wing,v.wing) and u.flat=coalesce(s.unit,v.unit)))
 and (a.tags is null or 'Parking'=any(a.tags));
 if not found then raise exception 'No recipients'; end if;
 return to_jsonb(event_id);
 end if;
 if exists(select from private.parking_entries e where e.sid=$1 and e.slot=s.id and e.departed is null) then raise exception 'Slot occupied'; end if;
 if op in ('assign','release') and r='admin' and not s.visitor then
 if op='release' then w:=null;f:=null;
 elsif w is null or f is null or s.wing is not null then raise exception 'Choose a free slot and flat'; end if;
 update private.parking_slots p set wing=w,unit=f where p.sid=$1 and p.id=s.id;
 elsif op='park' and not s.visitor and v.slot is null and v.wing=s.wing and v.unit=s.unit then
 update private.parking_entries e set slot=s.id,arrival=now() where e.sid=$1 and e.id=v.id;
 elsif op='visit' and r in ('admin','committee') and s.visitor then
 insert into private.parking_entries(sid,plate,wheels,wing,unit,slot,arrival) values($1,reg,(details->>'wheels')::int,w,f,s.id,now());
 else raise exception 'Action unavailable'; end if;
 return to_jsonb(s.id);
end $$;
revoke all on function public.parking_desk(uuid,text,jsonb) from public,anon;
grant execute on function public.parking_desk(uuid,text,jsonb) to authenticated;

alter table private.alert_preferences drop constraint alert_preferences_tags_check;
alter table private.alert_preferences add constraint alert_preferences_tags_check check(tags <@ array['General','Celebration','Event','Water','MSEB','Renewal','Chat','Complaints','Parking'] and cardinality(tags)<=9);
-- Respect saved opt-outs. Accounts without preferences get the new category by default.

create or replace function private.extra_web_jobs() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into private.alert_jobs(device,recipient,notice)
 select d.id,r.recipient,r.notice from added r join private.alert_devices d on d.recipient=r.recipient
 where d.transport='web' and r.kind in ('chat','reply','poll','agreement','complaint','parking') on conflict do nothing;
 if found then
  begin perform private.send_web(); exception when others then raise warning 'Web dispatch deferred'; end;
 end if;
 return null;
end $$;
create or replace function public.alert_inbox(sid uuid, tags text[] default null, opened uuid default null, clear_all boolean default false, installation uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); result jsonb;
begin
 if private.my_role($1) is null then raise exception 'Membership required'; end if;
 if $2 is not null then
  insert into private.alert_preferences values($1,me,$2)
  on conflict on constraint alert_preferences_pkey do update set tags=excluded.tags;
 end if;
 if $3 is not null or $4 then
  update private.alerts a set seen=true where a.sid=$1 and a.recipient=me and ($4 or a.notice=$3) and not a.seen;
 end if;
 select jsonb_build_object(
 'enabled',exists(select from private.alert_devices d where d.recipient=me and d.installation=$5),
 'tags',coalesce((select p.tags from private.alert_preferences p where p.sid=$1 and p.recipient=me),array['General','Celebration','Event','Water','MSEB','Renewal','Chat','Complaints','Parking']),
 'unread',(select count(*) from private.alerts a where a.sid=$1 and a.recipient=me and not a.seen),
 'items',coalesce((select jsonb_agg(q) from (
 select a.notice id,a.expiry,a.kind,coalesce(b.title,a.summary) title,coalesce(b.posted_by,a.sender) posted_by,b.posted_flat,a.created created_at,a.seen,b.translations from private.alerts a left join public.board_entries b on b.id=a.notice and b.society_id=a.sid
 where a.sid=$1 and a.recipient=me order by a.seen,a.created desc limit 50) q),'[]'::jsonb)) into result;
 return result;
end $$;
create or replace function public.platform_manage(target uuid default null, action text default 'list', enabled boolean default null, reason text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.registrations; s public.societies;
begin
 if not private.password_ready() or not exists(select from private.platform_admins where person=auth.uid()) then raise exception 'Super Admin only'; end if;
 if action in ('approve','decline') then
  select * into r from private.registrations where id=target and state='pending' for update;
  if not found then raise exception 'This request has already been reviewed or is unavailable'; end if;
  if action='approve' then
   insert into public.societies(id,name,address,redevelopment) values(r.id,r.name,r.address,r.underway);
   insert into public.memberships(society_id,user_id,role) values(r.id,r.applicant,'admin');
   update private.registrations set state='approved' where id=target;
  else
   if coalesce(length(trim(reason)),0) not between 1 and 300 then raise exception 'Enter a reason (1–300 characters)'; end if;
   update private.registrations set state='declined',reason=trim($4) where id=target;
  end if;
 elsif action in ('parking','complaints','chat','documents','announcements','redevelopment','water') and enabled is not null then
  select * into s from public.societies where id=target for update;
  if not found then raise exception 'Unknown society'; end if;
  update public.societies set parking_enabled=case when action='parking' then enabled else parking_enabled end, complaints_enabled=case when action='complaints' then enabled else complaints_enabled end,
   chat_enabled=case when action='chat' then enabled else chat_enabled end,
   documents_enabled=case when action='documents' then enabled else documents_enabled end,
   notices_enabled=case when action='announcements' then enabled else notices_enabled end,
   redevelopment=case when action='redevelopment' then enabled else redevelopment end,
   sensor_water=case when action='water' then enabled else sensor_water end where id=target;
  if action='redevelopment' and not enabled then update private.status_shares set revoked=true where society_id=target; end if;
  if enabled then delete from public.service_requests where society_id=target and service=action; end if;
 elsif action is distinct from 'list' then raise exception 'Invalid platform action';
 end if;
 if action<>'list' then insert into private.platform_log(target,action,enabled) values($1,$2,$3); end if;
 return jsonb_build_object(
 'requests',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'address',a.address,'email',u.email,
 'submitted',a.submitted,'underway',a.underway) order by a.submitted) from private.registrations a join auth.users u on u.id=a.applicant where a.state='pending'),'[]'),
 'societies',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'name',x.name,'address',x.address,
 'members',(select count(*) from public.memberships where society_id=x.id),
 'flats',(select count(*) from public.flats where society_id=x.id),
 'requested',array(select service from public.service_requests where society_id=x.id),
 'modules',jsonb_build_object('parking',x.parking_enabled,'complaints',x.complaints_enabled,'chat',x.chat_enabled,'announcements',x.notices_enabled,'documents',x.documents_enabled,
 'water',x.sensor_water,'redevelopment',x.redevelopment)) order by x.name,x.id) from public.societies x),'[]'));
end $$;
