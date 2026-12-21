-- Do not store PDFs in activity records. Resolve the current occupant and renting owner on every access.
create table private.agreement_files (
 sid uuid references public.societies on delete cascade,
 ref uuid, requested date, granted date, approved_by uuid, pdf bytea,
 primary key(sid,ref),
 check(pdf is null or (octet_length(pdf) between 16 and 5242880 and substring(pdf from 1 for 5)=convert_to('%PDF-','UTF8')))
);
revoke all on private.agreement_files from public,anon,authenticated;

create view private.tenancies as
select i.society_id sid,i.id ref,i.building_id wing,i.flat unit,i.full_name label,i.email,null::uuid tenant
from private.invitations i where i.occupancy='tenant' and i.accepted is null and not i.cancelled and i.expires_at>now()
union all
select u.society_id,coalesce(i.id,u.user_id),u.building_id,u.flat,private.resident_name(u.society_id,u.user_id),null::text,u.user_id
from public.member_units u join public.residency r using(society_id,user_id)
left join lateral (select inv.id from private.invitations inv where inv.society_id=u.society_id and inv.accepted=u.user_id and inv.occupancy='tenant' and inv.building_id=u.building_id and inv.flat=u.flat order by expires_at desc limit 1) i on true
where r.occupancy='tenant';
revoke all on private.tenancies from public,anon,authenticated;

create function private.file_gate() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.occupancy='tenant' and new.flat is null then raise exception 'Assign a flat before inviting a tenant'; end if;
 if tg_op='UPDATE' and new.occupancy='tenant' and new.accepted is not null and old.accepted is null and not exists(
 select from private.agreement_files f where f.ref=new.id and f.sid=new.society_id and
 (f.pdf is not null or f.granted >= (now() at time zone 'Asia/Kolkata')::date)
 ) then raise exception using errcode='PS101',message='Upload the agreement or request an extension',detail=new.id::text;
 end if;
 return new;
end $$;
create trigger agreement_gate before insert or update of occupancy,accepted on private.invitations for each row execute function private.file_gate();

