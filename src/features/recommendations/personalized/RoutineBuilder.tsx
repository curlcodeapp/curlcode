'use client';

import Link from 'next/link';
import { startTransition, useActionState, useState, type FormEvent } from 'react';
import { Currents, GrowthRings, RoutineSprout } from '@/components/BrandArt';
import { CatalogPhoto } from '@/components/CatalogPhoto';
import { styles, type StyleId } from '@/features/onboarding/questions';
import { loadRoutinePicks, saveCatalogRoutine } from '@/features/routines/actions';
import { CatalogLookup } from '@/features/inventory/CatalogLookup';
import { ProductRoleFields } from '@/features/inventory/ProductRoleFields';
import { saveOwnedProduct } from '@/features/inventory/actions';
import type { OwnedProduct } from '@/features/inventory/data';
import { buildCatalogRoutine, type RoutinePreview } from './actions';
import { stageLabels, washStages, type PreviewPick, type WashStage } from './plan';
import {frDefinitions} from '@/config/fr-definitions';

type OwnedChoice = Pick<OwnedProduct, 'id' | 'name' | 'brand' | 'use_for' | 'catalog_product_id'>;
type StepDraft = {
  stage: WashStage;
  pick?: PreviewPick;
  owned?: OwnedChoice;
  options: PreviewPick[];
};

