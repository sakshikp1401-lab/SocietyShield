-- Private tickets. Only the reporter, society admins and assigned staff can read details.
alter table public.societies add column complaints_enabled boolean not null default true;
create table private.tickets(
 id uuid primary key default gen_random_uuid(), sid uuid not null, reporter uuid not null, assignee uuid,
 number bigint generated always as identity unique,
 category text not null check(category in ('Water','Electricity','Lift','Cleaning','Security','Plumbing','Parking','Other')),
 title text not null check(length(title) between 1 and 100),
 body text not null check(length(body) between 1 and 2000),
 place text not null check(length(place) between 1 and 120),
 priority text not null check(priority in ('Normal','Urgent')),
 status text not null default 'Open' check(status in ('Open','In progress','Resolved')),
 created timestamptz not null default clock_timestamp(), updated timestamptz not null default clock_timestamp(),
 foreign key(sid,reporter) references public.memberships,
 foreign key(sid,assignee) references public.memberships
);
create index on private.tickets(sid,updated desc);
create table private.ticket_events(
 id uuid primary key default gen_random_uuid(), ticket uuid not null references private.tickets,
 actor uuid not null, action text not null, note text check(length(note) between 1 and 1500),
 assigned uuid, recorded timestamptz not null default clock_timestamp()
);
create index on private.ticket_events(ticket,recorded);
create table private.ticket_photos(ticket uuid primary key references private.tickets, image bytea not null
 check(octet_length(image) between 10 and 2097152 and substring(image from 1 for 3)=decode('ffd8ff','hex')
 and substring(image from octet_length(image)-1)=decode('ffd9','hex')));
alter table private.tickets enable row level security;
alter table private.ticket_events enable row level security;
alter table private.ticket_photos enable row level security;
revoke all on private.tickets,private.ticket_events,private.ticket_photos from public,anon,authenticated;

create function public.complaint_desk(sid uuid,op text default 'list',details jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); r public.society_role:=private.my_role(sid);
 t private.tickets; note_text text:=nullif(btrim(details->>'note'),'');
 ticket_id uuid:=(details->>'id')::uuid; event_id uuid; staff uuid;
