-- Android 1.2 devices without a push registration keep using alert_poll.
create table private.android_push(
 device uuid primary key references private.alert_devices on delete cascade,
 registration text unique not null check(length(registration) between 32 and 4096)
);
revoke all on private.android_push from public,anon,authenticated;

-- Same random capability as alert_poll, never obtained from a user or society id.
create function public.connect_android_push(device uuid, registration text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from private.alert_devices d where d.id=$1 and d.transport='android') then
  raise exception 'Device unavailable';
 end if;
 insert into private.android_push values($1,$2)
 on conflict on constraint android_push_pkey do update set registration=excluded.registration;
end $$;
revoke all on function public.connect_android_push(uuid,text) from public;
grant execute on function public.connect_android_push(uuid,text) to anon,authenticated;

create function private.wake_android() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into private.alert_jobs(device,recipient,notice)
 select d.id,m.recipient,m.notice from incoming m
 join private.alert_devices d on d.recipient=m.recipient and d.transport='android'
 join private.android_push p on p.device=d.id
 on conflict do nothing;
 if found then
  begin
   perform private.send_web();
  exception when others then
   -- Scheduled dispatcher will retry, even if the immediate webhook was unavailable.
   raise warning 'Push webhook deferred';
  end;
 end if;
 return null;
end $$;
revoke all on function private.wake_android() from public,anon,authenticated;
create trigger android_queue after insert on private.alerts referencing new table as incoming
 for each statement execute function private.wake_android();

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
 select j.device,j.notice,a.sid,a.expiry is not null as renewal,d.subscription,p.registration
 from private.alert_jobs j join private.alert_devices d on d.id=j.device and d.recipient=j.recipient
 left join private.android_push p on p.device=d.id join private.alerts a on a.recipient=j.recipient and a.notice=j.notice
 where j.due<=now() and not a.seen and (d.transport='web' or p.device is not null) order by (p.device is not null) desc,j.due limit 30 for update of j skip locked),
 leased as (update private.alert_jobs j set tries=tries+1,due=now()+interval '2 minutes' from queued q where j.device=q.device and j.notice=q.notice returning q.*)
 select coalesce(jsonb_agg(leased),'[]') into outbox from leased;
 return outbox;
end $$;
