import { ProfilePhoto } from '@/components/ProfilePhoto';
import { signedPhoto } from '@/lib/supabase/media';
import Link from 'next/link';
import { getHairProfile } from '@/features/assessment/data';
import { getRoutineRecommendations } from '@/features/recommendations/data';
import { Currents, GrowthRings } from '@/components/BrandArt';
import { completion } from '@/features/onboarding/questions';

export default async function TodayPage() {
  const [profile, routineData] = await Promise.all([getHairProfile(), getRoutineRecommendations()]);
  const name = profile?.assessment?.answers.name;
  const percent = profile?.assessment ? completion(profile.assessment.answers) : profile ? 35 : 0;
  const routine = routineData?.routine;
  const photo = await signedPhoto(profile?.avatarPath);
  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="alerith-label">Rooted in you.</p>
          <h1 className="alerith-title mt-2">
            {typeof name === 'string' && name ? `Hello, ${name}.` : 'You'}
          </h1>
        </div>
        <Link className="alerith-secondary shrink-0 gap-2" href="/profile">
          {photo && <ProfilePhoto src={photo} alt="" />} Profile
        </Link>
      </header>
      <section className="alerith-panel">
        <div className="mb-3 flex justify-between gap-3">
          <h2 className="font-semibold">Your hair profile</h2>
          <span className="text-[var(--citron)]">{percent}%</span>
        </div>
        <progress
          className="alerith-progress"
          value={percent}
          max={100}
          aria-label="Profile completion"
        />
        <Link href="/onboarding" className="alerith-inline mt-3 inline-block text-sm">
          {percent === 100
            ? 'Edit your answers'
            : profile?.assessment || percent
              ? 'Continue your profile'
              : 'Start your hair profile'}
        </Link>
      </section>
      {profile && (
        <section className="alerith-panel alerith-water flex flex-col gap-4">
          <GrowthRings profile={profile} />
          <h2 className="alerith-title">
            Your hair. <em>Your nature.</em>
          </h2>
          <p className="alerith-muted">
            See how your texture, care priorities and styling habits shape your routine.
          </p>
          <Link href="/you/insights" className="alerith-primary">
            Discover your insights
          </Link>
        </section>
      )}
      <section className="alerith-panel">
        <h2 className="font-semibold">Your current routine</h2>
        {routine && (
          <p className="mt-2">
            {routine.name}{' '}
            <span className="alerith-muted text-sm">· {routine.steps.length} steps</span>
          </p>
        )}
        <Link
          className="alerith-inline mt-3 inline-block"
          href={routine ? '/routines' : '/recommendations'}
        >
          {routine ? 'View Routine' : 'Build my routine'}
        </Link>
      </section>
      <Link href="/grove" className="alerith-panel alerith-olive block">
        <Currents kind="canopy" />
        <h2 className="alerith-title">
          Find your <em>hair twin.</em>
        </h2>
        <p className="alerith-muted mt-2">Different roots. Kindred strands.</p>
      </Link>
    </div>
  );
}
