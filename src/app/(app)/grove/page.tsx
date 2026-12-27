import { Currents, GrowthRings } from '@/components/BrandArt';
import { createClient } from '@/lib/supabase/server';
import { getHairProfile } from '@/features/assessment/data';
import { GroveMatchReveal } from '@/features/grove/GroveMatchReveal';
import type { HairProfile } from '@/types/domain';
import { JoinGrove } from '@/features/grove/JoinGrove';
import { GroveSocial } from '@/features/grove/GroveSocial';
import Link from 'next/link';
import { ActionToast } from '@/components/ActionFeedback';
import { connectMember } from '@/features/grove/social-actions';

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
  searchParams: Promise<{ error?: string; reported?: string; joined?: string; notice?: string; view?: string }>;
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
  const view=result.view==='explore'||result.view==='activity'||result.view==='compose'||result.view==='twins'?result.view:'feed';
  const twins = matches.filter((match) => match.score !== null && match.score >= 85);
  const explored=view==='explore'?await Promise.all(matches.slice(0,30).map(async match=>{const {data}=await supabase.rpc('read_grove_profile',{p_username:match.display_name}).maybeSingle<{texture:string;patterns:string[]|null;density:string;thickness:string}>();return {match,traits:data};})):[];
  const first = twins[0];
  const firstProfile = result.joined && first ? await supabase.rpc('read_grove_profile', { p_username: first.display_name }).maybeSingle<{member_id: string; texture: HairProfile['curlPattern']; patterns: string[] | null; density: HairProfile['density']; thickness: HairProfile['thickness']}>() : null;
  const signature = (p: { id: string; curlPattern: HairProfile['curlPattern']; density: HairProfile['density']; thickness: HairProfile['thickness']; patterns?: string[] }): HairProfile => ({id:p.id,curlPattern:p.curlPattern,density:p.density,thickness:p.thickness,goal:'',goalFocus:'general',porosity:'medium',scalpType:'balanced',avoidAddedFragrance:false,assessment:{complete:true,answers:{patterns:p.patterns ?? [p.curlPattern]}}});
  const ownSignature = profile ? signature({id:profile.id,curlPattern:profile.curlPattern,density:profile.density,thickness:profile.thickness,patterns:Array.isArray(profile.assessment?.answers.patterns)?profile.assessment.answers.patterns:undefined}) : undefined;
  const otherSignature = firstProfile?.data ? signature({id:firstProfile.data.member_id,curlPattern:firstProfile.data.texture,density:firstProfile.data.density,thickness:firstProfile.data.thickness,patterns:firstProfile.data.patterns ?? undefined}) : undefined;

  return (
    <div className="flex flex-col gap-4">
      {!membership?.is_visible && <div className="alerith-panel alerith-olive">
        <Currents kind="canopy" />
        <p className="alerith-label">The Grove</p>
        <h1 className="alerith-title mt-2">
          {membership?.is_visible ? <>Different roots. <em>Kindred strands.</em></> : <>Find your <em>hair twin.</em></>}
        </h1>
        <p className="alerith-muted mt-3">
          Discover people with similar texture, routines or priorities.
        </p>
      </div>}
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
      {result.notice && <ActionToast message={result.notice === 'posted' ? 'Your post is live.' : result.notice === 'removed' ? 'Removed.' : 'Saved.'} param="notice"/>}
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
            <h1 className="alerith-title">The <em>Grove.</em></h1><div className="flex gap-2 flex-wrap justify-end"><Link className="alerith-secondary" aria-label="My Grove profile" href={`/grove/${encodeURIComponent(membership.username)}`}>◎</Link><Link className="alerith-secondary" aria-label="Grove settings" href="/settings#grove">⚙</Link></div>
          </div>
          <nav className="flex gap-2 flex-wrap" aria-label="Grove navigation">{[['feed','⌂','Feed'],['explore','⌕','Explore'],['compose','＋','Create post'],['activity','♡','Activity'],['twins','◎','Hair twins']].map(([id,icon,label])=><Link key={id} href={id==='feed'?'/grove':'/grove?view='+id} aria-label={label} aria-current={view===id?'page':undefined} className="alerith-secondary" title={label}>{icon}<span className="sr-only">{label}</span></Link>)}</nav>
          {result.joined && !directory?.error && <GroveMatchReveal own={ownSignature} other={otherSignature} match={first} />}
          {user && (view==='feed'||view==='activity'||view==='compose') && <GroveSocial userId={user.id} view={view}/>}
          {(view==='explore'||view==='twins')&&(directory?.error ? (
            <p role="alert">Matches couldn’t load. Try again shortly.</p>
          ) : (
            <>
              {view==='twins'&&<section className="alerith-panel alerith-water grid gap-3" id="twins">
                <h2 className="font-semibold">Hair twin matches · {twins.length}</h2>
                {!twins.length && <><GrowthRings /><p>Your kindred strands are still out there.</p><p className="alerith-muted text-sm">No matches above 85% just yet. Check back as The Grove grows.</p></>}
                {twins.map((match) => (
                  <article key={match.member_id} className="border-t border-[#476571] pt-3 grid gap-2">
                    <p className="alerith-label">{match.score}% · {tier(match.score!)}</p>
                    <h3 className="font-semibold">{match.display_name}</h3>
                    {!!match.shared.length && <p className="alerith-muted text-sm">In common · {match.shared.join(', ')}</p>}
                    <Link className="alerith-primary justify-self-start" href={`/grove/${encodeURIComponent(match.display_name)}`}>Meet your hair twin</Link><form action={connectMember.bind(null,match.member_id,'twin')}><button className="alerith-secondary" type="submit">Accept hair twin</button></form>
                  </article>
                ))}
              </section>}
              {view==='explore'&&<section className="alerith-panel grid gap-3"><h2 className="font-semibold">Explore The Grove</h2>{!explored.length&&<p className="alerith-muted">More connections will appear as members join.</p>}{explored.map(({match,traits})=><article key={match.member_id} className="border-t border-[#594036] pt-3 grid gap-2"><Link className="font-semibold" href={'/grove/'+encodeURIComponent(match.display_name)}>@{match.display_name}</Link>{traits&&<p className="alerith-muted text-sm">{[...(traits.patterns??[traits.texture]),traits.density+' density',traits.thickness+' strands'].join(' · ')}</p>}<Link className="alerith-secondary justify-self-start" href={'/grove/'+encodeURIComponent(match.display_name)}>View profile</Link></article>)}</section>}

            </>
          ))}
        </>
      )}
    </div>
  );
}
