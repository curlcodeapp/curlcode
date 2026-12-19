import { BottomNav } from '@/components/BottomNav';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="alerith-shell flex min-h-dvh flex-1 flex-col">
      <main className="alerith-main alerith-legacy flex-1">{children}</main>
      <BottomNav />
    </div>
  );
}
