'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { uploadPrivateImage, removePrivateImage } from '@/lib/supabase/media';

export async function saveAvatar(form: FormData) {
  const supabase = await createClient();
  const { data: previous, error: readError } = await supabase
    .from('hair_profiles')
    .select('id,user_id,avatar_path')
    .maybeSingle();
  if (readError || !previous) return { error: 'Start your hair profile before adding a photo.' };
  const image = await uploadPrivateImage(previous.user_id, form.get('avatar'), supabase);
  if (!image.path) return { error: image.error };
  const update = supabase
    .from('hair_profiles')
    .update({ avatar_path: image.path })
    .eq('id', previous.id);
  const { data, error } = await (
    previous.avatar_path
      ? update.eq('avatar_path', previous.avatar_path)
      : update.is('avatar_path', null)
  )
    .select('id')
    .maybeSingle();
  if (error || !data) {
    after(() => removePrivateImage(image.path, supabase));
    return { error: 'The photo couldn’t be saved. Try again.' };
  }
  after(() => removePrivateImage(previous.avatar_path, supabase));
  revalidatePath('/today');
  revalidatePath('/profile');
  return { error: null };
}
