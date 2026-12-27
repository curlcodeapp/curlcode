'use client';

import { useState } from 'react';
import { BrandIcon } from '@/components/BrandArt';

export function CatalogPhoto({ src, alt }: { src?: string; alt: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  if (!src || failedSrc === src) return <div className="catalog-photo-fallback" aria-hidden="true"><BrandIcon type="product" /></div>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Manufacturer packshots are optional external catalog assets.
    <img className="catalog-photo" src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedSrc(src)} />
  );
}
