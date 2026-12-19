import type { GoalFocus } from '@/features/assessment/fields';
import type { CatalogProduct } from '@/features/catalog/data';
import {
  answerList,
  hasStraightOrUnknownPattern,
  stylesForProfile,
} from '@/features/onboarding/context';
import { styles, type StyleId } from '@/features/onboarding/questions';
import type { HairProfile } from '@/types/domain';

export const washStages = [
  'cleanse',
  'condition',
  'deep_condition',
  'leave_in',
  'heat_protect',
  'define',
] as const;
export type WashStage = (typeof washStages)[number];

export const stageLabels: Record<WashStage, string> = {
  cleanse: 'Cleanse',
  condition: 'Condition',
  deep_condition: 'Deep condition',
  leave_in: 'Leave-in',
  define: 'Define',
  heat_protect: 'Heat protection',
};

const stageReasons: Record<WashStage, string> = {
  cleanse: 'This shampoo fits the cleansing step in your wash routine.',
  condition: 'This rinse-out conditioner fits the step after shampooing.',
  deep_condition: 'This mask fits a deep-conditioning step after shampooing.',
  leave_in: 'This conditioner can be left in before styling.',
  define: 'This styler fits the curl-definition step.',
  heat_protect:
    'The label identifies this product as a heat protectant. Follow its application and temperature instructions.',
};

const evidenceReasons: Record<string, string> = {
  FR01: 'The reviewed catalog lists hydration as a benefit.',
  FR02: 'The reviewed catalog lists moisture retention as a benefit.',
  FR04: 'The reviewed catalog lists smoothing as a benefit.',
  FR08: 'The reviewed catalog lists reduced breakage as a benefit.',
  FR09: 'The reviewed catalog lists slip for easier detangling.',
  FR10: 'The reviewed catalog lists softness as a benefit.',
  FR11: 'The reviewed catalog lists curl definition as a benefit.',
  FR12: 'The reviewed catalog lists curl hold as a benefit.',
  FR14: 'The reviewed catalog lists frizz reduction as a benefit.',
  FR15: 'The reviewed catalog lists heat protection as a benefit.',
  FR24: 'The reviewed catalog lists shine as a benefit.',
  FR27: 'The reviewed catalog lists volume as a benefit.',
};

const defaultPriorities: Record<WashStage, string[]> = {
  cleanse: [],
  condition: ['FR09', 'FR10', 'FR02'],
  deep_condition: ['FR02', 'FR01'],
  leave_in: ['FR01', 'FR02', 'FR09'],
  define: ['FR11', 'FR12'],
  heat_protect: ['FR15'],
};

const goalPriorities: Record<GoalFocus, string[]> = {
  general: [],
  moisture: ['FR02', 'FR01'],
  definition: ['FR11', 'FR12'],
  frizz: ['FR14', 'FR04'],
  length_retention: ['FR09', 'FR08'],
  shedding: [],
};

interface Candidate {
  product: CatalogProduct;
  reasons: string[];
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
}

export function profileConditions(profile: HairProfile) {
  return {
    curlPattern: profile.curlPattern,
    thickness: profile.thickness,
    porosity: profile.porosity,
    focus: profile.goalFocus === 'shedding' ? 'general' : profile.goalFocus,
  };
}

