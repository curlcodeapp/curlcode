import { useId } from 'react';
import { textureGroups } from '@/features/onboarding/questions';
import type { HairProfile } from '@/types/domain';

function Metal({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0%" y1="89%" x2="100%" y2="12%">
      <stop stopColor="#642315" />
      <stop offset=".23" stopColor="#C35B35" />
      <stop offset=".37" stopColor="#FFB88A" />
      <stop offset=".41" stopColor="#FFF1D9" />
      <stop offset=".48" stopColor="#D56B42" />
      <stop offset=".65" stopColor="#762719" />
      <stop offset=".86" stopColor="#FFD5B0" />
      <stop offset=".9" stopColor="#FFF1DA" />
      <stop offset="1" stopColor="#963F2D" />
    </linearGradient>
  );
}

export function signaturePaths(profile?: HairProfile | null) {
  const pattern = profile?.curlPattern;
  const selected = profile?.assessment?.answers.patterns;
  const patterns = Array.isArray(selected)
    ? selected.filter((item) => /^[1-4][ABC]$/.test(item)).sort()
    : [];
  const effectivePatterns = patterns.length ? patterns : [pattern || '3A'];
  const unknownDensity = profile?.assessment?.answers.density === 'unknown';
  const unknownThickness = profile?.assessment?.answers.thickness === 'unknown';
  const count = unknownDensity
    ? 17
    : profile?.density === 'low'
      ? 10
      : profile?.density === 'high'
        ? 27
        : 21;
  const stroke = unknownThickness
    ? 1.15
    : profile?.thickness === 'fine'
      ? 0.8
      : profile?.thickness === 'coarse'
        ? 1.9
        : 1.15;
  const variation = profile?.id
    ? ([...profile.id].reduce((sum, char, index) => sum + char.charCodeAt(0) * (index + 1), 0) %
        628) /
      100
    : 0;
  return Array.from({ length: count }, (_, ring) => {
    const texture = effectivePatterns[ring % effectivePatterns.length];
    const type = Number(texture[0]) || 3;
    const subtype = texture[1] === 'A' ? 0 : texture[1] === 'B' ? 1 : 2;
    const points = Array.from({ length: 121 }, (_, point) => {
      const angle = (point / 120) * Math.PI * 2;
      const radius =
        (4 + (ring * 91) / (count - 1)) *
        (1 +
          (0.024 + type * 0.015 + subtype * 0.006) *
            Math.sin((type * 2 + subtype) * angle + ring * 0.08 + variation) +
          0.048 * Math.cos(3 * angle - ring * 0.04));
      return `${point === 0 ? 'M' : 'L'}${(110 + radius * Math.cos(angle)).toFixed(2)},${(110 + radius * Math.sin(angle)).toFixed(2)}`;
    });
    return { d: points.join(' ') + 'Z', stroke: ring % 5 === 0 ? stroke + 0.55 : stroke };
  });
}

export function GrowthRings({
  profile,
  animate = false,
}: {
  profile?: HairProfile | null;
  animate?: boolean;
}) {
  const metal = useId();
  return (
    <svg
      viewBox="0 0 220 220"
      className={animate ? 'rings animate-rings' : 'rings'}
      aria-hidden="true"
    >
      <defs>
        <Metal id={metal} />
      </defs>
      {signaturePaths(profile).map(({ d, stroke }, ring) => (
        <path
          key={ring}
          d={d}
          fill="none"
          stroke={`url(#${metal})`}
          strokeWidth={stroke}
          style={animate ? { animationDelay: `${ring * 37}ms` } : undefined}
        />
      ))}
    </svg>
  );
}

export function Currents({ kind = 'flow' }: { kind?: 'flow' | 'roots' | 'canopy' }) {
  const metal = useId();
  return (
    <svg viewBox="0 0 360 142" className={`current-art current-${kind}`} aria-hidden="true">
      <defs>
        <Metal id={metal} />
      </defs>
      {kind === 'canopy'
        ? Array.from({ length: 38 }, (_, index) => {
            const theta = index * 2.4;
            const radius = Math.sqrt(index / 38);
            return (
              <g
                key={index}
                transform={`translate(${180 + Math.cos(theta) * radius * 139} ${71 + Math.sin(theta) * radius * 55})`}
                fill="none"
                stroke={index % 4 === 0 ? `url(#${metal})` : '#A8B477'}
                strokeWidth=".8"
              >
                {[6, 10, 14].map((r) => (
                  <path key={r} d={`M-${r} 0 Q-${r} -${r} 0 -${r} T${r} 0 T0 ${r} T-${r} 0Z`} />
                ))}
              </g>
            );
          })
        : Array.from({ length: 21 }, (_, index) => {
            const offset = (index - 10) * 5;
            const d =
              kind === 'roots'
                ? `M${180 + offset * 0.15} 0 C${181 + offset * 0.1} 37 ${180 + offset * 0.3} 58 ${180 + offset * 0.65} 83 S${180 + offset * 2.7} 116 ${180 + offset * 3.1} ${129 + 9 * Math.sin(index)}`
                : `M-8 ${19 + index * 5.2} C67 ${-39 + index * 6.8} 142 ${105 + index * 2.4} 226 ${102 + index * 1.55} C277 ${101 + index * 1.4} 324 ${59 + index * 2.7} 370 ${6 + index * 4.5}`;
            return (
              <path
                key={index}
                d={d}
                fill="none"
                stroke={
                  index % 3 === 0 ? `url(#${metal})` : index % 3 === 1 ? '#337B8D' : '#1E5361'
                }
                strokeWidth={index % 3 === 0 ? 1.25 : 1.7}
              />
            );
          })}
    </svg>
  );
}

