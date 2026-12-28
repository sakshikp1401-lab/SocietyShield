alter table public.societies
 add column gate_enabled boolean not null default true,
 add column billing_enabled boolean not null default true,
 add column events_enabled boolean not null default true,
 add column outages_enabled boolean not null default true;
create table private.operations(
 id uuid primary key default gen_random_uuid(), sid uuid not null references public.societies,
 kind text not null check(kind in ('gate','billing','events','outages')),
 wing uuid, unit text, foreign key(sid,wing,unit) references public.flats,
 check((wing is not null and unit is not null)=(kind in ('gate','billing'))),
 title text not null check(length(trim(title)) between 1 and 100),
 note text not null check(length(trim(note)) between 1 and 600),
 status text not null, created timestamptz not null default now(),
 due date, amount numeric(12,2), receipt text, starts timestamptz, ends timestamptz,
 check(kind<>'billing' or (amount is not null and amount>0 and amount<10000000000 and due is not null)),
 check(kind not in ('events','outages') or (starts is not null and isfinite(starts))),
 check(kind<>'outages' or (ends is not null and ends>starts and isfinite(ends)))
);
create index operations_by_society on private.operations(sid,kind,created desc);
create unique index bill_once on private.operations(sid,wing,unit,lower(title),due) where kind='billing' and status<>'Cancelled';
create table private.operation_history(
 id uuid primary key default gen_random_uuid(), item uuid not null references private.operations,
 actor uuid not null, action text not null, recorded timestamptz not null default clock_timestamp()
);
create index operation_timeline on private.operation_history(item,recorded);
create table private.event_responses(
 item uuid references private.operations, person uuid, answer text not null check(answer in ('Yes','No','Maybe')),
 primary key(item,person)
);
alter table private.operations enable row level security;
alter table private.operation_history enable row level security;
alter table private.event_responses enable row level security;
revoke all on private.operations,private.operation_history,private.event_responses from public,anon,authenticated;

create function public.society_ops(sid uuid,op text,details jsonb default '{}') returns jsonb
 language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); r public.society_role:=private.my_role($1); staff boolean:=r in ('admin','committee');
 k text:=details->>'kind'; rec private.operations; target uuid:=(details->>'id')::uuid;
 home public.member_units; resident boolean; owns boolean; notice_id uuid; category text;
