import type { GoalFocus } from '@/features/assessment/fields';
import type { CatalogProduct } from '@/features/catalog/data';
import {
  answerList,
  effectivePatterns,
  hasTreatedLengths,
  hasStraightOrUnknownPattern,
  stylesForProfile,
} from '@/features/onboarding/context';
import { styles, type StyleId } from '@/features/onboarding/questions';
import type { HairProfile } from '@/types/domain';

export const washStages = [
  'pre_poo',
  'detangle',
  'cleanse',
  'clarify',
  'condition',
  'deep_condition',
  'protein_treatment',
  'leave_in',
  'moisturize',
  'heat_protect',
  'define',
  'seal',
  'refresh',
] as const;
export type WashStage = (typeof washStages)[number];

export const stageLabels: Record<WashStage, string> = {
  pre_poo: 'Pre-shampoo prep / mineral removal',
  detangle: 'Detangle',
  cleanse: 'Cleanse',
  clarify: 'Clarify (occasional wash)',
  condition: 'Condition',
  deep_condition: 'Deep condition',
  protein_treatment: 'Strengthen',
  leave_in: 'Leave-in',
  moisturize: 'Moisturize',
  heat_protect: 'Heat protection',
  define: 'Style / shape & hold',
  seal: 'Finish',
  refresh: 'Refresh',
};

const stageReasons: Record<WashStage, string> = {
  pre_poo: 'Use before shampoo only as the label directs when mineral removal is needed; not necessarily every wash.',
  detangle: 'Use only as directed for a separate detangling step; otherwise detangle gently with your conditioner for slip.',
  cleanse: 'Start wash day by working this through your scalp and rinsing it out.',
  clarify:
    'Use instead of your regular cleanser when buildup calls for it, not automatically as a second shampoo. Recondition as needed.',
  condition: 'Use after shampoo and rinse it out.',
  deep_condition: 'Reach for this on the washes when your hair needs a little extra conditioning.',
  protein_treatment: 'Use this treatment as directed on the label.',
  leave_in: 'Put this on after rinsing out your conditioner, before you style.',
  moisturize: 'Run this through the sections that feel dry.',
  heat_protect:
    'Put this on before you pick up your hot tools. Follow the label for how much to use.',
  define: 'Apply as directed while creating your chosen style, whether shaping curls, twists or a set.',
  seal: 'Use a little to finish where your hair needs it.',
  refresh: 'Try this between washes when your style needs a touch-up.',
};

export const careBenefits: Record<string, string> = {
  FR01: 'Adds moisture when strands feel dry.',
  FR02: 'Helps strands hold on to moisture between washes.',
  FR04: 'Helps rough-feeling strands glide more smoothly past one another.',
  FR06: 'Offers temporary strengthening support for chemically treated or weakened strands.',
  FR07: 'Helps improve the feel of damaged areas of the hair surface.',
  FR13: 'Helps resist humidity that can disturb a finished style.',
  FR22: 'Helps limit moisture-related swelling of the hair fiber.',
  FR08: 'Helps reduce the stress of brushing and styling fragile lengths.',
  FR09: 'Adds slip for easier detangling.',
  FR10: 'Helps soften strands that feel rough or stiff.',
  FR11: 'Helps natural waves, curls or coils keep their shape.',
  FR12: 'Gives the finished style more hold.',
  FR14: 'Helps manage frizz.',
  FR15: 'Helps protect hair during heat styling.',
  FR17: 'Helps lift excess scalp oil during cleansing.',
  FR24: 'Adds shine for a more reflective finish.',
  FR25: 'Helps remove accumulated styling residue.',
  FR27: 'Helps add volume.',
};

const defaultPriorities: Record<WashStage, string[]> = {
  pre_poo: [],
  detangle: ['FR09'],
  cleanse: [],
  clarify: ['FR25'],
  condition: ['FR09', 'FR10', 'FR02'],
  deep_condition: ['FR02', 'FR01'],
  protein_treatment: ['FR06'],
  leave_in: ['FR01', 'FR02', 'FR09'],
  moisturize: ['FR01', 'FR02'],
  define: ['FR11', 'FR12'],
  heat_protect: ['FR15'],
  seal: ['FR02', 'FR24'],
  refresh: ['FR29'],
};

const goalPriorities: Record<GoalFocus, string[]> = {
  general: [],
  moisture: ['FR02', 'FR01'],
  definition: ['FR11', 'FR12'],
  frizz: ['FR14', 'FR04'],
  length_retention: ['FR09', 'FR08'],
  shedding: [],
};

// CurlCode_Recommendation_Engine_Updated_Onboarding.xlsx, InputModifiers.
const patternModifiers: Record<string, { FR09?: number; FR10?: number; FR11?: number }> = {
  '1C': { FR09: 1 },
  '2A': { FR11: 1 },
  '2B': { FR09: 1, FR11: 2 },
  '2C': { FR09: 1, FR10: 1, FR11: 2 },
  '3A': { FR09: 1, FR10: 1, FR11: 2 },
  '3B': { FR09: 2, FR10: 1, FR11: 3 },
  '3C': { FR09: 2, FR10: 2, FR11: 3 },
  '4A': { FR09: 3, FR10: 2, FR11: 3 },
  '4B': { FR09: 4, FR10: 3, FR11: 3 },
  '4C': { FR09: 4, FR10: 3, FR11: 3 },
};

