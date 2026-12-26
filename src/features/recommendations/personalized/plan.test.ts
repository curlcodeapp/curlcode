import { describe, expect, it } from 'vitest';

import type { CatalogProduct } from '@/features/catalog/data';
import { mockHairProfile } from '@/lib/mock-data/profile';
import {
  buildCandidateGroups,
  buildStageGroup,
  describeSelections,
  profileConditions,
  selectByCatalog,
  validateSelections,
} from './plan';

const shampoo: CatalogProduct = {
  id: 'CW-99011',
  brand: 'Color Wow',
  name: 'Test shampoo',
  type: 'shampoo',
  subtype: 'shampoo',
  sourceUrl: 'https://example.com/shampoo',
  stages: ['cleanse'],
  ingredients: ['Water'],
  frCoverage: [],
};

const conditioner: CatalogProduct = {
  ...shampoo,
  id: 'CW-99012',
  name: 'Test conditioner',
  type: 'conditioner',
  subtype: 'rinse_out_conditioner',
  stages: ['condition'],
  frCoverage: [{ frId: 'FR02', score: 100 }],
};

const slip = {
  ...conditioner,
  id: 'CW-99013',
  frCoverage: [{ frId: 'FR09', score: 100 }],
};

describe('reviewed catalog routine', () => {
  it('uses the worksheet’s distinct slip modifiers and keeps the strongest one for mixed hair', () => {
    const support = (patterns: string[]) =>
      buildStageGroup(
        { ...mockHairProfile, assessment: { complete: true, answers: { patterns } } },
        [slip],
        'air_dry',
        'condition',
      ).candidates[0].textureSupport;
    expect(support(['4A'])).toBe(3);
    expect(support(['4C'])).toBe(4);
    expect(support(['4A', '4C'])).toBe(4);
  });

  it('accepts a role-only shampoo and grounds explanations in supported FRs', () => {
    const groups = buildCandidateGroups({ ...mockHairProfile, goalFocus: 'length_retention' }, [
      shampoo,
      conditioner,
      slip,
    ]);
    const picks = selectByCatalog(groups);
    expect(picks).toEqual([
      { stage: 'cleanse', productId: shampoo.id, reason: 'role' },
      { stage: 'condition', productId: slip.id, reason: 'FR09' },
    ]);
    const results = describeSelections(picks, groups);
    expect(results[0].explanation).toBe(
      'Start wash day by working this through your scalp and rinsing it out.',
    );
    expect(results[1].explanation).toContain('slip for easier detangling');
  });

  it('breaks equally eligible brand ties without lowering product fit', () => {
    const equalFit = { ...slip, id: 'TGIN-1', brand: 'TGIN' };
    const weakerFit = { ...conditioner, id: 'TGIN-2', brand: 'TGIN' };
    const profile = { ...mockHairProfile, goalFocus: 'length_retention' as const };
    expect(
      selectByCatalog(buildCandidateGroups(profile, [shampoo, slip, equalFit]))[1]?.productId,
    ).toBe(equalFit.id);
    expect(
      selectByCatalog(buildCandidateGroups(profile, [shampoo, slip, weakerFit]))[1]?.productId,
    ).toBe(slip.id);
  });

  it('keeps shedding as everyday care and sends no goal notes', () => {
    const profile = { ...mockHairProfile, goalFocus: 'shedding' as const, goal: 'Private notes' };
    const products = [{ ...conditioner, frCoverage: [{ frId: 'FR20', score: 100 }] }, slip];
    expect(profileConditions(profile)).toEqual({
      curlPattern: profile.curlPattern,
      thickness: profile.thickness,
      porosity: profile.porosity,
      focus: 'general',
    });
    expect(selectByCatalog(buildCandidateGroups(profile, products))[0]).toMatchObject({
      productId: slip.id,
      reason: 'FR09',
    });
  });

  it('filters fragrance, incompatible variants and leave-in treatments', () => {
    const profile = { ...mockHairProfile, avoidAddedFragrance: true, thickness: 'fine' as const };
    const groups = buildCandidateGroups(profile, [
      { ...shampoo, ingredients: ['Water', 'Fragrance (Parfum)'] },
      { ...conditioner, name: 'Test conditioner (for normal to thick hair)' },
      { ...slip, name: 'Test conditioner (for fine to normal hair)' },
      { ...slip, id: 'CW-99014', subtype: 'leave_in_treatment', stages: ['leave_in'] },
    ]);
    expect(selectByCatalog(groups)).toEqual([
      { stage: 'condition', productId: slip.id, reason: 'profile' },
    ]);
  });

  it('rejects invented IDs, cross-stage picks, unsupported reasons and omitted stages', () => {
    const groups = buildCandidateGroups(mockHairProfile, [shampoo, conditioner, slip]);
    const picks = selectByCatalog(groups);
    expect(validateSelections(picks.slice().reverse(), groups)).toEqual(picks);
    expect(
      validateSelections([{ ...picks[0], productId: 'UNKNOWN' }, picks[1]], groups),
    ).toBeNull();
    expect(validateSelections([{ ...picks[0], productId: slip.id }, picks[1]], groups)).toBeNull();
    expect(validateSelections([{ ...picks[0], reason: 'FR25' }, picks[1]], groups)).toBeNull();
    expect(validateSelections([picks[0]], groups)).toBeNull();
  });
});

