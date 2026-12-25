import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { signOut } from '@/features/auth/actions';
import { setGroveVisibility } from '@/features/grove/actions';

export default async function SettingsPage() {
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 const membership=user?await supabase.from('grove_members').select('username,is_visible').eq('user_id',user.id).maybeSingle():null;
 return <div className="grid gap-4"><Link className="alerith-secondary justify-self-start" href="/today">← You</Link><h1 className="alerith-title">Settings</h1>
 <section className="alerith-panel grid gap-3"><h2 className="font-semibold">Account</h2><p className="alerith-muted text-sm">{user?.email}</p><Link className="alerith-secondary" href="/profile">Personal details and hair profile</Link><Link className="alerith-secondary" href="/reset-password">Change password</Link></section>
 <section id="grove" className="alerith-panel alerith-water grid gap-3"><h2 className="font-semibold">The Grove · privacy</h2><p className="alerith-muted text-sm">Your personal haircare profile stays separate. Only your selected hair characteristics, username and shared progress photos are available to opted-in members.</p>{membership?.data?.is_visible ? <><Link className="alerith-secondary" href={`/grove/${encodeURIComponent(membership.data.username)}`}>@{membership.data.username}</Link><details><summary className="cursor-pointer">Community membership</summary><p className="alerith-muted text-sm mt-2">Leaving hides your Grove profile. Your hair profile and saved routines stay yours.</p><form action={setGroveVisibility}><button className="alerith-secondary mt-2" type="submit">Leave The Grove</button></form></details></> : <Link className="alerith-secondary" href="/grove">Explore The Grove</Link>}</section>
 <section className="alerith-panel grid gap-3"><h2 className="font-semibold">Session</h2><form action={signOut}><button className="alerith-secondary w-full" type="submit">Log out</button></form></section>
 </div>;
}
