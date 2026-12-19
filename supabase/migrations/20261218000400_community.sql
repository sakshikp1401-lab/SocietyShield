-- Residents can publish plain notices only. Keep the existing staff and module policies.
create policy community_notice on public.board_entries for insert to authenticated
with check (kind='Notice' and private.my_role(society_id) is not null
 and parent is null and evidence is null and due is null);

alter table public.board_entries add column posted_by text, add column posted_role public.society_role;
create function private.notice_signature() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind='Notice' then
  new.posted_role:=private.my_role(new.society_id);
  select left(nullif(trim(to_jsonb(u)->'raw_user_meta_data'->>'display_name'),''),60)
    into new.posted_by from auth.users u where u.id=auth.uid();
 end if;
 return new;
end $$;
create trigger notice_signature before insert on public.board_entries for each row execute function private.notice_signature();

alter table public.societies add column map_embed text check(length(map_embed)<=6000 and map_embed like 'https://www.google.com/maps/embed?pb=%');
create function public.set_society_map(sid uuid, embed text) returns void language plpgsql security definer set search_path='' as $$
begin
 if private.my_role(sid) is distinct from 'admin' then raise exception 'Admin only'; end if;
 update public.societies set map_embed=embed where id=sid;
end $$;
revoke all on function public.set_society_map(uuid,text) from public,anon;
grant execute on function public.set_society_map(uuid,text) to authenticated;
