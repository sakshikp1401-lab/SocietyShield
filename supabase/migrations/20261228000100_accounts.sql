-- Cash accounting: maintenance is derived from the existing paid transition.
alter table public.societies add column accounts_enabled boolean not null default true;
create table private.cash_entries(
 id uuid primary key default gen_random_uuid(), sid uuid not null references public.societies,
 posted date not null, direction text not null check(direction in ('Income','Expense')),
 category text not null, amount numeric(12,2) not null check(amount>0),
 memo text not null check(length(memo) between 1 and 300),
 reference text not null check(length(reference) between 1 and 80),
 actor uuid not null, recorded timestamptz not null default now(),
 voided timestamptz, void_by uuid, reason text check(length(reason) between 1 and 200)
);
create unique index cash_reference on private.cash_entries(sid,lower(reference)) where voided is null;
create index cash_period on private.cash_entries(sid,posted);
create table private.spending_plans(
 revision bigint generated always as identity primary key,
 sid uuid not null references public.societies, month_start date not null, category text not null,
 amount numeric(12,2) not null, actor uuid not null, recorded timestamptz not null default now()
);
create index plan_latest on private.spending_plans(sid,month_start,category,revision desc);
alter table private.cash_entries enable row level security;
alter table private.spending_plans enable row level security;
revoke all on private.cash_entries,private.spending_plans from public,anon,authenticated;

create function public.society_accounts(sid uuid,op text,details jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); r public.society_role:=private.my_role($1);
 today date:=(now() at time zone 'Asia/Kolkata')::date;
 first_day date; stop_day date; d date; val numeric; item uuid;
 cat text:=details->>'category'; costs text[]:=array['Repairs','Utilities','Security','Cleaning','Staff','Administration','Other expenses'];
 billing boolean;
