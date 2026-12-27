'use client';

import { useActionState, useState } from 'react';
import { editRoutineAssignment, loadRoutinePicks } from './actions';
import {
  stageLabels,
  washStages,
  type PreviewPick,
  type WashStage,
} from '@/features/recommendations/personalized/plan';
import type { OwnedProduct } from '@/features/inventory/data';
import type { StyleId } from '@/features/onboarding/questions';

export function RoutineStepEditor({
  routine,
  step,
  stage,
  style,
  owned,
  existing,
  removable,
}: {
  routine: string;
  step?: string;
  stage?: WashStage;
  style: StyleId;
  owned: Pick<OwnedProduct, 'id' | 'brand' | 'name' | 'use_for'>[];
  existing: string[];
  removable?: boolean;
}) {
  const [selected, setSelected] = useState<WashStage | ''>(stage ?? '');
  const [picks, setPicks] = useState<PreviewPick[]>([]);
  const [position, setPosition] = useState(0);
  const [loading, setLoading] = useState(false);
  const [looked, setLooked] = useState(false);
  const [lookupError, setLookupError] = useState(false);
  const [state, submit, pending] = useActionState<{ error?: string; saved?: boolean }, FormData>(
    editRoutineAssignment.bind(null, routine, step ?? null),
    {},
  );
  const pick = picks[position];

  async function recommend() {
    if (!selected || loading) return;
    if (picks.length > 1) {
      setPosition((previous) => (previous + 1) % picks.length);
      return;
    }
    setLoading(true);
    setLookupError(false);
    try {
      setPicks(await loadRoutinePicks(style, selected));
      setPosition(0);
    } catch {
      setLookupError(true);
    } finally {
      setLoading(false);
      setLooked(true);
    }
  }

  return (
    <form className="mt-3 grid gap-2" action={submit}>
      {stage ? (
        <input type="hidden" name="stage" value={stage} />
      ) : (
        <label>
          Step to add
          <select
            className="alerith-input"
            name="stage"
            disabled={loading || pending}
            required
            value={selected}
            onChange={(event) => {
              setSelected(event.target.value as WashStage);
              setPicks([]);
              setPosition(0);
              setLooked(false);
              setLookupError(false);
            }}
          >
            <option value="">Choose a step</option>
            {washStages
              .filter((id) => !existing.includes(id))
              .map((id) => (
                <option key={id} value={id}>
                  {stageLabels[id]}
                </option>
              ))}
          </select>
        </label>
      )}
      <div className="grid gap-2">
        {pick && (
          <div>
            <p className="font-semibold">
              {pick.brand} {pick.name}
            </p>
            <p className="alerith-muted text-sm">{pick.explanation}</p>
          </div>
        )}
        {lookupError && (
          <p role="alert" className="alerith-error">
            Suggestions couldn’t load. Try again.
          </p>
        )}
        {looked && !pick && !lookupError && (
          <p className="alerith-muted text-sm">No approved pick for this step.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="alerith-secondary"
            disabled={!selected || loading || pending}
            onClick={recommend}
          >
            {loading ? 'Looking…' : picks.length > 1 ? 'Try another' : 'Get a recommendation'}
          </button>
          {pick && (
            <button
              className="alerith-primary"
              type="submit"
              name="product"
              value={pick.productId}
              disabled={pending}
            >
              {step ? 'Use this instead' : 'Add this step'}
            </button>
          )}
        </div>
      </div>
      {owned
        .filter((item) => item.use_for === selected)
        .map((item) => (
          <button
            key={item.id}
            className="alerith-secondary"
            name="product"
            value={'owned:' + item.id}
            type="submit"
            disabled={pending}
          >
            {'Use my ' + item.name}
          </button>
        ))}
      {removable && (
        <button
          className="alerith-secondary"
          name="product"
          value="remove"
          type="submit"
          disabled={pending}
          onClick={(event) => {
            if (!window.confirm('Remove this optional step from this routine?'))
              event.preventDefault();
          }}
        >
          Remove step
        </button>
      )}
      {state.error && (
        <p role="alert" className="alerith-error">
          {state.error}
        </p>
      )}
      {state.saved && (
        <p role="status" className="alerith-muted text-sm">
          Routine updated.
        </p>
      )}
    </form>
  );
}
