'use client';

import { useActionState } from 'react';

import { Card } from '@/components/Card';
import { saveCatalogRoutine } from '@/features/routines/actions';
import { buildCatalogRoutine, type RoutinePreview } from './actions';
import { stageLabels, type PreviewPick } from './plan';

const primary =
  'rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60';

function ActivateForm({
  picks,
  hasActiveRoutine,
}: {
  picks: PreviewPick[];
  hasActiveRoutine: boolean;
}) {
  const [state, activate, pending] = useActionState(saveCatalogRoutine, {});
  const payload = JSON.stringify(
    picks.map(({ stage, productId, reason }) => ({ stage, productId, reason })),
  );

  return (
    <form action={activate} className="flex flex-col items-start gap-3">
      <input type="hidden" name="picks" value={payload} />
      {hasActiveRoutine && (
        <label className="flex items-start gap-2 text-sm text-zinc-700">
          <input type="checkbox" name="replace" value="yes" required className="mt-1" />
          Replace my active routine
        </label>
      )}
      <button type="submit" className={primary} disabled={pending}>
        {pending ? 'Activating…' : 'Activate routine'}
      </button>
      {state.error && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function RoutineBuilder({
  shedding,
  hasActiveRoutine,
}: {
  shedding: boolean;
  hasActiveRoutine: boolean;
}) {
  const [preview, build, pending] = useActionState<RoutinePreview, FormData>(
    buildCatalogRoutine,
    {},
  );

  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h2 className="font-semibold text-zinc-900">Your wash routine</h2>
        <p className="mt-1 text-sm text-zinc-600">
          Get product picks for an air-dry wash routine based on your hair profile.
        </p>
      </div>
      {shedding && (
        <p className="rounded-lg bg-violet-50 p-3 text-sm text-zinc-700">
          These picks cover everyday wash care. For concerns about shedding, thinning or hair loss,
          talk with a healthcare professional.
        </p>
      )}
      <form action={build}>
        <button type="submit" className={primary} disabled={pending}>
          {pending
            ? 'Building your routine…'
            : preview.picks
              ? 'Rebuild routine'
              : 'Build my routine'}
        </button>
      </form>
      {preview.error && (
        <p role="alert" className="text-sm text-red-700">
          {preview.error}
        </p>
      )}
      {preview.picks && !pending && (
        <div className="flex flex-col gap-3" aria-live="polite">
          {preview.picks.length > 0 && (
            <>
              <p className="text-sm text-zinc-500">
                {preview.rankedBy === 'ai'
                  ? 'AI ranked picks from the reviewed catalog.'
                  : 'Catalog rules ranked these picks.'}
              </p>
              <ol className="flex flex-col gap-3">
                {preview.picks.map((pick) => (
                  <li key={pick.stage} className="border-t border-zinc-100 pt-3">
                    <p className="text-xs font-semibold text-zinc-500">{stageLabels[pick.stage]}</p>
                    <a
                      href={pick.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-violet-700 underline-offset-2 hover:underline"
                    >
                      {pick.brand} {pick.name}
                    </a>
                    <p className="text-sm text-zinc-600">{pick.explanation}</p>
                  </li>
                ))}
              </ol>
            </>
          )}
          {!!preview.unavailableStages?.length && (
            <p className="text-sm text-zinc-600">
              No eligible picks for these steps:{' '}
              {preview.unavailableStages
                .map((stage) => stageLabels[stage].toLowerCase())
                .join(', ')}
              .
            </p>
          )}
          {preview.canActivate ? (
            <ActivateForm picks={preview.picks} hasActiveRoutine={hasActiveRoutine} />
          ) : (
            <p className="text-sm text-zinc-600">
              You need a cleanser and a rinse-out conditioner or mask before activating this
              routine.
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
