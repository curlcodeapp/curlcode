'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getHairProfile } from '@/features/assessment/data';
import { listCatalogProducts, type CatalogProduct } from '@/features/catalog/data';
import {
  isEligible,
  stageLabels,
  washStages,
  type WashStage,
} from '@/features/recommendations/personalized/plan';
import { createClient } from '@/lib/supabase/server';
import { uploadPrivateImage, removePrivateImage } from '@/lib/supabase/media';

function analyze(
  profile: Awaited<ReturnType<typeof getHairProfile>>,
  product: CatalogProduct | undefined,
  stage: WashStage,
) {
  if (!product)
    return 'Saved to your collection. There is no reviewed ingredient list for this product yet.';
  if (!profile || profile.assessment?.complete === false)
    return 'Finish your hair profile for a personalized fit check.';
  if (!isEligible(profile, product, stage))
    return `The reviewed catalog doesn’t support this product as a ${stageLabels[stage].toLowerCase()} pick for your current profile. You can keep it in your collection.`;
  return `Fits the ${stageLabels[stage].toLowerCase()} role based on the reviewed formula and your current profile. Compare it with the other steps in your routine.`;
}

export async function addOwnedProduct(form: FormData) {
  const selected = form.get('catalog');
  const stage = washStages.find((value) => value === form.get('useFor'));
  const name = form.get('name');
  const brand = form.get('brand');
  if (
    !stage ||
    typeof selected !== 'string' ||
    typeof name !== 'string' ||
    typeof brand !== 'string'
  )
    redirect('/products?error=add');
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const [profile, catalog] = await Promise.all([getHairProfile(), listCatalogProducts()]);
  const submittedName = name.trim();
  const submittedBrand = brand.trim();
  const product = selected
    ? catalog.find((item) => item.id === selected)
    : catalog.find(
        (item) =>
          item.name.toLowerCase() === submittedName.toLowerCase() &&
          item.brand.toLowerCase() === submittedBrand.toLowerCase(),
      );
  if (
    (selected && !product) ||
    (!product && !submittedName) ||
    submittedName.length > 120 ||
    submittedBrand.length > 100
  )
    redirect('/products?error=add');
  if (product) {
    const { data } = await supabase
      .from('user_products')
      .select('id')
      .eq('catalog_product_id', product.id)
      .maybeSingle();
    if (data) redirect('/products?duplicate=1');
  }
  const image = form.get('photo');
  const photo =
    image instanceof File && image.size ? await uploadPrivateImage(user.id, image) : null;
  if (photo?.error) redirect('/products?error=photo');
  const { error } = await supabase.from('user_products').insert({
    user_id: user.id,
    catalog_product_id: product?.id ?? null,
    name: product?.name ?? submittedName,
    brand: product?.brand ?? submittedBrand,
    use_for: stage,
    analysis: analyze(profile, product, stage),
    profile_version: profile?.updatedAt ?? '',
    formula_version: product?.formulaVersion ?? '',
    photo_path: photo?.path ?? null,
  });
  if (error) {
    await removePrivateImage(photo?.path);
    redirect(error.code === '23505' ? '/products?duplicate=1' : '/products?error=add');
  }
  revalidatePath('/products');
  redirect('/products?added=1');
}

export async function rateOwnedProduct(id: string, form: FormData) {
  const raw = form.get('rating');
  const rating = raw === '' ? null : Number(raw);
  const notes = form.get('notes');
  if (
    (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) ||
    typeof notes !== 'string' ||
    notes.length > 600
  )
    redirect('/products?error=rating');
  const supabase = await createClient();
  const { error } = await supabase
    .from('user_products')
    .update({ rating, notes: notes.trim() })
    .eq('id', id);
  if (error) redirect('/products?error=rating');
  revalidatePath('/today');
  redirect('/products');
}

export async function swapOwnedProduct(step: string, form: FormData) {
  const id = form.get('product');
  if (typeof id !== 'string' || !id) return;
  const supabase = await createClient();
  const { error } = await supabase.rpc('swap_owned_routine_product', { p_step: step, p_owned: id });
  if (error) redirect('/routines?error=swap');
  revalidatePath('/products');
  redirect('/routines');
}
