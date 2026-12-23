'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { Currents, GrowthRings, HairSwatch } from '@/components/BrandArt';
import type { HairProfile } from '@/types/domain';
import {
  acceptsAnswer,
  editableAnswers,
  questionTopic,
  questions,
  styles,
  textureGroups,
  type Answers,
} from './questions';
import { cityContext } from './city-context';
import { suggestedStyles } from './context';
import { editAssessmentAnswer, saveAssessment } from './actions';

type Family = keyof typeof textureGroups;

function toggle(answer: string[], option: string) {
  if (answer.includes(option)) return answer.filter((item) => item !== option);
  if (option === 'none' || option === 'unknown') return [option];
  return [...answer.filter((item) => item !== 'none' && item !== 'unknown'), option];
}

const phases: Record<string, string> = {
  'Your world': 'Your environment and habits',
  'Your nature': 'Your hair and texture',
  'Your growth': 'Your scalp and goals',
  'Your flow': 'Your styles and wash days',
};

function selectedFamily(answer: string | string[]) {
  return (
    (Object.keys(textureGroups) as Family[]).find(
      (key) =>
        Array.isArray(answer) && textureGroups[key].some(([pattern]) => answer.includes(pattern)),
    ) ?? null
  );
}

export function Assessment({
  initial,
  edit,
  fromProfile = false,
}: {
  initial: HairProfile | null;
  edit?: string;
  fromProfile?: boolean;
}) {
  const router = useRouter();
  const prior = editableAnswers(initial?.assessment?.answers ?? {});
  const editIndex = questions.findIndex((question) => question.key === edit);
  const editing = editIndex >= 0;
  const unanswered = questions.findIndex(
    (question) => !acceptsAnswer(question, prior[question.key]),
  );
  const firstQuestion = editing ? editIndex : initial?.assessment?.complete ? 0 : unanswered;
  const [step, setStep] = useState(editing || Object.keys(prior).length ? firstQuestion : -1);
  const [answers, setAnswers] = useState<Answers>(prior);
  const [profileId, setProfileId] = useState(initial?.id);
  const [value, setValue] = useState<string | string[]>(
    prior[questions[Math.max(0, firstQuestion)]?.key] ?? '',
  );
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [help, setHelp] = useState(false);
  const [family, setFamily] = useState<Family | null>(() => selectedFamily(value));
  const [phase, setPhase] = useState<string | null>(null);
  const [styleGuide, setStyleGuide] = useState<keyof typeof styles | null>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressOrigin = useRef<{ x: number; y: number } | null>(null);
  const longPressed = useRef(false);
  const question = questions[step];

  function move(index: number, stored: Answers = answers) {
    setStep(index);
    const answer = stored[questions[index]?.key] ?? '';
    setValue(answer);
    if (questions[index]?.type === 'texture') setFamily(selectedFamily(answer));
    setHelp(false);
    setStyleGuide(null);
    setError('');
  }

  async function advance(chosen: string | string[] = value) {
    if (!question || pending || !acceptsAnswer(question, chosen)) return;
    if (editing && JSON.stringify(chosen) === JSON.stringify(prior[question.key])) {
      router.push('/profile#hair-answers');
      return;
    }
    if (
      editing &&
      ['patterns', 'thickness', 'density', 'porosity', 'allergies'].includes(question.key) &&
      !window.confirm(
        'Update your hair profile? Your saved routines will be ready for you to review.',
      )
    )
      return;
    const updated = { ...answers, [question.key]: chosen };
    const finishing = step === questions.length - 1;
    setPending(true);
    setError('');
    try {
      const outcome = editing
        ? await editAssessmentAnswer(question.key, chosen, initial?.updatedAt)
        : await saveAssessment(updated, finishing);
      if (outcome.error !== null) {
        setError(outcome.error);
        return;
      }
      setAnswers(outcome.answers);
      setProfileId(outcome.profileId);
      if (editing) {
        router.push('/profile?saved=answer#hair-answers');
        return;
      }
      const next = questions[step + 1];
      if (next && next.section !== question.section) setPhase(question.section);
      move(step + 1, outcome.answers);
    } catch {
      setError('Your answer couldn’t be saved. Try again.');
    } finally {
      setPending(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void advance();
  }

  function chooseOne(option: string) {
    setValue(option);
    setError('');
    if (option === 'unknown' && question.guide) setHelp(true);
  }

  function clearPress() {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = null;
    pressOrigin.current = null;
  }

  function startPress(event: PointerEvent, style: keyof typeof styles) {
    clearPress();
    longPressed.current = false;
    pressOrigin.current = { x: event.clientX, y: event.clientY };
    pressTimer.current = setTimeout(() => {
      longPressed.current = true;
      setStyleGuide(style);
    }, 450);
  }

  function movePress(event: PointerEvent) {
    const origin = pressOrigin.current;
    if (origin && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 10) clearPress();
  }

  if (step < 0)
    return (
      <section className="alerith-water rounded-3xl px-6 py-10 sm:px-8">
        {fromProfile && (
          <Link href="/profile" className="alerith-secondary">
            Back to Profile
          </Link>
        )}
        <Currents kind="roots" />
        <h1 className="alerith-title mt-5">
          Let’s get to <em>your roots.</em>
        </h1>
        <p className="alerith-muted my-4">
          Tell us a little about yourself, your hair and how you wear it.
        </p>
        <button type="button" className="alerith-primary w-full" onClick={() => move(0)}>
          Start hair profile
        </button>
      </section>
    );
  if (phase && question) {
    return (
      <section className="alerith-panel alerith-water alerith-step grid gap-4 text-center">
        <GrowthRings />
        <p className="alerith-label">{phase} complete</p>
        <h1 className="alerith-title">{phases[question.section]}</h1>
        <button type="button" className="alerith-primary" onClick={() => setPhase(null)}>
          Continue to {question.section.toLowerCase()}
        </button>
        <Link href="/today?later=1" className="alerith-muted">
          Finish later
        </Link>
      </section>
    );
  }
  if (!question) {
    const profile = {
      ...initial,
      id: profileId ?? 'your-profile',
      density: answers.density,
      thickness: answers.thickness,
      curlPattern: (answers.patterns as string[] | undefined)?.[0],
      assessment: { answers, complete: true },
    } as HairProfile;
    return (
      <section
        className="alerith-panel alerith-water flex flex-col gap-5 text-center"
        aria-live="polite"
      >
        <GrowthRings profile={profile} animate />
        <h1 className="alerith-title">
          Your hair growth <em>signature.</em>
        </h1>
        <p className="alerith-muted">
          Your texture shapes the curves. Your density sets the number of rings. Your strand
          thickness sets the weight of the lines. Your hair profile helps find compatible matches if
          you join The Grove.
        </p>
        <Link href="/today" className="alerith-primary">
          Keep my signature
        </Link>
        <Link href="/profile#signature" className="alerith-secondary">
          Edit signature
        </Link>
      </section>
    );
  }

  const multi = Array.isArray(value) ? value : [];
  const startingPatterns = answers.patterns ?? initial?.curlPattern;
  const recommendedStyles = suggestedStyles(
    Array.isArray(startingPatterns) ? startingPatterns : [startingPatterns ?? 'unknown'],
  );
  const orderedStyles = [
    { label: 'Some places to start', ids: recommendedStyles },
    {
      label: 'More ways to wear it',
      ids: (Object.keys(styles) as Array<keyof typeof styles>).filter(
        (id) => !recommendedStyles.includes(id),
      ),
    },
  ];
  const showGuide = help && (question.help || question.guide);
  return (
    <form
      onSubmit={submit}
      className={`alerith-step flex flex-col gap-5 ${question.section === 'Your nature' ? 'alerith-panel alerith-water' : ''}`}
      aria-busy={pending}
      aria-labelledby="question-title"
      key={question.key}
    >
      <div className="flex items-center gap-3">
        {editing || (fromProfile && step === 0) ? (
          <Link href="/profile#hair-answers" className="alerith-secondary shrink-0">
            Back to Profile
          </Link>
        ) : (
          <button
            type="button"
            aria-label="Previous question"
            className="alerith-secondary !min-w-11 !px-0"
            disabled={pending}
            onClick={() => move(step - 1)}
          >
            ←
          </button>
        )}
        {!editing && (
          <progress
            className="alerith-progress"
            max={questions.length}
            value={step + 1}
            aria-label="Profile questions"
          />
        )}
        {(question.help || question.guide) && (
          <button
            type="button"
            className="alerith-secondary !min-w-11 !px-0"
            aria-label="Question help"
            aria-expanded={Boolean(showGuide)}
            onClick={() => setHelp(!help)}
          >
            ?
          </button>
        )}
      </div>
      <div>
        <p className="alerith-label mb-3">{questionTopic(question)}</p>
        <h1 className="alerith-title" id="question-title">
          {question.title} {question.accent && <em>{question.accent}</em>}
        </h1>
        {question.prompt && <p className="alerith-muted mt-3">{question.prompt}</p>}
      </div>
      {showGuide && (
        <aside className="alerith-panel alerith-water text-sm" aria-label="How to check">
          <p className="alerith-label mb-2">A little guidance</p>
          {question.help && <p>{question.help}</p>}
          {question.guide && (
            <ol className="mt-2 list-decimal space-y-2 pl-4">
              {question.guide.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
          )}
        </aside>
      )}
      {!showGuide && question.guide && (
        <button type="button" className="alerith-muted self-start text-sm" onClick={() => setHelp(true)}>
          Not sure how to tell? Here’s a tip.
        </button>
      )}
      {['multi', 'styles', 'texture'].includes(question.type) && (
        <p className="alerith-muted text-sm">Choose all that apply.</p>
      )}
      {['climate', 'goals', 'styles', 'treatments'].includes(question.key) && (
        <Currents
          kind={
            question.key === 'styles' ? 'canopy' : question.key === 'treatments' ? 'roots' : 'flow'
          }
        />
      )}
      {question.type === 'texture' && (
        <>
          <div className="alerith-options" aria-label="Texture family">
            {(Object.keys(textureGroups) as Family[]).map((option) => (
              <button
                type="button"
                className="alerith-chip"
                key={option}
                aria-pressed={family === option}
                onClick={() => setFamily(option)}
              >
                {option}
              </button>
            ))}
          </div>
          {family && (
            <div className="grid gap-2">
              {textureGroups[family].map(([pattern, label]) => (
                <button
                  type="button"
                  className="alerith-sample"
                  key={pattern}
                  aria-pressed={multi.includes(pattern)}
                  onClick={() => setValue(toggle(multi, pattern))}
                >
                  <HairSwatch pattern={pattern} />
                  <span>
                    <strong>{pattern}</strong>
                    <span className="alerith-muted block text-sm">{label}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="alerith-secondary self-start"
            aria-pressed={multi.includes('unknown')}
            onClick={() => {
              setHelp(true);
              setValue(['unknown']);
            }}
          >
            Not sure
          </button>
        </>
      )}
      {question.type === 'styles' && (
        <>
          {orderedStyles.map(({ label, ids }) => (
            <section key={label} className="grid gap-2">
              <h2 className="alerith-muted text-sm">{label}</h2>
              <div className="alerith-options" aria-label={label}>
                {ids.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="alerith-chip"
                    aria-pressed={multi.includes(id)}
                    onPointerDown={(event) => startPress(event, id as keyof typeof styles)}
                    onPointerUp={clearPress}
                    onPointerMove={movePress}
                    onPointerCancel={clearPress}
                    onPointerLeave={clearPress}
                    onContextMenu={(event) => event.preventDefault()}
                    onClick={() => {
                      if (longPressed.current) {
                        longPressed.current = false;
                        return;
                      }
                      setValue(toggle(multi, id));
                    }}
                  >
                    {styles[id].label}
                  </button>
                ))}
              </div>
            </section>
          ))}
          <details className="alerith-muted text-sm">
            <summary className="cursor-pointer">Explore hairstyle descriptions</summary>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {Object.entries(styles).map(([id, style]) => (
                <button
                  type="button"
                  key={id}
                  className="alerith-secondary"
                  onClick={() => setStyleGuide(id as keyof typeof styles)}
                >
                  {style.label}
                </button>
              ))}
            </div>
          </details>
          {styleGuide && (
            <aside className="alerith-panel alerith-water">
              <Currents kind="flow" />
              <h2 className="font-semibold">{styles[styleGuide].label}</h2>
              <p className="alerith-muted mt-1 text-sm">{styles[styleGuide].description}</p>
              <button
                type="button"
                className="alerith-secondary mt-3"
                onClick={() => setStyleGuide(null)}
              >
                Close preview
              </button>
            </aside>
          )}
        </>
      )}
      {(question.type === 'text' || question.type === 'date') && (
        <input
          aria-labelledby="question-title"
          value={typeof value === 'string' ? value : ''}
          type={question.type}
          className="alerith-input"
          maxLength={100}
          max={question.type === 'date' ? new Date().toISOString().slice(0, 10) : undefined}
          autoComplete={
            question.key === 'name'
              ? 'given-name'
              : question.key === 'birthday'
                ? 'bday'
                : question.key === 'city'
                  ? 'address-level2'
                  : 'off'
          }
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'answer-error' : undefined}
          onChange={(event) => {
            setValue(event.target.value);
            setError('');
          }}
        />
      )}
      {question.key === 'city' &&
        typeof value === 'string' &&
        value.trim().toLowerCase() === 'barcelona' && (
          <button
            type="button"
            className="alerith-secondary self-start"
            onClick={() => setValue('Barcelona, Spain')}
          >
            Use Barcelona, Spain
          </button>
        )}
      {question.key === 'climate' && cityContext(answers.city) && (
        <p className="alerith-muted text-sm">
          {cityContext(answers.city)?.climate}{' '}
          <a
            className="alerith-inline"
            href={cityContext(answers.city)?.climateSource}
            target="_blank"
            rel="noreferrer"
          >
            AEMET climate normals
          </a>
        </p>
      )}
      {question.key === 'water' && cityContext(answers.city) && (
        <p className="alerith-muted text-sm">
          {cityContext(answers.city)?.water}{' '}
          <a
            className="alerith-inline"
            href={cityContext(answers.city)?.waterSource}
            target="_blank"
            rel="noreferrer"
          >
            Look up water hardness
          </a>
        </p>
      )}
      {(question.type === 'single' || question.type === 'multi') && (
        <div className="alerith-options">
          {Object.entries(question.options ?? {}).map(([option, label]) => (
            <button
              type="button"
              key={option}
              className="alerith-chip"
              disabled={pending}
              aria-pressed={value === option || multi.includes(option)}
              onClick={() =>
                question.type === 'single' ? chooseOne(option) : setValue(toggle(multi, option))
              }
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {multi.length > 0 && (
        <p className="alerith-muted text-sm" aria-live="polite">
          {multi.length} selected
        </p>
      )}
      {error && (
        <p id="answer-error" role="alert" className="alerith-error">
          {error}
        </p>
      )}
      {pending && (
        <div
          className="alerith-loading"
          role="status"
          aria-label={editing ? 'Updating your answer' : 'Preparing the next screen'}
        >
          <GrowthRings />
          <span className="alerith-loading-line" />
        </div>
      )}
      <button
        type="submit"
        className="alerith-primary"
        disabled={pending || !acceptsAnswer(question, value)}
      >
        {editing ? 'Save answer' : 'Continue'}
      </button>
      {question.optional && (
        <button
          type="button"
          className="alerith-secondary self-center"
          disabled={pending}
          onClick={() => void advance('')}
        >
          Skip for now
        </button>
      )}
      {!editing && !pending && (
        <Link
          href={fromProfile ? '/profile#hair-answers' : '/today?later=1'}
          className="alerith-muted self-center py-2 text-sm"
        >
          {fromProfile ? 'Back to Profile' : 'Finish later'}
        </Link>
      )}
    </form>
  );
}
