'use client';

import { useEffect, useState } from 'react';
import { searchCatalog } from './actions';
import { readProductLabel } from './scan-action';

type Match = Awaited<ReturnType<typeof searchCatalog>>[number];

export function CatalogLookup() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Match[]>([]);
  const [selected, setSelected] = useState<Match | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [scanPending,setScanPending]=useState(false);
  const [scanMessage,setScanMessage]=useState('');
  async function scan(file: File) {
    setScanPending(true);setScanMessage('Reading the label…');
    try {
      const image = await createImageBitmap(file);
      const scale = Math.min(1,1200/Math.max(image.width,image.height));
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
      const ctx=canvas.getContext('2d');if(!ctx)throw Error('image');ctx.drawImage(image,0,0,canvas.width,canvas.height);image.close();
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.8));if(!blob)throw Error('image');
      const payload=new FormData();payload.set('label',blob,'label.jpg');
      const result=await readProductLabel(payload);
      if(result.query){setQuery(result.query);setSelected(null);setResults([]);setFailed(false);setPending(true);setScanMessage('Check the recognized name and choose the correct product.');}else setScanMessage(result.error??'Label not read.');
    } catch {setScanMessage('Could not read the image. Type the product name instead.');}finally{setScanPending(false);}
  }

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
          <details className="alerith-panel grid gap-2">
            <summary className="cursor-pointer">Scan a product label</summary>
            <p className="alerith-muted text-xs my-2">Photograph only the label. The image is sent to the text-recognition provider and is not saved by Alerith. Check the result before selecting a product.</p>
            <label className="alerith-secondary">Choose label photo<input aria-label="Choose label photo" className="sr-only" type="file" accept="image/*" capture="environment" disabled={scanPending} onChange={(event)=>{const file=event.target.files?.[0];event.target.value='';if(file)void scan(file);}} /></label>
            {scanMessage && <p role="status" className="alerith-muted text-sm">{scanMessage}</p>}
          </details>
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
