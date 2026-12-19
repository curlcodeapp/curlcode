'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';
import {
  curlPatterns,
  goalFocuses,
  hairLevels,
  scalpTypes,
  thicknesses,
} from '@/features/assessment/fields';

export interface SaveProfileState {
  error: string | null;
}

function selection<T extends string>(
  form: FormData,
  key: string,
  values: readonly T[],
): T | undefined {
  const submitted = form.get(key);
  return values.find((choice) => choice === submitted);
}

export async function saveHairProfile(
  _prevState: SaveProfileState,
  formData: FormData,
): Promise<SaveProfileState> {
  const curlPattern = selection(formData, 'curlPattern', curlPatterns);
  const density = selection(formData, 'density', hairLevels);
  const porosity = selection(formData, 'porosity', hairLevels);
  const thickness = selection(formData, 'thickness', thicknesses);
  const scalpType = selection(formData, 'scalpType', scalpTypes);
  const focus = selection(formData, 'goalFocus', goalFocuses);
  const goal = formData.get('goal');
  const fragrance = formData.get('avoidAddedFragrance');

  if (
    !curlPattern ||
    !density ||
    !porosity ||
    !thickness ||
    !scalpType ||
    !focus ||
    typeof goal !== 'string' ||
    goal.length > 240 ||
    (fragrance !== null && fragrance !== 'on')
  ) {
    return { error: 'Choose a value for each selector and keep goal notes to 240 characters.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'You must be logged in.' };
  }

  const { error } = await supabase.from('hair_profiles').upsert(
    {
      user_id: user.id,
      curl_pattern: curlPattern,
      density,
      porosity,
      thickness,
      scalp_type: scalpType,
      goal: goal.trim(),
      goal_focus: focus,
      avoid_added_fragrance: fragrance === 'on',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/today');
  revalidatePath('/profile');
  revalidatePath('/recommendations');
  return { error: null };
}