export function isCurlSpecific(product: Pick<CatalogProduct, 'name' | 'subtype'>) {
  return (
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

function priorGoals(profile: HairProfile) {
  const concerns = answerList(profile, 'concerns');
  const growth = answerList(profile, 'goals');
  return [
    ...(concerns.includes('breakage') || concerns.includes('split_ends')
      ? ['FR08', 'FR09', 'FR10']
      : []),
    ...(concerns.includes('dryness') ? ['FR02', 'FR01'] : []),
    ...(concerns.includes('frizz') ? ['FR14', 'FR04'] : []),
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
  if (exclusions.some((item) => exactIngredientNeeded.has(item))) {
    warnings.push(
      'An ingredient group is marked for avoidance. A more specific ingredient review is needed before recommending products.',
    );
  }
  if (
    concerns.includes('traction_alopecia') &&
    ['braid_extensions', 'wig', 'sew_in'].includes(style)
  ) {
    warnings.push(
      'Routine paused for this style because you selected traction alopecia. Choose another style to review wash-day care.',
    );
  }
  if (concerns.includes('heat_damage') && styles[style].finish === 'heat') {
    warnings.push(
      'Routine paused for this heat-styled look because you selected heat damage. Try an air-dried style.',
    );
  }
  return warnings;
}

export function isEligible(profile: HairProfile, product: CatalogProduct, stage: WashStage) {
  const stageMatch =
    stage === 'heat_protect'
      ? product.subtype === 'heat_protectant'
      : product.stages.includes(stage);
  const excludes = answerList(profile, 'allergies');
  return (
    stageMatch &&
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
    !excludes.some((item) => exactIngredientNeeded.has(item))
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
  const stages: WashStage[] = ['cleanse', conditioning];
  const finish = styles[style].finish;
  if (finish !== 'locs') stages.push('leave_in');
  if (finish === 'heat') stages.push('heat_protect');
  if (finish === 'define' && !hasStraightOrUnknownPattern(profile)) stages.push('define');

  return stages.map((stage) => {
    const priority = [
      ...new Set([
        ...(stage === 'heat_protect' ? defaultPriorities[stage] : []),
        ...priorGoals(profile),
        ...(stage === 'condition' && ['4A', '4B', '4C'].includes(profile.curlPattern)
          ? ['FR09', 'FR10']
          : []),
        ...defaultPriorities[stage],
      ]),
    ];
    const candidates = products
      .filter((product) => isEligible(profile, product, stage))
      .map((product) => {
        const supported = new Set(product.frCoverage.map(({ frId }) => frId));
        const matched = priority.filter((fr) => supported.has(fr));
        const specific = stage === 'condition' && fit(profile, product) === 'specific';
        return {
          product,
          reasons: [...(specific ? ['profile'] : []), ...matched, 'role'],
          rank: specific ? -2 : matched.length ? priority.indexOf(matched[0]) : priority.length,
          audience: isCurlSpecific(product)
            ? /^[34]/.test(profile.curlPattern) && !hasStraightOrUnknownPattern(profile)
              ? -1
              : 1
            : 0,
        };
      })
      .sort(
        (a, b) =>
          a.rank - b.rank || a.audience - b.audience || a.product.id.localeCompare(b.product.id),
      )
      .slice(0, 5);
    return { stage, candidates };
  });
}

export function selectByCatalog(groups: CandidateGroup[]): Selection[] {
  const used = new Set<string>();
  return groups.flatMap(({ stage, candidates }) => {
    const first = candidates.find(({ product }) => !used.has(product.id));
    if (first) used.add(first.product.id);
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

export function describeSelections(
  selections: Selection[],
  groups: CandidateGroup[],
): PreviewPick[] {
  return selections.map((selection) => {
    const product = groups
      .find(({ stage }) => stage === selection.stage)!
      .candidates.find(({ product }) => product.id === selection.productId)!.product;
    const evidence =
      selection.reason === 'profile'
        ? 'The manufacturer’s label matches the strand thickness in your profile.'
        : evidenceReasons[selection.reason];
    return {
      ...selection,
      name: product.name,
      brand: product.brand,
      sourceUrl: product.sourceUrl,
      explanation: [
        stageReasons[selection.stage],
        evidence,
        selection.stage === 'cleanse' && isCurlSpecific(product) && rinseOffShampooFits(product)
          ? 'The label targets curls. The reviewed ingredient list identifies a rinse-off cleansing base.'
          : undefined,
      ]
        .filter(Boolean)
        .join(' '),
    };
  });
}