interface Candidate {
  product: CatalogProduct;
  reasons: string[];
  rank?: number;
  relevantCount?: number;
  textureSupport?: number;
  audience?: number;
  formulationFit?: number;
}

export interface CandidateGroup {
  stage: WashStage;
  candidates: Candidate[];
}

export interface Selection {
  stage: WashStage;
  productId: string;
  reason: string;
}

export interface PreviewPick extends Selection {
  name: string;
  brand: string;
  sourceUrl: string;
  explanation: string;
  imageUrl?: string;
  supportedFrs?: string[];
}

export function profileConditions(profile: HairProfile) {
  return {
    curlPattern: effectivePatterns(profile)[0],
    thickness: profile.thickness,
    porosity: profile.porosity,
    focus: profile.goalFocus === 'shedding' ? 'general' : profile.goalFocus,
  };
}

export function isCurlSpecific(product: Pick<CatalogProduct, 'name' | 'subtype' | 'textureAudience'>) {
  return (
    Boolean(product.textureAudience) ||
    /\b(curls?|curly|coil(?:s|y)?|ringlets?)\b/i.test(product.name) ||
    /(?:^|_)curl(?:_|$)/.test(product.subtype)
  );
}

const primaryCleansers =
  /\b(sulfolaurate|sulfoacetate|isethionate|taurate|glucoside|sulfate|sulfonate|glutamate|sarcosinate|betaine|sultaine|amphoacetate)\b/i;

function rinseOffShampooFits(product: CatalogProduct) {
  const baseIngredients = product.ingredients.slice(0, 7);
  return (
    product.subtype === 'shampoo' &&
    baseIngredients.some((ingredient) => primaryCleansers.test(ingredient)) &&
    !baseIngredients.some((ingredient) =>
      /\b(butter|waxes?|petrolatum|dimethicone)\b/i.test(ingredient),
    )
  );
}

const labeledFragrance = /\b(fragrance|parfum|perfume)\b/i;
const siliconeOrWax = /(?:cone|conol|siloxane)(?:\b|$)|\b(wax|beeswax|cera alba|petrolatum)\b/i;

export function priorGoals(profile: HairProfile) {
  const concerns = answerList(profile, 'concerns');
  const growth = answerList(profile, 'goals');
  return [
    ...(concerns.includes('scalp_buildup') ||
    profile.assessment?.answers.scalpBuildup === 'yes' ||
    profile.assessment?.answers.scalpBuildup === 'sometimes'
      ? ['FR25']
      : []),
    ...(profile.assessment?.answers.oiliness === 'yes' || profile.scalpType === 'oily'
      ? ['FR17']
      : []),
    ...(concerns.includes('breakage') || concerns.includes('split_ends')
      ? ['FR08', 'FR09', 'FR10', ...(concerns.includes('breakage')?['FR05']:[])]
      : []),
    ...(concerns.includes('chemical_damage') || hasTreatedLengths(profile) ? ['FR07', 'FR06', 'FR09'] : []),
    ...(concerns.includes('dryness') ? ['FR02', 'FR01'] : []),
    ...(concerns.includes('heat_damage') ? ['FR07','FR15'] : []),
    ...(concerns.includes('traction_alopecia') ? ['FR21','FR08'] : []),
    ...(concerns.includes('dandruff') ? ['FR19'] : []),
    ...(concerns.includes('excessive_shedding') ? ['FR20'] : []),
    ...(profile.assessment?.answers.elasticity==='low'?['FR05','FR08']:[]),
    ...(profile.assessment?.answers.porosity==='low'?['FR03']:profile.assessment?.answers.porosity==='high'?['FR02','FR07']:[]),
    ...(profile.assessment?.answers.thickness==='fine'?['FR08']:[]),
    ...(profile.assessment?.answers.scalp==='dry'?['FR18']:[]),
    ...(profile.assessment?.answers.luster==='matte'?['FR24','FR04']:[]),
    ...(answerList(profile,'climate').includes('dry')?['FR01','FR02']:[]),
    ...(answerList(profile,'climate').includes('sunny')||answerList(profile,'sport').includes('outdoor')?['FR16']:[]),
    ...(answerList(profile,'sport').some(s=>s==='ocean'||s==='pool')?['FR26']:[]),
    ...(answerList(profile,'sport').some(s=>s==='outdoor'||s==='indoor')?['FR17']:[]),
    ...(Number(profile.assessment?.answers.wash)>=21?['FR17','FR25']:[]),
    ...(concerns.includes('frizz') ? ['FR14', 'FR04'] : []),
    ...(concerns.includes('roughness')?['FR04','FR10']:[]),
    ...(answerList(profile,'scalpSymptoms').includes('flakes')?['FR19']:[]),
    ...(answerList(profile, 'climate').includes('humid') ? ['FR13', 'FR22'] : []),
    ...((profile.assessment?.answers.water === 'hard' && !answerList(profile,'waterTreatment').includes('softener')) || answerList(profile,'sport').some(s => s === 'pool' || s === 'ocean') ? ['FR25'] : []),
    ...growth.flatMap(
      (goal) =>
        ({
          shine: ['FR24'],
          volume: ['FR27'],
          smoothing: ['FR04'],
          softness: ['FR10'],
          longevity: ['FR29'],
        })[goal] ??
        goalPriorities[goal as GoalFocus] ??
        [],
    ),
    ...goalPriorities[profile.goalFocus],
  ];
}

