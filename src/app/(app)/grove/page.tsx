import { Currents, GrowthRings } from '@/components/BrandArt';
import { createClient } from '@/lib/supabase/server';
import { getHairProfile } from '@/features/assessment/data';
import { GroveMatchReveal } from '@/features/grove/GroveMatchReveal';
import type { HairProfile } from '@/types/domain';
import { JoinGrove } from '@/features/grove/JoinGrove';
import { GroveSocial } from '@/features/grove/GroveSocial';
import Link from 'next/link';

interface GroveMatch {
  member_id: string;
  display_name: string;
  score: number | null;
  shared: string[];
}
const tier = (score: number) =>
  score >= 95 ? 'Exceptionally close hair twin' : score >= 85 ? 'Hair twin' : 'Kindred strands';

export default async function GrovePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reported?: string; joined?: string; notice?: string }>;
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
  if (membership?.is_visible) await Promise.all([supabase.rpc('refresh_grove_activity'), supabase.rpc('refresh_grove_introductions')]);
  const [directory, suggestions] = await Promise.all([
    membership?.is_visible ? supabase.rpc('discover_grove_matches') : null,
    complete && !membership?.username && !settings?.error
      ? supabase.rpc('suggest_grove_usernames')
      : null,
  ]);
  const usernames = (suggestions?.data ?? []) as string[];
  const matches = (directory?.data ?? []) as GroveMatch[];
  const result = await searchParams;
  const twins = matches.filter((match) => match.score !== null && match.score >= 85);
  const first = twins[0];
  const firstProfile = result.joined && first ? await supabase.rpc('read_grove_profile', { p_username: first.display_name }).maybeSingle<{member_id: string; texture: HairProfile['curlPattern']; patterns: string[] | null; density: HairProfile['density']; thickness: HairProfile['thickness']}>() : null;
  const signature = (p: { id: string; curlPattern: HairProfile['curlPattern']; density: HairProfile['density']; thickness: HairProfile['thickness']; patterns?: string[] }): HairProfile => ({id:p.id,curlPattern:p.curlPattern,density:p.density,thickness:p.thickness,goal:'',goalFocus:'general',porosity:'medium',scalpType:'balanced',avoidAddedFragrance:false,assessment:{complete:true,answers:{patterns:p.patterns ?? [p.curlPattern]}}});
  const ownSignature = profile ? signature({id:profile.id,curlPattern:profile.curlPattern,density:profile.density,thickness:profile.thickness,patterns:Array.isArray(profile.assessment?.answers.patterns)?profile.assessment.answers.patterns:undefined}) : undefined;
  const otherSignature = firstProfile?.data ? signature({id:firstProfile.data.member_id,curlPattern:firstProfile.data.texture,density:firstProfile.data.density,thickness:firstProfile.data.thickness,patterns:firstProfile.data.patterns ?? undefined}) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="alerith-panel alerith-olive">
        <Currents kind="canopy" />
        <p className="alerith-label">The Grove</p>
        <h1 className="alerith-title mt-2">
          {membership?.is_visible ? <>Different roots. <em>Kindred strands.</em></> : <>Find your <em>hair twin.</em></>}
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
      {result.notice && <p role="status" className="alerith-panel">{result.notice === 'saved' ? 'Saved.' : result.notice === 'posted' ? 'Your post is live.' : result.notice === 'removed' ? 'Removed.' : 'Your Grove activity is updated.'}</p>}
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
          <div className="flex items-center justify-between gap-3">
            <Link className="alerith-secondary" href={`/grove/${encodeURIComponent(membership.username)}`}>My Grove profile</Link>
            <Link className="alerith-secondary" href="/settings#grove">Settings</Link>
          </div>
          {result.joined && !directory?.error && <GroveMatchReveal own={ownSignature} other={otherSignature} match={first} />}
          {user && <GroveSocial userId={user.id} />}
          {directory?.error ? (
            <p role="alert">Matches couldn’t load. Try again shortly.</p>
          ) : (
            <>
              <section className="alerith-panel alerith-water grid gap-3" id="twins">
                <h2 className="text-xl font-semibold">Your hair twin matches</h2>
                {!twins.length && <><GrowthRings /><p>Your kindred strands are still out there.</p><p className="alerith-muted text-sm">No matches above 85% just yet. Check back as The Grove grows.</p></>}
                {twins.map((match) => (
                  <article key={match.member_id} className="border-t border-[#476571] pt-3 grid gap-2">
                    <p className="alerith-label">{match.score}% · {tier(match.score!)}</p>
                    <h3 className="font-semibold">{match.display_name}</h3>
                    {!!match.shared.length && <p className="alerith-muted text-sm">In common · {match.shared.join(', ')}</p>}
                    <Link className="alerith-primary justify-self-start" href={`/grove/${encodeURIComponent(match.display_name)}`}>Meet your hair twin</Link>
                  </article>
                ))}
              </section>
              <section className="alerith-panel grid gap-3">
                <h2 className="text-xl font-semibold">Explore The Grove</h2>
                {!matches.filter((m) => !twins.includes(m)).length && <p className="alerith-muted">More connections will appear as members join.</p>}
                {matches.filter((m) => !twins.includes(m)).map((match) => (
                  <article key={match.member_id} className="border-t border-[#594036] pt-3 grid gap-2">
                    <Link className="font-semibold" href={`/grove/${encodeURIComponent(match.display_name)}`}>@{match.display_name}</Link>
                    <Link className="alerith-secondary justify-self-start" href={`/grove/${encodeURIComponent(match.display_name)}`}>View profile</Link>
                  </article>
                ))}
              </section>
              <Link className="alerith-secondary" href="/routines">Share a routine progress photo</Link>
            </>
          )}
        </>
      )}
    </div>
  );
}
