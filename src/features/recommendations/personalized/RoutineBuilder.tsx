'use client';

import { useActionState, useState } from 'react';
import { Currents, GrowthRings, RoutineSprout } from '@/components/BrandArt';
import { styles, type StyleId } from '@/features/onboarding/questions';
import { saveCatalogRoutine } from '@/features/routines/actions';
import { buildCatalogRoutine, type RoutinePreview } from './actions';
import { stageLabels, type PreviewPick } from './plan';

// Until the routine persistence migration is installed, only the styles accepted by
// the current save function are offered here. The profile keeps every style answer.
const saveableStyles = new Set<StyleId>([
  'air_dry',
  'wash_and_go',
  'twist_out',
  'braid_out',
  'blow_dry',
  'natural_press',
  'natural_braids_twists',
  'braid_extensions',
  'locs',
  'wig',
  'sew_in',
  'afro',
  'updo',
  'roller_set',
]);

function Draft({ preview, active }: { preview: RoutinePreview; active: boolean }) {
  const [picks, setPicks] = useState<PreviewPick[]>(preview.picks ?? []);
  const [state, save, pending] = useActionState(saveCatalogRoutine, {});
  const style = preview.style;
  return (
    <div className="flex flex-col gap-4" aria-live="polite" data-ranking={preview.rankedBy}>
      {style && (
        <h2 className="text-xl font-semibold">Your {styles[style].label.toLowerCase()} routine</h2>
      )}
      <ol className="grid gap-3">
        {picks.map((pick, index) => {
          const choices = (preview.alternatives?.[pick.stage] ?? []).filter(
            (choice) =>
              !picks.some(
                (other) => pick.stage !== other.stage && choice.productId === other.productId,
              ),
          );
          const currentIndex = choices.findIndex((choice) => choice.productId === pick.productId);
          const next = choices[(1 + currentIndex) % choices.length];
          return (
            <li key={pick.stage} className="alerith-panel">
              <RoutineSprout step={index} />
              <p className="alerith-label">
                {index + 1} · {stageLabels[pick.stage]}
              </p>
              <h3 className="my-2 font-semibold">
                {pick.brand} {pick.name}
              </h3>
              <p className="alerith-muted text-sm">{pick.explanation}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {next && next.productId !== pick.productId && (
                  <button
                    type="button"
                    className="alerith-secondary"
                    onClick={() =>
                      setPicks((current) =>
                        current.map((item) => (item.stage === pick.stage ? next : item)),
                      )
                    }
                  >
                    Try another recommendation
                  </button>
                )}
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
              </div>
            </li>
          );
        })}
      </ol>
      {!!preview.unavailableStages?.length && (
        <p className="alerith-muted text-sm">
          No eligible picks for{' '}
          {preview.unavailableStages.map((stage) => stageLabels[stage].toLowerCase()).join(', ')}.
        </p>
      )}
      {preview.canActivate && style && (
        <form action={save} className="grid gap-3">
          <input
            type="hidden"
            name="picks"
            value={JSON.stringify(
              picks.map(({ stage, productId, reason }) => ({ stage, productId, reason })),
            )}
          />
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
          <button type="submit" className="alerith-primary" disabled={pending}>
            {pending ? 'Saving…' : 'Save routine'}
          </button>
          {state.error && (
            <p role="alert" className="alerith-error">
              {state.error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

export function RoutineBuilder({
  shedding,
  hasActiveRoutine,
  preferredStyles = ['wash_and_go'],
  initialStyle,
}: {
  shedding: boolean;
  hasActiveRoutine: boolean;
  preferredStyles?: StyleId[];
  initialStyle?: StyleId;
}) {
  const [preview, build, pending] = useActionState<RoutinePreview, FormData>(
    buildCatalogRoutine,
    {},
  );
  const preferred = preferredStyles.filter((style) => saveableStyles.has(style));
  const [selectedStyle, setSelectedStyle] = useState<StyleId>(
    initialStyle && saveableStyles.has(initialStyle) ? initialStyle : (preferred[0] ?? 'air_dry'),
  );
  const additional = [...saveableStyles].filter((style) => !preferred.includes(style));
  return (
    <section className="flex flex-col gap-4">
      <Currents />
      {shedding && (
        <p className="alerith-panel text-sm">
          These picks cover everyday wash care. For concerns about shedding, thinning or hair loss,
          talk with a healthcare professional.
        </p>
      )}
      <form action={build} className="alerith-panel alerith-water flex flex-col gap-4">
        <label>
          Which style are you wearing?
          <select
            className="alerith-input"
            name="style"
            value={selectedStyle}
            onChange={(event) => setSelectedStyle(event.target.value as StyleId)}
          >
            <optgroup label="Your styles">
              {preferred.map((style) => (
                <option key={style} value={style}>
                  {styles[style].label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Other styles">
              {additional.map((style) => (
                <option key={style} value={style}>
                  {styles[style].label}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <button type="submit" className="alerith-primary" disabled={pending}>
          {pending
            ? 'Building your routine…'
            : preview.picks
              ? 'Rebuild routine'
              : 'Build my routine'}
        </button>
      </form>
      {pending && (
        <div className="alerith-panel alerith-water alerith-loading" role="status">
          <GrowthRings />
          <span>Building your routine</span>
          <span className="alerith-loading-line" />
        </div>
      )}
      {preview.error && !pending && (
        <p role="status" className="alerith-error">
          {preview.error}
        </p>
      )}
      {preview.picks && preview.style === selectedStyle && !pending && (
        <Draft key={preview.requestId} preview={preview} active={hasActiveRoutine} />
      )}
    </section>
  );
}