const exactIngredientNeeded = new Set([
  'preservatives',
  'surfactants',
  'dyes',
  'proteins_botanicals',
]);

export function planningWarnings(profile: HairProfile, style: StyleId): string[] {
  const concerns = answerList(profile, 'concerns');
  const exclusions = answerList(profile, 'allergies');
  const warnings = [];
  const mode = profile.assessment?.answers.avoidanceMode;
  const hasExclusions = exclusions.some((item) => item !== 'none');
  if ((mode === 'allergy' && hasExclusions) || (mode !== 'preference' && exclusions.some((item) => exactIngredientNeeded.has(item)))) {
    warnings.push(
      'For ingredient preferences, choose Preference under Why you avoid ingredients in your profile. For a known allergy or sensitivity, confirm the exact ingredients with a healthcare professional before relying on recommendations.',
    );
  }
  if (
    concerns.includes('traction_alopecia') &&
    ['braid_extensions', 'wig', 'sew_in', 'knotless_braids', 'crochet', 'clip_ins', 'bonded_extensions'].includes(style)
  ) {
    warnings.push(
      'Routine paused for this style because you selected traction alopecia. Choose another style to review wash-day care.',
    );
  }
  return warnings;
}

const exclusionMarkers: Record<string, string[]> = {
  dyes: ['colorant', 'possible_colorant'],
  preservatives: ['preservative_marker'],
  surfactants: ['cleansing_surfactant'],
  proteins_botanicals: ['protein_marker', 'botanical_marker'],
  fragrance: ['fragrance'],
  silicones_waxes: ['silicones', 'waxes'],
};

export function preferenceFits(profile: HairProfile, product: CatalogProduct) {
  const groups = answerList(profile, 'allergies').filter((item) => item !== 'none');
  if (!groups.length) return true;
  const mode = profile.assessment?.answers.avoidanceMode;
  if (mode === 'allergy') return false;
  if (mode !== 'preference') return !groups.some((item) => exactIngredientNeeded.has(item));
  if (!product.ingredientFlags) return false;
  return groups.every((group) => (exclusionMarkers[group] ?? []).every((flag) => !product.ingredientFlags?.[flag]?.length));
}

export function isEligible(profile: HairProfile, product: CatalogProduct, stage: WashStage) {
  const stageMatch =
    stage === 'heat_protect'
      ? product.subtype === 'heat_protectant'
      : product.stages.includes(stage);
  const excludes = answerList(profile, 'allergies');
  return (
    stageMatch &&
    (product.textureAudience !== 'coily' ||
      (!hasStraightOrUnknownPattern(profile) &&
        effectivePatterns(profile).some((pattern) => /^4/.test(pattern)))) &&
    fit(profile, product) !== 'mismatch' &&
    (!hasStraightOrUnknownPattern(profile) ||
      (stage !== 'define' &&
        (!isCurlSpecific(product) || (stage === 'cleanse' && rinseOffShampooFits(product))))) &&
    (stage !== 'leave_in' || product.subtype === 'leave_in_conditioner') &&
    !(stage === 'define' && profile.thickness === 'fine' && product.subtype === 'curl_cream') &&
    (!(profile.avoidAddedFragrance || excludes.includes('fragrance')) ||
      !product.ingredients.some((item) => labeledFragrance.test(item))) &&
    (!excludes.includes('silicones_waxes') ||
      !product.ingredients.some((item) => siliconeOrWax.test(item))) &&
    preferenceFits(profile, product)
  );
}

function fit(profile: HairProfile, product: CatalogProduct): 'specific' | 'general' | 'mismatch' {
  const name = product.name.toLowerCase();
  if (name.includes('fine to normal hair'))
    return profile.thickness === 'coarse'
      ? 'mismatch'
      : profile.thickness === 'fine'
        ? 'specific'
        : 'general';
  if (name.includes('normal to thick hair'))
    return profile.thickness === 'fine'
      ? 'mismatch'
      : profile.thickness === 'coarse'
        ? 'specific'
        : 'general';
  return 'general';
}

