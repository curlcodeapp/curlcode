import Link from 'next/link';
import { GrowthRings } from '@/components/BrandArt';
import { AvatarEditor } from '@/features/assessment/AvatarEditor';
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
  relevantQuestion,
} from '@/features/onboarding/questions';

const ringKeys = new Set(['patterns', 'density', 'thickness','porosity']);
const groups = [...new Set(questions.map((question) => question.section))];

export default async function ProfilePage({
  searchParams,
}: { searchParams?: Promise<{ saved?: string }> } = {}) {
  const [profile, result] = await Promise.all([getHairProfile(), searchParams]);
  const photo = await signedPhoto(profile?.avatarPath);
  const answers = editableAnswers(profile?.assessment?.answers ?? {});

  return (
    <div className="flex flex-col gap-4">
      <Link href="/today" className="alerith-secondary self-start">
        ← You
      </Link>
      <h1 className="alerith-title">Profile</h1>
      {profile && <AvatarEditor photo={photo} />}
      {!profile?.assessment?.complete && (
        <Link href="/onboarding?from=profile" className="alerith-primary">
          {profile?.assessment ? 'Complete your hair profile' : 'Start your hair profile'}
        </Link>
      )}
      {profile?.assessment ? (
        <div id="hair-answers" className="grid gap-4">
          {result?.saved === 'answer' && (
            <p role="status" className="alerith-muted text-sm">
              Answer saved. Your latest hair profile is ready; review your routines and Grove matches when relevant.
            </p>
          )}
          <section id="signature" className="alerith-panel alerith-water grid gap-3">
            <h2 className="text-xl font-semibold">Growth signature</h2>
            <p className="alerith-muted text-sm">
              Texture shapes the ring contours, density the number of rings, strand thickness the line width, and porosity the metallic color.
            </p>
            <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div role="img" aria-label="Your growth signature">
                <GrowthRings profile={profile} />
              </div>
              <dl className="grid gap-3">
                {questions
                  .filter(({ key }) => ringKeys.has(key))
                  .map((question) => (
                    <div id={'answer-'+question.key} key={question.key} className="flex items-center justify-between gap-3 scroll-mt-24">
                      <div>
                        <dt className="font-medium">{questionTopic(question)}</dt>
                        <dd className="alerith-muted text-sm">
                          {answerLabel(question, answers[question.key])}
                        </dd>
                      </div>
                      {relevantQuestion(question,answers)?<Link className="alerith-secondary" href={'/onboarding?edit='+question.key} aria-label={'Edit '+questionTopic(question)}>Edit</Link>:<span className="alerith-muted text-xs">Not applicable</span>}
                    </div>
                  ))}
              </dl>
            </div>
          </section>
          {groups.map((group) => (
            <section key={group} className={'alerith-panel grid gap-3 '+(group==='Your nature'?'alerith-water':group==='Your growth'?'alerith-olive':'alerith-world')}>
              <h2 className="text-xl font-semibold">{group}</h2>
              <dl className="grid gap-3">
                {questions
                  .filter(({ key, section }) => section === group && !ringKeys.has(key))
                  .map((question) => (
                    <div id={'answer-'+question.key} key={question.key} className="flex items-center justify-between gap-3 scroll-mt-24">
                      <div className="min-w-0 wrap-break-word">
                        <dt className="font-medium">{questionTopic(question)}</dt>
                        <dd className="alerith-muted text-sm">
                          {answerLabel(question, answers[question.key])}
                        </dd>
                      </div>
                      {relevantQuestion(question,answers)?<Link className="alerith-secondary" href={'/onboarding?edit='+question.key} aria-label={'Edit '+questionTopic(question)}>Edit</Link>:<span className="alerith-muted text-xs">Not applicable</span>}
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
