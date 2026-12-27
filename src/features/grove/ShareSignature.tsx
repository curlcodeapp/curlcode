'use client';

import { signaturePaths } from '@/components/BrandArt';
import type { HairProfile } from '@/types/domain';

function downloadCard(title: string, profile?: HairProfile, twin = false) {
  const ringPaths = signaturePaths(profile)
    .map(({ d, stroke }) => `<path d="${d}" stroke-width="${stroke}"/>`)
    .join('');
  const art = twin
    ? `<g transform="translate(30 45)">${ringPaths}</g><g transform="translate(158 45)">${ringPaths}</g>`
    : `<g transform="translate(85 45)">${ringPaths}</g>`;
  const label = twin ? 'Different roots. Kindred strands.' : 'My Alerith Signature';
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 390 488">
    <defs><linearGradient id="metal" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#963A23"/><stop offset=".37" stop-color="#FFF1D9"/><stop offset=".56" stop-color="#D56B42"/><stop offset=".68" stop-color="#762719"/><stop offset=".86" stop-color="#FFD5B0"/><stop offset="1" stop-color="#963F2D"/></linearGradient></defs>
    <rect width="390" height="488" fill="#0A2833"/><g fill="none" stroke="url(#metal)">${art}</g>
    <g text-anchor="middle" fill="#F4E9D7" font-family="Georgia, serif">
    <text x="195" y="52" font-family="Arial, sans-serif" font-size="24">alerith</text>
    <text x="195" y="315" font-size="37" font-style="italic">${title}</text><text x="195" y="359" font-size="17">${label}</text>
    <text x="195" y="440" font-size="16" fill="#D9F35B">rooted in you.</text></g></svg>`;
  const source = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }));
  const image = new Image();
  image.onload = () => {
    URL.revokeObjectURL(source);
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(image, 0, 0);
    canvas.toBlob((png) => {
      if (!png) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(png);
      link.download = twin ? 'alerith-hair-match.png' : 'alerith-signature.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5_000);
    });
  };
  image.onerror = () => URL.revokeObjectURL(source);
  image.src = source;
}

export function ShareSignature({ profile, score }: { profile?: HairProfile; score?: number }) {
  const match = typeof score === 'number';
  return (
    <button
      type="button"
      className="alerith-secondary"
      onClick={() =>
        downloadCard(
          match ? `${Math.round(score)}% aligned` : 'My hair. My nature.',
          profile,
          match,
        )
      }
    >
      {match ? 'Download match card' : 'Download your Signature'}
    </button>
  );
}
