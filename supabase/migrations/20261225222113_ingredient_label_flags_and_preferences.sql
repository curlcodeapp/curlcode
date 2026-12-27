create function public.catalog_ingredient_flags(p_ingredients text[]) returns jsonb
language sql immutable security invoker set search_path = '' as $$
 select coalesce(jsonb_object_agg(k,hits),'{}'::jsonb) from (
 select k,jsonb_agg(distinct i) as hits from (values ('colorant', $rx$\m(ci[ ]*[0-9]{5}|(fd[ ]*&?[ ]*c|d[ ]*&?[ ]*c)[ ]*(red|blue|yellow|green|orange|violet|black|brown)[ ]*(no[.]?[ ]*)?[0-9]+|(red|blue|yellow|green|orange|violet|black|brown)[ ]*(no[.]?[ ]*)?[0-9]+|iron oxides?|chromium oxide greens?|chromium hydroxide green|ultramarines?|carmine|carminic acid|titanium dioxide|mica|carbon black|acid (red|blue|yellow|violet|orange|black)[ ]*[0-9]+|basic (red|blue|yellow|violet|brown|orange)[ ]*[0-9]+|hc (red|blue|yellow|orange)[ ]*(no[.]?[ ]*)?[0-9]+|p-phenylenediamine|toluene-2,5-diamine|resorcinol)\M$rx$),
('possible_colorant', $rx$(\m(may contain|colourants?|colorants?|dyes?|henna|lawsone|annatto|caramel|beetroot|curcumin|chlorophyll)\M|[+]/-)$rx$),
('occlusive', $rx$\m(petrolatum|mineral oil|paraffinum liquidum|paraffin|ozokerite|ceresin|beeswax|cera alba|microcrystalline wax|wax|shea butter|butyrospermum parkii butter|theobroma cacao( [(]cocoa[)])? seed butter|cocoa butter|lanolin|dimethicone|dimethiconol)\M$rx$),
('preservative_marker', $rx$\m(phenoxyethanol|(methyl|ethyl|propyl|butyl|isobutyl)paraben|sodium benzoate|benzoic acid|potassium sorbate|sorbic acid|benzyl alcohol|dehydroacetic acid|methylisothiazolinone|methylchloroisothiazolinone|dmdm hydantoin|diazolidinyl urea|imidazolidinyl urea|quaternium-15|chlorphenesin|benzalkonium chloride|iodopropynyl butylcarbamate|sodium dehydroacetate|bronopol|polyaminopropyl biguanide)\M$rx$),
('cleansing_surfactant', $rx$\m(sulfates?|sulfonates?|sulfoacetates?|sulfosuccinates?|isethionates?|taurates?|glucosides?|betaines?|sultaines?|sarcosinates?|amphoacetates?|amphodiacetates?|sulfolaurates?|sodium (cocoyl|lauroyl) glutamate|disodium cocoyl glutamate|sodium (coco|cocoyl|lauroyl) glycinate|cocamide (mea|dea|mipa)|sodium cocoate|potassium cocoate|sodium palmate)\M$rx$),
('protein_marker', $rx$\m(hydroly[zs]ed[ ]+[[:alnum:] -]+|keratin|collagen|elastin|silk amino acids|wheat amino acids|rice amino acids|soy protein|milk protein|vegetable protein)\M$rx$),
('botanical_marker', $rx$\m(extract|leaf juice|flower water|hydrosol|plant oil|seed oil|fruit oil|kernel oil|root powder|leaf powder|essential oil|aloe vera|aloe barbadensis|butter)\M$rx$),
('fragrance', $rx$\m(fragrance|parfum|perfume|aroma)\M$rx$),
('silicones', $rx$dimethicon|dimethiconol|siloxane|silicone quaternium|polysilicone|silsesquioxane|(cone|conol)\M$rx$),
('waxes', $rx$\m(wax|beeswax|cera alba|petrolatum|ceresin|ozokerite)\M$rx$),
('humectants', $rx$glycerin|panthenol|propylene glycol|propanediol|butylene glycol|sorbitol|sodium pca$rx$),
('chelating_agents', $rx$edta|phytic acid|tetrasodium glutamate diacetate|trisodium ethylenediamine disuccinate|sodium gluconate$rx$),
('conditioning_polymers', $rx$behentrimonium|cetrimonium|dicetyldimonium|stearamidopropyl dimethylamine|hydroxypropyltrimonium|polyquaternium$rx$),
('strong_surfactants', $rx$(sodium|ammonium) (lauryl|laureth|coco)[ -]sulfate|olefin sulfonate$rx$),
('styling_polymers', $rx$\m(pvp|vp/va|acrylates copolymer|polyimide|polyquaternium-[0-9]+|pullulan|flax|pectin|carrageenan)\M$rx$),
('hydrolyzed_protein', $rx$hydroly[zs]ed[ ]+(([[:alnum:]]+[ ]+){0,3}protein|keratin|silk|collagen|elastin|quinoa|rice|wheat)$rx$),
('coconut_oil', $rx$(cocos nucifera|coconut).*\moil\M$rx$),
('denatured_alcohol', $rx$alcohol denat|denatured alcohol|sd alcohol$rx$),
('petrolatum_or_mineral_oil', $rx$petrolatum|mineral oil|paraffinum liquidum$rx$),
('emollients', $rx$cet(earyl|yl) alcohol|stearyl alcohol|behenyl alcohol|stearate|triglyceride|\moil\M|\mbutter\M|dimethicone|squalan$rx$),
('anti_dandruff_actives', $rx$pyrithione zinc|zinc pyrithione|selenium sulfide|ketoconazole|piroctone olamine|salicylic acid$rx$)) as rules(k,pattern)
 cross join unnest(p_ingredients) as i where i ~* pattern group by k) matched;
