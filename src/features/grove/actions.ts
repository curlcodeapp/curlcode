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
  const username = form.get('username');
  const visible = form.get('visible') === 'yes';
  if (visible && (typeof username !== 'string' || username.length > 32))
    redirect('/grove?error=username');
  const { error } = await supabase.rpc('set_grove_membership', {
    p_visible: visible,
    p_username: typeof username === 'string' ? username : null,
  });
  if (error?.code === '23505') redirect('/grove?error=taken');
  if (error?.code === '22023') redirect('/grove?error=username');
  if (error) redirect('/grove?error=visibility');
  if (visible) await Promise.all([supabase.rpc('refresh_grove_activity'),supabase.rpc('refresh_grove_introductions')]);
  revalidatePath('/grove');
  revalidatePath('/today');
  revalidatePath('/settings');
  redirect(visible ? '/grove?joined=1' : '/grove');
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
