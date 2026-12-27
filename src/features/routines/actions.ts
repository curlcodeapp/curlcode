'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getHairProfile } from '@/features/assessment/data';
import { listCatalogProducts } from '@/features/catalog/data';
import { styleFromRoutine, stylesForProfile, washCycleDays } from '@/features/onboarding/context';
import { isStyleId, styles } from '@/features/onboarding/questions';
import {
  buildStageGroup,
  isEligible,
  stageLabels,
  describeSelections,
  washStages,
  type WashStage,
} from '@/features/recommendations/personalized/plan';
import { uploadPrivateImage, removePrivateImage } from '@/lib/supabase/media';
import { readRoutine } from './data';
import { createClient } from '@/lib/supabase/server';

const isUuid = (input: unknown): input is string =>
  typeof input === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(input);

export async function saveCatalogRoutine(
  _previous: { error?: string },
  form: FormData,
): Promise<{ error?: string }> {
  let picks: unknown;
  const submitted = form.get('picks');
  if (typeof submitted === 'string' && submitted.length <= 8000) {
    try {
      picks = JSON.parse(submitted);
    } catch {
      return { error: 'Build your routine again before saving.' };
    }
  }
  const profile = await getHairProfile();
  const style = form.get('style') ?? (profile ? stylesForProfile(profile)[0] : null);
  const requestId = form.get('requestId');
  const nickname = form.get('name');
  if (
    !profile ||
    profile.assessment?.complete === false ||
    !isStyleId(style) ||
    !isUuid(requestId) ||
    (nickname !== null && (typeof nickname !== 'string' || nickname.length > 70)) ||
    !Array.isArray(picks) ||
    picks.length < 2 ||
    picks.length > washStages.length
  ) {
    return { error: 'Review your routine before saving.' };
  }

  const requested = picks.flatMap((item) => {
    const stage = washStages.find((value) => value === item?.stage);
    return stage && typeof item?.productId === 'string' && item.productId.length <= 80
      ? [{ stage, productId: item.productId }]
      : [];
  });
  if (requested.length !== picks.length) return { error: 'Choose a product for each step.' };
  const ids = requested.flatMap((item) =>
    item.productId.startsWith('owned:') ? [] : [item.productId],
  );
  const products = await listCatalogProducts(undefined, ids);
  const selections = requested.map(({ stage, productId }) => {
    // Validate the actual selection, not its position in a truncated ranking.
    const selected=products.find(product=>product.id===productId);
    const group = buildStageGroup(profile, selected?[selected]:[], style, stage);
    const candidate = group.candidates.find(({ product }) => product.id === productId);
    if(selected&&!isEligible(profile,selected,stage))return {stage,product_id:productId,note:null};
    const note = productId.startsWith('owned:')
      ? 'You added this step from your own collection.'
      : candidate
        ? describeSelections([{ stage, productId, reason: candidate.reasons[0] }], [group], profile)[0]
            ?.explanation
        : null;
    // The existing database accepts at most 400 characters for recommendation_note.
    const bounded=note&&note.length>400?note.slice(0,397).replace(/\s+\S*$/,'')+'…':note;
    return { stage, product_id: productId, note:bounded };
  });
  const invalid=selections.find(({note})=>!note);
  if(invalid)return {error:'The product selected for '+stageLabels[invalid.stage]+' is no longer eligible. Rebuild that step and try again.'};

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc('save_composed_routine', {
    p_steps: selections,
    p_style: style,
    p_name: typeof nickname === 'string' && nickname.trim() ? nickname.trim() : styles[style].label,
    p_cycle: washCycleDays(profile),
    p_activate: form.get('replace') === 'yes',
    p_request_id: requestId,
  });
  if (error || !isUuid(id))
    return {
      error:
        error?.code === '22023'
          ? error.message+' Your choices are still here.'
          : 'That didn’t save. Your picks are still here, so you can try again.',
    };
  for (const path of ['/routines', '/today', '/recommendations', '/products']) revalidatePath(path);
  redirect('/routines?saved=1&selected=' + id);
}

export async function loadRoutinePicks(style: string, stage: WashStage) {
  if (!isStyleId(style) || !washStages.includes(stage)) return [];
  const [profile, products] = await Promise.all([
    getHairProfile(),
    listCatalogProducts(stage === 'heat_protect' ? undefined : stage),
  ]);
  if (!profile) return [];
  const group = buildStageGroup(profile, products, style, stage);
  return describeSelections(
    group.candidates.slice(0,3).map(({ product, reasons }) => ({
      stage,
      productId: product.id,
      reason: reasons[0],
    })),
    [group],
    profile,
  );
}