function formulationFit(profile: HairProfile, product: CatalogProduct, stage: WashStage) {
  const flags = product.ingredientFlags;
  if (!flags) return 0;
  const top = new Set(product.ingredients.slice(0, 7));
  const strong = flags.strong_surfactants?.some((i) => top.has(i));
  const heavy = flags.occlusive?.some((i) => top.has(i));
  const concerns = answerList(profile, 'concerns');
  const goals = answerList(profile, 'goals');
  if (stage === 'cleanse') {
    const needsExtraCleansing = profile.scalpType === 'oily' || concerns.includes('scalp_buildup');
    return strong && !needsExtraCleansing && (profile.scalpType === 'dry' || concerns.includes('dryness')) ? 1 : 0;
  }
  const lightPriority = (profile.thickness === 'fine' && profile.assessment?.answers.thickness !== 'unknown') || goals.includes('volume');
  return heavy && lightPriority ? (stage === 'leave_in' || stage === 'define' ? 2 : 1) : 0;
}

export function buildCandidateGroups(
  profile: HairProfile,
  products: CatalogProduct[],
  style: StyleId = stylesForProfile(profile)[0],
): CandidateGroup[] {
  const warnings = planningWarnings(profile, style);
  if (warnings.length) return [];
  const preferDeepConditioning =
    profile.thickness !== 'fine' &&
    profile.porosity === 'high' &&
    priorGoals(profile).includes('FR02') &&
    styles[style].finish !== 'locs';
  const conditioning =
    preferDeepConditioning && products.some((p) => isEligible(profile, p, 'deep_condition'))
      ? 'deep_condition'
      : 'condition';
  const needs = routineTargets(profile,style);
  const stages: WashStage[] = [];
  const mineral=profile.assessment?.answers.water==='hard'&&!answerList(profile,'waterTreatment').includes('softener');
  if (mineral && products.some(p=>p.subtype==='mineral_remover'&&isEligible(profile,p,'pre_poo'))) stages.push('pre_poo');

  const clarify = needs.includes('FR25') || (style==='locs' && Number(profile.assessment?.answers.wash)>=21);
  stages.push('cleanse');
  if (clarify && products.some(p=>p.frCoverage.some(fr=>fr.frId==='FR25')&&isEligible(profile,p,'clarify'))) stages.push('clarify');
  if (needs.includes('FR06') && style!=='locs' && products.some(p=>isEligible(profile,p,'protein_treatment'))) stages.push('protein_treatment');
  stages.push(conditioning);
  // Conditioning supplies slip; avoid adding a duplicate detangler by default.
  const finish = styles[style].finish;
  const installed = extensionCare(profile,style).installed;
  if (finish !== 'locs' && !installed) stages.push('leave_in');
  if (finish === 'heat') stages.push('heat_protect');
  if ((finish === 'define' || ['two_strand_twists','natural_braids_twists','cornrows','roller_set'].includes(style)) && !hasStraightOrUnknownPattern(profile)) stages.push('define');
  if (!['locs','healthy_recovery'].includes(style) && !installed && needs.some(fr=>['FR14','FR24','FR29','FR23'].includes(fr)) && products.some(p=>isEligible(profile,p,'seal'))) stages.push('seal');

  return stages.map((stage) => buildStageGroup(profile, products, style, stage));
}

export function buildStageGroup(
  profile: HairProfile,
  products: CatalogProduct[],
  style: StyleId,
  stage: WashStage,
): CandidateGroup {
  if (
    planningWarnings(profile, style).length ||
    (stage === 'heat_protect' && styles[style].finish !== 'heat') ||
    (stage === 'leave_in' && styles[style].finish === 'locs')
  )
    return { stage, candidates: [] };
  const patterns = effectivePatterns(profile);
  const priority = [
    ...new Set([
      ...(stage === 'heat_protect' ? defaultPriorities[stage] : []),
      ...routineTargets(profile,style).filter((fr) => ['cleanse','clarify','pre_poo'].includes(stage) || !['FR17', 'FR25'].includes(fr)),
      ...(stage === 'condition' && patterns.some((pattern) => /^4/.test(pattern))
        ? ['FR09', 'FR10']
        : []),
      ...defaultPriorities[stage],
    ]),
  ];
  const textureFrs =
    stage === 'define'
      ? (['FR11'] as const)
      : ['detangle', 'condition', 'deep_condition', 'leave_in', 'moisturize'].includes(stage)
        ? (['FR09', 'FR10'] as const)
        : [];
  const modifier = (pattern: string, fr: 'FR09' | 'FR10' | 'FR11') => {
    if (patternModifiers[pattern]?.[fr] !== undefined) return patternModifiers[pattern][fr] ?? 0;
    if (/^[1-4]$/.test(pattern)) return ['A', 'B', 'C'].reduce((sum, sub) => sum + (patternModifiers[pattern + sub]?.[fr] ?? 0), 0) / 3;
    return 0;
  };
  const textureWeights = textureFrs.map((fr) => ({
    fr,
    // Use the strongest modifier needed by any selected area rather than counting a trait twice.
    weight: Math.max(
      0,
      ...patterns.map((pattern) => modifier(pattern.toUpperCase(), fr)),
    ),
  }));
  const candidates = products
    .filter((product) => isEligible(profile, product, stage) && (stage!=='pre_poo'||product.subtype==='mineral_remover') && (stage!=='seal'||product.subtype!=='edge_control'||['laid','occasional'].includes(String(profile.assessment?.answers.edges))))
    .map((product) => {
      const supported = new Set(product.frCoverage.map(({ frId }) => frId));
      const matched = priority.filter((fr) => supported.has(fr));
      const specific = stage === 'condition' && fit(profile, product) === 'specific';
      const relevantCount = matched.length;
      return {
        product,
        reasons: [...(specific ? ['profile'] : []), ...matched, 'role'],
        rank: matched.length ? priority.indexOf(matched[0]) : priority.length,
        relevantCount,
        formulationFit: formulationFit(profile, product, stage),
        textureSupport: textureWeights.reduce(
          (score, { fr, weight }) => score + (supported.has(fr) ? weight : 0),
          0,
        ),
        audience: isCurlSpecific(product)
          ? patterns.some((pattern) => /^[34]/.test(pattern)) &&
            !hasStraightOrUnknownPattern(profile)
            ? -1
            : 1
          : 0,
      };
    })
    .sort(
      (a, b) =>
        a.formulationFit - b.formulationFit ||
        b.relevantCount - a.relevantCount ||
        a.rank - b.rank ||
        a.audience - b.audience ||
        b.textureSupport - a.textureSupport ||
        b.relevantCount - a.relevantCount ||
        a.product.id.localeCompare(b.product.id),
    );
  const top = candidates.slice(0, 5);
  const seenBrands = new Set(top.map(({ product }) => product.brand));
  for (const candidate of candidates.slice(5)) {
    if (top.length >= 12) break;
    if (!seenBrands.has(candidate.product.brand)) {
      seenBrands.add(candidate.product.brand);
      top.push(candidate);
    }
  }
  for (const fr of routineTargets(profile,style)) {
    if(top.length>=24)break;
    if(!top.some(c=>c.product.frCoverage.some(f=>f.frId===fr))){const best=candidates.find(c=>c.product.frCoverage.some(f=>f.frId===fr));if(best&&!top.includes(best))top.push(best);}
  }
  return { stage, candidates: top };
}