create or replace function public.enter_workspace(invitation_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare pending text;
begin
 if not private.password_ready() then return '{"password":true}'::jsonb; end if;
 return private.enter_workspace(invitation_id);
exception when sqlstate 'PS101' then
 get stacked diagnostics pending=pg_exception_detail;
 return jsonb_build_object('agreement',pending);
end $$;

create function private.agreement_remind(day_in date default (now() at time zone 'Asia/Kolkata')::date)
returns void language sql security definer set search_path='' as $$
 insert into private.alerts(sid,recipient,notice,kind,summary,snippet)
 select t.sid,m.user_id,gen_random_uuid(),'agreement','Agreement overdue · '||b.name||' · '||t.unit,'Please upload the rental agreement'
 from private.tenancies t join private.agreement_files f using(sid,ref)
 join public.buildings b on b.society_id=t.sid and b.id=t.wing
 join public.memberships m on m.society_id=t.sid
 where t.tenant is not null and f.pdf is null and f.granted<day_in and (m.user_id=t.tenant or m.role in ('admin','committee'))
 and not exists(select from private.alerts a where a.sid=t.sid and a.recipient=m.user_id and a.kind='agreement'
 and a.summary='Agreement overdue · '||b.name||' · '||t.unit and a.created>now()-interval '7 days')
$$;
revoke all on function private.agreement_remind(date) from public,anon,authenticated;

create function public.agreement_files(scope_id uuid default null, item uuid default null, action text default 'list', value_text text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); mail text; today date:=(now() at time zone 'Asia/Kolkata')::date;
 t record; file_row private.agreement_files; privileged boolean; staff boolean; tenant_self boolean; reply jsonb:='[]'; dt date; bytes bytea;
begin
 if not private.password_ready() then raise exception 'Password login required';end if;
 select lower(email) into mail from auth.users where id=me and email_confirmed_at is not null;
 for t in select c.*,b.name as building,s.name as society from private.tenancies c
 join public.buildings b on b.id=c.wing and b.society_id=c.sid join public.societies s on s.id=c.sid
 where (item is null or c.ref=item) and ((scope_id is null and c.email=mail) or c.sid=scope_id)
 loop
  tenant_self:=coalesce(t.email=mail,false) or coalesce(t.tenant=me,false);
  staff:=coalesce(private.my_role(t.sid) in ('admin','committee'),false);
  privileged:=tenant_self or coalesce(private.my_role(t.sid)='admin',false) or private.can_lease(t.sid,me,t.wing,t.unit);
  if not privileged and not staff then continue;end if;
  if action<>'list' then
   if item is null then raise exception 'Select an agreement';end if;
   if action='download' and privileged then
    select f.pdf into bytes from private.agreement_files f where f.sid=t.sid and f.ref=t.ref;
    if bytes is null then raise exception 'No document';end if;
    return to_jsonb(encode(bytes,'base64'));
   elsif action='upload' and privileged then
    if value_text is null or length(value_text)>6990510 then raise exception 'PDF up to 5 MB';end if;
    bytes:=decode(value_text,'base64');
    if position(convert_to('%%EOF','UTF8') in substring(bytes from greatest(1,octet_length(bytes)-1024)))=0 then raise exception 'Invalid PDF';end if;
    insert into private.agreement_files(sid,ref,pdf) values(t.sid,t.ref,bytes)
    on conflict(sid,ref) do update set pdf=excluded.pdf,requested=null;
   elsif action='request' and privileged then
    dt:=value_text::date;
    if dt is null or dt<=today or dt>today+90 then raise exception 'Request a date within 90 days';end if;
    insert into private.agreement_files(sid,ref,requested) values(t.sid,t.ref,dt)
    on conflict(sid,ref) do update set requested=excluded.requested where agreement_files.pdf is null and agreement_files.requested is null;
    if not found then raise exception 'Already requested';end if;
    insert into private.alerts(sid,recipient,notice,kind,summary,snippet)
    select t.sid,m.user_id,gen_random_uuid(),'agreement','Extension requested · '||t.building||' · '||t.unit,'Requested until '||dt
    from public.memberships m where m.society_id=t.sid and m.role in ('admin','committee') and m.user_id<>me;
   elsif action='approve' and staff and not tenant_self then
    dt:=value_text::date;
    if dt is null or dt<=today or dt>today+90 then raise exception 'Select a future date within 90 days';end if;
    update private.agreement_files f set granted=dt,approved_by=me,requested=null where f.sid=t.sid and f.ref=t.ref and f.requested is not null and f.pdf is null;
    if not found then raise exception 'No open request';end if;
    update private.invitations set expires_at=greatest(expires_at,((dt+1)::timestamp at time zone 'Asia/Kolkata')) where id=t.ref and accepted is null and not cancelled;
   else raise exception 'Access denied';end if;
   return jsonb_build_object('saved',true);
  end if;
  select * into file_row from private.agreement_files f where f.sid=t.sid and f.ref=t.ref;
  if privileged or file_row.requested is not null or file_row.granted is not null then
   reply:=reply||jsonb_build_array(jsonb_build_object('id',t.ref,'name',t.label,'society',t.society,'unit',t.building||' · '||t.unit,
    'file',file_row.pdf is not null,'requested',file_row.requested,'granted',file_row.granted,'pending',t.tenant is null,
    'access',privileged,'review',staff and not tenant_self,'ready',file_row.pdf is not null or coalesce(file_row.granted>=today,false)));
  end if;
 end loop;
 if action<>'list' then raise exception 'Access denied';end if;
 return reply;
end $$;
revoke all on function public.agreement_files(uuid,uuid,text,text) from public,anon;
grant execute on function public.agreement_files(uuid,uuid,text,text) to authenticated;
