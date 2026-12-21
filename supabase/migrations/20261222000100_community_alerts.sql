-- Preserve existing category selections and opt existing residents into the new chat category.
alter table private.alert_preferences drop constraint alert_preferences_tags_check;
update private.alert_preferences set tags=array_append(tags,'Chat');
alter table private.alert_preferences add constraint alert_preferences_tags_check check(tags <@ array['General','Celebration','Event','Water','MSEB','Renewal','Chat'] and cardinality(tags)<=7);
alter table private.alerts add column chat uuid references private.chat_posts on delete cascade,
 add column kind text,add column summary text,add column sender text,add column snippet text;
create function private.describe_notice() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind is null and new.expiry is null then
  select 'announcement',b.title,b.posted_by,left(b.body,130) into new.kind,new.summary,new.sender,new.snippet from public.board_entries b where b.id=new.notice and b.society_id=new.sid;
 end if;
 return new;
end $$;
create trigger notice_details before insert on private.alerts for each row execute function private.describe_notice();
create function private.chat_alert() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into private.alerts(sid,recipient,notice,chat,kind,summary,sender,snippet)
 select new.sid,m.user_id,new.id,new.id,case when new.options is not null then 'poll' when new.parent is not null then 'reply' else 'chat' end,
 left(new.body,120),private.resident_name(new.sid,new.author),left(new.body,140)
 from public.memberships m left join private.alert_preferences p on p.sid=new.sid and p.recipient=m.user_id
 where m.society_id=new.sid and m.user_id<>new.author and (p.tags is null or 'Chat'=any(p.tags));
 return new;
end $$;
create trigger chat_alert after insert on private.chat_posts for each row execute function private.chat_alert();
-- Queue browser delivery for chat and agreement events. Announcement and renewal triggers already enqueue web jobs.
create function private.extra_web_jobs() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into private.alert_jobs(device,recipient,notice)
 select d.id,r.recipient,r.notice from added r join private.alert_devices d on d.recipient=r.recipient
 where d.transport='web' and r.kind in ('chat','reply','poll','agreement') on conflict do nothing;
 if found then
  begin perform private.send_web(); exception when others then raise warning 'Web dispatch deferred'; end;
 end if;
 return null;
end $$;
create trigger extra_web after insert on private.alerts referencing new table as added for each statement execute function private.extra_web_jobs();
create function private.preview_alert(a private.alerts) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('society',s.name,'kind',coalesce(a.kind,case when a.expiry is not null then 'renewal' else 'announcement' end),
 'sender',a.sender,'summary',a.summary,'snippet',a.snippet) from public.societies s where s.id=a.sid
$$;
revoke all on function private.preview_alert(private.alerts) from public,anon,authenticated;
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
 'tags',coalesce((select p.tags from private.alert_preferences p where p.sid=$1 and p.recipient=me),array['General','Celebration','Event','Water','MSEB','Renewal','Chat']),
 'unread',(select count(*) from private.alerts a where a.sid=$1 and a.recipient=me and not a.seen),
 'items',coalesce((select jsonb_agg(q) from (
 select a.notice id,a.expiry,a.kind,coalesce(b.title,a.summary) title,coalesce(b.posted_by,a.sender) posted_by,b.posted_flat,a.created created_at,a.seen,b.translations from private.alerts a left join public.board_entries b on b.id=a.notice and b.society_id=a.sid
 where a.sid=$1 and a.recipient=me order by a.seen,a.created desc limit 50) q),'[]'::jsonb)) into result;
 return result;
end $$;
create or replace function public.alert_poll(token uuid) returns jsonb language sql security definer set search_path='' as $$
 select coalesce(jsonb_agg(q),'[]') from (
 select a.sid,a.notice,a.expiry is not null as renewal,private.preview_alert(a) as preview from private.alert_devices d
 join private.alerts a on a.recipient=d.recipient
 where d.id=$1 and d.transport='android' and not a.seen and a.created>=d.registered
 order by a.created desc limit 20) q
