alter table public.societies add column helpers_enabled boolean not null default true, add column safety_enabled boolean not null default true;

create table private.house_staff(
 id uuid primary key default gen_random_uuid(),sid uuid not null,wing uuid not null,unit text not null,
 foreign key(sid,wing,unit) references public.flats,
 label text not null check(length(label) between 1 and 80), job text not null check(job in ('Housekeeping','Cook','Driver','Caregiver','Other')),
 status text not null check(status in ('Pending','Approved','Removed')), applicant uuid not null, approved_by uuid, removed_by uuid,
 created timestamptz not null default now()
);
create unique index staff_once on private.house_staff(sid,wing,unit,lower(label),job) where status<>'Removed';
create table private.staff_visits(
 id uuid primary key default gen_random_uuid(), assignment uuid not null references private.house_staff,
 arrival timestamptz not null default clock_timestamp(), recorded_by uuid not null, departure timestamptz, closed_by uuid
);
create unique index one_visit on private.staff_visits(assignment) where departure is null;
create index visit_log on private.staff_visits(assignment,arrival desc);
create table private.safety_calls(
 id uuid primary key default gen_random_uuid(),sid uuid not null references public.societies,
 sender uuid not null, category text not null check(category in ('Fire','Medical emergency','Security emergency','Other')),
 place text not null check(length(place) between 1 and 120),
 created timestamptz not null default now(), taken timestamptz, responder uuid, ended timestamptz, closed_by uuid
);
create unique index open_call on private.safety_calls(sid,sender) where ended is null;
create index call_history on private.safety_calls(sid,created desc);
create table private.trusted_numbers(
 sid uuid, person uuid, primary key(sid,person), foreign key(sid,person) references public.memberships on delete cascade,
 label text not null check(length(label) between 1 and 60), phone text not null check(phone ~ '^[+]?[0-9]{7,15}$')
);
alter table private.house_staff enable row level security;
alter table private.staff_visits enable row level security;
alter table private.safety_calls enable row level security;
alter table private.trusted_numbers enable row level security;
revoke all on private.house_staff,private.staff_visits,private.safety_calls,private.trusted_numbers from public,anon,authenticated;

create function public.resident_services(sid uuid,op text,details jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); r public.society_role:=private.my_role($1);
 admin boolean:=coalesce(r='admin',false); guard boolean:=false; can_respond boolean;
 home public.member_units; resident boolean; cfg public.societies;
 h private.house_staff; c private.safety_calls;
 target uuid:=(details->>'id')::uuid; k text:=details->>'kind'; msg text;
