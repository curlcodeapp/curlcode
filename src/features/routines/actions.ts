'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getHairProfile } from '@/features/assessment/data';
import { listCatalogProducts } from '@/features/catalog/data';
import {
  buildCandidateGroups,
  describeSelections,
  validateSelections,
} from '@/features/recommendations/personalized/plan';
import { createClient } from '@/lib/supabase/server';

export async function saveCatalogRoutine(
  _previousState: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  let picks: unknown;
  const submitted = formData.get('picks');
  if (typeof submitted === 'string' && submitted.length <= 2048) {
    try {
      picks = JSON.parse(submitted);
    } catch {
      return { error: 'Build your routine again before saving.' };
    }
  }

  const [profile, products] = await Promise.all([getHairProfile(), listCatalogProducts()]);
  const groups = profile ? buildCandidateGroups(profile, products) : [];
  const selections = validateSelections(picks, groups);
  if (
    !selections?.some(({ stage }) => stage === 'cleanse') ||
    !selections.some(({ stage }) => stage === 'condition' || stage === 'deep_condition')
  ) {
    return { error: 'Build your routine again to refresh the profile and available products.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('activate_catalog_routine', {
    p_steps: describeSelections(selections, groups).map(({ stage, productId, explanation }) => ({
      stage,
      product_id: productId,
      note: explanation,
    })),
    p_replace: formData.get('replace') === 'yes',
  });
  if (error?.code === 'CC001') {
    return {
      error: 'An active routine already exists. Rebuild this page to review and replace it.',
    };
  }
  if (error) {
    return { error: 'The routine could not be activated. Rebuild it and try again.' };
  }

  for (const path of ['/routines', '/today', '/recommendations']) revalidatePath(path);
  redirect('/routines');
}
