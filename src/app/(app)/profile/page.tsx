import Link from 'next/link';
import { ProfilePhoto } from '@/components/ProfilePhoto';
import { saveAvatar } from '@/features/assessment/avatar';
import { signedPhoto } from '@/lib/supabase/media';
import { Card } from '@/components/Card';
import { signOut } from '@/features/auth/actions';
import { getHairProfile } from '@/features/assessment/data';
import { ProfileForm } from '@/features/assessment/ProfileForm';
import {
  answerLabel,
  editableAnswers,
  questions,
  questionTopic,
} from '@/features/onboarding/questions';

const ringKeys = new Set(['patterns', 'density', 'thickness']);
const groups = [...new Set(questions.map((question) => question.section))];

export default async function ProfilePage({
  searchParams,
}: { searchParams?: Promise<{ photo?: string }> } = {}) {
  const [profile, result] = await Promise.all([getHairProfile(), searchParams]);
  const photo = await signedPhoto(profile?.avatarPath);
  const answers = editableAnswers(profile?.assessment?.answers ?? {});

  return (
    <div className="flex flex-col gap-4">
      <Link href="/today" className="alerith-secondary self-start">
        ← You
      </Link>
      <h1 className="alerith-title">Profile</h1>
      {profile && (
        <form action={saveAvatar} className="alerith-panel grid gap-3">
          {photo && <ProfilePhoto src={photo} alt="Your profile photo" />}
          <label>
            Profile picture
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
      {!profile?.assessment?.complete && (
        <Link href="/onboarding?from=profile" className="alerith-primary">
          {profile?.assessment ? 'Complete your hair profile' : 'Start your hair profile'}
        </Link>
      )}
      {profile?.assessment ? (
        <div id="hair-answers" className="grid gap-4">
          <section id="signature" className="alerith-panel alerith-water grid gap-3">
            <h2 className="text-xl font-semibold">Growth signature</h2>
            <p className="alerith-muted text-sm">
              Texture, density and strand thickness shape your rings.
            </p>
            <dl className="grid gap-3">
              {questions
                .filter(({ key }) => ringKeys.has(key))
                .map((question) => (
                  <div key={question.key} className="flex items-center justify-between gap-3">
                    <div>
                      <dt className="font-medium">{questionTopic(question)}</dt>
                      <dd className="alerith-muted text-sm">
                        {answerLabel(question, answers[question.key])}
                      </dd>
                    </div>
                    <Link
                      className="alerith-secondary"
                      href={`/onboarding?edit=${question.key}`}
                      aria-label={`Edit ${questionTopic(question)}`}
                    >
                      Edit
                    </Link>
                  </div>
                ))}
            </dl>
          </section>
          {groups.map((group) => (
            <section key={group} className="alerith-panel grid gap-3">
              <h2 className="text-xl font-semibold">{group}</h2>
              <dl className="grid gap-3">
                {questions
                  .filter(({ key, section }) => section === group && !ringKeys.has(key))
                  .map((question) => (
                    <div key={question.key} className="flex items-center justify-between gap-3">
                      <div className="min-w-0 wrap-break-word">
                        <dt className="font-medium">{questionTopic(question)}</dt>
                        <dd className="alerith-muted text-sm">
                          {answerLabel(question, answers[question.key])}
                        </dd>
                      </div>
                      <Link
                        className="alerith-secondary"
                        href={`/onboarding?edit=${question.key}`}
                        aria-label={`Edit ${questionTopic(question)}`}
                      >
                        Edit
                      </Link>
                    </div>
                  ))}
              </dl>
            </section>
          ))}
        </div>
      ) : (
        <Card>
          <h2 className="mb-3 text-xs font-semibold tracking-wide uppercase">Hair profile</h2>
          <ProfileForm profile={profile} />
        </Card>
      )}
      <section id="settings" className="alerith-panel grid gap-3">
        <h2 className="text-xl font-semibold">Account settings</h2>
        <div className="flex flex-wrap gap-2">
          <Link href="/reset-password" className="alerith-secondary">
            Change password
          </Link>
          <form action={signOut}>
            <button type="submit" className="alerith-secondary">
              Log out
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
