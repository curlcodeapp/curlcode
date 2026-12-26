create function public.grove_texture_pair_v2(a text,b text) returns numeric
language sql immutable security invoker set search_path='' as $$
 select case
 when a !~ '^[1-4][ABC]?$' or b !~ '^[1-4][ABC]?$' then null
 when abs(left(a,1)::int-left(b,1)::int)>=3 then 0
 when abs(left(a,1)::int-left(b,1)::int)=2 then 2::numeric/6
 when length(a)=1 or length(b)=1 then case when left(a,1)=left(b,1) then 5::numeric/6 else 4::numeric/6 end
 else (6-greatest(abs(left(a,1)::int-left(b,1)::int),abs(ascii(right(a,1))-ascii(right(b,1)))))::numeric/6 end;
$$;
create function public.grove_texture_similarity_v2(a jsonb,b jsonb) returns numeric
language sql immutable security invoker set search_path='' as $$
 with x as (select distinct value v from jsonb_array_elements_text(case when jsonb_typeof(a)='array' then a else '[]'::jsonb end) where value ~ '^[1-4][ABC]?$'),
 y as (select distinct value v from jsonb_array_elements_text(case when jsonb_typeof(b)='array' then b else '[]'::jsonb end) where value ~ '^[1-4][ABC]?$')
 select case when exists(select 1 from x) and exists(select 1 from y)
 then ((select avg(best) from (select max(public.grove_texture_pair_v2(x.v,y.v)) best from x cross join y group by x.v) q)
 +(select avg(best) from (select max(public.grove_texture_pair_v2(x.v,y.v)) best from x cross join y group by y.v) q))/2 else null end;
$$;
create function public.grove_match_v2(a jsonb,b jsonb) returns table(score integer, shared text[], coverage integer)
language sql immutable security invoker set search_path='' as $$
 with terms(weight,similarity,label) as (values
 (36,public.grove_texture_similarity_v2(a->'patterns',b->'patterns'),'texture'),
 (18,case when a->>'porosity' in ('low','medium','high') and b->>'porosity' in ('low','medium','high') then ((a->>'porosity')=(b->>'porosity'))::int::numeric end,'porosity'),
 (14,case when a->>'thickness' in ('fine','medium','coarse') and b->>'thickness' in ('fine','medium','coarse') then ((a->>'thickness')=(b->>'thickness'))::int::numeric end,'strand thickness'),
 (12,case when a->>'density' in ('low','medium','high') and b->>'density' in ('low','medium','high') then ((a->>'density')=(b->>'density'))::int::numeric end,'density'),
 (7,public.grove_overlap(a->'concerns',b->'concerns'),'care priorities'),
 (6,public.grove_overlap(a->'styles',b->'styles'),'styles'),
 (4,case when a->>'water' in ('soft','moderate','hard') and b->>'water' in ('soft','moderate','hard') then ((a->>'water')=(b->>'water'))::int::numeric end,'water conditions'),
 (3,public.grove_overlap(a->'sport',b->'sport'),'activities'))
 select case when count(*) filter(where weight>=12 and similarity is not null)=4 and coalesce(sum(weight) filter(where similarity is not null),0)>=80
 then round(100*sum(weight*similarity)/nullif(sum(weight) filter(where similarity is not null),0))::int else null end,
 coalesce(array_agg(label order by weight desc) filter(where similarity>=0.75),array[]::text[]),
 coalesce(sum(weight) filter(where similarity is not null),0)::int
 from terms;
$$;
revoke all on function public.grove_texture_pair_v2(text,text),public.grove_texture_similarity_v2(jsonb,jsonb),public.grove_match_v2(jsonb,jsonb) from public,anon;
grant execute on function public.grove_texture_pair_v2(text,text),public.grove_texture_similarity_v2(jsonb,jsonb),public.grove_match_v2(jsonb,jsonb) to authenticated;
create or replace function public.discover_grove_matches() returns table(member_id uuid,display_name text,score integer,shared text[])
language sql stable security definer set search_path='' as $$
 with me as (
 select hp.* from public.hair_profiles hp join public.grove_members gm using(user_id)
 where hp.user_id=(select auth.uid()) and gm.is_visible and coalesce(hp.assessment->>'complete','true')='true'
 )
 select gm.user_id,gm.username,grade.score,grade.shared
 from me self join public.grove_members gm on gm.user_id<>self.user_id and gm.is_visible
 join public.hair_profiles other on other.user_id=gm.user_id
 cross join lateral public.grove_match_v2(coalesce(self.assessment->'answers','{}'::jsonb),coalesce(other.assessment->'answers','{}'::jsonb)) grade
 where coalesce(other.assessment->>'complete','true')='true'
 and not exists(select 1 from public.grove_blocks gb where (gb.user_id=self.user_id and gb.member_id=gm.user_id) or (gb.user_id=gm.user_id and gb.member_id=self.user_id))
 order by grade.score desc nulls last,gm.username,gm.user_id limit 100;
$$;
revoke all on function public.discover_grove_matches() from public,anon;
grant execute on function public.discover_grove_matches() to authenticated;
CREATE OR REPLACE FUNCTION public.routine_assignment_fits(p_profile public.hair_profiles, p_style text, p_stage text, p_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  identifier text := p_id;
  owned public.user_products;
  straight boolean := p_profile.curl_pattern ~ '^1' or p_profile.curl_pattern = 'unknown'
    or coalesce((p_profile.assessment #> '{answers,patterns}') ?| array['1','1A','1B','1C','unknown'], false);
  heat boolean := p_style in ('blow_dry','natural_press','flat_iron','curling_iron');
  preference_mode boolean := coalesce(p_profile.assessment #>> '{answers,avoidanceMode}' = 'preference', false);
  strict_avoidance boolean := (coalesce(p_profile.assessment #>> '{answers,avoidanceMode}'='allergy',false) and coalesce((p_profile.assessment #> '{answers,allergies}') ?| array['fragrance','silicones_waxes','preservatives','surfactants','dyes','proteins_botanicals'],false)) or (not preference_mode and coalesce((p_profile.assessment #> '{answers,allergies}')
    ?| array['preservatives','surfactants','dyes','proteins_botanicals'], false));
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
      return not strict_avoidance and not fragrant and not no_wax and not coalesce((p_profile.assessment #> '{answers,allergies}') ?| array['preservatives','surfactants','dyes','proteins_botanicals'],false) and p_stage <> 'heat_protect';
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
      and (not preference_mode or public.catalog_preference_fits(p.ingredient_flags, p_profile.assessment #> '{answers,allergies}'))
      and (not fragrant or not (p.ingredient_flags ? 'fragrance'))
      and (not no_wax or not (p.ingredient_flags ?| array['silicones','waxes']))
  );
end;
$function$;
revoke all on function public.routine_assignment_fits(public.hair_profiles,text,text,text) from public,anon;
grant execute on function public.routine_assignment_fits(public.hair_profiles,text,text,text) to authenticated;
CREATE OR REPLACE FUNCTION public.save_composed_routine(p_steps jsonb, p_style text, p_name text, p_cycle integer, p_activate boolean, p_request_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
      'cornrows','two_strand_twists','knotless_braids','crochet','clip_ins','bonded_extensions','loose_bun','slick_back','low_bun','high_bun'),false)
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
$function$;
revoke all on function public.save_composed_routine(jsonb,text,text,integer,boolean,uuid) from public,anon;
grant execute on function public.save_composed_routine(jsonb,text,text,integer,boolean,uuid) to authenticated;