$$;
create or replace function public.dispatch_web(secret uuid, results jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare outbox jsonb;
begin
 if not exists(select from private.push_dispatch where key=$1) then raise exception 'Invalid dispatcher'; end if;
 if results is not null then
  delete from private.android_push p using jsonb_array_elements(results) v where p.device=(v->>'device')::uuid and v->>'status'='expired' and p.registration=v->>'registration';
  delete from private.alert_jobs j using jsonb_array_elements(results) v where j.device=(v->>'device')::uuid and v->>'status'='expired' and not exists(select from private.android_push p where p.device=j.device);
  delete from private.alert_devices d using jsonb_array_elements(results) v where d.id=(v->>'device')::uuid and v->>'status'='gone';
  delete from private.alert_jobs j using jsonb_array_elements(results) v where j.device=(v->>'device')::uuid and j.notice=(v->>'notice')::uuid and v->>'status'='ok';
  return '[]';
 end if;
 delete from private.alert_jobs j using private.alerts a where a.notice=j.notice and a.recipient=j.recipient and (a.seen or a.created<now()-interval '1 day' or (j.tries>=5 and j.due<now()));
 with queued as (
 select j.device,j.notice,a.sid,a.expiry is not null as renewal,private.preview_alert(a) as preview,d.subscription,p.registration
 from private.alert_jobs j join private.alert_devices d on d.id=j.device and d.recipient=j.recipient
 left join private.android_push p on p.device=d.id join private.alerts a on a.recipient=j.recipient and a.notice=j.notice
 where j.due<=now() and not a.seen and (d.transport='web' or p.device is not null) order by (p.device is not null) desc,j.due limit 30 for update of j skip locked),
 leased as (update private.alert_jobs j set tries=tries+1,due=now()+interval '2 minutes' from queued q where j.device=q.device and j.notice=q.notice returning q.*)
 select coalesce(jsonb_agg(leased),'[]') into outbox from leased;
 return outbox;
end $$;
create or replace function public.my_household(sid uuid, headcount integer default null)
returns integer language plpgsql security definer set search_path='' as $$
declare unit public.member_units%rowtype;
begin
 if private.my_role(sid) is null then raise exception 'Membership required'; end if;
 select * into unit from public.member_units where user_id=auth.uid() and society_id=sid for share;
 if not found then raise exception 'Flat assignment required'; end if;
 if exists(select from public.residency r where r.society_id=$1 and r.user_id=auth.uid() and r.occupancy='owner' and r.rented) then
  if headcount is not null then raise exception 'Only occupants can update their household'; end if;
  return null;
 end if;
 if headcount is not null then
  if headcount<1 then raise exception 'Enter a positive resident count'; end if;
  insert into public.flat_households as h(society_id,building_id,flat,residents)
  values(sid,unit.building_id,unit.flat,headcount)
  on conflict(society_id,building_id,flat) do update set residents=excluded.residents,
    household_type=case when h.household_type='Vacant' then null else h.household_type end;
 end if;
 return (select residents from public.flat_households where society_id=sid and building_id=unit.building_id and flat=unit.flat);
end $$;
create or replace function public.community_chat(sid uuid, op text default 'list', payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); target uuid:=($3->>'id')::uuid; msg private.chat_posts%rowtype;
 opts text[]; rsvp boolean:=coalesce(($3->>'attendance')::boolean,false); pick int; total int; result jsonb;
begin
 if private.my_role($1) is null then raise exception 'Membership required'; end if;
 if target is not null then
  select * into msg from private.chat_posts p where p.id=target and p.sid=$1;
  if not found then raise exception 'Message unavailable'; end if;
 end if;
 if op='post' then
  if rsvp then opts:=array['Yes','No','Maybe'];
  elsif payload ? 'options' then
   select array_agg(trim(v)) into opts from jsonb_array_elements_text(payload->'options') v;
   if coalesce(cardinality(opts),0) not between 2 and 8 or exists(select from unnest(opts) v where v is null or length(v) not between 1 and 80)
    or (select count(distinct lower(v)) from unnest(opts) v)<>cardinality(opts) then raise exception 'Invalid poll options'; end if;
  end if;
  if target is not null and (msg.parent is not null or opts is not null) then raise exception 'Reply to the main message'; end if;
  insert into private.chat_posts(sid,author,body,parent,options,attendance) values($1,me,trim(payload->>'body'),target,opts,rsvp);
 elsif op='vote' then
  pick:=(payload->>'choice')::int;
  if msg.options is null or pick is null or pick not between 1 and cardinality(msg.options) then raise exception 'Invalid choice'; end if;
  total:=case when msg.attendance and pick=1 then coalesce((payload->>'people')::int,1) else 0 end;
  if msg.attendance and pick=1 and total<1 then raise exception 'Invalid attendance'; end if;
  insert into private.chat_responses(post,person,choice,people) values(target,me,pick,total)
  on conflict(post,person) do update set choice=excluded.choice,people=excluded.people;
 elsif op='react' then
  insert into private.chat_responses as c(post,person,reaction) values(target,me,payload->>'reaction')
  on conflict(post,person) do update set reaction=case when c.reaction=excluded.reaction then null else excluded.reaction end;
 elsif op<>'list' then raise exception 'Invalid action'; end if;
 with roots as (select p.id from private.chat_posts p where p.sid=$1 and p.parent is null order by created desc limit 50), selected as (select id from roots union select coalesce(c.parent,c.id) from private.chat_posts c where c.sid=$1 and c.id=(payload->>'focus')::uuid)
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'parent',p.parent,'body',p.body,'name',private.resident_name($1,p.author),
 'created',p.created,'options',p.options,'attendance',p.attendance,
 'responses',(select coalesce(jsonb_agg(jsonb_build_object('mine',c.person=me,'reaction',c.reaction,'choice',c.choice,'people',c.people)),'[]') from private.chat_responses c where c.post=p.id))
 order by p.created),'[]') into result
 from private.chat_posts p where p.sid=$1 and coalesce(p.parent,p.id) in (select id from selected);
 return result;
end $$;
