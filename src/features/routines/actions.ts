'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getHairProfile } from '@/features/assessment/data';
import { listCatalogProducts } from '@/features/catalog/data';
import { stylesForProfile, washCycleDays } from '@/features/onboarding/context';
import { isStyleId, styles } from '@/features/onboarding/questions';
import {
  buildCandidateGroups,
  describeSelections,
  validateSelections,
} from '@/features/recommendations/personalized/plan';
import { uploadPrivateImage, removePrivateImage } from '@/lib/supabase/media';
import { createClient } from '@/lib/supabase/server';

const isUuid = (input: unknown): input is string =>
  typeof input === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(input);

export async function saveCatalogRoutine(
  _previous: { error?: string },
  form: FormData,
): Promise<{ error?: string }> {
  let picks: unknown;
  const submitted = form.get('picks');
  if (typeof submitted === 'string' && submitted.length <= 2048) {
    try {
      picks = JSON.parse(submitted);
    } catch {
      return { error: 'Build your routine again before saving.' };
    }
  }
  const [profile, products] = await Promise.all([getHairProfile(), listCatalogProducts()]);
  const style = form.get('style') ?? (profile ? stylesForProfile(profile)[0] : null);
  const requestId = form.get('requestId');
  const nickname = form.get('name');
  if (
    !profile ||
    profile.assessment?.complete === false ||
    !isStyleId(style) ||
    !isUuid(requestId) ||
    (nickname !== null && (typeof nickname !== 'string' || nickname.length > 70))
  ) {
    return { error: 'Build your routine again before saving.' };
  }
  const groups = buildCandidateGroups(profile, products, style);
  const selections = validateSelections(picks, groups);
  if (
    !selections?.some(({ stage }) => stage === 'cleanse') ||
    !selections.some(({ stage }) => stage === 'condition' || stage === 'deep_condition') ||
    (styles[style].finish === 'heat' && !selections.some(({ stage }) => stage === 'heat_protect'))
  ) {
    return { error: 'Build your routine again to refresh the profile and available products.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('save_style_routine', {
    p_steps: describeSelections(selections, groups).map(({ stage, productId, explanation }) => ({
      stage,
      product_id: productId,
      note: explanation,
    })),
    p_style: style,
    p_name: typeof nickname === 'string' && nickname.trim() ? nickname.trim() : styles[style].label,
    p_cycle: washCycleDays(profile),
    p_activate: form.get('replace') === 'yes',
    p_request_id: requestId,
  });
  if (error) return { error: 'The routine could not be saved. Rebuild it and try again.' };
  for (const path of ['/routines', '/today', '/recommendations', '/products']) revalidatePath(path);
  redirect('/routines?saved=1');
}

export async function selectActiveRoutine(id: string) {
  if (!isUuid(id)) return;
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_active_style_routine', { p_routine: id });
  if (error) redirect('/routines?error=active');
  revalidatePath('/today');
  redirect('/routines');
}

export async function saveRoutineDetails(id: string, form: FormData) {
  if (!isUuid(id)) return;
  const name = form.get('name');
  const rawRating = form.get('rating');
  const rating = rawRating === '' ? null : Number(rawRating);
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.trim().length > 70 ||
    (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5))
  )
    redirect('/routines?error=details');
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const { data: previous } = await supabase
    .from('routines')
    .select('cover_path')
    .eq('id', id)
    .maybeSingle();
  if (!previous) return;
  const payload = form.get('cover');
  const cover =
    payload instanceof File && payload.size ? await uploadPrivateImage(user.id, payload) : null;
  if (cover?.error) redirect('/routines?error=photo');
  const { error } = await supabase
    .from('routines')
    .update({ name: name.trim(), rating, ...(cover?.path ? { cover_path: cover.path } : {}) })
    .eq('id', id);
  if (error) {
    await removePrivateImage(cover?.path);
    redirect('/routines?error=details');
  }
  if (cover?.path) await removePrivateImage(previous.cover_path);
  revalidatePath('/today');
  redirect('/routines');
}

export async function addProgressPhoto(form: FormData) {
  const routineId = form.get('routine');
  if (!isUuid(routineId)) redirect('/routines?error=photo');
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const { data: routine } = await supabase
    .from('routines')
    .select('id')
    .eq('id', routineId)
    .maybeSingle();
  if (!routine) return;
  const media = await uploadPrivateImage(user.id, form.get('photo'));
  if (!media.path) redirect('/routines?error=photo');
  const { error } = await supabase
    .from('routine_progress_photos')
    .insert({ user_id: user.id, routine_id: routineId, path: media.path });
  if (error) {
    await removePrivateImage(media.path);
    redirect('/routines?error=photo');
  }
  revalidatePath('/today');
  redirect('/routines');
}
