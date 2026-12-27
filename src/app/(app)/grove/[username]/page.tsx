import Link from 'next/link';
import { notFound } from 'next/navigation';
import { GrowthRings } from '@/components/BrandArt';
import { actOnMember } from '@/features/grove/actions';
import { connectMember } from '@/features/grove/social-actions';
import { EnlargedPhoto } from '@/features/grove/GroveInteractions';
import { createClient } from '@/lib/supabase/server';
import { signedPhoto } from '@/lib/supabase/media';
import type { HairProfile } from '@/types/domain';

interface Member {
  member_id: string;
  username: string;
  texture: HairProfile['curlPattern'];
  patterns: string[] | null;
  density: HairProfile['density'];
  thickness: HairProfile['thickness'];
  photos: string[];
}

export default async function GroveMemberPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  if (!/^[a-zA-Z0-9-]{2,32}$/.test(username)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc('read_grove_profile', { p_username: username })
    .maybeSingle<Member>();
  if (error || !data) notFound();
  const profile: HairProfile = {
    id: data.member_id,
    curlPattern: data.texture,
    density: data.density,
    thickness: data.thickness,
    goal: '',
    goalFocus: 'general',
    porosity: 'medium',
    scalpType: 'balanced',
    avoidAddedFragrance: false,
    assessment: { complete: true, answers: { patterns: data.patterns ?? [data.texture] } },
  };
  const { data: { user } } = await supabase.auth.getUser();
  const own = user?.id === data.member_id;
  const {data:summary} = await supabase.rpc('grove_public_summary',{p_member:data.member_id}).maybeSingle<{followers:number;following:number;twins:number;following_state:string;is_twin:boolean}>();
  const {data:connections} = own ? await supabase.from('grove_follows').select('follower_id,followed_id,accepted').eq('accepted',true).or('follower_id.eq.'+data.member_id+',followed_id.eq.'+data.member_id) : {data:[]};
  const {data:savedTwins} = own ? await supabase.from('grove_twins').select('member_id') : {data:[]};
  const connectionIds = [...new Set([...(connections??[]).map(c=>c.follower_id===user?.id?c.followed_id:c.follower_id),...(savedTwins??[]).map(c=>c.member_id)])];
  const {data:labels}=connectionIds.length?await supabase.rpc('grove_member_labels',{p_members:connectionIds}):{data:[]};
  const names=new Map(((labels??[]) as {member_id:string;username:string}[]).map(x=>[x.member_id,x.username]));
  const photos = await Promise.all(data.photos.map((path) => signedPhoto(path, 60)));
  return (
    <div className="grid gap-4">
      <Link href="/grove" className="alerith-secondary justify-self-start">
        Back to The Grove
      </Link>
      <section className="alerith-panel alerith-water grid gap-2">
        <h1 className="alerith-title">{data.username}</h1>
        <div role="img" aria-label="Growth signature">
          <GrowthRings profile={profile} />
        </div>
        <p className="alerith-label">Growth signature</p>
        {summary && <div className="grid grid-cols-3 text-center gap-2">{[['Followers',summary.followers],['Following',summary.following],['Hair twins',summary.twins]].map(([label,count])=><div key={label}>{own?<a href={'#connections-'+String(label).toLowerCase().replaceAll(' ','-')} className="block"><p className="text-xl font-semibold">{count}</p><p className="alerith-muted text-xs">{label}</p></a>:<><p className="text-xl font-semibold">{count}</p><p className="alerith-muted text-xs">{label}</p></>}</div>)}</div>}
        {!own && summary && <div className="flex flex-wrap gap-2"><form action={connectMember.bind(null,data.member_id,summary.following_state==='following'||summary.following_state==='pending'?'unfollow':'follow')}><button className="alerith-primary" type="submit">{summary.following_state==='following'?'Unfollow':summary.following_state==='pending'?'Cancel request':'Follow'}</button></form>{summary.is_twin && <form action={connectMember.bind(null,data.member_id,'remove_twin')}><button className="alerith-secondary" type="submit">Remove from my twins</button></form>}</div>}
        <p className="alerith-muted text-sm">{[...(data.patterns ?? [data.texture]), `${data.density} density`, `${data.thickness} strands`].join(' · ')}</p>
        {own ? <Link className="alerith-secondary" href="/settings#grove">Grove settings</Link> : <details><summary className="alerith-secondary cursor-pointer" aria-label="More profile options">···</summary><div className="grid gap-2 mt-2"><form action={actOnMember.bind(null,'report',data.member_id)}><button type="submit" className="alerith-secondary">Report profile</button></form><form action={actOnMember.bind(null,'block',data.member_id)}><button type="submit" className="alerith-secondary">Block</button></form></div></details>}
      </section>
      {own && <section className="alerith-panel grid gap-3"><h2 className="font-semibold">Your connections</h2>
      {[['Followers',(connections??[]).filter(c=>c.followed_id===user?.id).map(c=>c.follower_id)],['Following',(connections??[]).filter(c=>c.follower_id===user?.id).map(c=>c.followed_id)],['Saved hair twins',(savedTwins??[]).map(c=>c.member_id)]] .map(([title,ids])=><details id={'connections-'+String(title).toLowerCase().replace('saved ','').replaceAll(' ','-')} key={String(title)}><summary className="cursor-pointer">{String(title)} · {(ids as string[]).length}</summary><div className="grid gap-2 mt-2">{(ids as string[]).map(id=>names.has(id)?<Link key={id} href={`/grove/${encodeURIComponent(names.get(id)!)}`} className="alerith-inline">@{names.get(id)}</Link>:<p key={id} className="alerith-muted text-sm">Private or unavailable connection</p>)}</div></details>)}
      </section>}
      {photos.some(Boolean) && (
        <section className="alerith-panel grid gap-3">
          <h2 className="text-xl font-semibold">Shared routine photos</h2>
          <div className="grid grid-cols-2 gap-3">
            {photos.map((url, i) =>
              url ? (
                <EnlargedPhoto key={data.photos[i]} src={url} alt="Shared routine progress" />
              ) : null,
            )}
          </div>
        </section>
      )}
    </div>
  );
}
