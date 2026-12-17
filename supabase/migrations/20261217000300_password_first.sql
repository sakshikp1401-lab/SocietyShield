-- Email-first registration can provision a generated password. Only a later
-- password change completes onboarding. Never copy a credential into app tables.
create table private.awaiting_password (
 person uuid primary key references auth.users(id) on delete cascade
);
alter table private.awaiting_password enable row level security;
revoke all on private.awaiting_password from public, anon, authenticated;
create function private.track_password() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
   insert into private.awaiting_password values(new.id);
 elsif new.encrypted_password is distinct from old.encrypted_password and coalesce(new.encrypted_password,'')<>'' then
   delete from private.awaiting_password where person=new.id;
 end if;
 return new;
end $$;
create trigger track_new_password after insert or update of encrypted_password on auth.users
for each row execute function private.track_password();

create function private.password_ready() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null
 and coalesce(u.encrypted_password,'')<>'' and not exists(select from private.awaiting_password p where p.person=u.id))
$$;
revoke all on function private.password_ready() from public,anon,authenticated;

alter function public.enter_workspace(uuid) set schema private;
revoke all on function private.enter_workspace(uuid) from public,anon,authenticated;
create function public.enter_workspace(invitation_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not private.password_ready() then return '{"password":true}'::jsonb; end if;
 return private.enter_workspace(invitation_id);
end $$;
revoke all on function public.enter_workspace(uuid) from public,anon;
grant execute on function public.enter_workspace(uuid) to authenticated;

create or replace function private.check_invite_password() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.accepted is not null and old.accepted is null and
 (new.accepted is distinct from auth.uid() or not private.password_ready())
 then raise exception 'Set a password first'; end if;
 return new;
end $$;

create or replace function public.create_society(title text) returns uuid language plpgsql security definer set search_path='' as $$
declare sid uuid;
begin
 if not private.password_ready() then raise exception 'Set a password first'; end if;
 insert into public.societies(name) values(trim(title)) returning id into sid;
 insert into public.memberships values(sid,auth.uid(),'admin');
 return sid;
end $$;