// Core style mechanisms from the original StyleMechanisms worksheet; newer styles are explicit provisional extensions.
const styleNeeds: Partial<Record<StyleId,string[]>>={
 blow_dry:['FR15','FR23','FR29'], natural_press:['FR15','FR23','FR13','FR29','FR24'],
 flat_iron:['FR15','FR23','FR29'], curling_iron:['FR15','FR12','FR29'],
 wash_and_go:['FR11','FR12','FR29'], defined_curls:['FR11','FR12','FR29'],
 braid_out:['FR09','FR11','FR10','FR29','FR12'],twist_out:['FR09','FR11','FR10','FR29','FR12'],
 natural_braids_twists:['FR21','FR09','FR08','FR29'],two_strand_twists:['FR21','FR09','FR08','FR29','FR12'],cornrows:['FR21','FR09','FR08','FR29'],
 braid_extensions:['FR21','FR08','FR29'],knotless_braids:['FR21','FR08','FR29'],crochet:['FR21','FR08','FR29'],wig:['FR21','FR08','FR29'],sew_in:['FR21','FR08','FR29'],clip_ins:['FR21','FR08','FR29'],bonded_extensions:['FR21','FR08','FR29'],
 locs:['FR21','FR17','FR25','FR29'], roller_set:['FR12','FR29'],heatless_waves:['FR12','FR29'],maximum_volume:['FR27'],afro:['FR27','FR09'],slick_back:['FR23','FR14','FR29'],low_bun:['FR21','FR29'],high_bun:['FR21','FR29'],loose_bun:['FR08','FR29'],ponytail:['FR21','FR29']
};
export function routineTargets(profile: HairProfile, style: StyleId): string[] {
 const base=[...priorGoals(profile),...(styleNeeds[style]??[])];
 // Curl clumping is only applicable where the requested look uses natural texture.
 return [...new Set(base.filter(fr=>fr!=='FR11'||!hasStraightOrUnknownPattern(profile)))];
}
export const routineCare: Record<string,string> = {
 FR03:'Give clean sections time to wet and condition; avoid excessive heat.',
 FR05:'Use gentle handling and avoid forcing wet strands. Elasticity is not a diagnosis or automatic indication for protein.',
 FR08:'Detangle in small sections, avoid pulling and protect ends from friction. Split ends cannot be permanently repaired.',
 FR15:'Use a labeled heat protectant as directed, limit temperature and passes; do not use direct heat on damaged hair.',
 FR16:'Limit prolonged direct sun; use a hat or other suitable physical shade.',
 FR19:'Persistent, painful or inflamed flaking needs professional evaluation rather than an assumed cosmetic solution.',
 FR20:'Persistent or sudden shedding warrants professional advice. No product can be assumed to increase growth.',
 FR21:'Keep styles and attachments comfortable, avoid sustained pulling and remove them gently.',
 FR26:'After a stripping or clarifying wash, recondition the lengths as appropriate to the style.',
 FR29:'Preserve the style with gentle nighttime protection and a compatible refresh strategy.',
};
function optimizeWholeRoutine(groups:CandidateGroup[],targets:string[]):Selection[]{
 type State={picks:Selection[];used:Set<string>;covered:Set<string>;penalty:number};
 const weights=new Map(targets.map((fr,i)=>[fr,Math.max(1,targets.length-i)/targets.length+1]));
 const score=(s:State)=>s.picks.length*1000+[...s.covered].reduce((n,fr)=>n+(weights.get(fr)??0)*10,0)-s.penalty;
 let states:State[]=[{picks:[],used:new Set(),covered:new Set(),penalty:0}];
 for(const group of groups){
 const next:State[]=[];
 for(const state of states){
 const choices=group.candidates.filter(c=>!state.used.has(c.product.id));
 if(!choices.length){next.push(state);continue;}
 for(const c of choices){
 const used=new Set(state.used);used.add(c.product.id);
 const covered=new Set(state.covered);c.product.frCoverage.forEach(f=>covered.add(f.frId));
 const repeat=state.picks.filter(p=>groups.find(g=>g.stage===p.stage)?.candidates.find(x=>x.product.id===p.productId)?.product.brand===c.product.brand).length;
 next.push({picks:[...state.picks,{stage:group.stage,productId:c.product.id,reason:c.reasons[0]}],used,covered,penalty:state.penalty+(c.formulationFit??0)*35+(c.rank??0)*.35+Math.max(0,c.audience??0)*2+repeat*.2-(c.textureSupport??0)*.15});
 }
 // Retain a path that skips an optional duplicate candidate, when necessary to cover a later stage.
 next.push(state);
 }
 states=next.sort((a,b)=>score(b)-score(a)).slice(0,128);
 }
 return states[0]?.picks??[];
}
/** Diagnostic for the existing optimizer. Does not alter ranking or recommend products. */
export function explainRoutineScore(groups: CandidateGroup[], targets: string[], selections: Selection[]) {
  const weights = new Map(targets.map((fr, i) => [fr, (Math.max(1, targets.length-i)/targets.length+1)*10]));
  const covered = new Set<string>();
  const used = new Set<string>();
  const brandUse = new Map<string, number>();
  let total = 0;
  const steps = selections.map(selection => {
    const candidate = groups.find(group => group.stage === selection.stage)?.candidates.find(c => c.product.id === selection.productId);
    if (!candidate || used.has(selection.productId)) throw new Error('Invalid diagnostic selection');
    used.add(selection.productId);
    const newlyCovered = [...new Set(candidate.product.frCoverage.map(f => f.frId))].filter(fr => weights.has(fr) && !covered.has(fr));
    newlyCovered.forEach(fr => covered.add(fr));
    const repeatedBrand = brandUse.get(candidate.product.brand) ?? 0;
    brandUse.set(candidate.product.brand, repeatedBrand+1);
    const components = {
      productCount: 1000,
      newCoverage: newlyCovered.reduce((sum,fr)=>sum+(weights.get(fr)??0),0),
      formulation: -(candidate.formulationFit??0)*35,
      priority: -(candidate.rank??0)*.35,
      audience: -Math.max(0,candidate.audience??0)*2,
      brandRepeat: -repeatedBrand*.2,
      texture: (candidate.textureSupport??0)*.15,
    };
    const delta = Object.values(components).reduce((a,b)=>a+b,0);
    total += delta;
    return { ...selection, brand: candidate.product.brand, name: candidate.product.name, newlyCovered, components, delta, runningTotal: total };
  });
  return { total, steps, covered: [...covered], missing: targets.filter(fr=>!covered.has(fr)),
    shortlisted: groups.map(group=>({stage:group.stage,candidates:group.candidates.map(c=>({id:c.product.id,brand:c.product.brand,name:c.product.name,frIds:c.product.frCoverage.map(f=>f.frId),formulationFit:c.formulationFit??0,rank:c.rank??0,relevantCount:c.relevantCount??0,audience:c.audience??0,textureSupport:c.textureSupport??0}))})) };
}

