'use client';

import { useState } from 'react';
import { getProductRoutineLocations, removeProductFromRoutines } from './actions';

export function RemoveFromRoutines({ id, linkedId }: { id: string; linkedId?: string | null }) {
  const [routines, setRoutines] = useState<{ id: string; name: string }[] | null>(null);
  const [error, setError] = useState('');
  async function open() {
    if (routines) return;
    try {
      setRoutines(await getProductRoutineLocations(id, linkedId));
    } catch {
      setError('Couldn’t load your routines. Try again.');
    }
  }

  return (
    <details
      className="mt-3"
      onToggle={(event) => {
        if (event.currentTarget.open) void open();
      }}
    >
      <summary className="cursor-pointer">Remove from routines</summary>
      {error && (
        <p role="alert" className="alerith-error">
          {error}
        </p>
      )}
      {!error && !routines && (
        <p role="status" className="alerith-muted">
          Looking up your routines…
        </p>
      )}
      {routines?.length === 0 && (
        <p className="alerith-muted">This product isn’t assigned to a routine.</p>
      )}
      {!!routines?.length && (
        <form
          className="mt-2 grid gap-2"
          action={removeProductFromRoutines.bind(null, id)}
          onSubmit={(event) => {
            if (
              !window.confirm(
                'Take this product out of the selected routines? You can choose a replacement for each affected step.',
              )
            )
              event.preventDefault();
          }}
        >
          <label>
            Remove from
            <select className="alerith-input" name="routine" required defaultValue="">
              <option value="" disabled>
                Choose your routines
              </option>
              {routines.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
              {routines.length > 1 && <option value="all">All routines using this product</option>}
            </select>
          </label>
          <button className="alerith-secondary" type="submit">
            Remove product from steps
          </button>
        </form>
      )}
    </details>
  );
}
