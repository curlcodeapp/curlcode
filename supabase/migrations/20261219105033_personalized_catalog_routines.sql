alter table public.hair_profiles
  add column goal_focus text not null default 'general'
    check (goal_focus in ('general', 'moisture', 'definition', 'frizz', 'length_retention', 'shedding')),
  add column avoid_added_fragrance boolean not null default false;

alter table public.routine_step_products add column recommendation_note text
  check (char_length(recommendation_note) between 1 and 400);

-- Apply the same ownership policies as ordinary routine writes. The profile lock
-- serializes competing activations and prevents preferences changing during a save.
create function public.activate_catalog_routine(p_steps jsonb, p_replace boolean)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  profile public.hair_profiles%rowtype;
  active_id uuid;
  routine_id uuid;
  step_id uuid;
  pick record;
  saved_picks jsonb;
  requested_picks jsonb;
begin
  if owner_id is null then
    raise exception using errcode = '42501', message = 'Sign in to activate a routine.';
  end if;

  select hp.* into profile
  from public.hair_profiles hp
  where hp.user_id = owner_id
  for update;
  if not found then
    raise exception using errcode = '22023', message = 'Save your hair profile first.';
  end if;

  if jsonb_typeof(p_steps) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'A routine requires a list of steps.';
  end if;

  if jsonb_array_length(p_steps) not between 2 and 4 or p_replace is null then
    raise exception using errcode = '22023', message = 'Invalid number of steps or activation option.';
  end if;

  -- Each stage has a fixed position, with a choice of one conditioning step.
  for pick in
    select
      entry->>'stage' as stage,
      entry->>'product_id' as product_id,
      entry->>'note' as note
    from jsonb_array_elements(p_steps) as entry
  loop
    if pick.stage is null
      or pick.stage not in ('cleanse', 'condition', 'deep_condition', 'leave_in', 'define')
      or coalesce(char_length(btrim(pick.note)), 0) not between 1 and 400
      or (profile.curl_pattern = '1' and pick.stage = 'define')
      or not exists (
        select 1
        from public.catalog_products as product
        where product.id = pick.product_id and pick.stage = any (product.stages)
          and (pick.stage <> 'leave_in' or product.subtype = 'leave_in_conditioner')
          and (profile.thickness <> 'coarse' or product.name not ilike '%fine to normal hair%')
          and (profile.thickness <> 'fine' or product.name not ilike '%normal to thick hair%')
          and (
            not profile.avoid_added_fragrance or not exists (
              select 1 from unnest(product.ingredients) as ingredient
              where ingredient ~* '\m(fragrance|parfum|perfume)\M'
            )
          )
      )
    then
      raise exception using errcode = '22023', message = 'A product is unavailable for its requested stage.';
    end if;
  end loop;

  if (
    select count(distinct entry->>'product_id') <> count(*)
      or count(*) filter (where entry->>'stage' = 'cleanse') <> 1
      or count(*) filter (where entry->>'stage' in ('condition', 'deep_condition')) <> 1
      or count(*) filter (where entry->>'stage' = 'leave_in') > 1
      or count(*) filter (where entry->>'stage' = 'define') > 1
    from jsonb_array_elements(p_steps) as entry
  ) then
    raise exception using errcode = '22023', message = 'A routine requires distinct products and stages.';
  end if;

  select r.id into active_id from public.routines as r
  where r.user_id = owner_id and r.status = 'active';

  if active_id is not null then
    select jsonb_object_agg(step.step_type, assignment.product_id) into saved_picks
    from public.routine_steps as step
    join public.routine_step_products as assignment on assignment.routine_step_id = step.id
    where step.routine_id = active_id and assignment.recommendation_note is not null;

    select jsonb_object_agg(entry->>'stage', entry->>'product_id') into requested_picks
    from jsonb_array_elements(p_steps) as entry;

    if saved_picks = requested_picks then
      return active_id;
    end if;

    if not p_replace then
      raise exception using errcode = 'CC001', message = 'Confirm replacement of the active routine.';
    end if;

    update public.routines as r set status = 'archived', updated_at = now()
    where r.id = active_id;
  end if;

  insert into public.routines (user_id, name, target_style_id, status, wash_cycle_days)
  values (owner_id, 'Personalized wash routine', 'style_wash_and_go', 'active', 7)
  returning id into routine_id;

  for pick in
    select
      row_number() over (order by array_position(
        array['cleanse', 'condition', 'deep_condition', 'leave_in', 'define'],
        entry->>'stage'
      )) as sequence,
      entry->>'stage' as stage,
      entry->>'product_id' as product_id,
      entry->>'note' as note
    from jsonb_array_elements(p_steps) as entry
  loop
    insert into public.routine_steps (routine_id, sequence, step_type, requirement_level)
    values (routine_id, pick.sequence, pick.stage,
      case when pick.stage in ('leave_in', 'define') then 'optional' else 'required' end)
    returning id into step_id;

    insert into public.routine_step_products (routine_step_id, product_id, recommendation_note)
    values (step_id, pick.product_id, pick.note);
  end loop;

  return routine_id;
end;
$$;

revoke all on function public.activate_catalog_routine(jsonb, boolean) from public, anon;
grant execute on function public.activate_catalog_routine(jsonb, boolean) to authenticated;
