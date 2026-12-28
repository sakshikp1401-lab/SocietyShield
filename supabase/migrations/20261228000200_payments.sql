-- Collection is off until an operator provisions a society and matching server credentials.
create table private.payment_merchants(sid uuid primary key references public.societies);
create table private.payment_links(
 bill uuid primary key references private.operations, person uuid not null, provider text unique, settled boolean not null default false
);
create table private.bill_reminders(bill uuid references private.operations, day date, primary key(bill,day));
alter table private.payment_merchants enable row level security;
alter table private.payment_links enable row level security;
alter table private.bill_reminders enable row level security;
revoke all on private.payment_merchants,private.payment_links,private.bill_reminders from public,anon,authenticated;

create function private.remind_bills(today date default (now() at time zone 'Asia/Kolkata')::date)
returns void language plpgsql security definer set search_path='' as $$
begin
 with due as (
 insert into private.bill_reminders
 select o.id,today from private.operations o join public.societies s on s.id=o.sid
 where o.kind='billing' and o.status='Unpaid' and s.billing_enabled and
 (o.due-today in (3,0) or (today>o.due and (today-o.due)%7=0))
 on conflict do nothing returning bill)
 insert into private.alerts(sid,recipient,notice,kind,summary)
 select o.sid,u.user_id,gen_random_uuid(),'billing',
 case when o.due>today then 'Due in 3 days' when o.due=today then 'Due today' else 'Overdue' end
 from due d join private.operations o on o.id=d.bill
 join public.member_units u on u.society_id=o.sid and u.building_id=o.wing and u.flat=o.unit
 join public.residency p using(society_id,user_id)
 left join private.alert_preferences a on a.sid=o.sid and a.recipient=u.user_id
 where p.occupancy='owner' and (a.tags is null or 'Bills'=any(a.tags));
end $$;
revoke all on function private.remind_bills(date) from public,anon,authenticated;
select cron.schedule('ss-bill-reminders','30 4 * * *','select private.remind_bills()');

create function public.payment_access(sid uuid,bill_id uuid default null) returns boolean
language sql stable security definer set search_path='' as $$
 select private.password_ready() and private.my_role($1) is not null and exists(
 select from private.payment_merchants m join public.societies s on s.id=m.sid
 where m.sid=$1 and s.billing_enabled and exists(
 select from public.member_units u join public.residency p using(society_id,user_id)
 where u.society_id=$1 and u.user_id=auth.uid() and p.occupancy='owner' and
 ($2 is null or exists(select from private.operations o where o.sid=$1 and o.id=$2 and o.kind='billing' and o.status='Unpaid' and o.wing=u.building_id and o.unit=u.flat))))
$$;
revoke all on function public.payment_access(uuid,uuid) from public,anon;
grant execute on function public.payment_access(uuid,uuid) to authenticated;

create function private.lock_online_payment() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.kind='billing' and new.status<>old.status and exists(select from private.payment_links l where l.bill=old.id and not l.settled) then
 raise exception 'Reconcile online payment first';
 end if;
 return new;
end $$;
create trigger online_guard before update of status on private.operations for each row execute function private.lock_online_payment();

create function public.provider_payment(sid uuid,bill_id uuid,op text,person_id uuid default null,link_id text default null,paise bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare b private.operations; l private.payment_links; event_id uuid;
begin
 select * into b from private.operations o where o.sid=$1 and o.id=$2 and o.kind='billing' for update;
 if not found then raise exception 'Not found'; end if;
 select * into l from private.payment_links where bill=$2;
 if op='reserve' and b.status='Unpaid' and exists(select from private.payment_merchants m join public.societies s on s.id=m.sid where m.sid=$1 and s.billing_enabled)
 and exists(select from public.member_units u join public.residency p using(society_id,user_id) where u.society_id=$1 and u.user_id=person_id and u.building_id=b.wing and u.flat=b.unit and p.occupancy='owner') then
 if l.bill is null then insert into private.payment_links(bill,person) values($2,person_id); end if;
 return jsonb_build_object('amount',b.amount*100,'link',l.provider,'fresh',l.bill is null);
 end if;
 if l.bill is null or paise is distinct from b.amount*100 or coalesce(link_id,'') !~ '^plink_[A-Za-z0-9]+$' then raise exception 'Invalid payment'; end if;
 if l.provider is null then update private.payment_links set provider=link_id where bill=$2;
 elsif l.provider<>link_id then raise exception 'Wrong link'; end if;
 if op='bind' then return 'true'; end if;
 if op='expired' and not l.settled then delete from private.payment_links where bill=$2; return 'true'; end if;
 if op<>'settle' or op is null then raise exception 'Unknown operation'; end if;
 if l.settled then return 'true'; end if;
 if b.status<>'Unpaid' then raise exception 'Not unpaid'; end if;
 update private.payment_links set settled=true where bill=$2;
 update private.operations set status='Paid',receipt=link_id where id=$2;
 insert into private.operation_history(item,actor,action) values($2,l.person,'Paid') returning id into event_id;
 insert into private.alerts(sid,recipient,notice,kind,summary)
 select $1,m.user_id,event_id,'billing','Bills · Paid'
 from public.memberships m left join public.member_units u using(society_id,user_id)
 left join public.residency p using(society_id,user_id)
 left join private.alert_preferences a on a.sid=$1 and a.recipient=m.user_id
 where m.society_id=$1 and (m.role='admin' or (p.occupancy='owner' and u.building_id=b.wing and u.flat=b.unit))
 and (a.tags is null or 'Bills'=any(a.tags));
 return 'true';
end $$;
revoke all on function public.provider_payment(uuid,uuid,text,uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.provider_payment(uuid,uuid,text,uuid,text,bigint) to service_role;
