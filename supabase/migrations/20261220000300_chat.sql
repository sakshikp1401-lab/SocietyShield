create table private.chat_posts(
 id uuid primary key default gen_random_uuid(),sid uuid not null,author uuid not null,
 body text not null check(length(trim(body)) between 1 and 2000),
 parent uuid references private.chat_posts on delete cascade,
 options text[],attendance boolean not null default false,
 created timestamptz not null default clock_timestamp(),
 foreign key(sid,author) references public.memberships on delete cascade
);
create index on private.chat_posts(sid,created desc);
create table private.chat_responses(
 post uuid references private.chat_posts on delete cascade,person uuid references auth.users on delete cascade,
 reaction text check(reaction in ('👍','❤️','🎉','🙏','😂')),choice int,people int check(people between 0 and 100),
 primary key(post,person)
);
revoke all on private.chat_posts,private.chat_responses from public,anon,authenticated;

create function public.community_chat(sid uuid, op text default 'list', payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); target uuid:=($3->>'id')::uuid; msg private.chat_posts%rowtype;
 opts text[]; rsvp boolean:=coalesce(($3->>'attendance')::boolean,false); pick int; total int; result jsonb;
begin
 if private.my_role($1) is null then raise exception 'Membership required'; end if;
 if target is not null then
  select * into msg from private.chat_posts p where p.id=target and p.sid=$1;
  if not found then raise exception 'Message unavailable'; end if;
 end if;
 if op='post' then
  if rsvp then opts:=array['Yes','No','Maybe'];
  elsif payload ? 'options' then
   select array_agg(trim(v)) into opts from jsonb_array_elements_text(payload->'options') v;
   if coalesce(cardinality(opts),0) not between 2 and 8 or exists(select from unnest(opts) v where v is null or length(v) not between 1 and 80)
    or (select count(distinct lower(v)) from unnest(opts) v)<>cardinality(opts) then raise exception 'Invalid poll options'; end if;
  end if;
  if target is not null and (msg.parent is not null or opts is not null) then raise exception 'Reply to the main message'; end if;
  insert into private.chat_posts(sid,author,body,parent,options,attendance) values($1,me,trim(payload->>'body'),target,opts,rsvp);
 elsif op='vote' then
  pick:=(payload->>'choice')::int;
  if msg.options is null or pick is null or pick not between 1 and cardinality(msg.options) then raise exception 'Invalid choice'; end if;
  total:=case when msg.attendance and pick=1 then coalesce((payload->>'people')::int,1) else 0 end;
  if msg.attendance and pick=1 and total<1 then raise exception 'Invalid attendance'; end if;
  insert into private.chat_responses(post,person,choice,people) values(target,me,pick,total)
  on conflict(post,person) do update set choice=excluded.choice,people=excluded.people;
 elsif op='react' then
  insert into private.chat_responses as c(post,person,reaction) values(target,me,payload->>'reaction')
  on conflict(post,person) do update set reaction=case when c.reaction=excluded.reaction then null else excluded.reaction end;
 elsif op<>'list' then raise exception 'Invalid action'; end if;
 with roots as (select p.id from private.chat_posts p where p.sid=$1 and p.parent is null order by created desc limit 50)
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'parent',p.parent,'body',p.body,'name',private.resident_name($1,p.author),
 'created',p.created,'options',p.options,'attendance',p.attendance,
 'responses',(select coalesce(jsonb_agg(jsonb_build_object('mine',c.person=me,'reaction',c.reaction,'choice',c.choice,'people',c.people)),'[]') from private.chat_responses c where c.post=p.id))
 order by p.created),'[]') into result
 from private.chat_posts p where p.sid=$1 and coalesce(p.parent,p.id) in (select id from roots);
 return result;
end $$;
revoke all on function public.community_chat(uuid,text,jsonb) from public,anon;
grant execute on function public.community_chat(uuid,text,jsonb) to authenticated;