begin
 if r is null or not private.password_ready() then raise exception 'Membership required'; end if;
 if op='locate' then select a.kind into k from private.alerts a where a.sid=$1 and a.recipient=me and a.notice=target; end if;
 if not exists(select from public.societies where id=$1 and case k when 'gate' then gate_enabled when 'billing' then billing_enabled when 'events' then events_enabled when 'outages' then outages_enabled else false end)
 then raise exception 'Module unavailable'; end if;
 if op='locate' then return to_jsonb(k); end if;
 select * into home from public.member_units u where u.society_id=$1 and u.user_id=me for share;
 resident:=home.flat is not null and not exists(select from public.residency p where p.society_id=$1 and p.user_id=me and p.rented);
 owns:=exists(select from public.residency p where p.society_id=$1 and p.user_id=me and p.occupancy='owner');
 if op='list' then
 return jsonb_build_object('flats',case when (k='gate' and staff) or (k='billing' and r='admin') then
 coalesce((select jsonb_agg(jsonb_build_object('wing',x.building_id,'unit',x.number,'label',b.name||' · '||x.number) order by b.name,x.number)
 from public.flats x join public.buildings b on x.building_id=b.id where x.society_id=$1),'[]') else '[]'::jsonb end,
 'items',coalesce((select jsonb_agg(jsonb_build_object(
 'id',o.id,'title',o.title,'note',o.note,'status',o.status,'created',o.created,'starts',o.starts,'ends',o.ends,
 'flat',b.name||' · '||o.unit,'due',o.due,'amount',o.amount,'receipt',o.receipt,
 'canApprove',resident and o.wing=home.building_id and o.unit=home.flat and o.created>now()-interval '30 minutes',
 'history',(select jsonb_agg(jsonb_build_object('action',h.action,'time',h.recorded,'name',private.resident_name($1,h.actor)) order by h.recorded) from private.operation_history h where h.item=o.id),
 'answer',(select e.answer from private.event_responses e where e.item=o.id and e.person=me),
 'counts',(select jsonb_object_agg(c.answer,c.total) from (select answer,count(*) total from private.event_responses where item=o.id group by answer)c)
 ) order by o.created desc) from private.operations o left join public.buildings b on b.id=o.wing where o.sid=$1 and o.kind=k and
 (k in ('events','outages') or r='admin' or (k='gate' and staff) or
 (o.wing=home.building_id and o.unit=home.flat and ((k='gate' and resident) or (k='billing' and owns))))),'[]'));
 end if;
 if op='create' then
 if not staff or (k='billing' and r<>'admin') then raise exception 'Staff required'; end if;
 if k='billing' and (coalesce(details->>'amount','') !~ '^[0-9]{1,10}([.][0-9]{1,2})?$' or coalesce(details->>'due','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$') then raise exception 'Invalid bill'; end if;
 if k='events' and (details->>'starts')::timestamptz<=now() then raise exception 'Choose future date'; end if;
 insert into private.operations(sid,kind,wing,unit,title,note,status,due,amount,starts,ends)
 values($1,k,case when k in ('gate','billing') then (details->>'wing')::uuid end,case when k in ('gate','billing') then details->>'unit' end,
 trim(details->>'title'),trim(details->>'note'),case k when 'gate' then 'Pending' when 'billing' then 'Unpaid' when 'events' then 'Scheduled' else 'Reported' end,
 case when k='billing' then (details->>'due')::date end,case when k='billing' then (details->>'amount')::numeric end,
 case when k in ('events','outages') then (details->>'starts')::timestamptz end,case when k='outages' then (details->>'ends')::timestamptz end)
 returning * into rec;
 else
 select * into rec from private.operations o where o.id=target and o.sid=$1 and o.kind=k for update;
 if not found then raise exception 'Unavailable'; end if;
 if k='gate' and op in ('Approved','Denied') and rec.status='Pending' and resident and rec.wing=home.building_id and rec.unit=home.flat and rec.created>now()-interval '30 minutes' then null;
 elsif k='gate' and staff and ((op='Entered' and rec.status='Approved' and rec.created>now()-interval '30 minutes') or (op='Exited' and rec.status='Entered') or (op='Cancelled' and rec.status in ('Pending','Approved'))) then null;
 elsif k='billing' and r='admin' and rec.status='Unpaid' and op in ('Paid','Cancelled') then
 if op='Paid' then
 rec.receipt:=trim(details->>'receipt');
 if coalesce(length(rec.receipt),0) not between 1 and 80 then raise exception 'Receipt required'; end if;
 end if;
 elsif k='events' and rec.status='Scheduled' and rec.starts>now() and op='rsvp' then
 insert into private.event_responses values(rec.id,me,details->>'answer') on conflict(item,person) do update set answer=excluded.answer;
 return to_jsonb(rec.id);
 elsif k='events' and staff and rec.status='Scheduled' and rec.starts>now() and op='Cancelled' then null;
 elsif k='outages' and staff and rec.status='Reported' and op in ('Restored','Cancelled') then null;
 else raise exception 'Action unavailable'; end if;
 update private.operations set status=op,receipt=rec.receipt where id=rec.id returning * into rec;
 end if;
 insert into private.operation_history(item,actor,action) values(rec.id,me,rec.status) returning id into notice_id;
 category:=case k when 'gate' then 'Visitors' when 'billing' then 'Bills' when 'events' then 'Event' else 'MSEB' end;
 insert into private.alerts(sid,recipient,notice,kind,summary)
 select $1,m.user_id,notice_id,k,category||' · '||rec.status
 from public.memberships m left join public.member_units u using(society_id,user_id)
 left join public.residency p using(society_id,user_id)
 left join private.alert_preferences a on a.sid=m.society_id and a.recipient=m.user_id
 where m.society_id=$1 and m.user_id<>me and (a.tags is null or category=any(a.tags))
 and (k in ('events','outages') or (k='gate' and m.role in ('admin','committee') and op in ('Approved','Denied'))
 or (u.building_id=rec.wing and u.flat=rec.unit and ((k='gate' and not coalesce(p.rented,false)) or (k='billing' and p.occupancy='owner'))));
 return to_jsonb(rec.id);
end $$;
revoke all on function public.society_ops(uuid,text,jsonb) from public,anon;
grant execute on function public.society_ops(uuid,text,jsonb) to authenticated;

alter table private.alert_preferences drop constraint alert_preferences_tags_check;
alter table private.alert_preferences add constraint alert_preferences_tags_check check(tags <@ array['General','Celebration','Event','Water','MSEB','Renewal','Chat','Complaints','Parking','Visitors','Bills'] and cardinality(tags)<=11);
-- Respect saved opt-outs. Accounts without preferences get the new category by default.

create or replace function private.extra_web_jobs() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into private.alert_jobs(device,recipient,notice)
 select d.id,r.recipient,r.notice from added r join private.alert_devices d on d.recipient=r.recipient
 where d.transport='web' and r.kind in ('chat','reply','poll','agreement','complaint','parking','gate','billing','events','outages') on conflict do nothing;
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
 'tags',coalesce((select p.tags from private.alert_preferences p where p.sid=$1 and p.recipient=me),array['General','Celebration','Event','Water','MSEB','Renewal','Chat','Complaints','Parking','Visitors','Bills']),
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
 elsif action in ('gate','billing','events','outages','parking','complaints','chat','documents','announcements','redevelopment','water') and enabled is not null then
  select * into s from public.societies where id=target for update;
  if not found then raise exception 'Unknown society'; end if;
  update public.societies set gate_enabled=case when action='gate' then enabled else gate_enabled end, billing_enabled=case when action='billing' then enabled else billing_enabled end, events_enabled=case when action='events' then enabled else events_enabled end, outages_enabled=case when action='outages' then enabled else outages_enabled end, parking_enabled=case when action='parking' then enabled else parking_enabled end, complaints_enabled=case when action='complaints' then enabled else complaints_enabled end,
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
 'modules',jsonb_build_object('gate',x.gate_enabled,'billing',x.billing_enabled,'events',x.events_enabled,'outages',x.outages_enabled,'parking',x.parking_enabled,'complaints',x.complaints_enabled,'chat',x.chat_enabled,'announcements',x.notices_enabled,'documents',x.documents_enabled,
 'water',x.sensor_water,'redevelopment',x.redevelopment)) order by x.name,x.id) from public.societies x),'[]'));
end $$;