$$;
revoke all on function public.catalog_ingredient_flags(text[]) from public, anon;
grant execute on function public.catalog_ingredient_flags(text[]) to authenticated;
alter table public.catalog_products add column ingredient_flags jsonb generated always as (public.catalog_ingredient_flags(ingredients)) stored;
create or replace view public.preview_catalog_products with (security_barrier = true) as
select id,brand,name,product_type,subtype,source_url,ingredients,stages,fr_ids,formula_fingerprint,preview_image_url,preview_texture,ingredient_flags from public.catalog_products where review_state in ('approved','preview') and (select auth.uid()) is not null;
revoke all on public.preview_catalog_products from public, anon, authenticated;
grant select on public.preview_catalog_products to authenticated;
create function public.catalog_preference_fits(p_flags jsonb,p_exclusions jsonb) returns boolean language sql immutable security invoker set search_path='' as $$
 select not (
 (coalesce(p_exclusions ? 'dyes',false) and p_flags ?| array['colorant','possible_colorant']) or
 (coalesce(p_exclusions ? 'preservatives',false) and p_flags ? 'preservative_marker') or
 (coalesce(p_exclusions ? 'surfactants',false) and p_flags ? 'cleansing_surfactant') or
 (coalesce(p_exclusions ? 'proteins_botanicals',false) and p_flags ?| array['protein_marker','botanical_marker']) or
 (coalesce(p_exclusions ? 'fragrance',false) and p_flags ? 'fragrance') or
 (coalesce(p_exclusions ? 'silicones_waxes',false) and p_flags ?| array['silicones','waxes']));
$$;
revoke all on function public.catalog_preference_fits(jsonb,jsonb) from public, anon;
grant execute on function public.catalog_preference_fits(jsonb,jsonb) to authenticated;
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
  strict_avoidance boolean := not preference_mode and coalesce((p_profile.assessment #> '{answers,allergies}')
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
      and (not fragrant or not exists (select 1 from unnest(p.ingredients) i where i ~* '\m(fragrance|parfum|perfume)\M'))
      and (not no_wax or not exists (select 1 from unnest(p.ingredients) i where i ~* '(cone|conol|siloxane)\M|\m(wax|beeswax|cera alba|petrolatum)\M'))
  );
end;
$function$;
revoke all on function public.routine_assignment_fits(public.hair_profiles,text,text,text) from public, anon;
grant execute on function public.routine_assignment_fits(public.hair_profiles,text,text,text) to authenticated;
