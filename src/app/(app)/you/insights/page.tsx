import Link from 'next/link';
import { GrowthRings } from '@/components/BrandArt';
import { getHairProfile } from '@/features/assessment/data';
import { answerList } from '@/features/onboarding/context';
import { concerns, goals } from '@/features/onboarding/questions';
import { ShareSignature } from '@/features/grove/ShareSignature';

export default async function InsightPage() {
  const profile = await getHairProfile();
  if (!profile)
    return (
      <Link href="/onboarding" className="alerith-primary">
        Start your hair profile
      </Link>
    );
  const patterns = answerList(profile, 'patterns').filter((x) => x !== 'unknown');
  const decisions = answerList(profile, 'goals').filter((key) => key in goals && key !== 'none');
  const challenges = answerList(profile, 'concerns').filter(
    (key) => key in concerns && key !== 'none',
  );
  const shownPattern =
    patterns.join(' and ') || (profile.curlPattern !== 'unknown' ? profile.curlPattern : '');
  return (
    <div className="flex flex-col gap-4">
      <Link href="/today" className="alerith-inline self-start">
        ← You
      </Link>
      <section className="alerith-panel alerith-water flex flex-col gap-4">
        <GrowthRings profile={profile} animate />
        <h1 className="alerith-title">
          Your <em>Signature.</em>
        </h1>
        {shownPattern && (
          <p>
            Your profile starts with your {shownPattern} pattern{patterns.length > 1 ? 's' : ''}.
            Your Signature also takes its shape from the density and strand thickness you report.
          </p>
        )}
        {!!challenges.length && (
          <p>
            Right now you’re working through{' '}
            {challenges
              .map((key) => concerns[key as keyof typeof concerns].toLowerCase())
              .join(', ')}
            .
          </p>
        )}
        {!!decisions.length && (
          <p>
            You’re looking for{' '}
            {decisions.map((key) => goals[key as keyof typeof goals].toLowerCase()).join(', ')}.
          </p>
        )}
        <p className="alerith-muted text-sm">
          Choose a style you actually wear to review a routine built around your answers.
        </p>
        <Link href="/recommendations" className="alerith-primary">
          Build my routine
        </Link>
        <ShareSignature profile={profile} />
      </section>
    </div>
  );
}
