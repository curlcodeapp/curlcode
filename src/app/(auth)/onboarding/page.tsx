import { redirect } from 'next/navigation';
import { getHairProfile } from '@/features/assessment/data';
import { Assessment } from '@/features/onboarding/Assessment';
import { questions } from '@/features/onboarding/questions';

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; from?: string }>;
}) {
  const [profile, params] = await Promise.all([getHairProfile(), searchParams]);
  if (params.edit && (!profile?.assessment || !questions.some((q) => q.key === params.edit))) {
    redirect('/profile#hair-answers');
  }
  if (!params.edit && profile?.assessment?.complete) redirect('/profile#hair-answers');
  return (
    <main className="alerith-shell alerith-onboarding">
      <Assessment
        key={params.edit ?? 'guided'}
        initial={profile}
        edit={params.edit}
        fromProfile={params.from === 'profile'}
      />
    </main>
  );
}
