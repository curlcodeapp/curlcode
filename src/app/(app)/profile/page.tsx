import Link from 'next/link';
import { ProfilePhoto } from '@/components/ProfilePhoto';
import { saveAvatar } from '@/features/assessment/avatar';
import { signedPhoto } from '@/lib/supabase/media';
import { Card } from '@/components/Card';
import { signOut } from '@/features/auth/actions';
import { getHairProfile } from '@/features/assessment/data';
import { ProfileForm } from '@/features/assessment/ProfileForm';

export default async function ProfilePage({
  searchParams,
}: { searchParams?: Promise<{ photo?: string }> } = {}) {
  const profile = await getHairProfile();
  const photo = await signedPhoto(profile?.avatarPath);
  const result = await searchParams;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-zinc-900">Profile</h1>
        <form action={signOut}>
          <button type="submit" className="text-sm font-medium text-red-600">
            Log out
          </button>
        </form>
      </div>

      <Link href="/onboarding" className="alerith-primary">
        Open guided hair profile
      </Link>
      {profile && (
        <form action={saveAvatar} className="alerith-panel grid gap-3">
          {photo && <ProfilePhoto src={photo} alt="Your profile photo" />}
          <label>
            Profile picture{' '}
            <input
              className="alerith-input"
              type="file"
              name="avatar"
              accept="image/jpeg,image/png,image/webp"
              required
            />
          </label>
          <button type="submit" className="alerith-secondary">
            Save profile picture
          </button>
          {result?.photo === 'error' && (
            <p role="alert" className="alerith-error">
              Choose a JPG, PNG or WebP under 3 MB.
            </p>
          )}
        </form>
      )}
      <Card>
        <h2 className="mb-3 text-xs font-semibold tracking-wide text-zinc-500 uppercase">
          Hair profile
        </h2>
        {!profile && (
          <p className="mb-3 text-sm text-zinc-500">
            You haven&apos;t completed your hair profile yet.
          </p>
        )}
        {profile?.assessment ? (
          <p className="alerith-muted">Use the guided profile to review your answers.</p>
        ) : (
          <ProfileForm profile={profile} />
        )}
      </Card>
    </div>
  );
}
