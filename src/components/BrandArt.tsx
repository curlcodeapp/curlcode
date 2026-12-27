import { useId } from 'react';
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
    ? selected.filter((item) => /^[1-4][ABC]?$/.test(item)).sort()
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
    const points = Array.from({ length: 241 }, (_, point) => {
      const angle = (point / 240) * Math.PI * 2;
      const sector=(point%240)/240*effectivePatterns.length;
      const texture=effectivePatterns[Math.floor(sector)];
      const type=Number(texture[0])||3;
      const subtype=texture[1]==='A'?0:texture[1]==='C'?2:1;
      const blend=effectivePatterns.length===1?1:Math.min(1,(sector%1)*14,(1-sector%1)*14);
      const radius =
        (4 + (ring * 91) / (count - 1)) *
        (1 +
          blend * (0.024 + type * 0.015 + subtype * 0.006) *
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
        {profile?.assessment?.answers.porosity === 'high' || profile?.assessment?.answers.porosity === 'medium' ? <linearGradient id={metal} x1="0%" y1="90%" x2="100%" y2="10%"><stop stopColor="#34381F"/><stop offset=".25" stopColor="#858E51"/><stop offset=".42" stopColor="#C4CC91"/><stop offset=".5" stopColor="#F4E9D7"/><stop offset=".66" stopColor={profile.assessment.answers.porosity==='medium'?'#D56B42':'#4C5931'}/><stop offset="1" stopColor={profile.assessment.answers.porosity==='medium'?'#FFB88A':'#A8B477'}/></linearGradient> : <Metal id={metal} />}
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

const strandShapes: Record<string, string> = {
  '1A': 'M5 38 C28 39 63 42 119 43',
  '1B': 'M5 42 C38 36 81 37 119 44',
  '1C': 'M5 37 C28 38 56 38 72 41 S104 49 119 43',
  '2A': 'M5 43 C24 20 44 31 60 43 S91 60 119 36',
  '2B': 'M5 46 C17 23 32 23 45 39 S65 59 81 42 S103 23 119 37',
  '2C': 'M5 47 C15 25 25 22 36 39 S51 58 64 41 S81 21 93 39 S108 54 119 34',
  '3A': 'M5 45 C12 20 38 18 42 34 C48 51 24 57 29 42 C35 23 63 18 71 33 C77 50 54 59 58 44 C64 24 96 21 104 33 C109 47 99 55 92 50 C85 45 102 35 120 39',
  '3B': 'M5 43 C10 23 28 24 29 38 C30 50 14 53 18 41 C24 25 46 22 49 37 C53 52 33 55 39 42 C46 25 66 23 69 37 C72 51 54 55 60 42 C66 25 89 24 91 39 C94 51 77 54 82 43 C88 28 109 26 113 40 C115 48 112 52 106 54',
  '3C': 'M5 43 C10 23 23 25 24 37 C25 49 10 54 13 43 C17 27 33 23 36 35 C39 48 24 55 26 44 C29 28 46 23 49 35 C52 48 38 55 39 44 C43 27 60 25 62 37 C63 49 50 53 53 43 C58 28 73 24 75 37 C77 49 63 54 66 43 C70 25 86 26 88 37 C90 48 77 55 78 44 C81 28 98 25 101 37 C104 49 91 54 92 45 C96 29 114 28 119 39',
  '4A': 'M5 42 c3-23 23-25 21-4 c-2 17-17 16-10 2 c9-21 26-19 24-2 c-2 17-17 16-10 2 c9-21 26-19 24-2 c-2 17-17 16-10 2 c9-21 26-19 24-2 c-2 17-17 16-10 2 c9-21 26-19 24-2 c-2 17-17 16-10 2 c9-21 26-19 24-2 c-2 17-17 16-10 2 c9-21 26-19 24-2 c-2 17-17 16-10 2 c9-21 26-19 24-2',
  '4B': 'M5 45 L11 29 Q13 26 15 31 L21 48 Q23 53 25 48 L31 33 Q33 27 35 33 L40 49 Q42 54 45 48 L51 30 Q53 25 55 30 L61 51 Q62 55 65 50 L71 33 Q73 29 75 33 L80 47 Q82 52 84 47 L91 30 Q93 26 96 32 L101 50 Q103 55 105 50 L113 31 Q116 26 120 34',
  '4C': 'M5 43 q4-17 10-10 q5 8-2 12 q-5 2-1-6 q6-16 12-9 q5 8-2 13 q-5 3-1-5 q4-19 11-11 q5 8-1 13 q-5 3-2-5 q6-18 12-10 q6 10-2 13 q-5 1-1-6 q7-14 12-8 q5 8-2 12 q-4 3-1-5 q5-17 11-8 q4 10-2 14 q-6 2-2-6 q6-17 12-9 q6 9-2 14 q-6 2-2-6 q6-15 12-8 q6 9-2 13 q-5 2-2-5 q6-17 12-9 q4 6 1 11',
};

const surroundingStrands = [
  { shift: -7, turn: -8, width: 0.6, opacity: 0.52 },
  { shift: -5, turn: 8, width: 0.75, opacity: 0.7 },
  { shift: -2, turn: -5, width: 1.1, opacity: 0.7 },
  { shift: 2, turn: 11, width: 0.8, opacity: 0.56 },
  { shift: 5, turn: -11, width: 0.9, opacity: 0.63 },
  { shift: 8, turn: 4, width: 0.6, opacity: 0.53 },
];

export function HairSwatch({ pattern }: { pattern: string }) {
  const metal = useId();
  const strand = strandShapes[pattern] ?? strandShapes['1A'];

  return (
    <svg viewBox="0 13 126 57" aria-hidden="true">
      <defs>
        <Metal id={metal} />
      </defs>
      <rect x="1" y="13" width="124" height="57" rx="8" fill="#121619" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {surroundingStrands.map(({ shift, turn, width, opacity }) => (
          <path
            key={shift}
            d={strand}
            stroke={shift < 0 ? '#b97958' : '#77503e'}
            strokeWidth={width}
            opacity={opacity}
            transform={`translate(0 ${shift}) rotate(${turn} 63 42)`}
          />
        ))}
        <path d={strand} stroke="#2b1812" strokeWidth="2.9" />
        <path d={strand} stroke={`url(#${metal})`} strokeWidth="1.7" />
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
