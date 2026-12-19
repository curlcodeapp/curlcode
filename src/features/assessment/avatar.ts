'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { uploadPrivateImage, removePrivateImage } from '@/lib/supabase/media';

export async function saveAvatar(form: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const { data: previous } = await supabase
    .from('hair_profiles')
    .select('avatar_path')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!previous) redirect('/onboarding');
  const image = await uploadPrivateImage(user.id, form.get('avatar'));
  if (!image.path) redirect('/profile?photo=error');
  const { error } = await supabase
    .from('hair_profiles')
    .update({ avatar_path: image.path })
    .eq('user_id', user.id);
  if (error) {
    await removePrivateImage(image.path);
    redirect('/profile?photo=error');
  }
  await removePrivateImage(previous.avatar_path);
  revalidatePath('/today');
  redirect('/profile');
}
