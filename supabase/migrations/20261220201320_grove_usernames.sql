create function public.grove_username_stems()
returns setof text
language sql immutable set search_path = '' as $$
  select adjective || noun
  from unnest(array[
    'Amber','Copper','Dancing','Dewy','Drifting','Dusky','Golden','Misty',
    'Moonlit','Pocket','Quiet','Shimmering','Silver','Velvet','Wandering','Wild'
  ]) adjective
  cross join unnest(array[
    'Breeze','Canopy','Cloud','Clover','Comet','Current','Dawn','Dune',
    'Ember','Fern','Juniper','Moss','Orbit','Ripple','Tide','Willow'
  ]) noun;
$$;
revoke all on function public.grove_username_stems() from public, anon;
grant execute on function public.grove_username_stems() to authenticated;

create function public.is_grove_username(p_username text)
returns boolean
language sql immutable set search_path = '' as $$
  select p_username ~ '-[1-9][0-9]{2}$'
    and left(p_username, -4) in (select public.grove_username_stems());
$$;
revoke all on function public.is_grove_username(text) from public, anon;
grant execute on function public.is_grove_username(text) to authenticated;

alter table public.grove_members
  add column username text check (username is null or public.is_grove_username(username)),
  add column is_visible boolean not null default false,
  add constraint grove_visible_username check (not is_visible or username is not null);
create unique index grove_username_unique on public.grove_members (lower(username));

create function public.suggest_grove_usernames()
returns setof text
language sql volatile security invoker set search_path = '' as $$
  select stem || '-' || (100 + floor(random() * 900))::int
  from public.grove_username_stems() stem
  order by random()
  limit 12;
$$;
revoke all on function public.suggest_grove_usernames() from public, anon;
grant execute on function public.suggest_grove_usernames() to authenticated;

create function public.set_grove_membership(p_visible boolean, p_username text default null)
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  member uuid := auth.uid();
begin
  if member is null then raise insufficient_privilege; end if;

  if not p_visible then
    update public.grove_members set is_visible = false where user_id = member;
    return;
  end if;

  update public.grove_members set is_visible = true
  where user_id = member and username is not null;
  if found then return; end if;

  if not coalesce(public.is_grove_username(p_username), false) then
    raise exception using errcode = '22023', message = 'Choose a generated Grove username.';
  end if;

  insert into public.grove_members as existing (user_id, display_name, username, is_visible)
    values (member, p_username, p_username, true)
    on conflict (user_id) do update
      set display_name = coalesce(existing.username, excluded.username),
          username = coalesce(existing.username, excluded.username),
          is_visible = true;
end;
$$;
revoke all on function public.set_grove_membership(boolean,text) from public, anon;
grant execute on function public.set_grove_membership(boolean,text) to authenticated;

create or replace function public.discover_grove_matches()
returns table (member_id uuid, display_name text, score integer, shared text[])
language sql stable security definer set search_path = '' as $$
  with me as (
    select hp.* from public.hair_profiles hp join public.grove_members gm using (user_id)
    where hp.user_id = (select auth.uid()) and gm.is_visible and coalesce(hp.assessment->>'complete','true') = 'true'
  ), pairs as (
    select gm.user_id, gm.username as display_name, grade.score, grade.shared
    from me self
    join public.grove_members gm on gm.user_id <> self.user_id and gm.is_visible
    join public.hair_profiles other on other.user_id = gm.user_id
    cross join lateral (
      select case when coalesce(sum(weight) filter (where similarity is not null),0) >= 55
        then round(100 * sum(weight * similarity) / sum(weight) filter (where similarity is not null))::int else null end as score,
        coalesce(array_agg(label order by weight desc, label) filter (where similarity >= .75 and label is not null), array[]::text[]) as shared
      from (values
        (18, case when self.curl_pattern = 'unknown' or other.curl_pattern = 'unknown' then null
          when self.curl_pattern = other.curl_pattern then 1
          when left(self.curl_pattern,1) = left(other.curl_pattern,1) then .65 else 0 end, 'texture'),
        (13, case when coalesce(self.assessment #>> '{answers,density}','') = 'unknown' or coalesce(other.assessment #>> '{answers,density}','') = 'unknown' then null else (self.density = other.density)::int end, 'density'),
        (13, case when coalesce(self.assessment #>> '{answers,porosity}','') = 'unknown' or coalesce(other.assessment #>> '{answers,porosity}','') = 'unknown' then null else (self.porosity = other.porosity)::int end, 'porosity'),
        (8, case when coalesce(self.assessment #>> '{answers,thickness}','') = 'unknown' or coalesce(other.assessment #>> '{answers,thickness}','') = 'unknown' then null else (self.thickness = other.thickness)::int end, 'strand thickness'),
        (2, case when self.assessment #>> '{answers,luster}' in ('matte','shiny') and other.assessment #>> '{answers,luster}' in ('matte','shiny') then (self.assessment #>> '{answers,luster}' = other.assessment #>> '{answers,luster}')::int else null end, null),
        (22, public.grove_overlap(self.assessment #> '{answers,concerns}',other.assessment #> '{answers,concerns}'), 'care priorities'),
        (10, public.grove_overlap(self.assessment #> '{answers,styles}',other.assessment #> '{answers,styles}'), 'styles'),
        (6, case when self.assessment #>> '{answers,wash}' not in ('unknown') and other.assessment #>> '{answers,wash}' not in ('unknown') then (self.assessment #>> '{answers,wash}' = other.assessment #>> '{answers,wash}')::int else null end, 'wash habits'),
        (5, public.grove_overlap(self.assessment #> '{answers,climate}',other.assessment #> '{answers,climate}'), null),
        (3, public.grove_overlap(self.assessment #> '{answers,goals}',other.assessment #> '{answers,goals}'), 'goals')
      ) as terms(weight,similarity,label)
    ) grade
    where coalesce(other.assessment->>'complete','true') = 'true' and not exists (
      select 1 from public.grove_blocks gb where (gb.user_id = self.user_id and gb.member_id = gm.user_id)
        or (gb.user_id = gm.user_id and gb.member_id = self.user_id)
    )
  )
  select user_id, pairs.display_name, pairs.score, pairs.shared
  from pairs order by pairs.score desc nulls last, pairs.display_name, user_id limit 100;
$$;
revoke all on function public.discover_grove_matches() from public, anon;
grant execute on function public.discover_grove_matches() to authenticated;
