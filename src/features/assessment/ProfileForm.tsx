'use client';

import { useActionState } from 'react';

import { saveHairProfile, type SaveProfileState } from '@/features/assessment/actions';
import {
  curlPatterns,
  goalFocuses,
  goalFocusLabels,
  hairLevels,
  scalpTypes,
  thicknesses,
} from '@/features/assessment/fields';
import type { HairProfile } from '@/types/domain';

const INITIAL_STATE: SaveProfileState = { error: null };

const selectClass =
  'rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 capitalize';

export function ProfileForm({ profile }: { profile: HairProfile | null }) {
  const [state, formAction, pending] = useActionState(saveHairProfile, INITIAL_STATE);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm text-zinc-600">
        Curl pattern
        <select
          name="curlPattern"
          defaultValue={profile?.curlPattern ?? curlPatterns[0]}
          className={selectClass}
        >
          {curlPatterns.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm text-zinc-600">
        Density
        <select
          name="density"
          defaultValue={profile?.density ?? hairLevels[1]}
          className={selectClass}
        >
          {hairLevels.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm text-zinc-600">
        Porosity
        <select
          name="porosity"
          defaultValue={profile?.porosity ?? hairLevels[1]}
          className={selectClass}
        >
          {hairLevels.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm text-zinc-600">
        Thickness
        <select
          name="thickness"
          defaultValue={profile?.thickness ?? thicknesses[1]}
          className={selectClass}
        >
          {thicknesses.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm text-zinc-600">
        Scalp type
        <select
          name="scalpType"
          defaultValue={profile?.scalpType ?? scalpTypes[1]}
          className={selectClass}
        >
          {scalpTypes.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm text-zinc-600">
        Primary focus
        <select
          name="goalFocus"
          defaultValue={profile?.goalFocus ?? 'general'}
          className={selectClass}
        >
          {goalFocuses.map((value) => (
            <option key={value} value={value}>
              {goalFocusLabels[value]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-start gap-2 text-sm text-zinc-600">
        <input
          type="checkbox"
          name="avoidAddedFragrance"
          defaultChecked={profile?.avoidAddedFragrance ?? false}
          className="mt-1"
        />
        Avoid products that list fragrance or parfum
      </label>

      <label className="flex flex-col gap-1 text-sm text-zinc-600">
        Goal notes (optional)
        <input
          name="goal"
          type="text"
          maxLength={240}
          defaultValue={profile?.goal ?? ''}
          placeholder="e.g. Reduce frizz and improve curl definition"
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
        />
      </label>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {profile ? 'Save changes' : 'Save profile'}
      </button>
    </form>
  );
}
