-- Gate duty grants are separate from residential memberships.
create table private.gate_team(
 id uuid primary key default gen_random_uuid(),sid uuid not null references public.societies,
 label text not null check(length(label) between 1 and 64), email text not null check(length(email) between 5 and 254 and position('@' in email)>1),
 token uuid default gen_random_uuid(),issued timestamptz not null default now(),
 issued_by uuid not null, person uuid, revoked timestamptz, revoked_by uuid
);
create unique index active_guard on private.gate_team(person) where revoked is null;
create table private.gate_items(
 id uuid primary key default gen_random_uuid(),sid uuid not null, wing uuid,unit text,
 foreign key(sid,wing,unit) references public.flats,
 kind text not null check(kind in ('pass','parcel','alert')),
 label text not null check(length(label) between 1 and 90), issuer uuid not null,
 code uuid unique, created timestamptz not null default now(),valid_until timestamptz, finished timestamptz, finished_by uuid, result text
);
create index gate_by_date on private.gate_items(sid,created desc);
alter table private.gate_team enable row level security;
alter table private.gate_items enable row level security;
revoke all on private.gate_team,private.gate_items from public,anon,authenticated;
create function private.on_duty(s uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from private.gate_team t join auth.users a on a.id=t.person
 where t.sid=$1 and t.person=auth.uid() and t.revoked is null and lower(a.email)=t.email)
$$;
revoke all on function private.on_duty(uuid) from public,anon,authenticated;

create function public.guard_desk(op text,sid uuid default null,details jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); r public.society_role:=private.my_role($2);
 staff boolean:=coalesce(r in ('admin','committee'),false) or private.on_duty($2);
 home public.member_units; item private.gate_items; team private.gate_team;
 unit_id text:=details->>'unit'; building uuid:=(details->>'wing')::uuid;
 caption text:=trim(details->>'label'); rec uuid; resident boolean;