export function selectByCatalog(groups: CandidateGroup[], targets?: string[]): Selection[] {
  if(targets?.length)return optimizeWholeRoutine(groups,targets);
  const covered = new Set<string>();
  const used = new Set<string>();
  const brandUse = new Map<string, number>();
  return groups.flatMap(({ stage, candidates }) => {
    const available = candidates.filter(({ product }) => !used.has(product.id));
    if(targets) available.sort((a,b)=>{const gain=(c:Candidate)=>c.product.frCoverage.filter(f=>targets.includes(f.frId)&&!covered.has(f.frId)).length;return (a.formulationFit??0)-(b.formulationFit??0)||gain(b)-gain(a);});
    const top = available[0];
    const first = available.reduce<typeof top | undefined>((best, candidate) => {
      if (!best) return candidate;
      if (
        candidate.rank !== top?.rank ||
        candidate.formulationFit !== top?.formulationFit ||
        candidate.audience !== top?.audience ||
        candidate.textureSupport !== top?.textureSupport ||
        candidate.relevantCount !== top?.relevantCount
      )
        return best;
      return (brandUse.get(candidate.product.brand) ?? 0) < (brandUse.get(best.product.brand) ?? 0)
        ? candidate
        : best;
    }, undefined);
    if (first) {
      used.add(first.product.id);
      first.product.frCoverage.forEach(f=>covered.add(f.frId));
      brandUse.set(first.product.brand, (brandUse.get(first.product.brand) ?? 0) + 1);
    }
    return first ? [{ stage, productId: first.product.id, reason: first.reasons[0] }] : [];
  });
}

