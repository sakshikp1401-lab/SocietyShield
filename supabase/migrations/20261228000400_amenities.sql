alter table public.societies add column amenities_enabled boolean not null default true;
create table private.amenities(
 id uuid primary key default gen_random_uuid(), sid uuid not null references public.societies,
 label text not null check(length(label) between 1 and 65), capacity int not null check(capacity between 1 and 10000),
 opens time not null, closes time not null check(closes>opens), active boolean not null default true,
 unique(sid,id)
);
create unique index amenity_label on private.amenities(sid,lower(label));
create table private.reservations(
 id uuid primary key default gen_random_uuid(), sid uuid not null, venue uuid not null, person uuid not null,
 day date not null, begins time not null, ends time not null check(ends>begins),
 people int not null check(people>0), purpose text not null check(length(purpose) between 1 and 120),
 created timestamptz not null default now(), cancelled timestamptz, cancelled_by uuid,
 foreign key(sid,venue) references private.amenities(sid,id)
);
create index booking_calendar on private.reservations(sid,venue,day);
alter table private.amenities enable row level security;
alter table private.reservations enable row level security;
revoke all on private.amenities,private.reservations from public,anon,authenticated;

create function public.amenity_desk(sid uuid,op text,details jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); r public.society_role:=private.my_role($1);
 local_now timestamp:=clock_timestamp() at time zone 'Asia/Kolkata';
 d date:=(details->>'day')::date; start_at time:=(details->>'start')::time; end_at time:=(details->>'end')::time;
 v private.amenities; b private.reservations;
begin
 if r is null or not private.password_ready() or not exists(select from public.societies where id=$1 and amenities_enabled) then raise exception 'Amenities unavailable'; end if;
 if op='list' then
 return jsonb_build_object('venues',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'label',x.label,'capacity',x.capacity,'opens',to_char(x.opens,'HH24:MI'),'closes',to_char(x.closes,'HH24:MI'),'active',x.active) order by x.label) from private.amenities x where x.sid=$1),'[]'),
 'bookings',coalesce((select jsonb_agg(jsonb_build_object('day',q.day,'start',to_char(q.begins,'HH24:MI'),'end',to_char(q.ends,'HH24:MI'),'venue',q.venue,'mine',q.person=me,'cancelled',q.cancelled is not null,'upcoming',q.day+q.begins>local_now) ||
 case when q.person=me or r='admin' then jsonb_build_object('id',q.id,'name',private.resident_name($1,q.person),'purpose',q.purpose,'people',q.people) else '{}'::jsonb end order by q.day,q.begins)
 from private.reservations q where q.sid=$1 and ((q.day>=local_now::date and q.cancelled is null) or ((q.person=me or r='admin') and q.day>=local_now::date-30))),'[]'));
 elsif op='add' and r='admin' then
 insert into private.amenities(sid,label,capacity,opens,closes) values($1,trim(details->>'label'),(details->>'capacity')::int,start_at,end_at) returning * into v;
 return to_jsonb(v.id);
 elsif op='cancel' then
 update private.reservations q set cancelled=now(),cancelled_by=me where q.sid=$1 and q.id=(details->>'id')::uuid and q.cancelled is null and q.day+q.begins>local_now and (q.person=me or r='admin') returning * into b;
 if not found then raise exception 'Cannot cancel'; end if;
 return to_jsonb(b.id);
 end if;
 select * into v from private.amenities x where x.sid=$1 and x.id=(details->>'venue')::uuid for update;
 if not found then raise exception 'Unknown amenity'; end if;
 if op='toggle' and r='admin' then
 update private.amenities x set active=not x.active where x.id=v.id;
 return to_jsonb(v.id);
 end if;
 if op is distinct from 'book' or not v.active or d+start_at<=local_now or d>local_now::date+90 or start_at<v.opens or end_at>v.closes or (details->>'people')::int>v.capacity then raise exception 'Invalid reservation'; end if;
 if exists(select from private.reservations q where q.venue=v.id and q.day=d and q.cancelled is null and q.begins<end_at and q.ends>start_at) then raise exception 'Time unavailable'; end if;
 insert into private.reservations(sid,venue,person,day,begins,ends,people,purpose)
 values($1,v.id,me,d,start_at,end_at,(details->>'people')::int,trim(details->>'purpose')) returning * into b;
 return to_jsonb(b.id);
end $$;
revoke all on function public.amenity_desk(uuid,text,jsonb) from public,anon;
grant execute on function public.amenity_desk(uuid,text,jsonb) to authenticated;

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
 elsif action in ('amenities','accounts','gate','billing','events','outages','parking','complaints','chat','documents','announcements','redevelopment','water') and enabled is not null then
  select * into s from public.societies where id=target for update;
  if not found then raise exception 'Unknown society'; end if;
  update public.societies set amenities_enabled=case when action='amenities' then enabled else amenities_enabled end, accounts_enabled=case when action='accounts' then enabled else accounts_enabled end, gate_enabled=case when action='gate' then enabled else gate_enabled end, billing_enabled=case when action='billing' then enabled else billing_enabled end, events_enabled=case when action='events' then enabled else events_enabled end, outages_enabled=case when action='outages' then enabled else outages_enabled end, parking_enabled=case when action='parking' then enabled else parking_enabled end, complaints_enabled=case when action='complaints' then enabled else complaints_enabled end,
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
 'modules',jsonb_build_object('amenities',x.amenities_enabled,'accounts',x.accounts_enabled,'gate',x.gate_enabled,'billing',x.billing_enabled,'events',x.events_enabled,'outages',x.outages_enabled,'parking',x.parking_enabled,'complaints',x.complaints_enabled,'chat',x.chat_enabled,'announcements',x.notices_enabled,'documents',x.documents_enabled,
 'water',x.sensor_water,'redevelopment',x.redevelopment)) order by x.name,x.id) from public.societies x),'[]'));
end $$;