function OwnedEntry({
  stage,
  onAdded,
}: {
  stage: WashStage;
  onAdded: (product: OwnedChoice) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError('');
    setPending(true);
    try {
      const result = await saveOwnedProduct(new FormData(event.currentTarget));
      if ('error' in result && result.error) {
        setError(result.error);
        return;
      }
      if (!('product' in result) || result.product.use_for !== stage) {
        setError('This product is already in your collection under another step.');
        return;
      }
      onAdded(result.product);
    } catch {
      setError('That didn’t save. Try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={add} className="mt-3 grid gap-2">
      <CatalogLookup />
      <label>
        Product name <input className="alerith-input" name="name" maxLength={120} />
      </label>
      <label>
        Brand <input className="alerith-input" name="brand" maxLength={100} />
      </label>
      <ProductRoleFields fixedStage={stage} />
      <button type="submit" className="alerith-primary" disabled={pending}>
        {pending ? 'Adding…' : 'Add to this routine'}
      </button>
      {error && (
        <p role="alert" className="alerith-error">
          {error}
        </p>
      )}
    </form>
  );
}

function Draft({
  preview,
  active,
  owned,
}: {
  preview: RoutinePreview;
  active: boolean;
  owned: OwnedChoice[];
}) {
  const [steps, setSteps] = useState<StepDraft[]>(() =>
    (preview.plannedStages ?? []).map((stage) => ({
      stage,
      pick: preview.picks?.find((pick) => pick.stage === stage),
      options: preview.alternatives?.[stage] ?? [],
    })),
  );
  const [collection, setCollection] = useState(owned);
  const [view, setView] = useState<'intro' | 'own' | 'picks'>(preview.manual?'own':'intro');
  const [slide,setSlide]=useState(-1);
  const [adding, setAdding] = useState<WashStage | null>(null);
  const [entry, setEntry] = useState<WashStage | null>(null);
  const [error, setError] = useState('');
  const [state, save, pending] = useActionState(saveCatalogRoutine, {});
  const style = preview.style;
  if (!style) return null;
  const heat = styles[style].finish === 'heat';
  const collected = steps.flatMap(({ stage, pick, owned }) => {
    const productId = owned ? 'owned:' + owned.id : pick?.productId;
    return productId ? [{ stage, productId }] : [];
  });
  const ready =
    collected.some(({ stage }) => stage === 'cleanse') &&
    collected.some(({ stage }) => stage === 'condition' || stage === 'deep_condition') &&
    (!heat || collected.some(({ stage }) => stage === 'heat_protect'));

  function setStep(stage: WashStage, assignment: Partial<StepDraft>) {
    setSteps((current) =>
      current.map((step) => (step.stage === stage ? { ...step, ...assignment } : step)),
    );
  }

  async function addStep(stage: WashStage) {
    if (adding || steps.some((item) => item.stage === stage) || !style) return;
    setAdding(stage);
    setError('');
    try {
      const options = await loadRoutinePicks(style, stage);
      setSteps((current) => [
        ...current,
        {
          stage,
          options,
          pick: undefined,
        },
      ]);
    } catch {
      setError('Couldn’t load that step. Try again.');
    } finally {
      setAdding(null);
    }
  }

  return (
    <div className="flex flex-col gap-4" aria-live="polite" data-ranking={preview.rankedBy}>
      <div className="alerith-routine-reveal grid gap-3">
        <p className="alerith-label">Rooted in you</p>
        <h2 className="alerith-title">Your {styles[style].label.toLowerCase()} <em>routine.</em></h2>
        <Currents kind="roots" />
        {preview.summary && <p className="alerith-routine-story">{preview.summary}</p>}
      </div>
      {view === 'intro' ? (
        <section className="alerith-panel alerith-water alerith-ceremony grid gap-3" key={slide}>
          {slide<0?<><h3 className="alerith-title">Find your <em>flow.</em></h3><p>Here is how we’ll take your hair from wash day to your chosen look. Discover the steps, the products and why they belong.</p></>:<><p className="alerith-label">Step {slide+1} of {steps.length} · {stageLabels[steps[slide].stage]}</p>{steps[slide].pick?<><CatalogPhoto src={steps[slide].pick?.imageUrl} alt={steps[slide].pick?.name??''}/><h3 className="font-semibold">{steps[slide].pick?.brand} {steps[slide].pick?.name}</h3><p className="alerith-muted">{steps[slide].pick?.explanation}</p></>:<p>A reviewed match for this step is not available yet.</p>}</>}
          <div className="flex gap-2">{slide>=0&&<button type="button" className="alerith-secondary" onClick={()=>setSlide(slide-1)}>Back</button>}<button type="button" className="alerith-primary" onClick={()=>slide+1>=steps.length?setView('picks'):setSlide(slide+1)}>{slide<0?'Discover my steps':slide+1>=steps.length?'Go to my routine':'Next step'}</button></div>
        </section>
      ) : (
        <>
          <ol className="grid gap-3">
            {steps.map(({ stage, pick, owned, options }, index) => {
              const eligibleOptions = options.filter(
                (option) =>
                  !steps.some(
                    (other) =>
                      other.stage !== stage &&
                      (other.pick?.productId === option.productId ||
                        other.owned?.catalog_product_id === option.productId),
                  ),
              );
              const next =
                eligibleOptions[
                  (1 +
                    eligibleOptions.findIndex((option) => option.productId === pick?.productId)) %
                    eligibleOptions.length
                ];

              const ownedOptions = collection.filter(
                (item) =>
                  item.use_for === stage &&
                  !steps.some(
                    (other) =>
                      other.stage !== stage &&
                      (other.owned?.id === item.id ||
                        other.pick?.productId === item.catalog_product_id),
                  ),
              );
              return (
                <li key={stage} className="alerith-panel alerith-routine-step" style={{ animationDelay: `${Math.min(index, 6) * 100}ms` }}>
                  <RoutineSprout step={index} />
                  <p className="alerith-label">
                    {index + 1} · {stageLabels[stage]}
                  </p>
                  {owned ? (
                    <>
                      <h3 className="my-2 font-semibold">
                        {owned.brand} {owned.name}
                      </h3>
                      <p className="alerith-muted text-sm">From your collection.</p>
                    </>
                  ) : pick ? (
                    <>
                      <div className="flex items-start gap-3">
                        <CatalogPhoto src={pick.imageUrl} alt={pick.name} />
                        <div className="min-w-0 flex-1">
                          <p className="alerith-label mt-2">Why this fits</p>
                          <h3 className="my-2 font-semibold">{pick.brand} {pick.name}</h3>
                          <p className="alerith-muted text-sm">{pick.explanation}</p>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="alerith-muted my-2 text-sm">
                      No reviewed match for {stageLabels[stage].toLowerCase()}.
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {next && next.productId !== pick?.productId && (
                      <button
                        type="button"
                        className="alerith-secondary"
                        onClick={() => setStep(stage, { pick: next, owned: undefined })}
                      >
                        {pick ? 'Try another recommendation' : 'Get a recommendation'}
                      </button>
                    )}
                    {pick && (
                      <a
                        className="alerith-secondary"
                        href={pick.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(event) => {
                          if (!window.confirm('Open this product’s website in a new tab?'))
                            event.preventDefault();
                        }}
                      >
                        Product website
                      </a>
                    )}
                    {view === 'own' && stage !== 'cleanse' &&
                      stage !== 'heat_protect' &&
                      stage !== 'condition' &&
                      stage !== 'deep_condition' && (
                        <button
                          type="button"
                          className="alerith-secondary"
                          onClick={() =>
                            setSteps((current) => current.filter((step) => step.stage !== stage))
                          }
                        >
                          Skip this step
                        </button>
                      )}
                  </div>
                  {view==='own' && <details open={true} className="mt-2">
                    <summary className="cursor-pointer">Use one of my products</summary>
                    {!!ownedOptions.length && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {ownedOptions.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className="alerith-secondary"
                            onClick={() => setStep(stage, { owned: item, pick: undefined })}
                          >
                            {item.brand} {item.name}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      className="alerith-secondary mt-2"
                      type="button"
                      onClick={() => setEntry(entry === stage ? null : stage)}
                    >
                      {entry === stage ? 'Cancel adding a product' : 'Add a product I own'}
                    </button>
                    {entry === stage && (
                      <OwnedEntry
                        stage={stage}
                        onAdded={(item) => {
                          setCollection((current) => [
                            ...current.filter(({ id }) => id !== item.id),
                            item,
                          ]);
                          setStep(stage, { owned: item, pick: undefined });
                          setEntry(null);
                        }}
                      />
                    )}
                  </details>}
                </li>
              );
            })}
          </ol>
          {view==='own' && <label className="alerith-panel">
            Add a routine step
            <select
              className="alerith-input"
              value={adding ?? ''}
              disabled={Boolean(adding)}
              onChange={(event) => {
                if (event.target.value) void addStep(event.target.value as WashStage);
              }}
            >
              <option value="">{adding ? 'Getting suggestions…' : 'Choose a step'}</option>
              {washStages
                .filter(
                  (stage) =>
                    !steps.some((step) => step.stage === stage) &&
                    (heat || stage !== 'heat_protect'),
                )
                .map((stage) => (
                  <option key={stage} value={stage}>
                    {stageLabels[stage]}
                  </option>
                ))}
            </select>
          </label>}
          {preview.coverage && <details className="alerith-panel grid gap-2"><summary className="cursor-pointer font-semibold">What your routine addresses</summary><p className="alerith-muted text-sm">Each priority is checked against the selected products’ reviewed FR evidence. Care guidance may help, but is not a product coverage claim.</p>{preview.coverage.target.map(fr=>{const covered=steps.some(s=>!s.owned&&s.pick?.supportedFrs?.includes(fr));return <p key={fr} className="text-sm">{covered?'✓':'○'} {frDefinitions.find(d=>d.frId===fr)?.uxLabel??fr}{covered?' — product evidence':' — care priority to review'}</p>;})}{preview.careNotes?.map(n=><p key={n.fr} className="alerith-muted text-sm">{n.note}</p>)}</details>}
          {error && (
            <p role="alert" className="alerith-error">
              {error}
            </p>
          )}
          {!!preview.unavailableStages?.length && (
            <p className="alerith-muted text-sm">
              No eligible picks for{' '}
              {preview.unavailableStages
                .map((stage) => stageLabels[stage].toLowerCase())
                .join(', ')}{' '}
              in the first draft.
            </p>
          )}
          <form action={save} className="grid gap-3">
            <input type="hidden" name="picks" value={JSON.stringify(collected)} />
            <input type="hidden" name="style" value={style} />
            <input type="hidden" name="requestId" value={preview.requestId} />
            <label>
              Routine nickname{' '}
              <input
                className="alerith-input"
                name="name"
                placeholder={styles[style].label}
                maxLength={70}
              />
            </label>
            {active ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="replace" value="yes" /> Make this my active routine
              </label>
            ) : (
              <input type="hidden" name="replace" value="yes" />
            )}
            {!ready && (
              <p className="alerith-muted text-sm">
                Choose a cleanser, a conditioner and heat protection if you use hot tools.
              </p>
            )}
            <button type="submit" className="alerith-primary" disabled={pending || !ready}>
              {pending ? 'Saving…' : 'Save routine'}
            </button>
            {state.error && (
              <p role="alert" className="alerith-error">
                {state.error}
              </p>
            )}
          </form>
        </>
      )}
    </div>
  );
}

export function RoutineBuilder({
  shedding,
  hasActiveRoutine,
  preferredStyles = ['wash_and_go'],
  initialStyle,
  owned = [],
}: {
  shedding: boolean;
  hasActiveRoutine: boolean;
  preferredStyles?: StyleId[];
  initialStyle?: StyleId;
  owned?: OwnedChoice[];
}) {
  const [preview, build, pending] = useActionState<RoutinePreview, FormData>(
    buildCatalogRoutine,
    {},
  );
  const [selectedStyle, setSelectedStyle] = useState<StyleId>(
    initialStyle==='straight_down'?'air_dry':initialStyle ?? (preferredStyles[0]==='straight_down'?'air_dry':preferredStyles[0]) ?? 'wash_and_go',
  );
  const visiblePreferred=preferredStyles.filter(s=>s!=='straight_down');
  const additional = (Object.keys(styles) as StyleId[]).filter(
    (style) => style!=='straight_down'&&!visiblePreferred.includes(style),
  );
  return (
    <section className="flex flex-col gap-4">
      <Link href="/routines" className="alerith-secondary self-start">← Exit routine builder</Link><Currents />
      {shedding && (
        <p className="alerith-panel text-sm">
          These picks cover everyday wash care. For concerns about shedding, thinning or hair loss,
          talk with a healthcare professional.
        </p>
      )}
      <form onSubmit={event=>{event.preventDefault();const submitter=(event.nativeEvent as SubmitEvent).submitter;const fd=new FormData(event.currentTarget);fd.set('style',selectedStyle);fd.set('mode',submitter instanceof HTMLButtonElement?submitter.value:'generated');startTransition(()=>build(fd));}} className="alerith-panel alerith-water flex flex-col gap-4"><input type="hidden" name="style" value={selectedStyle}/>
        <label>
          How are you wearing your hair?
          <select
            className="alerith-input"
            value={selectedStyle}
            onChange={(event) => setSelectedStyle(event.target.value as StyleId)}
          >
            <optgroup label="Your styles">
              {visiblePreferred.map((style) => (
                <option key={style} value={style}>
                  {styles[style].label}
                </option>
              ))}
            </optgroup>
            <optgroup label="More ways to wear it">
              {additional.map((style) => (
                <option key={style} value={style}>
                  {styles[style].label}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <button type="submit" name="mode" value="generated" className="alerith-primary" disabled={pending}>
          {pending
            ? 'Building your routine…'
            : preview.picks
              ? 'Rebuild routine'
              : 'Generate my complete routine'}
        </button>
        <button type="submit" name="mode" value="manual" className="alerith-secondary" disabled={pending}>Build my own from scratch</button>
      </form>
      {pending && (
        <div className="alerith-panel alerith-water alerith-loading" role="status">
          <GrowthRings animate />
          <span>Finding your flow…</span>
          <span className="alerith-loading-line" />
        </div>
      )}
      {preview.error && !pending && (
        <div className="grid gap-2"><p role="status" className="alerith-error">{preview.error}</p>{preview.error.includes('ingredient preferences') && <Link className="alerith-secondary self-start" href="/onboarding?edit=avoidanceMode">Review ingredient choices</Link>}</div>
      )}
      {preview.picks && preview.style === selectedStyle && !pending && (
        <Draft key={preview.requestId} preview={preview} active={hasActiveRoutine} owned={owned} />
      )}
    </section>
  );
}
