create table private.alert_preferences(
 sid uuid, recipient uuid, tags text[] not null,
 primary key(sid,recipient), foreign key(sid,recipient) references public.memberships on delete cascade,
 check(tags <@ array['General','Celebration','Event','Water','MSEB','Renewal'] and cardinality(tags)<=6)
);
create table private.alerts(
 sid uuid, recipient uuid, notice uuid, seen boolean not null default false,
 created timestamptz not null default clock_timestamp(),
 primary key(recipient,notice),
 foreign key(sid,recipient) references public.memberships on delete cascade,
 expiry date, lease uuid, milestone int,
 unique(recipient,lease,expiry,milestone)
);
create index on private.alerts(sid,recipient,created desc);
create table private.alert_devices(
 id uuid primary key default gen_random_uuid(), recipient uuid not null references auth.users on delete cascade,
 installation uuid not null unique, transport text not null check(transport in ('web','android','fcm')),
 subscription jsonb not null, registered timestamptz not null default clock_timestamp()
);
create index on private.alert_devices(recipient);
create table private.alert_jobs(
 device uuid references private.alert_devices on delete cascade,
 recipient uuid, notice uuid, primary key(device,notice),
 foreign key(recipient,notice) references private.alerts on delete cascade,
 tries integer not null default 0, due timestamptz not null default now()
);
revoke all on private.alert_preferences,private.alerts,private.alert_devices,private.alert_jobs from public,anon,authenticated;

create function private.notify_members() returns trigger language plpgsql security definer set search_path='' as $$
begin
 with targets as (
 insert into private.alerts(sid,recipient,notice)
 select m.society_id,m.user_id,new.id from public.memberships m
 left join private.alert_preferences p on p.sid=m.society_id and p.recipient=m.user_id
 where m.society_id=new.society_id and m.user_id<>auth.uid()
 and (p.tags is null or p.tags && case when cardinality(new.categories)=0 then array['General'] else new.categories end)
 returning recipient,notice)
 insert into private.alert_jobs(device,recipient,notice)
 select d.id,t.recipient,t.notice from targets t join private.alert_devices d on d.recipient=t.recipient
 where d.transport<>'android';
 return new;
end $$;
create trigger announce after insert on public.board_entries for each row when(new.kind='Notice') execute function private.notify_members();

create function public.alert_inbox(sid uuid, tags text[] default null, opened uuid default null, clear_all boolean default false, installation uuid default null)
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
 'tags',coalesce((select p.tags from private.alert_preferences p where p.sid=$1 and p.recipient=me),array['General','Celebration','Event','Water','MSEB','Renewal']),
 'unread',(select count(*) from private.alerts a where a.sid=$1 and a.recipient=me and not a.seen),
 'items',coalesce((select jsonb_agg(q) from (
 select a.notice id,a.expiry,b.title,b.posted_by,b.posted_flat,a.created created_at,a.seen,b.translations from private.alerts a left join public.board_entries b on b.id=a.notice and b.society_id=a.sid
 where a.sid=$1 and a.recipient=me order by a.seen,a.created desc limit 50) q),'[]'::jsonb)) into result;
 return result;
end $$;

create function public.alert_register(installation uuid, transport text default null, subscription jsonb default '{}')
returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); token uuid;
begin
 if not exists(select from public.memberships m where m.user_id=me and private.my_role(m.society_id) is not null) then raise exception 'Membership required'; end if;
 if $2 is null then
  delete from private.alert_devices d where d.installation=$1 and d.recipient=me;
  return null;
 end if;
 if length($3::text)>4096 or ($2='web' and (coalesce($3->>'endpoint','') !~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|[a-z0-9-]+[.]notify[.]windows[.]com|([a-z0-9-]+[.])?push[.]apple[.]com)/' or $3#>>'{keys,auth}' is null or $3#>>'{keys,p256dh}' is null)) then raise exception 'Invalid subscription'; end if;
 delete from private.alert_devices d where d.installation=$1 or ($2<>'android' and d.subscription=$3 and d.recipient=me);
 if (select count(*) from private.alert_devices d where d.recipient=me)>=10 then raise exception 'Device limit'; end if;
 insert into private.alert_devices(installation,recipient,transport,subscription) values($1,me,$2,$3) returning id into token;
 return token;
end $$;
revoke all on function public.alert_register(uuid,text,jsonb),public.alert_inbox(uuid,text[],uuid,boolean,uuid) from public,anon;
grant execute on function public.alert_register(uuid,text,jsonb),public.alert_inbox(uuid,text[],uuid,boolean,uuid) to authenticated;
