create extension if not exists pg_net;
create extension if not exists pg_cron;
create table private.push_dispatch(key uuid primary key default gen_random_uuid());
revoke all on private.push_dispatch from public,anon,authenticated;
insert into private.push_dispatch default values;
create function public.dispatch_web(secret uuid, results jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare outbox jsonb;
begin
 if not exists(select from private.push_dispatch where key=$1) then raise exception 'Invalid dispatcher'; end if;
 if results is not null then
  delete from private.alert_devices d using jsonb_array_elements(results) v where d.id=(v->>'device')::uuid and v->>'status'='gone';
  delete from private.alert_jobs j using jsonb_array_elements(results) v where j.device=(v->>'device')::uuid and j.notice=(v->>'notice')::uuid and v->>'status'='ok';
  return '[]';
 end if;
 delete from private.alert_jobs j using private.alerts a where a.notice=j.notice and a.recipient=j.recipient and (a.seen or a.created<now()-interval '1 day' or (j.tries>=5 and j.due<now()));
 with queued as (
 select j.device,j.notice,a.sid,a.expiry is not null as renewal,d.subscription
 from private.alert_jobs j join private.alert_devices d on d.id=j.device and d.recipient=j.recipient
 join private.alerts a on a.recipient=j.recipient and a.notice=j.notice
 where j.due<=now() and not a.seen and d.transport='web' order by j.due limit 30 for update of j skip locked),
 leased as (update private.alert_jobs j set tries=tries+1,due=now()+interval '2 minutes' from queued q where j.device=q.device and j.notice=q.notice returning q.*)
 select coalesce(jsonb_agg(leased),'[]') into outbox from leased;
 return outbox;
end $$;
revoke all on function public.dispatch_web(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.dispatch_web(uuid,jsonb) to service_role;
create function private.send_web() returns void language plpgsql security definer set search_path='' as $$
begin
 if exists(select from private.alert_jobs where due<=now()) then
 perform net.http_post(url:='https://ktsquzhndcchdbomywwx.supabase.co/functions/v1/deliver-alerts',
 headers:=jsonb_build_object('Content-Type','application/json','x-dispatch',(select key from private.push_dispatch)),body:='{}',timeout_milliseconds:=30000);
 end if;
end $$;
revoke all on function private.send_web() from public,anon,authenticated;
select cron.schedule('ss-renewals','30 3 * * *','select private.renewals()');
select cron.schedule('ss-web','* * * * *','select private.send_web()');
