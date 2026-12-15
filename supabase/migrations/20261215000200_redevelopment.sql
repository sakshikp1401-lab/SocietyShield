-- Append-only timelines and PDF versions. All timestamps and actors come from the server.
create table public.vault_versions (
 id uuid primary key default gen_random_uuid(),
 society_id uuid not null references public.societies,
 document_id uuid not null,
 revision integer not null check(revision>0),
 title text not null check(length(trim(title)) between 1 and 120),
 category text not null check(category in ('Minutes','Tender','Report','Agreement','Other')),
 restricted boolean not null,
 note text not null check(length(trim(note)) between 1 and 500),
 created_at timestamptz not null default clock_timestamp(),
 unique(society_id,document_id,revision), unique(society_id,id)
);
create table private.pdf_data (
 version_id uuid primary key references public.vault_versions,
 content bytea not null check(octet_length(content) between 8 and 5242880 and substring(content from 1 for 5)=decode('255044462d','hex'))
);
revoke all on private.pdf_data from public,anon,authenticated;

create table public.stage_updates (
 id uuid primary key default gen_random_uuid(),
 society_id uuid not null references public.societies,
 stage text not null check(stage in ('decision','consultant','report','tender','review','selection','agreement','delivery')),
 state text not null check(state in ('Planned','In progress','Delayed','Completed')),
 expected date not null, actual date, reason text,
 note text not null check(length(trim(note)) between 1 and 500),
 evidence uuid, created_at timestamptz not null default clock_timestamp(),
 foreign key(society_id,evidence) references public.vault_versions(society_id,id),
 check((state='Completed')=(actual is not null)),
 check(length(reason)<=500),
 check((state<>'Delayed' and (actual is null or actual<=expected)) or length(trim(coalesce(reason,'')))>0)
);
alter table public.vault_versions enable row level security;
alter table public.stage_updates enable row level security;
revoke all on public.vault_versions,public.stage_updates from public,anon,authenticated;
grant select on public.vault_versions,public.stage_updates to authenticated;
create policy vault_read on public.vault_versions for select using (
 private.my_role(society_id) is not null and (not restricted or private.my_role(society_id) in ('admin','committee'))
);
create policy timeline_read on public.stage_updates for select using (private.my_role(society_id) is not null);
create index timeline_dates on public.stage_updates(society_id,created_at desc);
create index vault_dates on public.vault_versions(society_id,created_at desc);
create trigger audit_insert after insert on public.stage_updates for each row execute function private.log_insert();
create trigger audit_insert after insert on public.vault_versions for each row execute function private.log_insert();

create function public.publish_pdf(sid uuid, previous uuid, label text, kind text, staff_only boolean, summary text, payload text)
returns uuid language plpgsql security definer set search_path='' as $$
declare prior public.vault_versions; vid uuid;
begin
 if coalesce(private.my_role(sid)::text,'') not in ('admin','committee') then raise exception 'Staff access required'; end if;
 if length(payload)>6990508 then raise exception 'PDF exceeds 5 MB'; end if;
 if previous is not null then
  select * into strict prior from public.vault_versions where society_id=sid and id=previous;
  label:=prior.title; kind:=prior.category; staff_only:=prior.restricted;
 end if;
 insert into public.vault_versions(society_id,document_id,revision,title,category,restricted,note)
 values(sid,coalesce(prior.document_id,gen_random_uuid()),coalesce(prior.revision,0)+1,label,kind,staff_only,summary)
 returning id into vid;
 insert into private.pdf_data values(vid,decode(payload,'base64'));
 return vid;
end $$;

create function public.fetch_pdf(vid uuid) returns text language sql stable security definer set search_path='' as $$
 select encode(p.content,'base64') from private.pdf_data p join public.vault_versions v on p.version_id=v.id
 where v.id=vid and private.my_role(v.society_id) is not null
 and (not v.restricted or private.my_role(v.society_id) in ('admin','committee'))
$$;

create function public.post_stage(sid uuid, step text, progress text, due date, finished date, explanation text, summary text, attachment uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if coalesce(private.my_role(sid)::text,'') not in ('admin','committee') then raise exception 'Staff access required'; end if;
 if attachment is not null and not exists(select from public.vault_versions where society_id=sid and id=attachment and not restricted)
 then raise exception 'Select member-visible evidence'; end if;
 if finished>(now() at time zone 'Asia/Kolkata')::date then raise exception 'Completion date cannot be in the future'; end if;
 insert into public.stage_updates(society_id,stage,state,expected,actual,reason,note,evidence)
 values(sid,step,progress,due,finished,explanation,summary,attachment);
end $$;
revoke all on function public.publish_pdf(uuid,uuid,text,text,boolean,text,text),public.fetch_pdf(uuid),public.post_stage(uuid,text,text,date,date,text,text,uuid) from public,anon;
grant execute on function public.publish_pdf(uuid,uuid,text,text,boolean,text,text),public.fetch_pdf(uuid),public.post_stage(uuid,text,text,date,date,text,text,uuid) to authenticated;
