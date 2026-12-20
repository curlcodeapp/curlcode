'use client';

import { useState } from 'react';
import { setGroveVisibility } from './actions';

export function JoinGrove({
  username,
  suggestions,
}: {
  username: string | null;
  suggestions: string[];
}) {
  const [selected, setSelected] = useState(0);
  const chosen = username ?? suggestions[selected];

  if (!chosen) {
    return <p role="alert">Usernames couldn’t load. Try again shortly.</p>;
  }

  return (
    <form className="alerith-panel grid gap-3" action={setGroveVisibility}>
      <p>Members can see your username and your match score. Your name and answers stay private.</p>
      <input type="hidden" name="visible" value="yes" />
      <input type="hidden" name="username" value={chosen} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="alerith-muted text-sm">Your Grove username</p>
          <p className="text-xl font-semibold" aria-live="polite">
            {chosen}
          </p>
        </div>
        {!username && suggestions.length > 1 && (
          <button
            type="button"
            className="alerith-secondary"
            onClick={() => setSelected((index) => (index + 1) % suggestions.length)}
          >
            Shuffle username
          </button>
        )}
      </div>
      <button type="submit" className="alerith-primary">
        {username ? 'Rejoin The Grove' : 'Join The Grove'}
      </button>
    </form>
  );
}
