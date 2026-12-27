alter table public.routines add column profile_reviewed_at timestamptz;
alter table public.user_products
  add column product_subtype text check (product_subtype ~ '^[a-z][a-z0-9_]{0,59}$'),
  drop constraint user_products_use_for_check,
  add constraint user_products_use_for_check check (use_for in (
    'pre_poo','detangle','cleanse','clarify','condition','deep_condition','protein_treatment',
    'leave_in','heat_protect','moisturize','seal','define','refresh'
  ));

create function public.routine_assignment_fits(
  p_profile public.hair_profiles, p_style text, p_stage text, p_id text
) returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare
  identifier text := p_id;
  owned public.user_products;
  straight boolean := p_profile.curl_pattern ~ '^1' or p_profile.curl_pattern = 'unknown'
    or coalesce((p_profile.assessment #> '{answers,patterns}') ?| array['1','1A','1B','1C','unknown'], false);
  heat boolean := p_style in ('blow_dry','natural_press','flat_iron','curling_iron');
  strict_avoidance boolean := coalesce((p_profile.assessment #> '{answers,allergies}')
    ?| array['preservatives','surfactants','dyes','proteins_botanicals'], false);
  fragrant boolean := p_profile.avoid_added_fragrance
    or coalesce((p_profile.assessment #> '{answers,allergies}') ? 'fragrance',false);
  no_wax boolean := coalesce((p_profile.assessment #> '{answers,allergies}') ? 'silicones_waxes',false);
begin
  if p_id is null or p_stage not in ('pre_poo','detangle','cleanse','clarify','condition',
    'deep_condition','protein_treatment','leave_in','heat_protect','moisturize','seal','define','refresh')
    or (p_stage = 'heat_protect' and not heat)
    or (heat and coalesce((p_profile.assessment #> '{answers,concerns}') ? 'heat_damage',false))
    or (p_style in ('braid_extensions','sew_in','wig') and coalesce((p_profile.assessment #> '{answers,concerns}') ? 'traction_alopecia',false))
    or (p_stage = 'define' and straight)
    or (p_style = 'locs' and p_stage = 'leave_in')
  then return false; end if;
  if left(p_id, 6) = 'owned:' then
    select u.* into owned from public.user_products u
      where u.id::text = substr(p_id,7) and u.user_id = auth.uid() and u.use_for = p_stage;
    if not found then return false; end if;
    identifier := owned.catalog_product_id;
    if identifier is null then
      return not strict_avoidance and not fragrant and not no_wax and p_stage <> 'heat_protect';
    end if;
  end if;
  if strict_avoidance then return false; end if;

  return exists (
    select 1 from public.catalog_products p where p.id = identifier
      and (case when p_stage = 'heat_protect' then p.subtype = 'heat_protectant' else p_stage = any(p.stages) end)
      and (p_stage <> 'leave_in' or p.subtype = 'leave_in_conditioner')
      and (not straight or (p.name !~* '\m(curls?|curly|coil(s|y)?|ringlets?)\M' and p.subtype !~ '(^|_)curl(_|$)')
        or (p_stage = 'cleanse' and p.subtype = 'shampoo'
          and exists (select 1 from unnest(p.ingredients[1:7]) i where i ~* '\m(sulfolaurate|sulfoacetate|isethionate|taurate|glucoside|sulfate|sulfonate|glutamate|sarcosinate|betaine|sultaine|amphoacetate)\M')
          and not exists (select 1 from unnest(p.ingredients[1:7]) i where i ~* '\m(butter|waxes?|petrolatum|dimethicone)\M')))
      and (p_profile.thickness <> 'coarse' or p.name not ilike '%fine to normal hair%')
      and (p_profile.thickness <> 'fine' or (p.name not ilike '%normal to thick hair%' and (p_stage <> 'define' or p.subtype <> 'curl_cream')))
      and (not fragrant or not exists (select 1 from unnest(p.ingredients) i where i ~* '\m(fragrance|parfum|perfume)\M'))
      and (not no_wax or not exists (select 1 from unnest(p.ingredients) i where i ~* '(cone|conol|siloxane)\M|\m(wax|beeswax|cera alba|petrolatum)\M'))
  );
end;
$$;
revoke all on function public.routine_assignment_fits(public.hair_profiles,text,text,text) from public, anon;
grant execute on function public.routine_assignment_fits(public.hair_profiles,text,text,text) to authenticated;

create function public.save_composed_routine(
  p_steps jsonb, p_style text, p_name text, p_cycle integer, p_activate boolean, p_request_id uuid
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  profile public.hair_profiles;
  routine_id uuid;
  slot uuid;
  item record;
  heat boolean := p_style in ('blow_dry','natural_press','flat_iron','curling_iron');
  validated text[];
begin
  if viewer is null then raise insufficient_privilege; end if;
  select h.* into profile from public.hair_profiles h where h.user_id = viewer for update;
  if not found or coalesce(profile.assessment->>'complete','true') <> 'true' then
    raise exception using errcode = '22023', message = 'Finish your hair profile first.';
  end if;
  select r.id into routine_id from public.routines r where r.user_id = viewer and r.request_id = p_request_id;
  if found then return routine_id; end if;

  if p_request_id is null or coalesce(char_length(btrim(p_name)),0) not between 1 and 70
    or coalesce(p_cycle,0) not between 1 and 90 or p_activate is null
    or not coalesce(p_style in ('air_dry','straight_down','ponytail','half_up','claw_clip','heatless_waves',
      'flat_iron','curling_iron','defined_curls','maximum_volume','healthy_recovery','wash_and_go','twist_out','braid_out','blow_dry','natural_press','natural_braids_twists',
      'braid_extensions','locs','wig','sew_in','afro','updo','roller_set'),false)
    or jsonb_typeof(p_steps) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Invalid routine.';
  end if;

  if jsonb_array_length(p_steps) not between 2 and 13 or (
    select count(distinct value->>'stage') <> count(*) or count(distinct value->>'product_id') <> count(*)
      or count(*) filter (where value->>'stage' = 'cleanse') <> 1
      or count(*) filter (where value->>'stage' in ('condition','deep_condition')) < 1
      or (count(*) filter (where value->>'stage' = 'heat_protect') = 1) <> heat
    from jsonb_array_elements(p_steps)
  ) then raise exception using errcode = '22023', message = 'Add a cleanser, conditioner and any required heat protection.'; end if;

  select array_agg(coalesce(owned.catalog_product_id,items.value->>'product_id')) into validated
    from jsonb_array_elements(p_steps) items
    left join public.user_products owned on items.value->>'product_id' = 'owned:' || owned.id and owned.user_id = viewer;
  if (select count(distinct id) <> cardinality(validated) from unnest(validated) id) then
    raise exception using errcode = '22023', message = 'Use each product in just one routine step.';
  end if;
  for item in
    select value->>'stage' stage, value->>'product_id' id, value->>'note' note from jsonb_array_elements(p_steps)
  loop
    if coalesce(char_length(btrim(item.note)),0) not between 1 and 400
      or not public.routine_assignment_fits(profile,p_style,item.stage,item.id) then
      raise exception using errcode = '22023', message = 'Pick a different product for this step.';
    end if;
  end loop;

  insert into public.routines(user_id,name,target_style_id,status,wash_cycle_days,request_id,profile_reviewed_at)
    values(viewer,btrim(p_name),'style_' || p_style,'draft',p_cycle,p_request_id,profile.updated_at)
    returning id into routine_id;
  for item in select value->>'stage' stage, value->>'product_id' id, value->>'note' note, ordinality seq
    from jsonb_array_elements(p_steps) with ordinality
  loop
    insert into public.routine_steps (routine_id,sequence,step_type,requirement_level)
      values(routine_id,item.seq,item.stage,case when item.stage in ('cleanse','condition','deep_condition','heat_protect') then 'required' else 'optional' end)
      returning id into slot;
    insert into public.routine_step_products (routine_step_id,product_id,recommendation_note)
      values(slot,item.id,item.note);
  end loop;
  if p_activate then perform public.set_active_style_routine(routine_id); end if;
  return routine_id;
end;
$$;
revoke all on function public.save_composed_routine(jsonb,text,text,integer,boolean,uuid) from public, anon;
grant execute on function public.save_composed_routine(jsonb,text,text,integer,boolean,uuid) to authenticated;

create function public.edit_routine_assignment(
  p_routine uuid, p_step uuid, p_stage text, p_product text, p_note text
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  model public.routines;
  profile public.hair_profiles;
  slot public.routine_steps;
  style text;
  chosen_catalog text;
begin
  if viewer is null then raise insufficient_privilege; end if;
  select h.* into profile from public.hair_profiles h where h.user_id = viewer for share;
  if not found then raise exception using errcode='22023', message='Finish your profile first.'; end if;
  select r.* into model from public.routines r where r.id = p_routine and r.user_id = viewer for update;
  if not found then raise exception using errcode='22023', message='That routine could not be found.'; end if;
  style := regexp_replace(model.target_style_id, '^style_', '');
  if p_step is not null then
    select s.* into slot from public.routine_steps s where s.id = p_step and s.routine_id = model.id;
    if not found or slot.step_type <> p_stage then raise exception using errcode='22023', message='That step could not be found.'; end if;
  end if;
  if p_product is null then
    if p_step is null or slot.requirement_level <> 'optional' then
      raise exception using errcode='22023', message='Choose a replacement for this required step.';
    end if;
    delete from public.routine_steps s where s.id = slot.id;
    return;
  end if;

  if coalesce(char_length(btrim(p_note)),0) not between 1 and 400
    or not public.routine_assignment_fits(profile,style,p_stage,p_product) then
    raise exception using errcode='22023', message='That pick does not fit this step.';
  end if;

  select u.catalog_product_id into chosen_catalog from public.user_products u
    where u.user_id = viewer and p_product = 'owned:' || u.id;
  chosen_catalog := coalesce(chosen_catalog,p_product);

  if exists (
    select 1 from public.routine_steps s
    join public.routine_step_products a on a.routine_step_id = s.id
    left join public.user_products u on a.product_id = 'owned:' || u.id and u.user_id = viewer
    where s.routine_id = model.id and s.id is distinct from slot.id
      and (a.product_id = p_product or coalesce(u.catalog_product_id,a.product_id) = chosen_catalog)
  ) then raise exception using errcode='22023', message='That product is already in this routine.'; end if;

  if p_step is null then
    if exists(select 1 from public.routine_steps s where s.routine_id=model.id and s.step_type=p_stage) then
      raise exception using errcode='22023', message='This step is already in your routine.';
    end if;
    insert into public.routine_steps(routine_id,sequence,step_type,requirement_level)
      values(model.id,(select coalesce(max(s.sequence),0)+1 from public.routine_steps s where s.routine_id=model.id),
        p_stage,case when p_stage in ('cleanse','heat_protect') then 'required' else 'optional' end)
      returning * into slot;
  end if;
  delete from public.routine_step_products a where a.routine_step_id=slot.id;
  insert into public.routine_step_products(routine_step_id,product_id,recommendation_note)
    values(slot.id,p_product,p_note);
end;
$$;
revoke all on function public.edit_routine_assignment(uuid,uuid,text,text,text) from public, anon;
grant execute on function public.edit_routine_assignment(uuid,uuid,text,text,text) to authenticated;

create function public.remove_product_from_routines(p_product text, p_routine uuid default null)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  removed integer;
  linked text;
begin
  if viewer is null then raise insufficient_privilege; end if;
  select u.catalog_product_id into linked from public.user_products u where u.user_id=viewer and p_product='owned:' || u.id;
  perform r.id from public.routines r where r.user_id = viewer and (p_routine is null or r.id = p_routine) order by r.id for update;
  delete from public.routine_step_products a using public.routine_steps s, public.routines r
    where a.routine_step_id=s.id and s.routine_id=r.id and r.user_id=viewer
      and (p_routine is null or r.id=p_routine)
      and (a.product_id in (p_product, linked) or exists (
        select 1 from public.user_products u where u.user_id=viewer and a.product_id='owned:' || u.id
          and u.catalog_product_id=coalesce(linked,p_product)
      ));
  get diagnostics removed = row_count;
  return removed;
end;
$$;
revoke all on function public.remove_product_from_routines(text,uuid) from public, anon;
grant execute on function public.remove_product_from_routines(text,uuid) to authenticated;

create function public.mark_routine_reviewed(p_routine uuid)
returns void language sql security invoker set search_path = '' as $$
  update public.routines r set profile_reviewed_at=h.updated_at
  from public.hair_profiles h
  where r.id=p_routine and r.user_id=auth.uid() and h.user_id=r.user_id;
$$;
revoke all on function public.mark_routine_reviewed(uuid) from public, anon;
grant execute on function public.mark_routine_reviewed(uuid) to authenticated;