begin
 if not private.password_ready() then raise exception 'Sign in first'; end if;
 select * into cfg from public.societies where id=$1;
 if not found then raise exception 'Unavailable'; end if;
 guard:=cfg.gate_enabled and private.on_duty($1);
 if r is null and not guard then raise exception 'Access denied'; end if;
 can_respond:=guard or admin or coalesce(r='committee',false);
 if op='locate' then select a.kind into k from private.alerts a where a.sid=$1 and a.recipient=me and a.notice=target; end if;
 if not coalesce((k='helpers' and cfg.helpers_enabled) or (k='safety' and cfg.safety_enabled),false) then raise exception 'Unavailable'; end if;
 if op='locate' then return to_jsonb(k); end if;
 select * into home from public.member_units u where u.society_id=$1 and u.user_id=me for share;
 resident:=home.flat is not null and not exists(select from public.residency p where p.society_id=$1 and p.user_id=me and p.rented);
 if k='helpers' then
 if op='list' then
 return jsonb_build_object('canRequest',resident,
 'flats',case when admin then coalesce((select jsonb_agg(jsonb_build_object('wing',f.building_id,'unit',f.number,'label',b.name||' · '||f.number) order by b.name,f.number)
 from public.flats f join public.buildings b on b.id=f.building_id where f.society_id=$1),'[]') else '[]'::jsonb end,
 'staff',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'label',x.label,'job',x.job,'status',x.status,'flat',b.name||' · '||x.unit,
 'canRemove',admin or (resident and home.building_id=x.wing and home.flat=x.unit),
 'visits',coalesce((select jsonb_agg(jsonb_build_object('arrival',v.arrival,'departure',v.departure) order by v.arrival desc) from private.staff_visits v where v.assignment=x.id and (v.departure is null or v.arrival>now()-case when guard then interval '1 day' else interval '30 days' end)),'[]'))
 order by x.label) from private.house_staff x join public.buildings b on b.id=x.wing where x.sid=$1 and x.status<>'Removed' and (admin or (guard and x.status='Approved') or (resident and home.building_id=x.wing and home.flat=x.unit))),'[]'));
 elsif op='add' and (admin or resident) then
 insert into private.house_staff(sid,wing,unit,label,job,status,applicant,approved_by)
 values($1,case when admin then (details->>'wing')::uuid else home.building_id end,case when admin then details->>'unit' else home.flat end,trim(details->>'label'),details->>'job',case when admin then 'Approved' else 'Pending' end,me,case when admin then me end)
 returning * into h;
 else
 select * into h from private.house_staff x where x.sid=$1 and x.id=target and x.status<>'Removed' for update;
 if not found then raise exception 'Unavailable'; end if;
 if op='approve' and admin and h.status='Pending' then
 update private.house_staff set status='Approved',approved_by=me where id=target;
 elsif op='remove' and (admin or (resident and home.building_id=h.wing and home.flat=h.unit)) then
 update private.house_staff set status='Removed',removed_by=me where id=target;
 if exists(select from private.staff_visits where assignment=target and departure is null) then raise exception 'Check out first'; end if;
 elsif op='in' and (admin or guard) and h.status='Approved' then
 insert into private.staff_visits(assignment,recorded_by) values(target,me);
 elsif op='out' and (admin or guard) and h.status='Approved' then
 update private.staff_visits set departure=clock_timestamp(),closed_by=me where assignment=target and departure is null;
 if not found then raise exception 'Not checked in'; end if;
 else raise exception 'Access denied'; end if;
 end if;
 msg:=case op when 'in' then 'Staff arrival' when 'out' then 'Staff departure' when 'approve' then 'Staff approved' when 'remove' then 'Staff removed' else 'Staff assignment' end;
 else
 if op='list' then
 return jsonb_build_object('contact',(select jsonb_build_object('label',n.label,'phone',n.phone) from private.trusted_numbers n where n.sid=$1 and n.person=me),
 'calls',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'mine',x.sender=me,'name',private.resident_name($1,x.sender),'category',x.category,'place',x.place,'created',x.created,'taken',x.taken,'assigned',coalesce(x.responder=me,false),'ended',x.ended)
 order by x.ended nulls first,x.created desc) from private.safety_calls x where x.sid=$1 and (x.sender=me or can_respond) and (x.ended is null or (not guard and x.ended>now()-interval '7 days'))),'[]'));
 elsif op='contact' and r is not null then
 delete from private.trusted_numbers n where n.sid=$1 and n.person=me;
 if coalesce(details->>'phone','')<>'' then
 insert into private.trusted_numbers values($1,me,trim(details->>'label'),details->>'phone');
 end if;
 return 'true';
 elsif op='raise' and r is not null then
 if exists(select from private.safety_calls x where x.sid=$1 and x.sender=me and x.created>now()-interval '30 seconds') then raise exception 'Recent request'; end if;
 insert into private.safety_calls(sid,sender,category,place) values($1,me,details->>'category',trim(details->>'place')) returning * into c;
 msg:='SOS';
 else
 select * into c from private.safety_calls x where x.sid=$1 and x.id=target and x.ended is null for update;
 if not found then raise exception 'Unavailable'; end if;
 if op='take' and can_respond and c.sender<>me and c.taken is null then
 update private.safety_calls set taken=now(),responder=me where id=target;
 msg:='SOS acknowledged';
 elsif op='close' and (admin or c.sender=me or coalesce(c.responder=me,false)) then
 update private.safety_calls set ended=now(),closed_by=me where id=target;
 msg:='SOS closed';
 else raise exception 'Access denied'; end if;
 end if;
 end if;
 insert into private.alerts(sid,recipient,notice,kind,summary)
 select $1,m.user_id,gen_random_uuid(),k,msg from public.memberships m
 left join public.member_units u using(society_id,user_id)
 left join public.residency p using(society_id,user_id)
 left join private.alert_preferences a on a.sid=$1 and a.recipient=m.user_id
 where m.society_id=$1 and m.user_id<>me and (a.tags is null or (case k when 'helpers' then 'Staff' else 'Safety' end)=any(a.tags)) and
 ((k='helpers' and ((op='add' and m.role='admin') or (u.building_id=h.wing and u.flat=h.unit and not coalesce(p.rented,false))))
 or (k='safety' and (m.user_id=c.sender or m.role in ('admin','committee'))));
 return 'true';