begin
 if r is null or not private.password_ready() then raise exception 'Membership required'; end if;
 select billing_enabled into billing from public.societies where id=$1 and accounts_enabled;
 if not found then raise exception 'Accounts unavailable'; end if;
 if op is distinct from 'report' and r<>'admin' then raise exception 'Administrator required'; end if;
 if op='void' then
 update private.cash_entries c set voided=now(),void_by=me,reason=trim(details->>'reason')
 where c.sid=$1 and c.id=(details->>'id')::uuid and c.voided is null and nullif(trim(details->>'reason'),'') is not null returning id into item;
 if not found then raise exception 'Cannot void entry'; end if;
 return to_jsonb(item);
 end if;
 if coalesce(details->>'month','') !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' then raise exception 'Choose month'; end if;
 first_day:=((details->>'month')||'-01')::date;
 stop_day:=(first_day+interval '1 month')::date;
 if op in ('Income','Expense','Budget') then
 if coalesce(details->>'amount','') !~ '^[0-9]{1,10}([.][0-9]{1,2})?$' then raise exception 'Invalid amount'; end if;
 val:=(details->>'amount')::numeric;
 if cat is null or (op='Income' and cat not in ('Interest','Rent','Donations','Other income')) or (op<>'Income' and not cat=any(costs)) then raise exception 'Invalid category'; end if;
 if op='Budget' then
 insert into private.spending_plans(sid,month_start,category,amount,actor) values($1,first_day,cat,val,me);
 return 'true'::jsonb;
 end if;
 d:=(details->>'posted')::date;
 if d is null or d<first_day or d>=stop_day or d>today then raise exception 'Invalid date'; end if;
 insert into private.cash_entries(sid,posted,direction,category,amount,memo,reference,actor)
 values($1,d,op,cat,val,trim(details->>'memo'),trim(details->>'reference'),me) returning id into item;
 return to_jsonb(item);
 end if;
 if op is distinct from 'report' then raise exception 'Invalid action'; end if;
 if details->>'period'='annual' then
 first_day:=make_date(extract(year from first_day)::int-case when extract(month from first_day)<4 then 1 else 0 end,4,1);
 stop_day:=(first_day+interval '1 year')::date;
 end if;
 return (
 with payments as (
 select b.id,b.title,b.amount,b.receipt,b.wing,b.unit,(paid.at_time at time zone 'Asia/Kolkata')::date as posted,
 g.name||' · '||b.unit as flat
 from private.operations b join public.buildings g on g.id=b.wing
 cross join lateral (select min(h.recorded) at_time from private.operation_history h where h.item=b.id and h.action='Paid') paid
 where b.sid=$1 and b.kind='billing' and b.status='Paid'
 ), collected as (
 select * from payments where posted>=first_day and posted<stop_day
 ), manual as (
 select * from private.cash_entries c where c.sid=$1 and c.posted>=first_day and c.posted<stop_day
 ), ledger as (
 select c.id,c.posted,c.direction,c.category,c.amount,c.memo,c.reference,c.reason,false automated from manual c
 union all select p.id,p.posted,'Income','Maintenance',p.amount,
 case when billing then p.flat||' · '||p.title else 'Maintenance' end,case when billing then p.receipt end,null,true from collected p
 ), plans as (
 select distinct on (p.month_start,p.category) p.month_start,p.category,p.amount from private.spending_plans p
 where p.sid=$1 and p.month_start>=first_day and p.month_start<stop_day order by p.month_start,p.category,p.revision desc
 ), totals as (
 select direction,category,sum(amount) amount from ledger where reason is null group by direction,category
 ), limits_by_category as (select category,sum(amount) budget from plans group by category)
 select jsonb_build_object('start',first_day,'end',stop_day-1,
 'income',coalesce((select sum(amount) from totals where direction='Income'),0),
 'expense',coalesce((select sum(amount) from totals where direction='Expense'),0),
 'budget',coalesce((select sum(budget) from limits_by_category),0),
 'summary',coalesce((select jsonb_agg(jsonb_build_object('direction',coalesce(t.direction,'Expense'),'category',category,'amount',coalesce(t.amount,0),'budget',l.budget) order by category) from totals t full join limits_by_category l using(category)),'[]'),
 'ledger',case when r='admin' then coalesce((select jsonb_agg(to_jsonb(x) order by x.posted desc,x.id) from ledger x),'[]') else '[]'::jsonb end,
 'receipts',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'posted',p.posted,'amount',p.amount,'reference',p.receipt,'memo',p.title,'flat',p.flat) order by p.posted desc)
 from collected p where billing and (r='admin' or exists(select from public.member_units u join public.residency a using(society_id,user_id)
 where u.society_id=$1 and u.user_id=me and u.building_id=p.wing and u.flat=p.unit and a.occupancy='owner'))),'[]')
 ));
end $$;
revoke all on function public.society_accounts(uuid,text,jsonb) from public,anon;
grant execute on function public.society_accounts(uuid,text,jsonb) to authenticated;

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
 elsif action in ('accounts','gate','billing','events','outages','parking','complaints','chat','documents','announcements','redevelopment','water') and enabled is not null then
  select * into s from public.societies where id=target for update;
  if not found then raise exception 'Unknown society'; end if;
  update public.societies set accounts_enabled=case when action='accounts' then enabled else accounts_enabled end, gate_enabled=case when action='gate' then enabled else gate_enabled end, billing_enabled=case when action='billing' then enabled else billing_enabled end, events_enabled=case when action='events' then enabled else events_enabled end, outages_enabled=case when action='outages' then enabled else outages_enabled end, parking_enabled=case when action='parking' then enabled else parking_enabled end, complaints_enabled=case when action='complaints' then enabled else complaints_enabled end,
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
 'modules',jsonb_build_object('accounts',x.accounts_enabled,'gate',x.gate_enabled,'billing',x.billing_enabled,'events',x.events_enabled,'outages',x.outages_enabled,'parking',x.parking_enabled,'complaints',x.complaints_enabled,'chat',x.chat_enabled,'announcements',x.notices_enabled,'documents',x.documents_enabled,
 'water',x.sensor_water,'redevelopment',x.redevelopment)) order by x.name,x.id) from public.societies x),'[]'));
end $$;
