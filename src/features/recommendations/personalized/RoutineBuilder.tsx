'use client';

import { useActionState, useState } from 'react';
import { Currents } from '@/components/BrandArt';
import { styles, type StyleId } from '@/features/onboarding/questions';
import { saveCatalogRoutine } from '@/features/routines/actions';
import { buildCatalogRoutine, type RoutinePreview } from './actions';
import { stageLabels, type PreviewPick } from './plan';

function Draft({ preview, active }: { preview: RoutinePreview; active: boolean }) {
  const [picks, setPicks] = useState<PreviewPick[]>(preview.picks ?? []);
  const [state, save, pending] = useActionState(saveCatalogRoutine, {});
  const style = preview.style;
  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      <p className="alerith-muted text-sm">
        {preview.rankedBy === 'ai'
          ? 'AI ranked picks from the reviewed catalog.'
          : 'Catalog rules ranked these picks.'}
      </p>
      <ol className="grid gap-3">
        {picks.map((pick, index) => {
          const choices = preview.alternatives?.[pick.stage] ?? [];
          return (
            <li key={pick.stage} className="alerith-panel">
              <p className="alerith-label">
                {index + 1} · {stageLabels[pick.stage]}
              </p>
              <a
                className="alerith-inline my-2 block font-semibold"
                href={pick.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                {pick.brand} {pick.name}
              </a>
              <p className="alerith-muted text-sm">{pick.explanation}</p>
              {choices.length > 1 && (
                <label className="mt-3 block text-sm">
                  Swap this product
                  <select
                    className="alerith-input"
                    value={pick.productId}
                    onChange={(event) => {
                      const replacement = choices.find(
                        (choice) => choice.productId === event.target.value,
                      );
                      if (replacement)
                        setPicks(
                          picks.map((current) =>
                            current.stage === pick.stage ? replacement : current,
                          ),
                        );
                    }}
                  >
                    {choices
                      .filter(
                        (choice) =>
                          choice.productId === pick.productId ||
                          !picks.some(
                            (other) =>
                              pick.stage !== other.stage && choice.productId === other.productId,
                          ),
                      )
                      .map((choice) => (
                        <option key={choice.productId} value={choice.productId}>
                          {choice.brand} · {choice.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}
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
}: {
  shedding: boolean;
  hasActiveRoutine: boolean;
  preferredStyles?: StyleId[];
}) {
  const [preview, build, pending] = useActionState<RoutinePreview, FormData>(
    buildCatalogRoutine,
    {},
  );
  const additional = (Object.keys(styles) as StyleId[]).filter(
    (style) => !preferredStyles.includes(style),
  );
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
          <select className="alerith-input" name="style" defaultValue={preferredStyles[0]}>
            <optgroup label="Your styles">
              {preferredStyles.map((style) => (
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
      {preview.error && !pending && (
        <p role="status" className="alerith-error">
          {preview.error}
        </p>
      )}
      {preview.picks && !pending && (
        <Draft key={preview.requestId} preview={preview} active={hasActiveRoutine} />
      )}
    </section>
  );
}