end $$;
revoke all on function public.resident_services(uuid,text,jsonb) from public,anon;
grant execute on function public.resident_services(uuid,text,jsonb) to authenticated;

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
 elsif action in ('helpers','safety','amenities','accounts','gate','billing','events','outages','parking','complaints','chat','documents','announcements','redevelopment','water') and enabled is not null then
  select * into s from public.societies where id=target for update;
  if not found then raise exception 'Unknown society'; end if;
  update public.societies set helpers_enabled=case when action='helpers' then enabled else helpers_enabled end, safety_enabled=case when action='safety' then enabled else safety_enabled end, amenities_enabled=case when action='amenities' then enabled else amenities_enabled end, accounts_enabled=case when action='accounts' then enabled else accounts_enabled end, gate_enabled=case when action='gate' then enabled else gate_enabled end, billing_enabled=case when action='billing' then enabled else billing_enabled end, events_enabled=case when action='events' then enabled else events_enabled end, outages_enabled=case when action='outages' then enabled else outages_enabled end, parking_enabled=case when action='parking' then enabled else parking_enabled end, complaints_enabled=case when action='complaints' then enabled else complaints_enabled end,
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
 'modules',jsonb_build_object('helpers',x.helpers_enabled,'safety',x.safety_enabled,'amenities',x.amenities_enabled,'accounts',x.accounts_enabled,'gate',x.gate_enabled,'billing',x.billing_enabled,'events',x.events_enabled,'outages',x.outages_enabled,'parking',x.parking_enabled,'complaints',x.complaints_enabled,'chat',x.chat_enabled,'announcements',x.notices_enabled,'documents',x.documents_enabled,
 'water',x.sensor_water,'redevelopment',x.redevelopment)) order by x.name,x.id) from public.societies x),'[]'));
end $$;

alter table private.alert_preferences drop constraint alert_preferences_tags_check;
alter table private.alert_preferences add constraint alert_preferences_tags_check check(tags <@ array['General','Celebration','Event','Water','MSEB','Renewal','Chat','Complaints','Parking','Visitors','Bills','Staff','Safety'] and cardinality(tags)<=13);
-- Respect saved opt-outs. Accounts without preferences get the new category by default.

create or replace function private.extra_web_jobs() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into private.alert_jobs(device,recipient,notice)
 select d.id,r.recipient,r.notice from added r join private.alert_devices d on d.recipient=r.recipient
 where d.transport='web' and r.kind in ('chat','reply','poll','agreement','complaint','parking','gate','billing','events','outages','helpers','safety') on conflict do nothing;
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
 'tags',coalesce((select p.tags from private.alert_preferences p where p.sid=$1 and p.recipient=me),array['General','Celebration','Event','Water','MSEB','Renewal','Chat','Complaints','Parking','Visitors','Bills','Staff','Safety']),
 'unread',(select count(*) from private.alerts a where a.sid=$1 and a.recipient=me and not a.seen),
 'items',coalesce((select jsonb_agg(q) from (
 select a.notice id,a.expiry,a.kind,coalesce(b.title,a.summary) title,coalesce(b.posted_by,a.sender) posted_by,b.posted_flat,a.created created_at,a.seen,b.translations from private.alerts a left join public.board_entries b on b.id=a.notice and b.society_id=a.sid
 where a.sid=$1 and a.recipient=me order by a.seen,a.created desc limit 50) q),'[]'::jsonb)) into result;
 return result;
end $$;
