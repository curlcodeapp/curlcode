'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

const isUuid = (id: string) => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);

export async function setGroveVisibility(form: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const name = form.get('name');
  const visible = form.get('visible') === 'yes';
  if (visible && (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 32))
    redirect('/grove?error=name');
  const { error } = visible
    ? await supabase
        .from('grove_members')
        .upsert({ user_id: user.id, display_name: (name as string).trim() })
    : await supabase.from('grove_members').delete().eq('user_id', user.id);
  if (error) redirect('/grove?error=visibility');
  revalidatePath('/grove');
  redirect('/grove');
}

export async function actOnMember(action: 'block' | 'report', memberId: string) {
  if (!isUuid(memberId) || (action !== 'block' && action !== 'report')) return;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || memberId === user.id) return;
  const { error } = await supabase
    .from(action === 'block' ? 'grove_blocks' : 'grove_reports')
    .insert({ user_id: user.id, member_id: memberId });
  if (error && error.code !== '23505') redirect('/grove?error=action');
  revalidatePath('/grove');
  redirect(action === 'block' ? '/grove' : '/grove?reported=1');
}
