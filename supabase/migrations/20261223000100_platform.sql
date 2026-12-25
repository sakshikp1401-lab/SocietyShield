-- Milestone 7. Only a trusted database operator can provision an operator UUID.
create table private.platform_admins(person uuid primary key references auth.users on delete cascade);
create table private.registrations(
 id uuid primary key default gen_random_uuid(), applicant uuid not null references auth.users on delete cascade,
 name text not null check(length(name) between 2 and 120), address text not null check(length(address) between 5 and 350),
 underway boolean not null, submitted timestamptz not null default now(),
 state text not null default 'pending' check(state in ('pending','approved','declined')), reason text);
create unique index one_pending_application on private.registrations(applicant) where state='pending';
create table private.platform_log(
 seq bigint generated always as identity primary key, actor uuid not null default auth.uid(),
 target uuid not null, action text not null, enabled boolean, recorded timestamptz not null default now());
revoke all on private.platform_admins,private.registrations,private.platform_log from public,anon,authenticated;
alter table private.platform_admins enable row level security;
alter table private.registrations enable row level security;
alter table private.platform_log enable row level security;

alter table public.societies add column chat_enabled boolean not null default true,
 add column notices_enabled boolean not null default true, add column documents_enabled boolean not null default true;
revoke execute on function public.create_society(text) from public,anon,authenticated;
create or replace function public.register_society(title text,location_text text,underway boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare ticket uuid;
begin
 if not private.password_ready() then raise exception 'Sign in with a verified account'; end if;
 insert into private.registrations(applicant,name,address,underway) values(auth.uid(),trim(title),trim(location_text),underway)
 on conflict(applicant) where state='pending' do nothing returning id into ticket;
 if ticket is null then raise exception 'Registration already pending'; end if;
 return ticket;
end $$;

create function public.platform_access() returns jsonb language sql stable security definer set search_path='' as $$
 select case when private.password_ready() then jsonb_build_object(
 'operator',exists(select from private.platform_admins where person=auth.uid()),
 'application',(select jsonb_build_object('name',name,'state',state,'reason',reason) from private.registrations
 where applicant=auth.uid() order by submitted desc limit 1)) else '{}'::jsonb end
$$;

create function public.platform_manage(target uuid default null, action text default 'list', enabled boolean default null, reason text default null)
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
 elsif action in ('chat','documents','announcements','redevelopment','water') and enabled is not null then
  select * into s from public.societies where id=target for update;
  if not found then raise exception 'Unknown society'; end if;
  update public.societies set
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
 'modules',jsonb_build_object('chat',x.chat_enabled,'announcements',x.notices_enabled,'documents',x.documents_enabled,
 'water',x.sensor_water,'redevelopment',x.redevelopment)) order by x.name,x.id) from public.societies x),'[]'));
end $$;
revoke all on function public.platform_access(),public.platform_manage(uuid,text,boolean,text) from public,anon;
grant execute on function public.platform_access(),public.platform_manage(uuid,text,boolean,text) to authenticated;

create policy platform_notices on public.board_entries as restrictive for all using
 (kind<>'Notice' or exists(select from public.societies x where x.id=society_id and x.notices_enabled));
create policy platform_documents on public.vault_versions as restrictive for select using
 (exists(select from public.societies x where x.id=society_id and x.documents_enabled));

alter function public.community_chat(uuid,text,jsonb) set schema private;
alter function public.publish_pdf(uuid,uuid,text,text,boolean,text,text) set schema private;
alter function public.fetch_pdf(uuid) set schema private;
revoke all on function private.community_chat(uuid,text,jsonb),private.publish_pdf(uuid,uuid,text,text,boolean,text,text),private.fetch_pdf(uuid) from public,anon,authenticated;
create function public.community_chat(sid uuid,op text default 'list',payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.societies where id=sid and chat_enabled) then raise exception 'Chat unavailable'; end if;
 return private.community_chat(sid,op,payload);
end $$;
create function public.publish_pdf(sid uuid,previous uuid,label text,kind text,staff_only boolean,summary text,payload text)
returns uuid language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.societies where id=sid and documents_enabled) then raise exception 'Documents unavailable'; end if;
 return private.publish_pdf(sid,previous,label,kind,staff_only,summary,payload);
end $$;
create function public.fetch_pdf(vid uuid) returns text language sql stable security definer set search_path='' as $$
 select private.fetch_pdf(vid) where exists(select from public.vault_versions v join public.societies x on x.id=v.society_id where v.id=vid and x.documents_enabled)
$$;
revoke all on function public.community_chat(uuid,text,jsonb),public.publish_pdf(uuid,uuid,text,text,boolean,text,text),public.fetch_pdf(uuid) from public,anon;
grant execute on function public.community_chat(uuid,text,jsonb),public.publish_pdf(uuid,uuid,text,text,boolean,text,text),public.fetch_pdf(uuid) to authenticated;
