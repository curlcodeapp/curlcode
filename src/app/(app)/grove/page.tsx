import { Currents } from '@/components/BrandArt';
import { createClient } from '@/lib/supabase/server';
import { getHairProfile } from '@/features/assessment/data';
import { actOnMember, setGroveVisibility } from '@/features/grove/actions';
import { ShareSignature } from '@/features/grove/ShareSignature';
import { JoinGrove } from '@/features/grove/JoinGrove';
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
        .select('username,is_visible')
        .eq('user_id', user.id)
        .maybeSingle()
    : null;
  const profile = await getHairProfile();
  const complete = Boolean(profile && profile.assessment?.complete !== false);
  const membership = settings?.data;
  const [directory, suggestions] = await Promise.all([
    membership?.is_visible ? supabase.rpc('discover_grove_matches') : null,
    complete && !membership?.username && !settings?.error
      ? supabase.rpc('suggest_grove_usernames')
      : null,
  ]);
  const usernames = (suggestions?.data ?? []) as string[];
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
          {result.error === 'taken'
            ? 'Someone just took that username. Try another.'
            : result.error === 'username'
              ? 'Choose one of the suggested usernames.'
              : 'That change couldn’t be saved.'}
        </p>
      )}
      {result.reported && <p role="status">Report saved.</p>}
      {settings?.error && <p role="alert">The Grove couldn’t load. Try again shortly.</p>}
      {!complete ? (
        <Link className="alerith-primary" href="/onboarding">
          Complete your hair profile
        </Link>
      ) : !membership?.is_visible ? (
        !settings?.error && (
          <JoinGrove
            key={usernames[0]}
            username={membership?.username ?? null}
            suggestions={usernames}
          />
        )
      ) : (
        <>
          <form action={setGroveVisibility} className="flex justify-between gap-3">
            <span>
              Visible as{' '}
              <Link
                className="alerith-inline"
                href={`/grove/${encodeURIComponent(membership.username)}`}
              >
                {membership.username}
              </Link>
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
                <h2 className="text-xl font-semibold">
                  <Link href={`/grove/${encodeURIComponent(match.display_name)}`}>
                    {match.display_name}
                  </Link>
                </h2>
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
                {match.score !== null && profile && (
                  <ShareSignature score={match.score} profile={profile} />
                )}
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
