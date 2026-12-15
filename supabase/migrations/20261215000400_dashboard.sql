create table private.invitations(
 id uuid primary key default gen_random_uuid(),
 society_id uuid not null references public.societies,
 issuer uuid not null default auth.uid(),
 email text not null check(length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 full_name text not null check(length(trim(full_name)) between 1 and 100),
 role public.society_role not null check(role in ('member','committee')),
 building_id uuid, flat text,
 foreign key(society_id,building_id,flat) references public.flats(society_id,building_id,number),
 check((building_id is null)=(flat is null)),
 expires_at timestamptz not null default now()+interval '7 days',
 accepted uuid references auth.users, cancelled boolean not null default false
);
create unique index pending_address on private.invitations(society_id,email) where accepted is null and not cancelled;
alter table private.invitations enable row level security;
revoke all on private.invitations from public,anon,authenticated;
create trigger invite_log after insert or update on private.invitations for each row execute function private.log_insert();

create function public.member_desk(sid uuid, op text, details jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare mail text; inv private.invitations; address text:=lower(trim(details->>'email'));
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 select lower(email) into mail from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if op='inbox' then
  return to_jsonb(array(select jsonb_build_object('id',i.id,'name',s.name,'role',i.role,'sid',s.id)
   from private.invitations i join public.societies s on s.id=i.society_id
   where i.email=mail and not cancelled and accepted is null and expires_at>now()));
 elsif op='accept' then
  select * into inv from private.invitations where id=(details->>'id')::uuid and society_id=sid and email=mail
    and accepted is null and not cancelled and expires_at>now() for update;
  if inv.id is null or not exists(select from public.memberships where society_id=sid and user_id=inv.issuer and role='admin')
  then raise exception 'Invitation unavailable'; end if;
  insert into public.memberships(society_id,user_id,role) values(sid,auth.uid(),inv.role) on conflict do nothing;
  update private.invitations set accepted=auth.uid() where id=inv.id;
  return 'true';
 end if;
 if private.my_role(sid) is distinct from 'admin' then raise exception 'Admin only'; end if;
 if op='invite' then
  if exists(select from public.memberships m join auth.users u on u.id=m.user_id where m.society_id=sid and lower(u.email)=address)
  then raise exception 'Already a member'; end if;
  update private.invitations set cancelled=true where society_id=sid and email=address and accepted is null and expires_at<=now() and not cancelled;
  insert into private.invitations(society_id,email,full_name,role,building_id,flat)
  values(sid,address,trim(details->>'full_name'),(details->>'role')::public.society_role,
   (details->>'building')::uuid,details->>'flat');
 elsif op='cancel' then
  update private.invitations set cancelled=true where society_id=sid and id=(details->>'id')::uuid and accepted is null and not cancelled;
  if not found then raise exception 'Invitation unavailable'; end if;
 elsif op<>'list' then raise exception 'Unknown operation';
 end if;
 return jsonb_build_object(
 'members',array(select jsonb_build_object('id',m.user_id,'name',i.full_name,'role',m.role,'unit',b.name||' · '||i.flat)
  from public.memberships m left join private.invitations i on i.society_id=m.society_id and i.accepted=m.user_id
  left join public.buildings b on b.society_id=sid and b.id=i.building_id where m.society_id=sid),
 'pending',array(select jsonb_build_object('id',i.id,'name',i.full_name,'email',i.email,'role',i.role,'expires',i.expires_at,'unit',b.name||' · '||i.flat)
  from private.invitations i left join public.buildings b on b.id=i.building_id and b.society_id=sid
  where i.society_id=sid and accepted is null and not cancelled order by expires_at desc));
end $$;

create table public.board_entries(
 id uuid primary key default gen_random_uuid(),society_id uuid not null references public.societies,
 kind text not null check(kind in ('Notice','Promise','Contract','Reported','Verified')),
 title text not null check(length(trim(title)) between 1 and 120),
 body text not null check(length(trim(body)) between 1 and 1000),
 parent uuid, evidence uuid, due date, created_at timestamptz not null default clock_timestamp(),
 unique(society_id,id),
 foreign key(society_id,parent) references public.board_entries(society_id,id),
 foreign key(society_id,evidence) references public.vault_versions(society_id,id),
 check((parent is not null)=(kind in ('Reported','Verified'))),
 check(kind not in ('Contract','Verified') or evidence is not null)
);
alter table public.board_entries enable row level security;
revoke all on public.board_entries from public,anon,authenticated;
grant select on public.board_entries to authenticated;
grant insert(society_id,kind,title,body,parent,evidence,due) on public.board_entries to authenticated;
create policy board_read on public.board_entries for select using(private.my_role(society_id) is not null);
create function private.valid_parent(sid uuid,p uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.board_entries where society_id=sid and id=p and kind in ('Promise','Contract'))
$$;
revoke all on function private.valid_parent(uuid,uuid) from public,anon;
grant execute on function private.valid_parent(uuid,uuid) to authenticated;
create policy board_write on public.board_entries for insert with check(
 private.my_role(society_id) in ('admin','committee')
 and (parent is null or private.valid_parent(society_id,parent))
 and (evidence is null or exists(select from public.vault_versions v where v.society_id=board_entries.society_id and v.id=board_entries.evidence and not v.restricted))
);
create trigger board_log after insert on public.board_entries for each row execute function private.log_insert();

-- Immutable numeric snapshot, no society title, private records or free-form content.
create table private.status_shares(
 id uuid primary key default gen_random_uuid(), society_id uuid not null references public.societies,
 created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '7 days',
 revoked boolean not null default false, complete int not null, delayed int not null
);
alter table private.status_shares enable row level security;
revoke all on private.status_shares from public,anon,authenticated;
create function public.status_links(sid uuid,op text,token uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if coalesce(private.my_role(sid)::text,'') not in ('committee','admin') then raise exception 'Staff only'; end if;
 if op='create' then
  insert into private.status_shares(society_id,complete,delayed)
   select sid,count(*) filter(where state='Completed'),count(*) filter(where state='Delayed' or (actual is null and expected<(now() at time zone 'Asia/Kolkata')::date))
   from (select distinct on(stage) * from public.stage_updates where society_id=sid order by stage,created_at desc,id) u;
 elsif op='revoke' then update private.status_shares set revoked=true where society_id=sid and id=token;
 end if;
 return to_jsonb(array(select to_jsonb(x) from private.status_shares x where society_id=sid and not revoked and expires_at>now() order by created_at desc));
end $$;
create function public.open_status(token uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('complete',complete,'delayed',delayed,'date',created_at) from private.status_shares where id=token and not revoked and expires_at>now()
$$;
revoke all on function public.member_desk(uuid,text,jsonb),public.status_links(uuid,text,uuid) from public,anon;
grant execute on function public.member_desk(uuid,text,jsonb),public.status_links(uuid,text,uuid) to authenticated;
grant execute on function public.open_status(uuid) to anon,authenticated;
