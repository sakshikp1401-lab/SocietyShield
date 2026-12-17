-- Only the issuing society's administrators can request mail, once per minute.
create table private.invite_mail (
 invitation uuid primary key references private.invitations on delete cascade,
 requested_at timestamptz not null
);
alter table private.invite_mail enable row level security;
revoke all on private.invite_mail from public, anon, authenticated;

create function public.invite_recipient(sid uuid, invitation_id uuid)
returns text language plpgsql security definer set search_path='' as $$
declare address text;
begin
 if private.my_role(sid) is distinct from 'admin' then raise exception 'Admin only'; end if;
 select i.email into address from private.invitations i
 join public.memberships m on m.society_id=i.society_id and m.user_id=i.issuer and m.role='admin'
 where i.id=invitation_id and i.society_id=sid and not i.cancelled
 and i.accepted is null and i.expires_at>now();
 if address is null then raise exception 'Invitation unavailable'; end if;
 insert into private.invite_mail values(invitation_id,now())
 on conflict(invitation) do update set requested_at=now()
 where private.invite_mail.requested_at<=now()-interval '1 minute';
 if not found then raise exception 'Retry after a minute'; end if;
 return address;
end $$;

-- Enforce the gate for manual acceptance as well as automatic onboarding.
create function private.check_invite_password() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.accepted is not null and old.accepted is null and not exists (
   select from auth.users where id=new.accepted and email_confirmed_at is not null
   and lower(email)=new.email and coalesce(encrypted_password,'')<>''
 ) then raise exception 'Set a password first'; end if;
 return new;
end $$;
create trigger check_invite_password before update of accepted on private.invitations
for each row execute function private.check_invite_password();

create function public.enter_workspace(invitation_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare target private.invitations; mail text; needs_password boolean;
begin
 select lower(email),coalesce(encrypted_password,'')='' into mail,needs_password
 from auth.users where id=auth.uid() and email_confirmed_at is not null for update;
 if mail is null then raise exception 'Verify email first'; end if;
 select i.* into target from private.invitations i
 join public.memberships m on m.society_id=i.society_id and m.user_id=i.issuer and m.role='admin'
 where i.email=mail and not i.cancelled and i.accepted is null and i.expires_at>now()
 and (invitation_id is null or i.id=invitation_id)
 order by i.expires_at desc limit 1 for update of i;
 if target.id is null then return '{}'::jsonb; end if;
 if needs_password then return jsonb_build_object('password',true); end if;
 if invitation_id is null and jsonb_array_length(public.member_desk(null,'inbox','{}'))<>1
 then return '{}'::jsonb; end if;
 perform public.member_desk(target.society_id,'accept',jsonb_build_object('id',target.id));
 return jsonb_build_object('society',target.society_id);
end $$;
revoke all on function public.invite_recipient(uuid,uuid),public.enter_workspace(uuid) from public,anon;
grant execute on function public.invite_recipient(uuid,uuid),public.enter_workspace(uuid) to authenticated;
