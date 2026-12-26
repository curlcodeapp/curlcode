-- Keep the existing approved-only product query available to other deployments.
alter table public.catalog_products
  drop constraint catalog_products_brand_check,
  add constraint catalog_products_brand_check check (char_length(btrim(brand)) between 1 and 120),
  drop constraint catalog_products_id_check,
  add constraint catalog_products_id_check check (id ~ '^((TGIN|CW)-[0-9]+|CC-[0-9a-f]{16})$'),
  drop constraint catalog_products_review_state_check,
  add constraint catalog_products_review_state_check check (review_state in ('staged','approved','preview')),
  add column preview_image_url text check (preview_image_url is null or preview_image_url like 'https://%'),
  add column preview_texture text check (preview_texture in ('textured','coily'));

-- This dedicated projection exposes public label information to signed-in preview users.
-- The underlying catalog's existing RLS policy, formula evidence and staged rows are independent.
create view public.preview_catalog_products with (security_barrier = true) as
select id,brand,name,product_type,subtype,source_url,ingredients,stages,fr_ids,formula_fingerprint,preview_image_url,preview_texture
from public.catalog_products
where review_state in ('approved','preview') and (select auth.uid()) is not null;
revoke all on public.preview_catalog_products from public, anon, authenticated;
grant select on public.preview_catalog_products to authenticated;

create or replace function public.routine_assignment_fits(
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
    or (p_style in ('braid_extensions','sew_in','wig','knotless_braids','crochet','clip_ins','bonded_extensions') and coalesce((p_profile.assessment #> '{answers,concerns}') ? 'traction_alopecia',false))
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
    select 1 from public.preview_catalog_products p where p.id = identifier
      and (case when p_stage = 'heat_protect' then p.subtype = 'heat_protectant' else p_stage = any(p.stages) end)
      and (p_stage <> 'leave_in' or p.subtype = 'leave_in_conditioner')
      and (p.preview_texture is distinct from 'coily' or (not straight and
        (p_profile.curl_pattern ~ '^4' or coalesce((p_profile.assessment #> '{answers,patterns}') ?| array['4A','4B','4C'],false))))
      and (not straight or (p.preview_texture is null and p.name !~* '\m(curls?|curly|coil(s|y)?|ringlets?)\M' and p.subtype !~ '(^|_)curl(_|$)')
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

create or replace function public.save_composed_routine(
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
      'braid_extensions','locs','wig','sew_in','afro','updo','roller_set',
      'cornrows','two_strand_twists','knotless_braids','crochet','clip_ins','bonded_extensions','loose_bun','slick_back'),false)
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