export function validateSelections(raw: unknown, groups: CandidateGroup[]): Selection[] | null {
  const eligible = groups.filter(({ candidates }) => candidates.length > 0);
  if (!eligible.length || !Array.isArray(raw) || raw.length !== eligible.length) return null;
  const picks = new Map<string, Selection>();
  const products = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Object.keys(entry).length !== 3) return null;
    const { stage, productId, reason } = entry as Record<string, unknown>;
    if (typeof stage !== 'string' || typeof productId !== 'string' || typeof reason !== 'string')
      return null;
    const group = eligible.find((group) => group.stage === stage);
    const candidate = group?.candidates.find((candidate) => candidate.product.id === productId);
    if (
      !group ||
      !candidate?.reasons.includes(reason) ||
      picks.has(stage) ||
      products.has(productId)
    )
      return null;
    picks.set(stage, { stage: group.stage, productId, reason });
    products.add(productId);
  }
  return eligible.map(({ stage }) => picks.get(stage)!);
}

function conciseExplanation(value:string){return value.length<=400?value:value.slice(0,397).replace(/\s+\S*$/,'')+'…';}

export function describeSelections(
  selections: Selection[],
  groups: CandidateGroup[],
  profile?: HairProfile,
): PreviewPick[] {
  return selections.map((selection) => {
    const candidate = groups
      .find(({ stage }) => stage === selection.stage)!
      .candidates.find(({ product }) => product.id === selection.productId)!;
    const product = candidate.product;
    // Use the same evidence ordering in the reveal and saved routine, regardless of AI tie breaks.
    const preferred=profile?priorGoals(profile):[];
    const reason = candidate.reasons.find(r=>preferred.includes(r)&&!['FR09','FR10'].includes(r))??candidate.reasons.find(r=>r!=='profile'&&r!=='role') ?? candidate.reasons[0];
    const evidence =
      reason === 'profile'
        ? 'The label targets your strand thickness, but the ingredient list alone does not establish product weight.'
        : careBenefits[reason];
    const context = profile ? personalReason(profile, selection.stage, reason) : undefined;
    return {
      ...selection,
      name: product.name,
      brand: product.brand,
      sourceUrl: product.sourceUrl,
      supportedFrs: product.frCoverage.map(f=>f.frId),
      ...(product.imageUrl ? { imageUrl: product.imageUrl } : {}),
      explanation: conciseExplanation([
        evidence,
        context,
        formulationExplanation(profile, product, selection.stage),
        stageReasons[selection.stage],
        selection.stage === 'cleanse' && isCurlSpecific(product) && rinseOffShampooFits(product)
          ? 'It’s marketed for curls and rinses out. Its reviewed cleansing base also fits your wash step.'
          : undefined,
      ]
        .filter(Boolean)
        .join(' ')),
    };
  });
}

function formulationExplanation(profile:HairProfile|undefined, product:CatalogProduct, stage:WashStage){
 const flags=product.ingredientFlags; if(!flags)return undefined;
 const evidence=(key:string)=>flags[key]?.slice(0,2).join(' and ');
 if(stage==='condition'||stage==='deep_condition'||stage==='leave_in'){
 const conditioning=evidence('conditioning_polymers'); const heavy=flags.occlusive?.some(i=>product.ingredients.slice(0,7).includes(i));
 if(profile?.thickness==='fine'&&conditioning&&!heavy)return `Its ingredient list includes ${conditioning}, conditioning agents that can help reduce friction, without a detected heavy occlusive among the first seven ingredients. This suggests a potentially lighter option, although concentration and actual feel are unknown.`;
 if(conditioning)return `The listed ${conditioning} can contribute to slip and easier handling.`;
 }
 if(stage==='clarify'&&evidence('chelating_agents'))return `The formula lists ${evidence('chelating_agents')}; these can bind mineral ions, though the label alone does not establish mineral-removal performance.`;
 if(stage==='define'&&evidence('styling_polymers'))return `The listed ${evidence('styling_polymers')} can contribute to styling hold.`;
 if(stage==='cleanse'&&evidence('cleansing_surfactant'))return `Its cleansing ingredients include ${evidence('cleansing_surfactant')}.`;
 return undefined;
}

