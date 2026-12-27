import { Suspense } from 'react';
import { RestorePagePosition } from '@/components/RestorePagePosition';
import { BottomNav } from '@/components/BottomNav';
import { createClient } from '@/lib/supabase/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase=await createClient();
  const {data}=await supabase.rpc('read_grove_activity');
  const unread=((data??[]) as {read_at:string|null}[]).filter(a=>!a.read_at).length;
  return (
    <div className="alerith-shell flex min-h-dvh flex-1 flex-col">
      <Suspense fallback={null}><RestorePagePosition/></Suspense>
      <main className="alerith-main alerith-legacy flex-1">{children}</main>
      <BottomNav unread={unread} />
    </div>
  );
}
