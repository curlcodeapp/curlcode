import Link from 'next/link';
import { GrowthRings } from '@/components/BrandArt';
import { getHairProfile } from '@/features/assessment/data';
import { answerList } from '@/features/onboarding/context';
import { concerns, goals } from '@/features/onboarding/questions';
import { signatureStory } from '@/features/onboarding/signature';
import { careBenefits, priorGoals } from '@/features/recommendations/personalized/plan';
import { ShareSignature } from '@/features/grove/ShareSignature';

export default async function InsightPage() {
  const profile = await getHairProfile();
  if (!profile)
    return (
      <Link href="/onboarding" className="alerith-primary">
        Start your hair profile
      </Link>
    );
  const benefits = [...new Set(priorGoals(profile))]
    .flatMap((key) => (careBenefits[key] ? [careBenefits[key]] : []))
    .slice(0, 4);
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
          Your hair growth <em>signature.</em>
        </h1>
        <p>{signatureStory(profile)}</p>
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
        {!!benefits.length && (
          <section aria-label="Care priorities">
            <h2 className="font-semibold">What your routine can support</h2>
            <ul className="alerith-muted mt-2 list-disc pl-5 text-sm">
              {benefits.map((benefit) => (
                <li key={benefit}>{benefit}</li>
              ))}
            </ul>
          </section>
        )}
        <Link href="/profile#signature" className="alerith-secondary">
          Edit signature
        </Link>
        <p className="alerith-muted text-sm">
          Turn these priorities into wash-day steps for a style you actually wear.
        </p>
        <Link href="/recommendations" className="alerith-primary">
          Build my hair routine
        </Link>
        <ShareSignature profile={profile} />
      </section>
    </div>
  );
}