const coilyShapes: Record<string, string> = {
  '4A': 'M5 42 c3-23 23-25 21-4 c-2 17-17 16-10 2 c9-21 26-19 24-2 c-2 17-17 16-10 2 c9-21 26-19 24-2 c-2 17-17 16-10 2 c9-21 26-19 24-2 c-2 17-17 16-10 2 c9-21 26-19 24-2 c-2 17-17 16-10 2 c9-21 26-19 24-2 c-2 17-17 16-10 2 c9-21 26-19 24-2',
  '4B': 'M5 45 L15 28 Q16 25 18 29 L25 51 Q27 55 29 51 L39 31 Q42 25 44 31 L50 49 Q52 54 55 50 L64 29 Q66 25 69 30 L75 52 Q77 55 79 50 L88 31 Q90 26 93 30 L99 49 Q102 54 105 50 L114 30 Q116 26 120 31',
  '4C': 'M5 43 q4-17 10-10 q5 8-2 12 q-5 2-1-6 q6-16 12-9 q5 8-2 13 q-5 3-1-5 q4-19 11-11 q5 8-1 13 q-5 3-2-5 q6-18 12-10 q6 10-2 13 q-5 1-1-6 q7-14 12-8 q5 8-2 12 q-4 3-1-5 q5-17 11-8 q4 10-2 14 q-6 2-2-6 q6-17 12-9 q6 9-2 14 q-6 2-2-6 q6-15 12-8 q6 9-2 13 q-5 2-2-5 q6-17 12-9 q4 6 1 11',
};

export function HairSwatch({ pattern }: { pattern: string }) {
  const metal = useId();
  const group = Object.values(textureGroups).findIndex((list) =>
    list.some(([id]) => id === pattern),
  );
  const subtype = Math.max(0, 'ABC'.indexOf(pattern[1]));
  const waves = Array.from({ length: 101 }, (_, index) => {
    const progress = index / 100;
    const theta = progress * Math.PI * (group + subtype * 0.6 + 0.5);
    const x = 5 + progress * 113 + (group === 2 ? (7 - subtype) * Math.sin(theta * 1.6) : 0);
    const y =
      40 +
      (group === 0 ? subtype * 4 + 0.45 : 10 + subtype * 2) *
        Math.sin(theta * (group === 2 ? 1.6 : 1));
    return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join(' ');
  return (
    <svg viewBox="0 13 126 57" aria-hidden="true">
      <defs>
        <Metal id={metal} />
      </defs>
      <rect x="1" y="13" width="124" height="57" rx="8" fill="#121619" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {Array.from({ length: 11 }, (_, i) => {
          const offset = (i - 5) * 2.4;
          const bend = Math.sin(i * 2.4) * 1.8;
          return (
            <path
              key={i}
              d={coilyShapes[pattern] ?? waves}
              stroke={i % 3 === 0 ? `url(#${metal})` : i % 2 === 0 ? '#b97958' : '#59332a'}
              strokeWidth={i % 3 === 0 ? 1.05 : 0.72}
              opacity={0.55 + (i % 4) * 0.1}
              transform={`translate(${bend} ${offset}) rotate(${bend} 63 42)`}
            />
          );
        })}
      </g>
    </svg>
  );
}

export function BrandIcon({ type }: { type: 'you' | 'grove' | 'product' | 'routine' }) {
  if (type === 'you')
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path fill="currentColor" d="M32 5 Q35 27 58 32 Q35 36 32 59 Q28 36 6 32 Q28 28 32 5Z" />
      </svg>
    );
  const paths = {
    grove:
      'M32 57 V33 M32 46 L22 36 M32 43 L42 33 M15 38 C2 36 4 22 12 19 C8 8 22 3 28 9 C35 0 48 6 49 15 C61 15 64 29 54 35 C52 45 39 44 32 39 C25 45 17 44 15 38Z',
    product:
      'M10 50 C1 43 12 35 21 32 C13 24 32 22 35 8 C49 14 48 24 40 29 C59 32 61 43 51 50 C41 58 20 57 10 50Z M21 32 Q35 40 46 34 M12 44 Q30 52 49 44',
    routine:
      'M48 13 C22 -4 0 26 15 45 C29 65 58 49 54 30 C51 16 32 14 23 25 M16 12 C-2 37 25 61 46 44 C61 31 43 9 29 18 C17 25 22 39 34 40',
  };
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        d={paths[type]}
      />
    </svg>
  );
}

export function RoutineSprout({ step }: { step: number }) {
  const metal = useId();
  return (
    <svg viewBox="0 0 64 64" className="float-right ml-3 h-14 w-14" aria-hidden="true">
      <defs>
        <Metal id={metal} />
      </defs>
      <g
        fill="none"
        stroke={`url(#${metal})`}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 47 Q25 44 31 48 T52 47 M32 48 Q22 55 18 55 M32 48 Q37 57 45 58" />
        {step === 0 ? (
          <path d="M32 46 C21 43 23 33 32 30 C40 36 42 43 32 46 Z" />
        ) : (
          <path d="M32 48 Q36 35 33 19 M34 35 Q18 37 15 23 Q29 23 34 35 M35 29 Q36 16 49 17 Q48 26 35 29" />
        )}
        {step >= 2 && <path d="M33 20 Q24 17 25 10 Q31 11 33 15 Q36 8 42 9 Q42 16 33 20" />}
        {step >= 3 && (
          <path d="M34 41 Q42 34 52 38 Q45 44 34 41 M31 44 Q22 46 12 38 Q22 35 31 44" />
        )}
      </g>
    </svg>
  );
}
