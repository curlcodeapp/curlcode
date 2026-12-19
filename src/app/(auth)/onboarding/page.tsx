import { getHairProfile } from '@/features/assessment/data';
import { Assessment } from '@/features/onboarding/Assessment';

export default async function OnboardingPage() {
  const profile = await getHairProfile();
  return (
    <main className="alerith-shell alerith-main">
      <Assessment initial={profile} />
    </main>
  );
}