begin
 if r is null or not private.password_ready() then raise exception 'Membership required'; end if;
 if not exists(select from public.societies where id=$1 and complaints_enabled) then raise exception 'Complaints unavailable'; end if;
 if op='locate' then
  return (select to_jsonb(e.ticket) from private.ticket_events e join private.tickets x on x.id=e.ticket
   where e.id=ticket_id and x.sid=$1 and (r='admin' or x.reporter=me or (r='committee' and x.assignee=me)));
 end if;
 if op='list' then
  return jsonb_build_object('tickets',coalesce((select jsonb_agg(jsonb_build_object(
   'id',x.id,'number',x.number,'title',x.title,'category',x.category,'status',x.status,'updated',x.updated,
   'priority',x.priority,'mine',x.reporter=me,'assigned',x.assignee=me,
   'handler',coalesce(private.resident_name($1,x.assignee),case when x.assignee is not null then 'Staff' end),
   'reporter',private.resident_name($1,x.reporter),'place',x.place)
   order by x.updated desc) from private.tickets x
   where x.sid=$1 and (r='admin' or x.reporter=me or (r='committee' and x.assignee=me))),'[]'),
   'staff',case when r='admin' then coalesce((select jsonb_agg(jsonb_build_object('id',m.user_id,
     'name',private.resident_name($1,m.user_id),'role',m.role,'self',m.user_id=me,'office',p.position_title,
     'flat',concat_ws(' · ',b.name,u.flat)) order by m.role,m.user_id)
     from public.memberships m left join public.residency p using(society_id,user_id)
     left join public.member_units u using(society_id,user_id)
     left join public.buildings b on b.id=u.building_id and b.society_id=u.society_id
     where m.society_id=$1 and m.role in ('committee','admin')),'[]') else '[]'::jsonb end);
 end if;
 if op='create' then
  insert into private.tickets(sid,reporter,category,title,body,place,priority)
  values($1,me,details->>'category',trim(details->>'title'),trim(details->>'body'),trim(details->>'place'),coalesce(details->>'priority','Normal')) returning * into t;
  if details->>'photo' is not null then
   if length(details->>'photo')>2796204 then raise exception 'Photo too large'; end if;
   insert into private.ticket_photos values(t.id,decode(details->>'photo','base64'));
  end if;
  note_text:=null;
 else
  select * into t from private.tickets x where x.id=ticket_id and x.sid=$1
    and (r='admin' or x.reporter=me or (r='committee' and x.assignee=me)) for update;
  if not found then raise exception 'Ticket unavailable'; end if;
  if op='read' then
   return jsonb_build_object('body',t.body,'assignee',t.assignee,'created',t.created,
   'photo',(select replace(encode(image,'base64'),chr(10),'') from private.ticket_photos where ticket=t.id),
   'events',(select jsonb_agg(jsonb_build_object('actor',private.resident_name($1,e.actor),'action',e.action,'note',e.note,
     'assigned',private.resident_name($1,e.assigned),'at',e.recorded) order by e.recorded)
     from private.ticket_events e where e.ticket=t.id));
  end if;
  if op='assign' and r='admin' and t.status<>'Resolved' then
   staff:=(details->>'assignee')::uuid;
   if not exists(select from public.memberships where society_id=$1 and user_id=staff and role in ('committee','admin')) then raise exception 'Select society staff'; end if;
   if t.assignee=staff then raise exception 'Already assigned'; end if;
   t.assignee:=staff;
  elsif op='start' and (r='admin' or (r='committee' and t.assignee=me)) and t.status='Open' then
   t.status:='In progress'; t.assignee:=coalesce(t.assignee,me);
  elsif op='resolve' and (r='admin' or (r='committee' and t.assignee=me)) and t.status<>'Resolved' and note_text is not null then
   t.status:='Resolved'; t.assignee:=coalesce(t.assignee,me);
  elsif op='reopen' and t.reporter=me and t.status='Resolved' and note_text is not null then
   t.status:='Open';
  elsif op='comment' and note_text is not null and t.status<>'Resolved' then
   null;
  else raise exception 'Action unavailable or note required'; end if;
  update private.tickets set assignee=t.assignee,status=t.status,updated=clock_timestamp() where id=t.id;
 end if;
 insert into private.ticket_events(ticket,actor,action,note,assigned) values(t.id,me,op,note_text,staff) returning id into event_id;
 insert into private.alerts(sid,recipient,notice,kind,summary,snippet)
 select $1,m.user_id,event_id,'complaint','Ticket #'||t.number||' · '||t.status,
 case op when 'create' then 'New request' when 'assign' then 'Assignment updated' when 'comment' then 'New comment' when 'reopen' then 'Reopened' else 'Status updated' end
 from public.memberships m left join private.alert_preferences p on p.sid=m.society_id and p.recipient=m.user_id
 where m.society_id=$1 and m.user_id<>me and (m.role='admin' or m.user_id=t.reporter or (m.role='committee' and m.user_id=t.assignee))
 and (p.tags is null or 'Complaints'=any(p.tags));
 return to_jsonb(t.id);
end $$;
revoke all on function public.complaint_desk(uuid,text,jsonb) from public,anon;
grant execute on function public.complaint_desk(uuid,text,jsonb) to authenticated;

alter table private.alert_preferences drop constraint alert_preferences_tags_check;
alter table private.alert_preferences add constraint alert_preferences_tags_check check(tags <@ array['General','Celebration','Event','Water','MSEB','Renewal','Chat','Complaints'] and cardinality(tags)<=8);
-- Respect saved opt-outs. Accounts without preferences get the new category by default.

create or replace function private.extra_web_jobs() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into private.alert_jobs(device,recipient,notice)
 select d.id,r.recipient,r.notice from added r join private.alert_devices d on d.recipient=r.recipient
 where d.transport='web' and r.kind in ('chat','reply','poll','agreement','complaint') on conflict do nothing;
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
 'tags',coalesce((select p.tags from private.alert_preferences p where p.sid=$1 and p.recipient=me),array['General','Celebration','Event','Water','MSEB','Renewal','Chat','Complaints']),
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
 elsif action in ('complaints','chat','documents','announcements','redevelopment','water') and enabled is not null then
  select * into s from public.societies where id=target for update;
  if not found then raise exception 'Unknown society'; end if;
  update public.societies set complaints_enabled=case when action='complaints' then enabled else complaints_enabled end,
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
 'modules',jsonb_build_object('complaints',x.complaints_enabled,'chat',x.chat_enabled,'announcements',x.notices_enabled,'documents',x.documents_enabled,
 'water',x.sensor_water,'redevelopment',x.redevelopment)) order by x.name,x.id) from public.societies x),'[]'));
end $$;