begin
 if not private.password_ready() then raise exception 'Sign in first'; end if;
 if op='claim' then
 if exists(select from public.memberships where user_id=me) or exists(select from private.platform_admins where person=me) then raise exception 'Dedicated account required'; end if;
 update private.gate_team t set person=me,token=null
 where t.token=(details->>'token')::uuid and t.revoked is null and t.person is null and t.issued>now()-interval '24 hours'
 and exists(select from auth.users a where a.id=me and lower(a.email)=t.email)
 and exists(select from public.societies s where s.id=t.sid and s.gate_enabled);
 if not found then raise exception 'Invite unavailable'; end if;
 return 'true';
 end if;
 if op='access' then
 return (select jsonb_build_object('sid',s.id,'name',s.name) from private.gate_team t join public.societies s on s.id=t.sid
 where t.person=me and t.revoked is null and s.gate_enabled and private.on_duty(s.id));
 end if;
 if (r is null and not staff) or not exists(select from public.societies where id=$2 and gate_enabled) then raise exception 'Gate unavailable'; end if;
 select * into home from public.member_units u where u.society_id=$2 and u.user_id=me for share;
 resident:=home.flat is not null and not exists(select from public.residency p where p.society_id=$2 and p.user_id=me and p.rented);
 if op='list' then
 return jsonb_build_object('resident',resident,
 'team',case when r='admin' then coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'label',t.label,'email',t.email,'active',t.person is not null,'expires',t.issued+interval '24 hours')) from private.gate_team t where t.sid=$2 and t.revoked is null),'[]') else '[]'::jsonb end,
 'items',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'kind',i.kind,'label',i.label,'flat',b.name||' · '||i.unit,'created',i.created,'result',i.result,'finished',i.finished,'expires',i.valid_until,
 'code',case when i.issuer=me and i.finished is null and i.valid_until>now() then i.code end,
 'mine',i.issuer=me,'atHome',resident and i.wing=home.building_id and i.unit=home.flat) order by i.created desc)
 from private.gate_items i left join public.buildings b on b.id=i.wing where i.sid=$2 and
 (i.kind='alert' or (i.kind='parcel' and (staff or (resident and i.wing=home.building_id and i.unit=home.flat))) or (i.kind='pass' and i.issuer=me))
 and (i.created>now()-interval '7 days' or (i.kind='parcel' and i.finished is null))),'[]'));
 elsif op='invite' and r='admin' then
 insert into private.gate_team(sid,label,email,issued_by) values($2,caption,lower(trim(details->>'email')),me) returning * into team;
 return to_jsonb(team.token);
 elsif op='revoke' and r='admin' then
 update private.gate_team t set revoked=now(),revoked_by=me,token=null where t.sid=$2 and t.id=(details->>'id')::uuid and t.revoked is null;
 if not found then raise exception 'Unavailable'; end if;
 return 'true';
 elsif op='pass' and resident then
 insert into private.gate_items(sid,wing,unit,kind,label,issuer,code,valid_until)
 values($2,home.building_id,home.flat,'pass',caption,me,gen_random_uuid(),now()+interval '24 hours');
 return 'true';
 elsif op='cancel' then
 update private.gate_items i set finished=now(),finished_by=me,result='Cancelled' where i.sid=$2 and i.issuer=me and i.id=(details->>'id')::uuid and i.kind='pass' and i.finished is null;
 if not found then raise exception 'Unavailable'; end if;
 return 'true';
 elsif op in ('check','admit') and staff then
 select * into item from private.gate_items i where i.sid=$2 and i.kind='pass' and i.code=(details->>'code')::uuid and i.finished is null and i.valid_until>now() for update;
 if not found or not exists(select from public.member_units u left join public.residency p using(society_id,user_id) where u.society_id=$2 and u.user_id=item.issuer and u.building_id=item.wing and u.flat=item.unit and not coalesce(p.rented,false)) then raise exception 'Invalid pass'; end if;
 if op='check' then return jsonb_build_object('visitor',item.label,'flat',(select name from public.buildings where id=item.wing)||' · '||item.unit); end if;
 update private.gate_items set finished=now(),finished_by=me,result='Entered' where id=item.id;
 insert into private.operations(sid,kind,wing,unit,title,note,status) values($2,'gate',item.wing,item.unit,item.label,'Visitor pass','Entered') returning id into rec;
 insert into private.operation_history(item,actor,action) values(rec,item.issuer,'Approved'),(rec,me,'Entered');
 caption:='Visitor entered';
 elsif op='parcel' and staff and building is not null and unit_id is not null then
 insert into private.gate_items(sid,wing,unit,kind,label,issuer) values($2,building,unit_id,'parcel',caption,me) returning * into item;
 caption:='Parcel at gate';
 elsif op='collect' and resident then
 update private.gate_items i set finished=now(),finished_by=me,result='Collected' where i.sid=$2 and i.kind='parcel' and i.id=(details->>'id')::uuid and i.wing=home.building_id and i.unit=home.flat and i.finished is null;
 if not found then raise exception 'Unavailable'; end if;
 return 'true';
 elsif op='alert' and staff and caption in ('Fire','Medical emergency','Security emergency') then
 perform pg_advisory_xact_lock(hashtext($2::text));
 if exists(select from private.gate_items i where i.sid=$2 and i.kind='alert' and i.label=caption and i.created>now()-interval '1 minute') then raise exception 'Already sent'; end if;
 insert into private.gate_items(sid,kind,label,issuer) values($2,'alert',caption,me) returning * into item;
 else raise exception 'Gate action denied'; end if;
 insert into private.alerts(sid,recipient,notice,kind,summary)
 select $2,m.user_id,item.id,'gate',caption from public.memberships m left join public.member_units u using(society_id,user_id)
 left join private.alert_preferences a on a.sid=$2 and a.recipient=m.user_id
 where m.society_id=$2 and (op='alert' or (u.building_id=item.wing and u.flat=item.unit)) and (a.tags is null or 'Visitors'=any(a.tags));
 return 'true';
end $$;
revoke all on function public.guard_desk(text,uuid,jsonb) from public,anon;
grant execute on function public.guard_desk(text,uuid,jsonb) to authenticated;

create or replace function public.society_ops(sid uuid,op text,details jsonb default '{}') returns jsonb
 language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); r public.society_role:=private.my_role($1); staff boolean:=r in ('admin','committee');
 k text:=details->>'kind'; rec private.operations; target uuid:=(details->>'id')::uuid;
 home public.member_units; resident boolean; owns boolean; notice_id uuid; category text;
begin
 if r is null and k='gate' and op in ('create','list','Entered','Exited','Cancelled') and private.on_duty($1) then staff:=true;
 elsif r is null then raise exception 'Membership required'; end if;
 if not private.password_ready() then raise exception 'Membership required'; end if;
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
 ) order by o.created desc) from private.operations o left join public.buildings b on b.id=o.wing where o.sid=$1 and o.kind=k and (r is not null or o.created>now()-interval '24 hours' or o.status='Entered') and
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
