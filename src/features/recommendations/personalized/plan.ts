import type { GoalFocus } from '@/features/assessment/fields';
import type { CatalogProduct } from '@/features/catalog/data';
import type { HairProfile } from '@/types/domain';

export const washStages = ['cleanse', 'condition', 'deep_condition', 'leave_in', 'define'] as const;
export type WashStage = (typeof washStages)[number];

export const stageLabels: Record<WashStage, string> = {
  cleanse: 'Cleanse',
  condition: 'Condition',
  deep_condition: 'Deep condition',
  leave_in: 'Leave-in',
  define: 'Define',
};

const stageReasons: Record<WashStage, string> = {
  cleanse: 'This shampoo fits the cleansing step in your wash routine.',
  condition: 'This rinse-out conditioner fits the step after shampooing.',
  deep_condition: 'This mask fits a deep-conditioning step after shampooing.',
  leave_in: 'This conditioner can be left in before styling.',
  define: 'This styler fits the curl-definition step.',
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
};

const defaultPriorities: Record<WashStage, string[]> = {
  cleanse: [],
  condition: ['FR09', 'FR10', 'FR02'],
  deep_condition: ['FR02', 'FR01'],
  leave_in: ['FR01', 'FR02', 'FR09'],
  define: ['FR11', 'FR12'],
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

function isEligible(profile: HairProfile, product: CatalogProduct, stage: WashStage) {
  return (
    product.stages.includes(stage) &&
    fit(profile, product) !== 'mismatch' &&
    // The starter routine assumes air drying, so keep this slot to standard leave-in conditioners.
    (stage !== 'leave_in' || product.subtype === 'leave_in_conditioner') &&
    (!profile.avoidAddedFragrance ||
      !product.ingredients.some((ingredient) => /\b(fragrance|parfum|perfume)\b/i.test(ingredient)))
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
): CandidateGroup[] {
  const preferDeepConditioning =
    profile.thickness !== 'fine' && profile.porosity === 'high' && profile.goalFocus === 'moisture';
  const conditioning =
    preferDeepConditioning && products.some((p) => isEligible(profile, p, 'deep_condition'))
      ? 'deep_condition'
      : 'condition';
  const stages: WashStage[] = ['cleanse', conditioning, 'leave_in'];
  if (profile.curlPattern !== '1') stages.push('define');

  return stages.map((stage) => {
    const priority = [
      ...new Set([...goalPriorities[profile.goalFocus], ...defaultPriorities[stage]]),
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
          rank: specific ? -1 : matched.length ? priority.indexOf(matched[0]) : priority.length,
        };
      })
      .sort((a, b) => a.rank - b.rank || a.product.id.localeCompare(b.product.id))
      .slice(0, 5);
    return { stage, candidates };
  });
}

export function selectByCatalog(groups: CandidateGroup[]): Selection[] {
  return groups.flatMap(({ stage, candidates }) => {
    const first = candidates[0];
    return first ? [{ stage, productId: first.product.id, reason: first.reasons[0] }] : [];
  });
}

export function validateSelections(raw: unknown, groups: CandidateGroup[]): Selection[] | null {
  const eligible = groups.filter(({ candidates }) => candidates.length > 0);
  if (!Array.isArray(raw) || raw.length !== eligible.length) return null;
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
      explanation: [stageReasons[selection.stage], evidence].filter(Boolean).join(' '),
    };
  });
}
