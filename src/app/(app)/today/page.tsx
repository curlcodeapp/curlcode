import { ProfilePhoto } from '@/components/ProfilePhoto';
import { signedPhoto } from '@/lib/supabase/media';
import Link from 'next/link';
import { getHairProfile } from '@/features/assessment/data';
import { createClient } from '@/lib/supabase/server';
import { getRoutineRecommendations } from '@/features/recommendations/data';
import { Currents, GrowthRings } from '@/components/BrandArt';
import { completion } from '@/features/onboarding/questions';
import { needsRoutineReview } from '@/features/routines/review';
import { signatureStory } from '@/features/onboarding/signature';
import { IngredientStrategy } from '@/features/onboarding/IngredientStrategy';

export default async function TodayPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const membership = user ? await supabase.from('grove_members').select('is_visible').eq('user_id',user.id).maybeSingle() : null;
  const joined = membership?.data?.is_visible === true;
  const [profile, routineData] = await Promise.all([getHairProfile(), getRoutineRecommendations()]);
  const name = profile?.assessment?.answers.name;
  const percent = profile?.assessment ? completion(profile.assessment.answers) : profile ? 35 : 0;
  const complete = profile?.assessment?.complete === true;
  const routine = routineData?.routine;
  const photo = await signedPhoto(profile?.avatarPath);
  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-start justify-between gap-4">
        <div>
          {typeof name === 'string' && name && <p className="alerith-muted">Hey, {name}.</p>}
          <h1 className="alerith-title">
            Your <em>Roots</em>
          </h1>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Link className="alerith-secondary gap-2" href="/profile">
            {photo && <ProfilePhoto src={photo} alt="" />} Profile
          </Link>
          <Link className="alerith-secondary" href="/settings">
            Settings
          </Link>
        </div>
      </header>
      {!complete && (
        <section className="alerith-panel grid gap-3">
          <div className="flex justify-between gap-3">
            <h2 className="font-semibold">Complete your hair profile</h2>
            <span className="text-[var(--citron)]">{percent}%</span>
          </div>
          <progress
            className="alerith-progress"
            value={percent}
            max={100}
            aria-label="Profile completion"
          />
          <Link href="/onboarding" className="alerith-primary justify-self-start">
            {profile?.assessment || percent ? 'Continue your profile' : 'Start your hair profile'}
          </Link>
        </section>
      )}
      {complete && profile && (
        <section className="alerith-panel alerith-water flex flex-col gap-4">
          <GrowthRings profile={profile} />
          <h2 className="alerith-title">
            Your hair growth <em>signature.</em>
          </h2>
          <p className="alerith-muted">{signatureStory(profile)}</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/you/insights" className="alerith-primary">
              Discover your insights
            </Link>

          </div>
        </section>
      )}
      {complete && profile && <IngredientStrategy profile={profile} compact />}
      <section className="alerith-panel grid gap-3">
        <h2 className="font-semibold">
          {routine ? 'Your current routine' : 'A routine for the way you wear your hair'}
        </h2>
        {routine ? (
          <p>
            {routine.name}{' '}
            <span className="alerith-muted text-sm">· {routine.steps.length} steps</span>
          </p>
        ) : (
          <p className="alerith-muted">
            {complete
              ? 'Turn your hair profile into a wash-day routine for a style you wear.'
              : 'A hair profile helps connect your texture and goals to a routine.'}
          </p>
        )}
        {routine && needsRoutineReview(routine, profile) && (
          <p className="text-[var(--butter)] text-sm">
            Your hair profile changed. Take another look at this routine.
          </p>
        )}
        {(routine || complete) && (
          <Link
            className="alerith-secondary justify-self-start"
            href={routine ? '/routines' : '/recommendations'}
          >
            {routine ? 'View routine' : 'Build my hair routine'}
          </Link>
        )}
      </section>
      <Link href="/grove" className="alerith-panel alerith-olive block">
        <Currents kind="canopy" />
        <h2 className="alerith-title">
          {joined ? <>Growing <em>together.</em></> : <>Find your <em>hair twin.</em></>}
        </h2>
        <p className="alerith-muted mt-2">{joined ? 'Explore your hair twins and shared progress in The Grove.' : 'See what you have in common with members of The Grove.'}</p>
      </Link>
    </div>
  );
}
