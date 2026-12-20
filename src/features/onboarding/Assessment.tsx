'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { Currents, GrowthRings, HairSwatch } from '@/components/BrandArt';
import type { HairProfile } from '@/types/domain';
import { acceptsAnswer, questions, styles, textureGroups, type Answers } from './questions';
import { saveAssessment } from './actions';

type Family = keyof typeof textureGroups;

function toggle(answer: string[], option: string) {
  if (answer.includes(option)) return answer.filter((item) => item !== option);
  if (option === 'none' || option === 'unknown') return [option];
  return [...answer.filter((item) => item !== 'none' && item !== 'unknown'), option];
}

export function Assessment({ initial }: { initial: HairProfile | null }) {
  const prior = initial?.assessment?.answers ?? {};
  const firstQuestion = initial?.assessment?.complete
    ? 0
    : questions.findIndex((question) => !acceptsAnswer(question, prior[question.key]));
  const [step, setStep] = useState(Object.keys(prior).length ? firstQuestion : -1);
  const [answers, setAnswers] = useState<Answers>(prior);
  const [profileId, setProfileId] = useState(initial?.id);
  const [value, setValue] = useState<string | string[]>(
    prior[questions[Math.max(0, firstQuestion)]?.key] ?? '',
  );
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [help, setHelp] = useState(false);
  const [family, setFamily] = useState<Family | null>(null);
  const [styleGuide, setStyleGuide] = useState<keyof typeof styles | null>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressOrigin = useRef<{ x: number; y: number } | null>(null);
  const longPressed = useRef(false);
  const transition = useRef<ReturnType<typeof setTimeout> | null>(null);
  const question = questions[step];

  function move(index: number, stored: Answers = answers) {
    setStep(index);
    const answer = stored[questions[index]?.key] ?? '';
    setValue(answer);
    if (questions[index]?.type === 'texture' && Array.isArray(answer)) {
      const match = Object.keys(textureGroups).find((key) =>
        textureGroups[key as Family].some(([pattern]) => answer.includes(pattern)),
      );
      if (match) setFamily(match as Family);
    }
    setHelp(false);
    setStyleGuide(null);
    setError('');
  }

  async function advance(chosen: string | string[] = value) {
    if (!question || pending || !acceptsAnswer(question, chosen)) return;
    const updated = { ...answers, [question.key]: chosen };
    const finishing = step === questions.length - 1;
    setPending(true);
    setError('');
    try {
      const outcome = await saveAssessment(updated, finishing);
      if (outcome.error !== null) {
        setError(outcome.error);
        return;
      }
      setAnswers(outcome.answers);
      setProfileId(outcome.profileId);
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
    if (pending) return;
    if (transition.current) clearTimeout(transition.current);
    setValue(option);
    if (option === 'unknown' && question.guide) {
      setHelp(true);
      return;
    }
    transition.current = setTimeout(
      () => {
        transition.current = null;
        void advance(option);
      },
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 210,
    );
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
          Meet your <em>Signature.</em>
        </h1>
        <p className="alerith-muted">
          Your texture shapes the curves. Your density sets the number of rings. Your strand
          thickness sets the weight of the lines.
        </p>
        <Link href="/today" className="alerith-primary">
          Go to You
        </Link>
      </section>
    );
  }

  const multi = Array.isArray(value) ? value : [];
  const showGuide = help && (question.help || question.guide);
  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-5"
      aria-labelledby="question-title"
      key={question.key}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Previous question"
          className="alerith-secondary !min-w-11 !px-0"
          disabled={pending}
          onClick={() => {
            if (transition.current) clearTimeout(transition.current);
            move(step - 1);
          }}
        >
          ←
        </button>
        <progress
          className="alerith-progress"
          max={questions.length}
          value={step + 1}
          aria-label="Profile questions"
        />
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
        <p className="alerith-label mb-3">{question.section}</p>
        <h1 className="alerith-title" id="question-title">
          {question.title} {question.accent && <em>{question.accent}</em>}
        </h1>
        {question.prompt && <p className="alerith-muted mt-3">{question.prompt}</p>}
      </div>
      {showGuide && (
        <aside className="alerith-panel alerith-water text-sm" aria-label="How to check">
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
      {['multi', 'styles'].includes(question.type) && <Currents kind="flow" />}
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
          <div className="alerith-options" aria-label="Hairstyles">
            {Object.entries(styles).map(([id, style]) => (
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
                {style.label}
              </button>
            ))}
          </div>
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
            question.key === 'name' ? 'given-name' : question.key === 'birthday' ? 'bday' : 'off'
          }
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'answer-error' : undefined}
          onChange={(event) => {
            setValue(event.target.value);
            setError('');
          }}
        />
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
      {(question.type !== 'single' || (value === 'unknown' && question.guide) || error) && (
        <button
          type="submit"
          className="alerith-primary"
          disabled={pending || !acceptsAnswer(question, value)}
        >
          {pending
            ? step === questions.length - 1
              ? 'Building your profile…'
              : 'Saving…'
            : 'Continue'}
        </button>
      )}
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
      <Link href="/today?later=1" className="alerith-muted self-center py-2 text-sm">
        Finish later
      </Link>
    </form>
  );
}
