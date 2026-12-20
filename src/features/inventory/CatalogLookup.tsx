'use client';

import { useEffect, useState } from 'react';
import { searchCatalog } from './actions';

type Match = Awaited<ReturnType<typeof searchCatalog>>[number];

export function CatalogLookup() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Match[]>([]);
  const [selected, setSelected] = useState<Match | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (selected || query.trim().length < 2) return;
    let cancelled = false;
    const search = setTimeout(async () => {
      try {
        const matches = await searchCatalog(query);
        if (!cancelled) setResults(matches);
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setPending(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(search);
    };
  }, [query, selected]);

  return (
    <div className="grid gap-2">
      <input type="hidden" name="catalog" value={selected?.id ?? ''} />
      {selected ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            {selected.brand} · {selected.name}
          </span>
          <button
            type="button"
            className="alerith-secondary"
            onClick={() => {
              setSelected(null);
              setQuery('');
              setResults([]);
            }}
          >
            Change selection
          </button>
        </div>
      ) : (
        <>
          <label>
            Search the catalog
            <input
              className="alerith-input"
              type="search"
              maxLength={100}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setFailed(false);
                setResults([]);
                setPending(event.target.value.trim().length >= 2);
              }}
            />
          </label>
          {query.trim().length >= 2 &&
            (pending ? (
              <p className="alerith-muted text-sm" role="status">
                Searching…
              </p>
            ) : failed ? (
              <p className="alerith-muted text-sm" role="status">
                Search couldn’t load. Try again or enter the product below.
              </p>
            ) : results.length ? (
              <ul className="grid gap-2" aria-label="Catalog matches">
                {results.map((result) => (
                  <li key={result.id}>
                    <button
                      className="alerith-secondary text-left"
                      type="button"
                      onClick={() => setSelected(result)}
                    >
                      {result.brand} · {result.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="alerith-muted text-sm" role="status">
                No match. Enter the product below to add it.
              </p>
            ))}
        </>
      )}
    </div>
  );
}
