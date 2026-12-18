-- A provisioned credential is not proof that the user signed in with it.
create function private.has_password_session() returns boolean
language sql stable set search_path='' as $$
 select coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->'amr')
    @> '[{"method":"password"}]'::jsonb,false)
$$;
revoke all on function private.has_password_session() from public,anon;
grant execute on function private.has_password_session() to authenticated;

create or replace function private.password_ready() returns boolean language sql stable security definer set search_path='' as $$
 select private.has_password_session() and exists(select from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null
 and coalesce(u.encrypted_password,'')<>'' and not exists(select from private.awaiting_password p where p.person=u.id))
$$;
create or replace function private.my_role(s uuid) returns public.society_role language sql stable security definer set search_path='' as $$
 select role from public.memberships where society_id=s and user_id=auth.uid() and private.has_password_session()
$$;
create policy signed_in_memberships on public.memberships as restrictive for select using(private.has_password_session());
create policy signed_in_units on public.member_units as restrictive for select using(private.has_password_session());
create policy signed_in_profiles on public.residency as restrictive for select using(private.has_password_session());

alter function public.member_desk(uuid,text,jsonb) rename to checked_member_desk;
alter function public.checked_member_desk(uuid,text,jsonb) set schema private;
revoke all on function private.checked_member_desk(uuid,text,jsonb) from public,anon,authenticated;
create function public.member_desk(sid uuid,op text,details jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not private.has_password_session() then raise exception 'Sign in with your password'; end if;
 return private.checked_member_desk(sid,op,details);
end $$;
revoke all on function public.member_desk(uuid,text,jsonb) from public,anon;
grant execute on function public.member_desk(uuid,text,jsonb) to authenticated;

create or replace function private.can_lease(s uuid, person uuid, wing uuid, unit text) returns boolean language sql security definer stable set search_path='' as $$
 select private.has_password_session() and exists(select from public.residency r join public.member_units m using(society_id,user_id)
 where r.society_id=s and r.user_id=person and r.rented and r.occupancy='owner' and m.building_id=wing and m.flat=unit)
$$;
