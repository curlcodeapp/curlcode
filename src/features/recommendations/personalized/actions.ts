'use server';

import { getHairProfile } from '@/features/assessment/data';
import { listCatalogProducts } from '@/features/catalog/data';
import { buildCandidateGroups, describeSelections, selectByCatalog } from './plan';
import type { PreviewPick, WashStage } from './plan';
import { rankWithOpenAI } from './ranker';

export interface RoutinePreview {
  picks?: PreviewPick[];
  unavailableStages?: WashStage[];
  canActivate?: boolean;
  rankedBy?: 'ai' | 'catalog';
  error?: string;
}

export async function buildCatalogRoutine(): Promise<RoutinePreview> {
  const profile = await getHairProfile();
  if (!profile) return { error: 'Save your hair profile before building a routine.' };

  const products = await listCatalogProducts();
  const groups = buildCandidateGroups(profile, products);
  const ai = await rankWithOpenAI(profile, groups);
  const selections = ai ?? selectByCatalog(groups);
  const unavailableStages = groups
    .filter(({ candidates }) => !candidates.length)
    .map(({ stage }) => stage);
  return {
    picks: describeSelections(selections, groups),
    unavailableStages,
    canActivate: !unavailableStages.some(
      (stage) => stage === 'cleanse' || stage === 'condition' || stage === 'deep_condition',
    ),
    rankedBy: ai ? 'ai' : 'catalog',
  };
}
