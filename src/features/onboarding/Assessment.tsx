'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from 'react';
import { Currents, GrowthRings, HairSwatch } from '@/components/BrandArt';
import type { HairProfile } from '@/types/domain';
import {
  acceptsAnswer,
  editableAnswers,
  questionTopic,
  questions,
  relevantQuestion,
  dependentQuestions,
  normalizeConditionalAnswers,
  styleCategories,
  styles,
  textureGroups,
  type Answers,
} from './questions';
import { questionWhy } from './guidance';
import { ZipCityPicker } from './ZipCityPicker';
import { cityContext } from './city-context';
import { resolveCityClimate, type ClimateResult } from './location-action';
import { SignatureReveal } from './SignatureReveal';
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
  'Your growth': 'Your concerns and aspirations',
};

function toggleTexture(answer: string[], pattern: string) {
  if (answer.includes(pattern)) return answer.filter((item) => item !== pattern);
  return toggle(answer.filter((item) => pattern.length === 1 ? item[0] !== pattern : item !== pattern[0]), pattern);
}

function selectedFamily(answer: string | string[]) {
  return (
    (Object.keys(textureGroups) as Family[]).find(
      (key) =>
        Array.isArray(answer) && textureGroups[key].some(([pattern]) => answer.includes(pattern)),
    ) ?? null
  );
}

function QuizDialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="alerith-panel alerith-water alerith-quiz-dialog" aria-label={title} onCancel={(event) => { event.preventDefault(); close(); }}>
    <div className="grid gap-3"><h2 className="text-xl font-semibold">{title}</h2>{children}<button type="button" className="alerith-secondary" onClick={close}>Close</button></div>
  </dialog>;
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
    (question) => relevantQuestion(question, prior) && !acceptsAnswer(question, prior[question.key]),
  );
  const firstQuestion = editing ? editIndex : initial?.assessment?.complete ? -2 : unanswered;
  const [step, setStep] = useState(editing || (Object.keys(prior).length && !initial?.assessment?.complete) ? firstQuestion : -2);
  const [version,setVersion]=useState(initial?.updatedAt);
  const [followups,setFollowups]=useState<string[]>([]);
  const [savedParent,setSavedParent]=useState(edit??'');
  const [answers, setAnswers] = useState<Answers>(prior);
  const [profileId, setProfileId] = useState(initial?.id);
  const [value, setValue] = useState<string | string[]>(
    prior[questions[Math.max(0, firstQuestion)]?.key] ?? '',
  );
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [help, setHelp] = useState(false);
  const [confirmChoice, setConfirmChoice] = useState<string | string[] | null>(null);
  const [family, setFamily] = useState<Family | null>(() => selectedFamily(value));
  const [phase, setPhase] = useState<string | null>(null);
  const [climateResult, setClimateResult] = useState<ClimateResult | null>(null);
  const [climatePending, setClimatePending] = useState(false);
  const [styleGuide, setStyleGuide] = useState<keyof typeof styles | null>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressOrigin = useRef<{ x: number; y: number } | null>(null);
  const longPressed = useRef(false);
  const question = questions[step];

  function move(index: number, stored: Answers = answers) {
    const direction = index < step ? -1 : 1;
    if (!editing) while (index >= 0 && index < questions.length && !relevantQuestion(questions[index], stored)) index += direction;
    setStep(index);
    const next = questions[index];
    const answer = stored[next?.key] ?? (next?.key === 'climate' && cityContext(stored.city) ? ['humid', 'sunny'] : '');
    setValue(answer);
    if (questions[index]?.type === 'texture') setFamily(selectedFamily(answer));
    setHelp(false);
    setStyleGuide(null);
    setError('');
  }

  async function advance(chosen: string | string[] = value, confirmed = false) {
    if (!question || pending || !acceptsAnswer(question, chosen)) return;
    if (editing && !followups.length && JSON.stringify(chosen) === JSON.stringify(prior[question.key])) {
      router.push('/profile#answer-'+encodeURIComponent(savedParent||question.key),{scroll:false});
      return;
    }
    if (editing && !confirmed && !['name', 'birthday', 'gender'].includes(question.key)) {
      setConfirmChoice(chosen);
      return;
    }
    const updated = normalizeConditionalAnswers({...answers,[question.key]:chosen},JSON.stringify(answers[question.key])!==JSON.stringify(chosen)?question.key:undefined);
    const skipReason = question.key === 'allergies' && Array.isArray(chosen) && chosen.includes('none') && !editing;
    if (skipReason) updated.avoidanceMode = 'na';
    const finishing = step === questions.length - 1 || skipReason;
    setPending(true);
    setError('');
    try {
      const outcome = editing
        ? await editAssessmentAnswer(question.key, chosen, version)
        : await saveAssessment(updated, finishing);
      if (outcome.error !== null) {
        setError(outcome.error);
        return;
      }
      setAnswers(outcome.answers);
      setProfileId(outcome.profileId);
      if (editing) {
        setVersion(outcome.updatedAt);
        const nextKeys=[...new Set([...dependentQuestions(question.key,outcome.answers),...followups.filter(k=>k!==question.key)])].filter(k=>questions.some(q=>q.key===k&&relevantQuestion(q,outcome.answers)));
        if(nextKeys.length){setSavedParent(savedParent||question.key);setFollowups(nextKeys);move(questions.findIndex(q=>q.key===nextKeys[0]),outcome.answers);return;}
        router.replace('/profile?saved=answer#answer-'+encodeURIComponent(savedParent||question.key),{scroll:false});
        return;
      }
      if(finishing){router.replace('/onboarding?reveal=1');return;}
      const next = questions[step + 1];
      if (next && next.section !== question.section) setPhase(question.section);
      move(skipReason ? questions.length : step + 1, outcome.answers);
    } catch {
      setError('Your answer couldn’t be saved. Try again.');
    } finally {
      setPending(false);
    }
  }

  async function lookupClimate() {
    if (climatePending || typeof answers.city !== 'string') return;
    setClimatePending(true);
    try {
      const result = await resolveCityClimate(answers.city);
      setClimateResult(result);
      if (result.suggestions?.length && !answers.climate) setValue(previous=>Array.isArray(previous)&&previous.length?previous:result.suggestions!);
    } catch { setClimateResult({ message: 'Climate lookup is unavailable. Choose the conditions you experience.' }); }
    finally { setClimatePending(false); }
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

  if(step===-2)return <section className="alerith-quiz-screen alerith-water alerith-ceremony flex flex-col gap-5 text-center"><GrowthRings animate/><p className="alerith-label">alerith · rooted in you.</p><h1 className="alerith-title">Hair care, <em>made for you.</em></h1><p className="alerith-muted">Understand what makes your hair yours. Tell us about your world, your strands and the way you love to wear them. We’ll turn those details into personal insights and a routine shaped around your goals.</p><button className="alerith-primary mt-auto" type="button" onClick={()=>move(-1)}>Start the journey</button></section>;
  if (step < 0)
    return (
      <section className="alerith-water alerith-quiz-screen alerith-quiz-welcome alerith-ceremony px-6 py-10 sm:px-8">
        {fromProfile && (
          <Link href="/profile" className="alerith-secondary">
            Back to Profile
          </Link>
        )}
        <button type="button" className="alerith-secondary self-start" onClick={()=>move(-2)}>←</button><Currents kind="roots" />
        <h1 className="alerith-title mt-5">
          Let’s get to <em>your roots.</em>
        </h1>
        <p className="alerith-muted my-4">
          Tell us a little about yourself, your hair and how you wear it.
        </p>
        <button type="button" className="alerith-primary w-full mt-auto" onClick={() => move(0)}>
          Start hair profile
        </button>
      </section>
    );
  if (phase && question) {
    return (
      <section className="alerith-panel alerith-water alerith-step alerith-quiz-screen alerith-ceremony grid gap-4 text-center">
        <button type="button" className="alerith-secondary justify-self-start" aria-label="Previous question" onClick={() => {setPhase(null);move(step-1);}}>←</button>
        <div className="alerith-ceremony"><GrowthRings animate /></div>
        <p className="alerith-label">{phase} complete</p>
        <h1 className="alerith-title">{phase === 'Your world' ? 'Good hair days begin with understanding.' : 'Every strand tells a story.'}</h1>
        <p className="alerith-muted">{phase === 'Your world' ? 'From the water you wash with to the world you live in, the little things matter.' : 'Your texture and habits help shape care that fits your life.'}</p>
        <button type="button" className="alerith-primary" onClick={() => setPhase(null)}>
          Continue to {question.section.toLowerCase()}
        </button>
        <p className="alerith-muted text-sm">{phases[question.section]}</p>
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
      porosity: answers.porosity,
      density: answers.density,
      thickness: answers.thickness,
      curlPattern: (answers.patterns as string[] | undefined)?.[0],
      assessment: { answers, complete: true },
    } as HairProfile;
    return <SignatureReveal profile={profile} />;
  }

  const multi = Array.isArray(value) ? value : [];
  const orderedStyles=styleCategories;
  const showGuide = help;
  return (
    <form
      onSubmit={submit}
      className={`alerith-quiz-screen alerith-step flex flex-col gap-5 ${question.section === 'Your nature' ? 'alerith-panel alerith-water' : question.section === 'Your growth' ? 'alerith-panel alerith-olive' : ''}`}
      aria-busy={pending}
      aria-labelledby="question-title"
      key={question.key}
    >
      <div className="flex items-center gap-3">
        {editing || (fromProfile && step === 0) ? (
          <Link href={'/profile#answer-'+encodeURIComponent(savedParent||question.key)} scroll={false} className="alerith-secondary shrink-0">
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
        {!question.guide && (!question.prompt || question.key === 'sport') && questionWhy[question.key] && (
          <button
            type="button"
            className="alerith-secondary !min-w-11 !px-0"
            aria-label="Why this matters and how to tell"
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
        <QuizDialog title="A little guidance" close={() => setHelp(false)}>
          <p className="alerith-label">Why this matters</p>
          <p>{questionWhy[question.key]}</p>
          {question.guide && <p className="alerith-label">How to tell</p>}
          {question.help && <p>{question.help}</p>}
          {question.guide && (
            <ol className="mt-2 list-decimal space-y-2 pl-4">
              {question.guide.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
          )}
        </QuizDialog>
      )}
      {!showGuide && question.guide && (
        <button type="button" className="alerith-secondary self-start text-sm" onClick={() => setHelp(true)}>
          ⓘ Not sure how to tell? Here’s a tip.
        </button>
      )}
      {['multi', 'styles', 'texture'].includes(question.type) && (
        <p className="alerith-muted text-sm">Choose all that apply.</p>
      )}
      {['climate', 'goals', 'styles', 'treatments'].includes(question.key) && (
        question.key==='styles'?<svg viewBox="0 0 360 142" className="current-art" aria-hidden="true">{Array.from({length:9},(_,i)=><path key={i} d={Array.from({length:81},(_,j)=>{const a=j*Math.PI/40,r=12+(i%3)*7;const v=r*(1+.42*Math.cos(5*a));return (j?'L':'M')+(30+i*38+v*Math.cos(a))+','+(70+30*Math.sin(i*1.1)+v*Math.sin(a));}).join(' ')+'Z'} fill="none" stroke={['#FFB88A','#337B8D','#D9F35B'][i%3]} strokeWidth="1.3"/>)}</svg>:<Currents
          kind={
            question.key === 'treatments' ? 'roots' : 'flow'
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
                  onClick={() => setValue(toggleTexture(multi, pattern))}
                >
                  {pattern.length > 1 && !/^[34]/.test(pattern) ? <HairSwatch pattern={pattern} /> : <span aria-hidden="true">{pattern}</span>}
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
            className="alerith-chip self-start"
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
            <details key={label} className="alerith-panel grid gap-2">
              <summary className="cursor-pointer font-semibold">{label}{ids.some(id=>multi.includes(id))?' · '+ids.filter(id=>multi.includes(id)).length+' selected':''}</summary>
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
            </details>
          ))}
          <details className="alerith-muted text-sm">
            <summary className="cursor-pointer">Explore hairstyle descriptions</summary>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {Object.entries(styles).filter(([id])=>id!=='straight_down').map(([id, style]) => (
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
      {question.key === 'city' && <ZipCityPicker value={typeof value==='string'?value:''} onChange={setValue}/>}
      {question.key !== 'city' && (question.type === 'text' || question.type === 'date') && (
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
      {question.key === 'climate' && !cityContext(answers.city) && typeof answers.city === 'string' && answers.city.trim().length > 2 && (
        <div className="alerith-panel grid gap-2">
          <button type="button" className="alerith-secondary" disabled={climatePending} onClick={() => void lookupClimate()}>{climatePending ? 'Checking local climate…' : 'Suggest my climate'}</button>
          <p className="alerith-muted text-sm">Optional: uses your city and country, not your address.</p>
          {climateResult && <p role="status" className="alerith-muted text-sm">{climateResult.message}</p>}
          {climateResult?.source && <p className="alerith-muted text-xs">Climate data: NASA POWER. Location: GeoNames / Zippopotam.us or Open-Meteo. Suggestions are editable.</p>}
        </div>
      )}
      {question.key === 'climate' && cityContext(answers.city) && (
        <p className="alerith-muted text-sm">
          {cityContext(answers.city)?.climate} Suggested answers can be changed.
        </p>
      )}
      {question.key === 'water' && !cityContext(answers.city) && (
        <p className="alerith-muted text-sm">Alerith does not yet have a verified hardness value for your area. It will not guess. If you know your water’s hardness, select it; otherwise choose Not sure.</p>
      )}
      {question.key === 'water' && cityContext(answers.city) && (
        <p className="alerith-muted text-sm">
          {cityContext(answers.city)?.water}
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
      {confirmChoice !== null && (
        <QuizDialog title="Update your hair profile?" close={() => setConfirmChoice(null)}>
          <p>Your updated answers may change your growth signature, routine recommendations and Grove matches. Your saved routines stay yours.</p>
          <button type="button" className="alerith-primary" onClick={() => { const chosen = confirmChoice; setConfirmChoice(null); void advance(chosen, true); }}>Save changes</button>
        </QuizDialog>
      )}
      {error && (
        <p id="answer-error" role="alert" className="alerith-error">
          {error}
        </p>
      )}
      {pending && !editing && (step === questions.length - 1 || (question.key === 'allergies' && multi.includes('none'))) && (
        <div className="alerith-final-loading" role="status"><GrowthRings animate /><h2 className="alerith-title">Connecting the little details…</h2><p className="alerith-muted">Understanding your hair and preparing your insights.</p><span className="alerith-loading-line" /></div>
      )}
      {pending && editing && <p role="status" className="alerith-muted text-sm">Saving your answer…</p>}
      <button
        type="submit"
        className="alerith-primary mt-auto"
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