function personalReason(profile: HairProfile, stage: WashStage, reason: string): string | undefined {
  const concerns = answerList(profile, 'concerns');
  const goals = answerList(profile, 'goals');
  if (stage === 'heat_protect') return 'Your chosen look involves heat, so this is an essential part of preparing your hair.';
  if (reason === 'FR09' && (concerns.some((item) => ['breakage', 'split_ends'].includes(item)) || profile.goalFocus === 'length_retention' || goals.includes('length_retention')))
    return 'Because keeping your length matters to you, the aim here is to make detangling gentler and reduce unnecessary pulling.';
  if (reason === 'FR14' && (concerns.includes('frizz') || goals.includes('frizz') || profile.goalFocus === 'frizz'))
    return 'You mentioned frizz, so this step focuses on a more manageable finish rather than just adding another product.';
  if (reason === 'FR02' || reason === 'FR01') {
    if (concerns.includes('dryness') || profile.goalFocus === 'moisture' || goals.includes('moisture'))
      return 'You want more moisture; this is one way to support that between washes.';
  }
  if (reason === 'FR11' || reason === 'FR12') return 'Your chosen textured style needs shape and hold, not just conditioning.';
  if (reason === 'FR06' || reason === 'FR07') return hasTreatedLengths(profile) ? 'Your treated lengths may need extra care and gentle handling. This supports their condition rather than reversing chemical changes.' : 'You mentioned chemical damage; this supports the feel of weakened hair rather than promising to reverse damage.';
  if (stage === 'cleanse' && profile.scalpType === 'oily') return 'Since your scalp tends to feel oily, focus cleansing at the roots and let the rinse carry the lather through the lengths.';
  if (stage === 'cleanse' && profile.scalpType === 'dry') return 'Since your scalp tends to feel dry, pay attention to comfort and avoid washing more aggressively than you need.';
  if (reason === 'profile') return `Your strands are ${profile.thickness}, so the labeled thickness range is relevant to your routine.`;
  return undefined;
}

export function extensionCare(profile: HairProfile, style: StyleId) {
  const extensionStyles = ['braid_extensions','knotless_braids','crochet','sew_in','wig','clip_ins','bonded_extensions'];
  const answers = profile.assessment?.answers ?? {};
  const relevant = extensionStyles.includes(style);
  const installed = relevant && answers.extensionInstalled === 'yes' && !['wig','clip_ins'].includes(style);
  const notes = !relevant ? [] : [
    installed ? 'While installed, focus cleansing on accessible scalp areas and keep attachments undisturbed. Follow your stylist’s wash and drying instructions.' : 'Before installation, detangle gently and start with clean, conditioned natural hair. Avoid excessive tension.',
    style === 'bonded_extensions' ? 'Keep oils, heavy conditioners and unapproved products away from bonded or taped attachment points.' : 'Dry the scalp and attachment areas thoroughly. Do not pull tightly when refreshing.',
    answers.extensionFiber === 'synthetic' ? 'Synthetic fibers need fiber-specific care; avoid hot tools unless the manufacturer explicitly says the fiber is heat-safe.' : 'Use the extension supplier’s directions for care of the added hair; the picks here are for your own hair.',
    'For takedown, follow the attachment method’s instructions, work slowly and avoid forcing knots. Seek professional removal for bonded methods.',
  ];
  return {installed,notes};
}

export function describeRoutine(profile: HairProfile, style: StyleId): string {
  const patterns = effectivePatterns(profile).filter((pattern) => pattern !== 'unknown');
  const texture = patterns.length ? patterns.join(' / ') : profile.curlPattern;
  const knownTexture = texture !== 'unknown' ? `${texture} texture` : 'natural texture';
  const concerns = answerList(profile, 'concerns');
  const goal = answerList(profile, 'goals');
  const priority = concerns.includes('breakage') || concerns.includes('split_ends') || profile.goalFocus === 'length_retention'
    ? 'gentler detangling and less friction as you work toward keeping your length'
    : concerns.includes('chemical_damage') ? 'gentle handling and conditioning for treated strands'
    : concerns.includes('dryness') || profile.goalFocus === 'moisture' ? 'conditioning that supports softness and moisture'
    : concerns.includes('frizz') || profile.goalFocus === 'frizz' ? 'a smoother, more manageable finish'
    : goal.includes('volume') ? 'care that leaves room for movement and volume'
    : 'a manageable wash-day foundation';
  const finish = styles[style].finish;
  const styleNote = finish === 'heat' ? ' Your look calls for heat protection before hot tools.'
    : finish === 'define' ? ' The styling steps are shaped around the definition and hold your look calls for.'
    : finish === 'locs' ? ' With locs, keeping residue in mind matters; follow your loctician’s care advice.'
    : finish === 'prep' ? ' Start with the hair underneath; this plan is wash-day preparation, not installation or extension maintenance.'
    : ' Keep the finish flexible so your hair can move naturally.';
  const heatDamageNote = finish === 'heat' && concerns.includes('heat_damage') ? ' You reported heat damage: avoiding further direct heat is the safer option while damaged lengths grow out. If you choose heat, limit frequency, temperature and passes; protection cannot eliminate damage.' : '';
  const treatedNote = hasTreatedLengths(profile) ? ' Your treated lengths and new growth may behave differently, so the routine prioritizes gentle handling and care for the texture you wear now.' : '';
  const extensions = extensionCare(profile,style).notes;
  return `Your ${knownTexture} has a flow of its own. For ${styles[style].label.toLowerCase()}, the focus is ${priority}.${extensions.length ? '' : styleNote}${treatedNote}${heatDamageNote}${extensions.length ? ' ' + extensions.join(' ') : ''}`;
}
