import { Currents } from '@/components/BrandArt';
import { createClient } from '@/lib/supabase/server';
import { getHairProfile } from '@/features/assessment/data';
import { actOnMember, setGroveVisibility } from '@/features/grove/actions';
import { ShareSignature } from '@/features/grove/ShareSignature';
import Link from 'next/link';

interface GroveMatch {
  member_id: string;
  display_name: string;
  score: number | null;
  shared: string[];
}
const tier = (score: number) =>
  score >= 90
    ? 'Hair twins'
    : score >= 75
      ? 'Hair kindred'
      : score >= 55
        ? 'Shared roots'
        : 'Different journeys';

export default async function GrovePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reported?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const settings = user
    ? await supabase
        .from('grove_members')
        .select('display_name')
        .eq('user_id', user.id)
        .maybeSingle()
    : null;
  const profile = await getHairProfile();
  const directory = settings?.data ? await supabase.rpc('discover_grove_matches') : null;
  const matches = (directory?.data ?? []) as GroveMatch[];
  const result = await searchParams;

  return (
    <div className="flex flex-col gap-4">
      <div className="alerith-panel alerith-olive">
        <Currents kind="canopy" />
        <p className="alerith-label">The Grove</p>
        <h1 className="alerith-title mt-2">
          Find your <em>hair twin.</em>
        </h1>
        <p className="alerith-muted mt-3">
          Discover people with similar texture, routines or priorities.
        </p>
      </div>
      {result.error && (
        <p role="alert" className="alerith-error">
          {result.error === 'name'
            ? 'Choose a public display name of 2–32 characters.'
            : 'That change couldn’t be saved.'}
        </p>
      )}
      {result.reported && <p role="status">Report saved.</p>}
      {settings?.error && <p role="alert">The Grove couldn’t load. Try again shortly.</p>}
      {!profile || profile.assessment?.complete === false ? (
        <Link className="alerith-primary" href="/onboarding">
          Complete your hair profile
        </Link>
      ) : !settings?.data ? (
        <form className="alerith-panel grid gap-3" action={setGroveVisibility}>
          <p>
            Join to share a public display name and your compatibility score with other members.
            Your assessment answers stay private.
          </p>
          <input type="hidden" name="visible" value="yes" />
          <label>
            Public display name{' '}
            <input className="alerith-input" name="name" required minLength={2} maxLength={32} />
          </label>
          <button type="submit" className="alerith-primary">
            Join The Grove
          </button>
        </form>
      ) : (
        <>
          <form action={setGroveVisibility} className="flex justify-between gap-3">
            <span>
              Visible as <strong>{settings.data.display_name}</strong>
            </span>
            <button className="alerith-secondary" type="submit">
              Leave The Grove
            </button>
          </form>
          {directory?.error ? (
            <p role="alert">Matches couldn’t load. Try again shortly.</p>
          ) : !matches.length ? (
            <p className="alerith-panel">Matches appear as other members join The Grove.</p>
          ) : (
            matches.map((match) => (
              <article key={match.member_id} className="alerith-panel alerith-water grid gap-3">
                <h2 className="text-xl font-semibold">{match.display_name}</h2>
                <p>
                  {match.score === null ? (
                    'More profile details needed for a score'
                  ) : (
                    <>
                      <strong>{match.score}%</strong> · {tier(match.score)}
                    </>
                  )}
                </p>
                {!!match.shared.length && (
                  <p className="alerith-muted text-sm">In common · {match.shared.join(', ')}</p>
                )}
                {match.score !== null && <ShareSignature score={match.score} profile={profile} />}
                <div className="flex gap-2">
                  <form action={actOnMember.bind(null, 'report', match.member_id)}>
                    <button type="submit" className="alerith-secondary">
                      Report profile
                    </button>
                  </form>
                  <form action={actOnMember.bind(null, 'block', match.member_id)}>
                    <button type="submit" className="alerith-secondary">
                      Block
                    </button>
                  </form>
                </div>
              </article>
            ))
          )}
        </>
      )}
    </div>
  );
}
