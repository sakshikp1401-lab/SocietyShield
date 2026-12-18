-- One operator-provisioned source per service and society. No credential in the client bundle.
create table private.utility_sources(
 society_id uuid references public.societies not null,
 kind text not null check(kind in ('water','power')),
 key_digest bytea unique not null check(octet_length(key_digest)=32),
 enabled boolean not null default true,
 low_level smallint not null default 20 check(low_level between 1 and 90),
 primary key(society_id,kind)
);
alter table private.utility_sources enable row level security;
revoke all on private.utility_sources from public,anon,authenticated;

create table public.utility_state(
 society_id uuid not null,kind text not null,observed_at timestamptz not null,
 level_percent smallint check(level_percent between 0 and 100),
 state text not null check(state in ('low','normal','outage','restored','planned')),
 detail text not null check(length(detail)<=300),
 primary key(society_id,kind),
 foreign key(society_id,kind) references private.utility_sources
);
create table public.utility_alerts(
 id uuid primary key default gen_random_uuid(),
 society_id uuid not null,kind text not null,observed_at timestamptz not null,
 message text not null,
 foreign key(society_id,kind) references private.utility_sources,
 unique(society_id,kind,observed_at)
);
alter table public.utility_state enable row level security;
alter table public.utility_alerts enable row level security;
revoke all on public.utility_state,public.utility_alerts from public,anon,authenticated;
grant select on public.utility_state,public.utility_alerts to authenticated;
create policy utility_read on public.utility_state for select using(private.my_role(society_id) is not null);
create policy alert_read on public.utility_alerts for select using(private.my_role(society_id) is not null);

create function public.report_utility(observed timestamptz, reading integer default null, power_status text default null, note text default '')
returns text language plpgsql security definer set search_path='' as $$
declare
 secret text:=current_setting('request.headers',true)::jsonb->>'x-utility-key';
 src private.utility_sources;
 prev public.utility_state;
 next_state text;
 alert_text text;
begin
 if secret is null or length(secret)<>64 then raise exception 'Invalid source'; end if;
 select * into src from private.utility_sources
 where key_digest=sha256(convert_to(secret,'UTF8')) and enabled for update;
 if src.society_id is null then raise exception 'Invalid source'; end if;
 if observed is null or not isfinite(observed) or observed>now()+interval '2 minutes' or observed<now()-interval '24 hours'
 or note is null or length(note)>300 then raise exception 'Invalid event'; end if;
 select * into prev from public.utility_state where society_id=src.society_id and kind=src.kind;
 if observed<=prev.observed_at then return 'ignored'; end if;
 if src.kind='water' then
   if not exists(select from public.societies where id=src.society_id and sensor_water)
     then raise exception 'Water monitoring disabled'; end if;
   if reading is null or reading not between 0 and 100 or power_status is not null then raise exception 'Invalid level'; end if;
   next_state:=case when reading<=src.low_level or (prev.state='low' and reading<src.low_level+5) then 'low' else 'normal' end;
   if next_state='low' and prev.state is distinct from 'low' then alert_text:='Low tank level · '||reading||'%';
   elsif next_state='normal' and prev.state='low' then alert_text:='Tank level recovered · '||reading||'%'; end if;
 else
   if reading is not null or power_status is null or power_status not in ('planned','outage','restored')
     or (power_status='planned' and trim(note)='') then raise exception 'Invalid power update'; end if;
   next_state:=power_status;
   if prev.state is distinct from next_state or prev.detail is distinct from note then
    alert_text:=case next_state when 'planned' then 'Planned power interruption' when 'outage' then 'Power outage' else 'Power restored' end
      ||case when trim(note)='' then '' else ' · '||trim(note) end;
   end if;
 end if;
 insert into public.utility_state values(src.society_id,src.kind,observed,reading,next_state,note)
 on conflict(society_id,kind) do update set observed_at=excluded.observed_at,level_percent=excluded.level_percent,state=excluded.state,detail=excluded.detail;
 if alert_text is not null then
  insert into public.utility_alerts(society_id,kind,observed_at,message) values(src.society_id,src.kind,observed,alert_text);
  return 'alert';
 end if;
 return 'updated';
end $$;
revoke all on function public.report_utility(timestamptz,integer,text,text) from public;
grant execute on function public.report_utility(timestamptz,integer,text,text) to anon,authenticated;