describe('style and label compatibility', () => {
  const straight = { ...mockHairProfile, curlPattern: '1A' as const };
  const labeledShampoo = {
    ...shampoo,
    name: 'Clean Shampoo for Curly Hair',
    ingredients: ['Water', 'Sodium Cocoyl Isethionate', 'Fragrance'],
  };
  const curlConditioner = { ...conditioner, name: 'Rinse-Out Conditioner for Curly Hair' };
  const heatProtectant: CatalogProduct = {
    ...conditioner,
    id: 'TEST-HEAT',
    subtype: 'heat_protectant',
    type: 'heat_protectant',
    stages: [],
  };

  it('prefers a general shampoo for straight hair and permits the reviewed rinse-off exception', () => {
    expect(
      selectByCatalog(buildCandidateGroups(straight, [labeledShampoo], 'air_dry'))[0]?.stage,
    ).toBe('cleanse');
    const generic = { ...shampoo, id: 'ZZ-GENERAL' };
    const products = [labeledShampoo, generic, curlConditioner];
    const picks = selectByCatalog(buildCandidateGroups(straight, products, 'wash_and_go'));
    expect(picks.map(({ productId }) => productId)).toEqual([generic.id]);
    expect(
      selectByCatalog(
        buildCandidateGroups(
          { ...straight, avoidAddedFragrance: true },
          [labeledShampoo],
          'air_dry',
        ),
      ),
    ).toEqual([]);
  });

  it('adds heat protection for a selected blowout without adding a curl styler', () => {
    const groups = buildCandidateGroups(
      mockHairProfile,
      [shampoo, conditioner, heatProtectant],
      'blow_dry',
    );
    expect(selectByCatalog(groups).map(({ stage }) => stage)).toEqual([
      'cleanse',
      'condition',
      'heat_protect',
    ]);
    expect(groups.some(({ stage }) => stage === 'define')).toBe(false);
  });

  it('blocks heat styling and leaves a deliberate empty plan for self-reported heat damage', () => {
    const heatDamage = {
      ...mockHairProfile,
      assessment: { answers: { concerns: ['heat_damage'] }, complete: true },
    };
    expect(
      buildCandidateGroups(heatDamage, [shampoo, conditioner, heatProtectant], 'natural_press'),
    ).toEqual([]);
  });
});


describe('preview audience and personal explanations', () => {
  it('does not recommend a coily-targeted leave-in to straight or curly users', () => {
    const coily: CatalogProduct = {
      ...conditioner,
      id: 'CC-1234567890abcdef',
      type: 'leave_in',
      subtype: 'leave_in_conditioner',
      stages: ['leave_in'],
      textureAudience: 'coily',
    };
    for (const curlPattern of ['1A', '3A'] as const) {
      expect(buildStageGroup({ ...mockHairProfile, curlPattern }, [coily], 'air_dry', 'leave_in').candidates).toHaveLength(0);
    }
    expect(buildStageGroup({ ...mockHairProfile, curlPattern: '4C' }, [coily], 'air_dry', 'leave_in').candidates).toHaveLength(1);
  });

  it('connects supported slip evidence to length retention without inventing efficacy', () => {
    const profile = { ...mockHairProfile, goalFocus: 'length_retention' as const };
    const groups = buildCandidateGroups(profile, [shampoo, slip]);
    const picks = describeSelections(selectByCatalog(groups), groups, profile);
    expect(picks.find(({ stage }) => stage === 'condition')?.explanation).toContain('keeping your length');
  });
});


describe('label-based ingredient preferences', () => {
  const profile = { ...mockHairProfile, assessment: { complete: true, answers: { allergies: ['dyes'], avoidanceMode: 'preference' } } };
  const clean = { ...shampoo, ingredientFlags: {} };
  const dyed = { ...shampoo, ingredientFlags: { colorant: ['Blue 1 (CI 42090)'] } };
  it('filters dyes without blocking an eligible shampoo', () => {
    expect(buildStageGroup(profile, [dyed, clean], 'air_dry', 'cleanse').candidates.map(x => x.product)).toEqual([clean]);
  });
  it('keeps broad known allergies and unknown formula evidence out of automated picks', () => {
    expect(buildStageGroup({ ...profile, assessment: { complete: true, answers: { allergies: ['dyes'], avoidanceMode: 'allergy' } } }, [clean], 'air_dry', 'cleanse').candidates).toHaveLength(0);
    expect(buildStageGroup(profile, [shampoo], 'air_dry', 'cleanse').candidates).toHaveLength(0);
  });
});


describe('current chemically altered texture', () => {
  it('uses straight treated lengths instead of the natural coily pattern', () => {
    const profile = { ...mockHairProfile, curlPattern: '4C' as const, assessment: {complete: true, answers: {patterns: ['4C'], treatments: ['relaxed'], treatedLength: 'most', currentTexture: '1'}} };
    const curly = {...conditioner, name: 'Curly Hair Conditioner'};
    expect(buildStageGroup(profile,[curly,conditioner],'air_dry','condition').candidates.map(x=>x.product.name)).toEqual([conditioner.name]);
  });
  it('uses curly treated lengths for a perm on naturally straight hair', () => {
    const profile = { ...mockHairProfile, curlPattern: '1A' as const, assessment: {complete: true, answers: {patterns: ['1A'], treatments: ['permed'], treatedLength: 'most', currentTexture: '3'}} };
    const curly = {...conditioner, name: 'Curly Hair Conditioner'};
    expect(buildStageGroup(profile,[curly],'air_dry','condition').candidates).toHaveLength(1);
  });
});