export async function editRoutineAssignment(
  id: string,
  stepId: string | null,
  _: { error?: string; saved?: boolean },
  form: FormData,
) {
  const stage = washStages.find((value) => value === form.get('stage'));
  const selected = form.get('product');
  if (!isUuid(id) || (stepId !== null && !isUuid(stepId)) || !stage || typeof selected !== 'string')
    return { error: 'Choose a step and a product.' };
  const [routine, profile] = await Promise.all([readRoutine(id), getHairProfile()]);
  if (!routine || !profile) return { error: 'That routine could not be opened.' };
  const style = styleFromRoutine(routine.targetStyleId) ?? stylesForProfile(profile)[0];
  const productId = selected === 'remove' ? null : selected;
  let note = 'You chose this step from your own products.';
  if (productId && !productId.startsWith('owned:')) {
    const product = (await listCatalogProducts(undefined, [productId]))[0];
    const group = buildStageGroup(profile, product ? [product] : [], style, stage);
    const candidate = group.candidates[0];
    if (!candidate) return { error: 'That pick doesn’t fit this step anymore. Try another.' };
    note = describeSelections([{ stage, productId, reason: candidate.reasons[0] }], [group], profile)[0]
      .explanation;
  }
  const supabase = await createClient();
  if(note.length>400)note=note.slice(0,397).replace(/\s+\S*$/,'')+'…';
  const { error } = await supabase.rpc('edit_routine_assignment', {
    p_routine: id,
    p_step: stepId,
    p_stage: stage,
    p_product: productId,
    p_note: note,
  });
  if (error)
    return {
      error: error.code === '22023' ? error.message : 'That change didn’t save. Try again.',
    };
  for (const path of ['/routines', '/today', '/products']) revalidatePath(path);
  return { saved: true };
}

export async function reviewRoutine(id: string) {
  if (!isUuid(id)) return;
  const supabase = await createClient();
  const { error } = await supabase.rpc('mark_routine_reviewed', { p_routine: id });
  revalidatePath('/today');
  redirect('/routines?selected=' + id + (error ? '&error=review' : '&reviewed=1'));
}

export async function selectActiveRoutine(id: string) {
  if (!isUuid(id)) return;
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_active_style_routine', { p_routine: id });
  if (error) redirect('/routines?error=active');
  revalidatePath('/today');
  redirect('/routines?selected=' + id);
}

export async function saveRoutineDetails(id: string, form: FormData) {
  if (!isUuid(id)) return;
  const name = form.get('name');
  const style = form.get('style');
  const cycle = Number(form.get('cycle'));
  const rawRating = form.get('rating');
  const rating = rawRating === '' ? null : Number(rawRating);
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.trim().length > 70 ||
    !Number.isInteger(cycle) ||
    cycle < 1 ||
    cycle > 90 ||
    (style !== null && style !== '' && !isStyleId(style)) ||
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
    .select('cover_path,target_style_id')
    .eq('id', id)
    .maybeSingle();
  if (!previous) return;
  const payload = form.get('cover');
  const cover =
    payload instanceof File && payload.size ? await uploadPrivateImage(user.id, payload) : null;
  if (cover?.error) redirect('/routines?error=photo');
  const { error } = await supabase
    .from('routines')
    .update({
      name: name.trim(),
      rating,
      wash_cycle_days: cycle,
      ...(style && isStyleId(style) && previous.target_style_id !== 'style_' + style
        ? { target_style_id: 'style_' + style, profile_reviewed_at: '1970-01-01T00:00:00Z' }
        : {}),
      ...(cover?.path ? { cover_path: cover.path } : {}),
    })
    .eq('id', id);
  if (error) {
    await removePrivateImage(cover?.path);
    redirect('/routines?error=details');
  }
  if (cover?.path) await removePrivateImage(previous.cover_path);
  revalidatePath('/today');
  redirect('/routines?selected=' + id + '&edited=1');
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
  redirect('/routines?selected=' + routineId + '&photo=1');
}

export async function setProgressPhotoSharing(routineId: string, photoId: string, shared: boolean) {
  if (!isUuid(routineId) || !isUuid(photoId) || typeof shared !== 'boolean') return;
  const supabase = await createClient();
  if (shared) {
    const { data: membership } = await supabase
      .from('grove_members')
      .select('is_visible')
      .maybeSingle();
    if (!membership?.is_visible) redirect('/routines?selected=' + routineId + '&error=grove');
  }
  const { data, error } = await supabase
    .from('routine_progress_photos')
    .update({ is_shared: shared })
    .eq('id', photoId)
    .eq('routine_id', routineId)
    .select('id')
    .maybeSingle();
  if (error || !data) redirect('/routines?selected=' + routineId + '&error=share');
  revalidatePath('/grove');
  redirect('/routines?selected=' + routineId + (shared ? '&sharing=on' : '&sharing=off'));
}
