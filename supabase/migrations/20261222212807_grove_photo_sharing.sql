alter table public.routine_progress_photos add column is_shared boolean not null default false;
grant update (is_shared) on public.routine_progress_photos to authenticated;
create index routine_progress_shared_path on public.routine_progress_photos (path) where is_shared;

create function public.can_view_grove_member(p_owner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null
     and exists (select 1 from public.grove_members gm where gm.user_id=p_owner and gm.is_visible)
     and exists (select 1 from public.grove_members gm where gm.user_id=(select auth.uid()) and gm.is_visible)
     and not exists (select 1 from public.grove_blocks gb
       where (gb.user_id=(select auth.uid()) and gb.member_id=p_owner)
          or (gb.user_id=p_owner and gb.member_id=(select auth.uid())));
$$;
revoke all on function public.can_view_grove_member(uuid) from public, anon, authenticated;

create function public.can_view_grove_photo(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.routine_progress_photos pp where pp.path=p_path and pp.is_shared
                and public.can_view_grove_member(pp.user_id));
$$;
revoke all on function public.can_view_grove_photo(text) from public, anon;
grant execute on function public.can_view_grove_photo(text) to authenticated;

create policy alerith_grove_shared_photo on storage.objects for select to authenticated
  using (bucket_id='alerith-private' and public.can_view_grove_photo(name));

create function public.read_grove_profile(p_username text)
returns table (member_id uuid, username text, texture text, patterns jsonb, density text, thickness text, photos jsonb)
language sql stable security definer set search_path = '' as $$
  select g.user_id, g.username, h.curl_pattern, h.assessment #> '{answers,patterns}', h.density, h.thickness,
    coalesce((select jsonb_agg(a.path order by a.created_at desc) from (
      select photo.path,photo.created_at from public.routine_progress_photos photo
      where photo.user_id=g.user_id and photo.is_shared
      order by photo.created_at desc limit 24
    ) a),'[]'::jsonb)
  from public.grove_members g join public.hair_profiles h on h.user_id=g.user_id
  where lower(g.username)=lower(p_username) and public.can_view_grove_member(g.user_id);
$$;
revoke all on function public.read_grove_profile(text) from public, anon;
grant execute on function public.read_grove_profile(text) to authenticated;

create or replace function public.grove_username_stems()
returns setof text
language sql immutable set search_path = '' as $$
  select adjective || noun
  from unnest(array[
    'Amber','Copper','Dancing','Dewy','Drifting','Dusky','Golden','Misty',
    'Moonlit','Pocket','Quiet','Shimmering','Silver','Velvet','Wandering','Wild',
    'Lovely','Glossy','Silken','Blooming','Sunlit'
  ]) adjective
  cross join unnest(array[
    'Breeze','Canopy','Cloud','Clover','Comet','Current','Dawn','Dune',
    'Ember','Fern','Juniper','Moss','Orbit','Ripple','Tide','Willow',
    'Cedar','Sequoia','Baobab','Cypress','Maple','Alder','Tress','Crown','Strand'
  ]) noun
  union all
  select unnest(array['Tressiana','StrandDiva','MoistureMaven','CoilMuse','CrownEnergy',
    'TressBestie','WashDayGlow','CurlJoy','GlossBoss','LovelyLocs','SatinSeason','CrownMuse']);
$$;

create or replace function public.suggest_grove_usernames()
returns setof text
language sql volatile security invoker set search_path = '' as $$
  select stem || '-' || (100 + floor(random() * 900))::int
  from public.grove_username_stems() stem
  order by case when stem in ('Tressiana','StrandDiva','MoistureMaven','CoilMuse','CrownEnergy',
    'TressBestie','WashDayGlow','CurlJoy','GlossBoss','LovelyLocs','SatinSeason','CrownMuse')
    then random() * .85 else random() end
  limit 12;
$$;
