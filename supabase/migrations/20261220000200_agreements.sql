-- One active rental schedule per tenant. No contract contents are stored.
create table private.leases(
 id uuid unique default gen_random_uuid() not null,
 sid uuid, tenant uuid, wing uuid not null, unit text not null,
 joined date not null, starts date not null, months int not null check(months between 1 and 1200),
 expires date not null check(expires>=starts and expires<=starts+interval '100 years'),
 primary key(sid,tenant),foreign key(sid,tenant) references public.memberships on delete cascade
);
revoke all on private.leases from public,anon,authenticated;
alter table private.alerts add foreign key(lease) references private.leases(id) on delete cascade;

create function public.rental_schedule(sid uuid, person uuid default null, details jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; r record; access_role public.society_role:=private.my_role($1);
begin
 if access_role is null then raise exception 'Membership required'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('person',u.user_id,'name',private.resident_name($1,u.user_id),
 'flat',b.name||' · '||u.flat,'joined',l.joined,'starts',l.starts,'months',l.months,'expires',l.expires)
 order by b.name,u.flat),'[]') into result
 from public.member_units u join public.residency t using(society_id,user_id)
 join public.buildings b on b.society_id=u.society_id and b.id=u.building_id
 left join private.leases l on l.sid=$1 and l.tenant=u.user_id and l.wing=u.building_id and l.unit=u.flat
 where u.society_id=$1 and t.occupancy='tenant' and (access_role='admin' or u.user_id=auth.uid() or exists(
 select from public.member_units o join public.residency p using(society_id,user_id)
 where o.society_id=$1 and o.building_id=u.building_id and o.flat=u.flat and o.user_id=auth.uid() and p.occupancy='owner' and p.rented));
 if $3 is not null then
  if not exists(select from jsonb_array_elements(result) v where v->>'person'=$2::text) then raise exception 'Tenant assignment required'; end if;
  select * into strict r from public.member_units where society_id=$1 and user_id=$2 for share;
  if $3->>'end'='true' then
   delete from private.leases l where l.sid=$1 and l.tenant=$2;
  else
   insert into private.leases(sid,tenant,wing,unit,joined,starts,months,expires)
   values($1,$2,r.building_id,r.flat,($3->>'joined')::date,($3->>'starts')::date,($3->>'months')::int,($3->>'expires')::date)
   on conflict on constraint leases_pkey do update set wing=excluded.wing,unit=excluded.unit,joined=excluded.joined,starts=excluded.starts,months=excluded.months,expires=excluded.expires;
   delete from private.alerts a using private.leases l where a.lease=l.id and l.sid=$1 and l.tenant=$2 and a.expiry<>l.expires;
  end if;
  return public.rental_schedule($1);
 end if;
 return result;
end $$;
revoke all on function public.rental_schedule(uuid,uuid,jsonb) from public,anon;
grant execute on function public.rental_schedule(uuid,uuid,jsonb) to authenticated;

create function private.invalidate_rental() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from private.leases l where l.sid=old.society_id and l.tenant=old.user_id;
 delete from private.alerts a where a.lease is not null and a.sid=old.society_id and a.recipient=old.user_id;
 return old;
end $$;
create trigger rental_move after update of flat,building_id or delete on public.member_units for each row execute function private.invalidate_rental();
create trigger rental_change after update on public.residency for each row when(old.occupancy<>new.occupancy or old.rented<>new.rented) execute function private.invalidate_rental();

create function private.renewals(today date default (now() at time zone 'Asia/Kolkata')::date)
returns void language sql security definer set search_path='' as $$
 with due as (
 insert into private.alerts(sid,recipient,notice,expiry,lease,milestone)
 select l.sid,u.user_id,gen_random_uuid(),l.expires,l.id,
 case when l.expires-today>7 then 30 when l.expires-today>1 then 7 else l.expires-today end
 from private.leases l join public.member_units u on u.society_id=l.sid and u.building_id=l.wing and u.flat=l.unit
 join public.residency r on r.society_id=l.sid and r.user_id=u.user_id
 left join private.alert_preferences p on p.sid=l.sid and p.recipient=u.user_id
 where (u.user_id=l.tenant or (r.occupancy='owner' and r.rented)) and l.expires-today between 0 and 30
 and (p.tags is null or 'Renewal'=any(p.tags))
 on conflict do nothing returning recipient,notice)
 insert into private.alert_jobs(device,recipient,notice)
 select d.id,t.recipient,t.notice from due t join private.alert_devices d on d.recipient=t.recipient where d.transport='web'
$$;
revoke all on function private.renewals(date) from public,anon,authenticated;

-- Android's opaque installation capability returns only routing IDs, never text or names.
create function public.alert_poll(token uuid) returns jsonb language sql security definer set search_path='' as $$
 select coalesce(jsonb_agg(q),'[]') from (
 select a.sid,a.notice,a.expiry is not null as renewal from private.alert_devices d
 join private.alerts a on a.recipient=d.recipient
 where d.id=$1 and d.transport='android' and not a.seen and a.created>=d.registered
 order by a.created desc limit 20) q
$$;
revoke all on function public.alert_poll(uuid) from public;
grant execute on function public.alert_poll(uuid) to anon,authenticated;
