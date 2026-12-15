-- Only scoped RPCs expose these tables. No direct client grants.
create table private.offers(
 id uuid primary key default gen_random_uuid(), society_id uuid not null references public.societies,
 developer text not null check(length(trim(developer)) between 1 and 100),
 area numeric(10,2) check(area>=0 and area<'Infinity'), rent bigint check(rent between 0 and 999999999999),
 corpus bigint check(corpus between 0 and 999999999999), shifting bigint check(shifting between 0 and 999999999999),
 months int check(months between 1 and 1200), guarantee text check(length(guarantee)<=300),
 source uuid not null, created_at timestamptz not null default clock_timestamp(),
 foreign key(society_id,source) references public.vault_versions(society_id,id)
);
create table private.questions(
 id uuid primary key default gen_random_uuid(), society_id uuid not null references public.societies,
 author uuid not null default auth.uid(), question text not null check(length(trim(question)) between 1 and 1000),
 assigned uuid, answer text check(length(trim(answer)) between 1 and 1500),
 published boolean not null default false, created_at timestamptz not null default clock_timestamp(),
 foreign key(society_id,assigned) references public.memberships(society_id,user_id),
 check(not published or answer is not null)
);
create table private.meetings(
 id uuid primary key default gen_random_uuid(), society_id uuid not null references public.societies,
 held date not null check(held<= (now() at time zone 'Asia/Kolkata')::date),
 total int not null check(total between 1 and 1000000),
 unique(society_id,id),unique(society_id,held)
);
create table private.register(
 society_id uuid not null, meeting uuid not null, code text not null check(code ~ '^[A-Z0-9-]{1,32}$'),
 attendance text not null check(attendance in ('Physical','Eligible video','Absent')),
 decision text not null check(decision in ('Approved','Against','Abstained','Unrecorded')),
 consent uuid, primary key(meeting,code),
 foreign key(society_id,meeting) references private.meetings(society_id,id),
 foreign key(society_id,consent) references public.vault_versions(society_id,id),
 check(attendance<>'Absent' or decision='Unrecorded'),
 check(consent is null or decision='Approved'),unique(meeting,consent)
);
do $$
declare t text;
begin
 foreach t in array array['offers','questions','meetings','register'] loop
 execute format('alter table private.%I enable row level security',t);
 execute format('revoke all on private.%I from public,anon,authenticated',t);
 execute format('create trigger record_change after insert or update on private.%I for each row execute function private.log_insert()',t);
 end loop;
end $$;

create function public.record_participation(sid uuid, action text, input jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
 r text:=private.my_role(sid)::text;
 target uuid:=(input->>'id')::uuid;
 staff uuid;
 capacity int;
 member_code text:=upper(trim(input->>'code'));
 file_id uuid:=nullif(input->>'consent','')::uuid;
begin
 if r is null then raise exception 'Membership required'; end if;
 if action='ask' then
  insert into private.questions(society_id,question) values(sid,trim(input->>'question'));
  return;
 end if;
 if r not in ('admin','committee') then raise exception 'Staff access required'; end if;
 case action
 when 'offer' then
  if not exists(select from public.vault_versions where society_id=sid and id=(input->>'source')::uuid and not restricted)
  then raise exception 'Use a member-visible proposal version'; end if;
  insert into private.offers(society_id,developer,area,rent,corpus,shifting,months,guarantee,source)
  values(sid,trim(input->>'developer'),nullif(input->>'area','')::numeric,nullif(input->>'rent','')::bigint,
   nullif(input->>'corpus','')::bigint,nullif(input->>'shifting','')::bigint,nullif(input->>'months','')::int,
   nullif(trim(input->>'guarantee'),''),(input->>'source')::uuid);
 when 'reply' then
  staff:=(input->>'assigned')::uuid;
  if not exists(select from public.memberships where society_id=sid and user_id=staff and role in ('admin','committee'))
  then raise exception 'Choose a society reviewer'; end if;
  update private.questions set assigned=staff,answer=nullif(trim(input->>'answer'),''),published=coalesce(input->>'publish','')='yes'
  where society_id=sid and id=target;
  if not found then raise exception 'Question unavailable'; end if;
 when 'meeting' then
  insert into private.meetings(society_id,held,total) values(sid,(input->>'held')::date,(input->>'total')::int);
 when 'entry' then
  select total into strict capacity from private.meetings where society_id=sid and id=target for update;
  if (select count(*) from private.register where meeting=target and code<>member_code)>=capacity then
   raise exception 'Register exceeds total membership'; end if;
  if file_id is not null and not exists(select from public.vault_versions where society_id=sid and id=file_id and restricted)
  then raise exception 'Consent requires a restricted document'; end if;
  insert into private.register(society_id,meeting,code,attendance,decision,consent)
  values(sid,target,member_code,input->>'attendance',input->>'decision',file_id)
  on conflict(meeting,code) do update set attendance=excluded.attendance,decision=excluded.decision,consent=excluded.consent;
 else raise exception 'Unknown action';
 end case;
end $$;

create function public.participation(sid uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r text:=private.my_role(sid)::text; staff boolean:=r in ('admin','committee');
begin
 if r is null then raise exception 'Membership required'; end if;
 return jsonb_build_object(
 'offers',array(select to_jsonb(o) from private.offers o where society_id=sid order by created_at desc),
 'questions',array(select (to_jsonb(q)-'author'-'assigned') ||
   case when staff then jsonb_build_object('assigned',assigned) else '{}'::jsonb end
   from private.questions q where society_id=sid and (staff or author=auth.uid() or published) order by created_at desc),
 'reviewers',array(select jsonb_build_object('id',user_id,'role',role) from public.memberships
   where staff and society_id=sid and role in ('admin','committee')),
 'meetings',array(select to_jsonb(m)||jsonb_build_object(
  'recorded',count(e.code),'physical',count(*) filter(where attendance='Physical'),
  'video',count(*) filter(where attendance='Eligible video'),'approved',count(*) filter(where decision='Approved'),
  'consents',count(consent),'unknown',count(*) filter(where attendance<>'Absent' and decision='Unrecorded'))
  from private.meetings m left join private.register e on e.meeting=m.id where m.society_id=sid group by m.id order by held desc),
 'entries',array(select to_jsonb(e) from private.register e where staff and society_id=sid order by code)
 );
end $$;
revoke all on function public.participation(uuid),public.record_participation(uuid,text,jsonb) from public,anon;
grant execute on function public.participation(uuid),public.record_participation(uuid,text,jsonb) to authenticated;
