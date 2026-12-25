import Link from 'next/link';
import { notFound } from 'next/navigation';
import { GrowthRings } from '@/components/BrandArt';
import { actOnMember } from '@/features/grove/actions';
import { ProfilePhoto } from '@/components/ProfilePhoto';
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
        <p className="alerith-muted text-sm">{[...(data.patterns ?? [data.texture]), `${data.density} density`, `${data.thickness} strands`].join(' · ')}</p>
        {own ? <Link className="alerith-secondary" href="/settings#grove">Grove settings</Link> : <details><summary className="alerith-secondary cursor-pointer" aria-label="More profile options">···</summary><div className="grid gap-2 mt-2"><form action={actOnMember.bind(null,'report',data.member_id)}><button type="submit" className="alerith-secondary">Report profile</button></form><form action={actOnMember.bind(null,'block',data.member_id)}><button type="submit" className="alerith-secondary">Block</button></form></div></details>}
      </section>
      {photos.some(Boolean) && (
        <section className="alerith-panel grid gap-3">
          <h2 className="text-xl font-semibold">Shared routine photos</h2>
          <div className="grid grid-cols-2 gap-3">
            {photos.map((url, i) =>
              url ? (
                <ProfilePhoto key={data.photos[i]} src={url} alt="Shared routine progress" cover />
              ) : null,
            )}
          </div>
        </section>
      )}
    </div>
  );
}
