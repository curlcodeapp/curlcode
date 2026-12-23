'use client';

import { useState } from 'react';
import { BrandIcon } from '@/components/BrandArt';

export function CatalogPhoto({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <div className="catalog-photo-fallback" aria-hidden="true"><BrandIcon type="product" /></div>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Manufacturer packshots are optional external catalog assets.
    <img className="catalog-photo" src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
  );
}
