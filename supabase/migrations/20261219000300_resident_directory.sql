-- Only resident counts are shared with occupants. Household type remains admin-only.
alter table public.flat_households alter column household_type drop not null;
alter table public.flat_households add constraint positive_unknown_household check(household_type is not null or residents>0);

create function public.my_household(sid uuid, headcount integer default null)
returns integer language plpgsql security definer set search_path='' as $$
declare unit public.member_units%rowtype;
begin
 if private.my_role(sid) is null then raise exception 'Membership required'; end if;
 select * into unit from public.member_units where user_id=auth.uid() and society_id=sid for share;
 if not found then raise exception 'Flat assignment required'; end if;
 if headcount is not null then
  if headcount<1 then raise exception 'Enter a positive resident count'; end if;
  insert into public.flat_households as h(society_id,building_id,flat,residents)
  values(sid,unit.building_id,unit.flat,headcount)
  on conflict(society_id,building_id,flat) do update set residents=excluded.residents,
    household_type=case when h.household_type='Vacant' then null else h.household_type end;
 end if;
 return (select residents from public.flat_households where society_id=sid and building_id=unit.building_id and flat=unit.flat);
end $$;

create function public.flat_nameplates(sid uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if private.my_role(sid) is null then raise exception 'Membership required'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('building',u.building_id,'flat',u.flat,
 'name',private.resident_name(sid,u.user_id)) order by u.building_id,u.flat,u.user_id)
 from public.member_units u join public.memberships m using(society_id,user_id)
 where u.society_id=sid),'[]'::jsonb);
end $$;
revoke all on function public.my_household(uuid,integer),public.flat_nameplates(uuid) from public,anon;
grant execute on function public.my_household(uuid,integer),public.flat_nameplates(uuid) to authenticated;

alter table public.board_entries add column original_language text check(original_language in ('en','hi','mr')),
 add column translations jsonb not null default '{}' check(jsonb_typeof(translations)='object');
grant insert(original_language,translations) on public.board_entries to authenticated;
create function private.check_notice_languages() returns trigger language plpgsql set search_path='' as $$
declare item record;
begin
 if (new.original_language is not null or new.translations <> '{}') and new.kind <> 'Notice' then raise exception 'Not a notice'; end if;
 for item in select * from jsonb_each(new.translations) loop
  if new.original_language is null or item.key not in ('en','hi','mr') or item.key=new.original_language
   or jsonb_typeof(item.value) is distinct from 'object'
   or item.value - 'title' - 'body' <> '{}'
   or jsonb_typeof(item.value->'title') is distinct from 'string'
   or jsonb_typeof(item.value->'body') is distinct from 'string'
   or length(btrim(item.value->>'title')) not between 1 and 120
   or length(btrim(item.value->>'body')) not between 1 and 1000
   or length(item.value->>'title')>120 or length(item.value->>'body')>1000
  then raise exception 'Invalid notice translation'; end if;
 end loop;
 return new;
end $$;
create trigger check_notice_languages before insert on public.board_entries for each row execute function private.check_notice_languages();
