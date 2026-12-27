'use server';

import { getHairProfile } from '@/features/assessment/data';
import { listCatalogProducts } from '@/features/catalog/data';
import { stylesForProfile } from '@/features/onboarding/context';
import { isStyleId, styles, type StyleId } from '@/features/onboarding/questions';
import {
  buildCandidateGroups,
  describeSelections,
  describeRoutine,
  planningWarnings,
  routineTargets,
  routineCare,
  selectByCatalog,
  stageLabels,
} from './plan';
import type { PreviewPick, WashStage } from './plan';
import { rankWithOpenAI } from './ranker';

export interface RoutinePreview {
  picks?: PreviewPick[];
  summary?: string;
  coverage?: { target: string[]; missing: string[] };
  careNotes?: {fr:string;note:string}[];
  manual?: boolean;
  alternatives?: Partial<Record<WashStage, PreviewPick[]>>;
  unavailableStages?: WashStage[];
  plannedStages?: WashStage[];
  canActivate?: boolean;
  rankedBy?: 'ai' | 'catalog';
  error?: string;
  style?: StyleId;
  requestId?: string;
}

export async function buildCatalogRoutine(
  _: RoutinePreview,
  formData?: FormData,
): Promise<RoutinePreview> {
  const profile = await getHairProfile();
  if (!profile || profile.assessment?.complete === false)
    return { error: 'Complete your hair profile before building a routine.' };

  const style = formData?.get('style') ?? stylesForProfile(profile)[0];
  if (!isStyleId(style)) return { error: 'Choose a hairstyle.' };
  if(formData?.get('mode')==='manual')return {style,manual:true,picks:[],plannedStages:[],requestId:crypto.randomUUID()};
  const warnings = planningWarnings(profile, style);
  if (warnings.length) return { error: warnings.join(' ') };
  const products = await listCatalogProducts();
  const groups = buildCandidateGroups(profile, products, style);
  const ai = await rankWithOpenAI(profile, groups);
  const targets = routineTargets(profile,style);
  const catalog = selectByCatalog(groups,targets);
  const coverage = (picks: typeof catalog) => new Set(picks.flatMap(p=>products.find(x=>x.id===p.productId)?.frCoverage.map(f=>f.frId)??[]));
  const catalogCoverage=coverage(catalog);
  const aiCoverage=ai?coverage(ai):new Set<string>();
  const useAI=Boolean(ai)&&targets.every(fr=>!catalogCoverage.has(fr)||aiCoverage.has(fr))&&ai?.every(p=>{const group=groups.find(g=>g.stage===p.stage);const selected=group?.candidates.find(c=>c.product.id===p.productId);const fallback=group?.candidates.find(c=>c.product.id===catalog.find(x=>x.stage===p.stage)?.productId);return (selected?.formulationFit??0)<=(fallback?.formulationFit??0);});
  const selections = useAI && ai ? ai : catalog;
  const covered=coverage(selections);
  const selectedStages = new Set(selections.map(({ stage }) => stage));
  const unavailableStages = groups
    .filter(({ stage }) => !selectedStages.has(stage))
    .map(({ stage }) => stage);
  const alternatives = Object.fromEntries(
    groups.map(({ stage, candidates }) => [
      stage,
      describeSelections(
        [...candidates.filter(c=>c.product.id===selections.find(s=>s.stage===stage)?.productId),...candidates.filter(c=>c.product.id!==selections.find(s=>s.stage===stage)?.productId).filter(c=>{const remaining=coverage(selections.filter(s=>s.stage!==stage));c.product.frCoverage.forEach(f=>remaining.add(f.frId));return targets.every(fr=>!covered.has(fr)||remaining.has(fr));})].slice(0,3).map(({ product, reasons }) => ({
          stage,
          productId: product.id,
          reason: reasons[0],
        })),
        groups,
        profile,
      ),
    ]),
  );
  const missingRequired = unavailableStages.find(
    (stage) =>
      stage === 'cleanse' ||
      stage === 'condition' ||
      stage === 'deep_condition' ||
      stage === 'heat_protect',
  );
  return {
    style,
    summary: describeRoutine(profile, style),
    coverage:{target:targets,missing:targets.filter(fr=>!covered.has(fr))},
    careNotes:targets.flatMap(fr=>routineCare[fr]?[{fr,note:routineCare[fr]}]:[]),
    picks: describeSelections(selections, groups, profile),
    alternatives,
    plannedStages: groups.map(({ stage }) => stage),
    unavailableStages,
    canActivate:
      !missingRequired &&
      selections.length > 1 &&
      (styles[style].finish !== 'heat' || selectedStages.has('heat_protect')),
    rankedBy: useAI ? 'ai' : 'catalog',
    requestId: crypto.randomUUID(),
    ...(missingRequired
      ? {
          error: `No eligible catalog product for ${stageLabels[missingRequired].toLowerCase()}. Try a product you already use.`,
        }
      : {}),
  };
}
