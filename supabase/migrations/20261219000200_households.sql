create table public.flat_households (
  society_id uuid not null,
  building_id uuid not null,
  flat text not null,
  household_type text not null check (household_type in ('Family','Bachelors','Other','Vacant')),
  residents integer not null check (residents >= 0 and (residents = 0) = (household_type = 'Vacant')),
  primary key (society_id, building_id, flat),
  foreign key (society_id, building_id, flat) references public.flats(society_id, building_id, number)
);
alter table public.flat_households enable row level security;
revoke all on public.flat_households from public, anon, authenticated;
grant select, insert, update on public.flat_households to authenticated;
create policy manage_household on public.flat_households for all to authenticated
  using (private.my_role(society_id) = 'admin')
  with check (private.my_role(society_id) = 'admin');

alter table public.board_entries
  add column posted_flat text,
  add column categories text[] not null default '{}',
  add constraint valid_notice_categories check (
    cardinality(categories)=0 or (kind='Notice' and cardinality(categories)<=5
      and array_ndims(categories)=1 and categories <@ array['General','Celebration','Event','Water','MSEB'])
  );
grant insert(categories) on public.board_entries to authenticated;

create or replace function private.notice_signature() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.kind='Notice' then
  new.posted_role:=private.my_role(new.society_id);
  new.posted_by:=private.resident_name(new.society_id,auth.uid());
  if new.posted_by is null then raise exception 'Save your name in My profile before posting.'; end if;
  select b.name||' · '||u.flat into new.posted_flat
  from public.member_units u join public.buildings b on b.society_id=u.society_id and b.id=u.building_id
  where u.society_id=new.society_id and u.user_id=auth.uid();
 end if;
 return new;
end $$;

-- Only use a documented assignment that existed when the notice was posted.
with historic as (
 select a.society_id, a.record->>'id' as notice_id, b.name||' · '||(u.record->>'flat') as label
 from public.activity a
 cross join lateral (
   select h.record from public.activity h
   where h.society_id=a.society_id and h.entity='member_units'
     and h.record->>'user_id'=a.actor::text and h.recorded_at<=a.recorded_at
   order by h.recorded_at desc limit 1
 ) u
 join public.buildings b on b.society_id=a.society_id and b.id::text=u.record->>'building_id'
 where a.entity='board_entries' and a.record->>'kind'='Notice'
)
update public.board_entries n set posted_flat=h.label from historic h
 where n.kind='Notice' and n.society_id=h.society_id and n.id::text=h.notice_id and n.posted_flat is null;
