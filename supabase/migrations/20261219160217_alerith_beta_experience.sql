grant select (formula_fingerprint) on public.catalog_products to authenticated;

alter table public.hair_profiles
  add column assessment jsonb check (assessment is null or (jsonb_typeof(assessment) = 'object' and octet_length(assessment::text) < 16000)),
  add column avatar_path text;
alter table public.routines
  add column request_id uuid,
  add column cover_path text,
  add column rating smallint check (rating between 1 and 5);
create unique index routines_request_per_user on public.routines (user_id, request_id) where request_id is not null;

create table public.user_products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  catalog_product_id text references public.catalog_products (id),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  brand text not null default '' check (char_length(brand) <= 100),
  use_for text not null check (use_for in ('cleanse', 'condition', 'deep_condition', 'leave_in', 'heat_protect', 'define')),
  analysis text not null check (char_length(analysis) <= 500),
  analysis_date timestamptz not null default now(),
  profile_version text not null default '',
  formula_version text not null default '',
  photo_path text,
  rating smallint check (rating between 1 and 5),
  notes text not null default '' check (char_length(notes) <= 600),
  created_at timestamptz not null default now()
);
create index user_products_owner on public.user_products (user_id);
create unique index user_products_catalog_per_user on public.user_products (user_id, catalog_product_id) where catalog_product_id is not null;
alter table public.user_products enable row level security;
grant select,insert,update,delete on public.user_products to authenticated;
create policy user_products_own on public.user_products for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table public.routine_progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  routine_id uuid not null references public.routines (id) on delete cascade,
  path text not null,
  created_at timestamptz not null default now()
);
create index routine_progress_photos_owner on public.routine_progress_photos (user_id, routine_id);
alter table public.routine_progress_photos enable row level security;
grant select,insert,delete on public.routine_progress_photos to authenticated;
create policy routine_progress_own on public.routine_progress_photos for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.routines r where r.id = routine_id and r.user_id = (select auth.uid())
  ));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('alerith-private', 'alerith-private', false, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy alerith_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'alerith-private' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy alerith_photos_add on storage.objects for insert to authenticated
  with check (bucket_id = 'alerith-private' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy alerith_photos_remove on storage.objects for delete to authenticated
  using (bucket_id = 'alerith-private' and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function public.set_active_style_routine(p_routine uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null then raise insufficient_privilege; end if;
  perform 1 from public.hair_profiles hp where hp.user_id = owner_id for update;
  if not found or not exists (select 1 from public.routines r where r.id = p_routine and r.user_id = owner_id) then
    raise exception using errcode = '22023', message = 'Unknown routine.';
  end if;
  update public.routines r set status = 'archived', updated_at = now()
    where r.user_id = owner_id and r.status = 'active' and r.id <> p_routine;
  update public.routines r set status = 'active', updated_at = now()
    where r.user_id = owner_id and r.id = p_routine and r.status <> 'active';
end;
$$;
revoke all on function public.set_active_style_routine(uuid) from public, anon;
grant execute on function public.set_active_style_routine(uuid) to authenticated;

create or replace function public.save_style_routine(p_steps jsonb, p_style text, p_name text, p_cycle integer, p_activate boolean, p_request_id uuid)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  profile public.hair_profiles%rowtype;
  routine_id uuid;
  step_id uuid;
  pick record;
  heat boolean := p_style in ('blow_dry','natural_press');
  allowed text[] := array['cleanse','condition','deep_condition','leave_in','heat_protect','define'];
  straight_or_unknown boolean;
begin
  if owner_id is null then raise insufficient_privilege; end if;
  select hp.* into profile from public.hair_profiles hp where hp.user_id = owner_id for update;
  if not found then raise exception using errcode = '22023', message = 'Save your hair profile first.'; end if;

  select r.id into routine_id from public.routines r where r.user_id = owner_id and r.request_id = p_request_id;
  if found then return routine_id; end if;

  if p_request_id is null or coalesce(char_length(btrim(p_name)), 0) not between 1 and 70
    or coalesce(p_cycle, 0) not between 1 and 90 or p_activate is null
    or p_style is null or p_style not in ('air_dry','wash_and_go','twist_out','braid_out','blow_dry','natural_press','natural_braids_twists','braid_extensions','locs','wig','sew_in','afro','updo','roller_set')
    or jsonb_typeof(p_steps) is distinct from 'array' then
      raise exception using errcode = '22023', message = 'Invalid routine.';
  end if;
  if jsonb_array_length(p_steps) not between 2 and 4 or (
    select count(distinct entry->>'stage') <> count(*) or count(distinct entry->>'product_id') <> count(*)
      or count(*) filter (where entry->>'stage' = 'cleanse') <> 1
      or count(*) filter (where entry->>'stage' in ('condition','deep_condition')) <> 1
      or (count(*) filter (where entry->>'stage' = 'heat_protect') = 1) <> heat
    from jsonb_array_elements(p_steps) entry
  ) then raise exception using errcode = '22023', message = 'Invalid routine steps.'; end if;

  straight_or_unknown := profile.curl_pattern ~ '^1' or profile.curl_pattern = 'unknown'
    or coalesce((profile.assessment #> '{answers,patterns}') ?| array['1','1A','1B','1C','unknown'], false);
  if coalesce((profile.assessment #> '{answers,allergies}') ?| array['preservatives','surfactants','dyes','proteins_botanicals'], false)
      or (heat and coalesce((profile.assessment #> '{answers,concerns}') ? 'heat_damage', false))
      or (p_style in ('braid_extensions','sew_in','wig') and coalesce((profile.assessment #> '{answers,concerns}') ? 'traction_alopecia', false))
  then raise exception using errcode = '22023', message = 'The profile needs a different routine.'; end if;

  for pick in select entry->>'stage' stage, entry->>'product_id' product_id, entry->>'note' note
      from jsonb_array_elements(p_steps) entry
  loop
    if not coalesce(pick.stage = any (allowed), false) or coalesce(char_length(btrim(pick.note)), 0) not between 1 and 400
      or (pick.stage = 'define' and (straight_or_unknown or p_style not in ('wash_and_go','twist_out','braid_out')))
      or (p_style = 'locs' and pick.stage = 'leave_in')
      or not exists (
        select 1 from public.catalog_products p where p.id = pick.product_id
          and (case when pick.stage = 'heat_protect' then p.subtype = 'heat_protectant' else pick.stage = any (p.stages) end)
          and (pick.stage <> 'leave_in' or p.subtype = 'leave_in_conditioner')
          and (not straight_or_unknown or p.name !~* '\m(curls?|curly|coil(s|y)?|ringlets?)\M' and p.subtype !~ '(^|_)curl(_|$)'
            or (pick.stage = 'cleanse' and p.subtype = 'shampoo'
              and exists (select 1 from unnest(p.ingredients[1:7]) i where i ~* '\m(sulfolaurate|sulfoacetate|isethionate|taurate|glucoside|sulfate|sulfonate|glutamate|sarcosinate|betaine|sultaine|amphoacetate)\M')
              and not exists (select 1 from unnest(p.ingredients[1:7]) i where i ~* '\m(butter|waxes?|petrolatum|dimethicone)\M')))
          and (profile.thickness <> 'coarse' or p.name not ilike '%fine to normal hair%')
          and (profile.thickness <> 'fine' or (p.name not ilike '%normal to thick hair%' and (pick.stage <> 'define' or p.subtype <> 'curl_cream')))
          and (not profile.avoid_added_fragrance or not exists (select 1 from unnest(p.ingredients) i where i ~* '\m(fragrance|parfum|perfume)\M'))
          and (not coalesce((profile.assessment #> '{answers,allergies}') ? 'silicones_waxes', false)
            or not exists (select 1 from unnest(p.ingredients) i where i ~* '(cone|conol|siloxane)\M|\m(wax|beeswax|cera alba|petrolatum)\M'))
      )
    then raise exception using errcode = '22023', message = 'An unavailable product was selected.'; end if;
  end loop;

  insert into public.routines(user_id,name,target_style_id,status,wash_cycle_days,request_id)
    values(owner_id,btrim(p_name),'style_' || p_style,'draft',p_cycle,p_request_id)
    returning id into routine_id;

  for pick in
    select row_number() over (order by array_position(allowed, entry->>'stage')) seq,
      entry->>'stage' stage, entry->>'product_id' product_id, entry->>'note' note
    from jsonb_array_elements(p_steps) entry
  loop
    insert into public.routine_steps (routine_id,sequence,step_type,requirement_level)
      values (routine_id,pick.seq,pick.stage,case when pick.stage in ('define','leave_in') then 'optional' else 'required' end)
      returning id into step_id;
    insert into public.routine_step_products (routine_step_id,product_id,recommendation_note)
      values (step_id,pick.product_id,pick.note);
  end loop;
  if p_activate then perform public.set_active_style_routine(routine_id); end if;
  return routine_id;
end;
$$;

revoke all on function public.save_style_routine(jsonb,text,text,integer,boolean,uuid) from public, anon;
grant execute on function public.save_style_routine(jsonb,text,text,integer,boolean,uuid) to authenticated;

create or replace function public.swap_owned_routine_product(p_step uuid,p_owned uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  step record;
  owned public.user_products%rowtype;
  assignment_id text;
begin
  if owner_id is null then raise insufficient_privilege; end if;
  select rs.id,rs.routine_id,rs.step_type into step
    from public.routine_steps rs join public.routines r on r.id = rs.routine_id
    where rs.id = p_step and r.user_id = owner_id for update of r;
  if not found then raise exception using errcode = '22023',message = 'Unknown step.'; end if;
  select p.* into owned from public.user_products p where p.id = p_owned and p.user_id = owner_id;
  if not found or owned.use_for <> step.step_type then raise exception using errcode = '22023',message = 'This product has a different role.'; end if;
  if owned.use_for = 'heat_protect' and not exists (
    select 1 from public.catalog_products p where p.id = owned.catalog_product_id and p.subtype = 'heat_protectant'
  ) then raise exception using errcode = '22023',message = 'Use a reviewed heat protectant.'; end if;
  assignment_id := 'owned:' || owned.id;
  if exists (
    select 1 from public.routine_step_products sp join public.routine_steps rs on rs.id = sp.routine_step_id
    where rs.routine_id = step.routine_id and rs.id <> p_step and (sp.product_id = assignment_id or sp.product_id = owned.catalog_product_id)
  ) then raise exception using errcode = '22023',message = 'This product is already in this routine.'; end if;
  delete from public.routine_step_products sp where sp.routine_step_id = p_step;
  insert into public.routine_step_products (routine_step_id,product_id,recommendation_note)
    values (p_step,assignment_id,'Added by you as a replacement for this step.');
end;
$$;
revoke all on function public.swap_owned_routine_product(uuid,uuid) from public, anon;
grant execute on function public.swap_owned_routine_product(uuid,uuid) to authenticated;

create table public.grove_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 32),
  joined_at timestamptz not null default now()
);
alter table public.grove_members enable row level security;
grant select,insert,update,delete on public.grove_members to authenticated;
create policy grove_settings_own on public.grove_members for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table public.grove_blocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid not null references auth.users (id) on delete cascade,
  check (user_id <> member_id), primary key (user_id, member_id)
);
alter table public.grove_blocks enable row level security;
grant select,insert,delete on public.grove_blocks to authenticated;
create policy grove_blocks_own on public.grove_blocks for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table public.grove_reports (
  user_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_id <> member_id), primary key (user_id, member_id)
);
alter table public.grove_reports enable row level security;
grant insert on public.grove_reports to authenticated;
create policy grove_report_submit on public.grove_reports for insert to authenticated with check ((select auth.uid()) = user_id);

create or replace function public.grove_overlap(left_items jsonb, right_items jsonb)
returns numeric language sql immutable set search_path = '' as $$
  with a as (select value from jsonb_array_elements_text(case when jsonb_typeof(left_items) = 'array' then left_items else '[]'::jsonb end) where value <> 'unknown'),
       b as (select value from jsonb_array_elements_text(case when jsonb_typeof(right_items) = 'array' then right_items else '[]'::jsonb end) where value <> 'unknown')
  select case when exists(select 1 from a) and exists(select 1 from b)
    then (select count(*)::numeric from (select value from a intersect select value from b) intersection_values) /
      nullif((select count(*) from (select value from a union select value from b) union_values),0)
    else null end;
$$;
revoke all on function public.grove_overlap(jsonb,jsonb) from public, anon, authenticated;

-- V1 fixed weights. Keep other members' assessment answers outside the returned projection.
create or replace function public.discover_grove_matches()
returns table (member_id uuid, display_name text, score integer, shared text[])
language sql stable security definer set search_path = '' as $$
  with me as (
    select hp.* from public.hair_profiles hp join public.grove_members gm using (user_id)
    where hp.user_id = (select auth.uid()) and coalesce(hp.assessment->>'complete','true') = 'true'
  ), pairs as (
    select gm.user_id, gm.display_name, grade.score, grade.shared
    from me self
    join public.grove_members gm on gm.user_id <> self.user_id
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
