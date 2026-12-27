export const styles = {
  air_dry: {
    label: 'Air-dried natural hair',
    description: 'Wear your natural texture with minimal styling.',
    finish: 'natural',
  },
  straight_down: {
    label: 'Straight and worn down',
    description: 'Wear your hair down without reshaping it with heat.',
    finish: 'natural',
  },
  ponytail: { label: 'Ponytail', description: 'Wear your hair gathered back.', finish: 'prep' },
  half_up: {
    label: 'Half-up, half-down',
    description: 'Pull back the top section and leave the rest down.',
    finish: 'prep',
  },
  claw_clip: { label: 'Claw clip', description: 'Sweep your hair up into a clip.', finish: 'prep' },
  heatless_waves: {
    label: 'Heatless waves',
    description: 'Set waves overnight or with a heatless wrap.',
    finish: 'natural',
  },
  flat_iron: {
    label: 'Flat-iron straight',
    description: 'Smooth your hair with a flat iron.',
    finish: 'heat',
  },
  curling_iron: {
    label: 'Curling-iron waves or curls',
    description: 'Use a curling iron or wand to shape your hair.',
    finish: 'heat',
  },
  defined_curls: {
    label: 'Defined curls',
    description: 'Bring out your natural curl shape.',
    finish: 'define',
  },
  maximum_volume: {
    label: 'Big, airy volume',
    description: 'Lift the roots and build volume without weighing hair down.',
    finish: 'natural',
  },
  healthy_recovery: {
    label: 'Low-styling recovery days',
    description: 'Keep styling simple while caring for your hair.',
    finish: 'natural',
  },
  wash_and_go: {
    label: 'Wash & go',
    description: 'Style your natural waves, curls or coils on wash day.',
    finish: 'define',
  },
  twist_out: {
    label: 'Twist-out',
    description: 'Unravel set twists to bring out their shape.',
    finish: 'define',
  },
  braid_out: {
    label: 'Braid-out',
    description: 'Unravel set braids for a textured finish.',
    finish: 'define',
  },
  blow_dry: { label: 'Blow-dried hair', description: 'Dry or stretch your hair with a blow-dryer, without flat-ironing it.', finish: 'heat' },
  natural_press: {
    label: 'Silk press',
    description: 'A smooth finish created with direct heat.',
    finish: 'heat',
  },
  natural_braids_twists: {
    label: 'Braids (without extensions)',
    description: 'Prepare and braid your own hair.',
    finish: 'prep',
  },
  braid_extensions: {
    label: 'Braids with extensions',
    description: 'Wash-day prep before installing extensions.',
    finish: 'prep',
  },
  locs: {
    label: 'Locs',
    description: 'Care focused on cleansing and avoiding buildup.',
    finish: 'locs',
  },
  wig: {
    label: 'Wig',
    description: 'Care for the hair underneath before wearing a wig.',
    finish: 'prep',
  },
  sew_in: {
    label: 'Sew-in',
    description: 'Wash-day prep before a sew-in installation.',
    finish: 'prep',
  },
  afro: {
    label: 'Afro',
    description: 'Wear your natural texture out with room for volume.',
    finish: 'natural',
  },
  updo: { label: 'Buns & updos', description: 'Prep to wear your hair up.', finish: 'prep' },
  roller_set: {
    label: 'Roller set',
    description: 'Set your hair with rollers or rods, then wear it down.',
    finish: 'natural',
  },
  cornrows: { label: 'Cornrows', description: 'Prep your own hair for close-to-scalp braids.', finish: 'prep' },
  two_strand_twists: { label: 'Two-strand twists', description: 'Wear the twists without unraveling them.', finish: 'prep' },
  knotless_braids: { label: 'Knotless braids', description: 'Wash-day preparation before braid extensions.', finish: 'prep' },
  crochet: { label: 'Crochet braids', description: 'Prep your natural hair before a crochet installation.', finish: 'prep' },
  clip_ins: { label: 'Clip-in extensions', description: 'Care for your own hair before adding removable extensions.', finish: 'prep' },
  bonded_extensions: { label: 'Tape-ins or bonded extensions', description: 'Care for your own hair before installation; follow your extension specialist’s instructions for attachment care.', finish: 'prep' },
  low_bun: { label: 'Low bun', description: 'Gather hair at the nape, with tension and end exposure depending on how loosely you tie it.', finish: 'prep' },
  high_bun: { label: 'High bun', description: 'Gather hair toward the crown; keep the hairline comfortable and avoid pulling tightly.', finish: 'prep' },
  loose_bun: { label: 'Loose bun', description: 'Gather hair with minimal tension.', finish: 'prep' },
  slick_back: { label: 'Slick-back', description: 'Prepare for a smooth swept-back look.', finish: 'prep' },
} as const;

export type StyleId = keyof typeof styles;

// Style descriptors are defaults, not observations of the individual wearer.
export const styleAttributes: Partial<Record<StyleId, { tension: 'low' | 'variable'; endExposure: 'exposed' | 'tucked' | 'variable'; extensions: 'none' | 'possible' | 'required' }>> = {
  low_bun: { tension: 'variable', endExposure: 'tucked', extensions: 'possible' },
  high_bun: { tension: 'variable', endExposure: 'tucked', extensions: 'possible' },
  loose_bun: { tension: 'low', endExposure: 'tucked', extensions: 'possible' },
  wash_and_go: { tension: 'low', endExposure: 'exposed', extensions: 'none' },
  straight_down: { tension: 'low', endExposure: 'exposed', extensions: 'possible' },
  knotless_braids: { tension: 'variable', endExposure: 'variable', extensions: 'required' },
  sew_in: { tension: 'variable', endExposure: 'variable', extensions: 'required' },
  bonded_extensions: { tension: 'variable', endExposure: 'exposed', extensions: 'required' },
};

export function isStyleId(value: unknown): value is StyleId {
  return typeof value === 'string' && Object.hasOwn(styles, value);
}

export const textureGroups = {
  Straight: [
    ['1', 'Straight — not sure which subtype'],
    ['1A', 'Straight from root to tip'],
    ['1B', 'Mostly straight with a slight bend'],
    ['1C', 'Straight with broader bends'],
  ],
  Wavy: [
    ['2', 'Wavy — not sure which subtype'],
    ['2A', 'Loose, shallow waves'],
    ['2B', 'Clear S-shaped waves'],
    ['2C', 'Deeper, closer waves'],
  ],
  Curly: [
    ['3', 'Curly — not sure which subtype'],
    ['3A', 'Large, open spirals'],
    ['3B', 'Springy ringlets'],
    ['3C', 'Tight corkscrew curls'],
  ],
  Coily: [
    ['4', 'Coily — not sure which subtype'],
    ['4A', 'Small, springy coils'],
    ['4B', 'Tight coils with sharp bends'],
    ['4C', 'Very tight, compact coils'],
  ],
} as const;

export const concerns = {
  split_ends: 'Split ends',
  heat_damage: 'Heat damage',
  chemical_damage: 'Chemical damage',
  dryness: 'Dryness',
  traction_alopecia: 'Traction alopecia',
  dandruff: 'Dandruff',
  breakage: 'Breakage',
  excessive_shedding: 'Excessive shedding',
  frizz: 'Frizz',
  roughness: 'Rough-feeling hair',
  scalp_buildup: 'Scalp buildup or residue',
  none: 'None of these',
};

export const goals = {
  length_retention: 'Length retention / longer hair',
  shine: 'More shine',
  definition: 'More definition',
  moisture: 'More moisture',
  volume: 'More volume',
  frizz: 'Less frizz',
  smoothing: 'A smoother finish',
  softness: 'Softer hair',
  longevity: 'Styles that last longer',
  none: 'Still exploring',
};

export interface Question {
  key: string;
  section: string;
  topic?: string;
  title: string;
  accent?: string;
  prompt?: string;
  type: 'text' | 'date' | 'single' | 'multi' | 'texture' | 'styles';
  options?: Record<string, string>;
  optional?: boolean;
  help?: string;
  guide?: string[];
}

const unsure = { unknown: 'Not sure' };
const levels = { low: 'Low', medium: 'Medium', high: 'High', ...unsure };
const gender = {
  woman: 'Woman',
  man: 'Man',
  nonbinary: 'Non-binary',
  self_describe: 'Another identity',
  skip: 'Prefer not to say',
};

export const questions: Question[] = [
  {
    key: 'name',
    section: 'Your world',
    title: 'What’s',
    accent: 'your name?',
    prompt: 'Just between us. You’ll choose a separate username if you join The Grove.',
    type: 'text',
    optional: true,
  },
  {
    key: 'birthday',
    section: 'Your world',
    title: 'When’s your',
    accent: 'birthday?',
    type: 'date',
    optional: true,
  },
  {
    key: 'gender',
    section: 'Your world',
    title: 'How do you',
    accent: 'identify?',
    type: 'single',
    options: gender,
    optional: true,
  },
  {
    key: 'sport',
    section: 'Your world',
    title: 'How do you',
    accent: 'spend your time?',
    prompt: 'Pick the activities that are part of your week.',
    type: 'multi',
    options: {
      indoor: 'Indoor exercise',
      outdoor: 'Outdoor sport',
      pool: 'Pool swimming',
      ocean: 'Ocean swimming',
      none: 'None of these',
    },
  },
  {
    key: 'stress',
    section: 'Your world',
    topic: 'Stress',
    title: 'How has life',
    accent: 'felt lately?',
    type: 'single',
    options: { low: 'Low stress', medium: 'Medium stress', high: 'High stress', ...unsure },
    optional: true,
  },
  {
    key: 'city',
    section: 'Your world',
    topic: 'City',
    title: 'Where do your',
    accent: 'roots live?',
    prompt: 'Your local climate and tap water can shape your hair care. Enter your ZIP code to find your city.',
    type: 'text',
    optional: true,
    help: 'Your city is private. Choose the climate and water conditions you actually notice at home.',
  },
  {
    key: 'climate',
    section: 'Your world',
    title: 'What’s it like',
    accent: 'where you live?',
    prompt: 'Choose the conditions your hair usually encounters.',
    type: 'multi',
    options: {
      humid: 'Humid',
      dry: 'Dry or arid',
      cold: 'Cold or temperate',
      sunny: 'Sunny or high UV',
      variable: 'It changes',
      ...unsure,
    },
  },
  {
    key: 'water',
    section: 'Your world',
    topic: 'Water hardness',
    title: 'How hard is',
    accent: 'your tap water?',
    prompt:
      'If a verified local value is not available, select what you know or choose Not sure.',
    type: 'single',
    options: { soft: 'Soft', moderate: 'Moderately hard', hard: 'Hard or very hard', ...unsure },
    optional: true,
  },
  {
    key: 'waterTreatment', section: 'Your world', topic: 'Water treatment',
    title: 'What kind of water', accent: 'do you wash with?',
    type: 'multi', optional: true,
    options: { filter: 'Shower or whole-house filter', softener: 'Water softener', none: 'Neither', unknown: 'Not sure' },
  },
  {
    key: 'patterns',
    section: 'Your nature',
    title: 'What’s your',
    accent: 'natural texture?',
    topic: 'Texture',
    prompt: 'Look at different areas of your head. A mix of textures is common.',
    type: 'texture',
    help: 'You may see different patterns across your head.',
    guide: [
      'Start with freshly washed hair and let a small section dry without stretching or styling it.',
      'Compare a few sections, such as the front and back, with the strand sketches.',
      'Select every pattern you recognize. If you’re still unsure, you can leave it open and update it later.',
    ],
  },
  {
    key: 'thickness',
    section: 'Your nature',
    title: 'How thick is',
    accent: 'one strand?',
    type: 'single',
    options: { fine: 'Fine', medium: 'Medium', coarse: 'Coarse', ...unsure },
    guide: [
      'Look at a naturally shed strand in good light against a contrasting surface. A fine strand may be difficult to see, while a coarse strand is usually easier to see.',
      'Try rolling it gently between your fingers. A barely noticeable strand may be fine. A clearly felt strand may be coarse.',
      'It is normal to have different strand thicknesses on the same head. Check a few and choose the thickness most characteristic of your hair. Choose Not sure if you can’t tell.',
    ],
  },
  {
    key: 'density',
    section: 'Your nature',
    title: 'How dense is',
    accent: 'your hair?',
    type: 'single',
    options: levels,
    guide: [
      'Look at your dry hair in good light and part it in a few places without pulling it tight.',
      'If you can see your scalp without moving your hair, your density may be lower. If you need to move the hair slightly, it may be medium. If your scalp is difficult to see, density may be high.',
      'Density varies across the scalp and styling can change visibility. Check several areas and select the option most characteristic of your head.',
    ],
  },
  {
    key: 'porosity',
    section: 'Your nature',
    topic: 'Porosity',
    title: 'How does your hair',
    accent: 'take in water?',
    type: 'single',
    options: {
      low: 'Water beads up before it sinks in',
      medium: 'It wets gradually and evenly',
      high: 'It wets quickly',
      ...unsure,
    },
    guide: [
      'How quickly clean, product-free hair wets can offer a clue to porosity. Wet a small section and notice whether water initially beads on the surface or the hair wets readily.',
      'Repeat on one or two other sections. Oils, butters and residue can affect how readily water wets the hair, so start with clean hair.',
      'This is not a definitive porosity measurement. Choose Not sure if results vary.',
    ],
  },
  {
    key: 'length',
    section: 'Your nature',
    title: 'Where does your',
    accent: 'hair reach?',
    type: 'single',
    options: {
      twa: 'Very short / TWA',
      ear: 'Ear',
      neck: 'Neck',
      shoulder: 'Shoulder',
      apl: 'Armpit',
      bsl: 'Bra strap',
      mid_back: 'Mid-back',
      waist: 'Waist',
      hip: 'Hip',
      tailbone: 'Tailbone',
      ...unsure,
    },
  },
  {
    key: 'treatments',
    section: 'Your nature',
    topic: 'Treatments',
    title: 'Has your hair had',
    accent: 'any of these treatments?',
    prompt: 'Include treatments still present in your hair, even if they were more than two years ago. Think about both new growth and treated lengths.',
    type: 'multi',
    options: {
      dyed: 'Hair dye',
      bleached: 'Bleach or highlights',
      relaxed: 'Relaxer',
      permed: 'Perm',
      smoothing: 'Keratin or smoothing treatment',
      henna: 'Henna',
      none: 'None',
      ...unsure,
    },
    optional: true,
  },
  {
    key: 'treatedLength', section: 'Your nature', topic: 'Treatment history',
    title: 'How much of your hair', accent: 'is still treated?',
    prompt: 'Think of the hair still on your head, not just how recently you visited the salon.',
    type: 'single', optional: true,
    options: { na:'Not applicable', most: 'Most of my lengths', some: 'Some lengths, with natural new growth', none: 'It has grown out or been cut off', unknown: 'Not sure' },
  },
  {
    key: 'treatmentWhen', section: 'Your nature', topic: 'Treatment timing',
    title: 'When was your', accent: 'last treatment?',
    prompt: 'A treatment can remain in your lengths well beyond two years.',
    type: 'single', optional: true,
    options: { na:'Not applicable', recent: 'Within 3 months', six: '3–6 months ago', year: '6–12 months ago', two: '1–2 years ago', older: 'More than 2 years ago', unknown: 'Not sure' },
  },
  {
    key: 'currentTexture', section: 'Your nature', topic: 'Current texture',
    title: 'What shape do your', accent: 'treated lengths take?',
    prompt: 'Think about the texture after the treatment, without hot tools or styling products. Your natural growth signature stays separate.',
    type: 'single', optional: true,
    options: { na:'Not applicable', '1': 'Straight', '2': 'Wavy', '3': 'Curly', '4': 'Coily', unknown: 'Not sure' },
  },
  {
    key: 'elasticity',
    section: 'Your nature',
    topic: 'Elasticity',
    title: 'Does your hair spring back',
    accent: 'when gently stretched?',
    type: 'single',
    options: {
      high: 'It stretches a little and springs back',
      low: 'It has little give or snaps easily',
      stays_stretched: 'It stretches and stays stretched',
      ...unsure,
    },
    guide: [
      'Use a naturally shed, damp strand. Hold it gently between your thumbs and forefingers, stretch slowly until you feel resistance, then release. Never force it or pull attached hair.',
      'Low: little give or snapping with gentle handling; you may notice short broken pieces when detangling.',
      'Balanced: it gives a little and returns approximately to its original length.',
      'Excessive stretch: it stays elongated or breaks after stretching; damaged wet hair may feel gummy. This is an observation, not a diagnosis.',
    ],
  },
  {
    key: 'luster',
    section: 'Your nature',
    topic: 'Luster',
    title: 'How does your hair',
    accent: 'catch the light?',
    type: 'single',
    options: { shiny: 'Shiny', matte: 'Matte', ...unsure },
    guide: ['Look at your dry hair in indirect daylight before adding shine products.', 'Does it reflect light in distinct highlights or have a more diffuse, soft finish? Neither is better. Texture affects how light reflects.'],
  },
  {
    key: 'scalp',
    section: 'Your nature',
    title: 'How does your',
    accent: 'scalp feel?',
    type: 'single',
    options: { dry: 'Usually dry', balanced: 'Usually balanced', oily: 'Usually oily', ...unsure },
    guide: ['Think about the skin at your roots, not how dry or oily the ends of your hair feel.', 'Check how your scalp feels between washes, before adding oils or styling products. If it varies, choose Not sure.'],
  },
  {
    key: 'oiliness',
    section: 'Your nature',
    topic: 'Scalp oil',
    title: 'Does your scalp feel oily',
    accent: 'soon after washing?',
    type: 'single',
    options: { yes: 'Often', no: 'Not really', ...unsure },
    guide: ['Think about how soon your roots feel greasy after your usual wash.', 'A waxy residue that you notice when touching your scalp is a separate question, even when your roots do not look oily.'],
  },
  {
    key: 'scalpBuildup',
    section: 'Your nature',
    topic: 'Scalp buildup',
    title: 'Do you notice residue',
    accent: 'on your scalp after washing?',
    prompt: 'Think of a waxy or filmy layer, including residue that’s easier to feel than to see.',
    type: 'single',
    options: { yes: 'Often', sometimes: 'Sometimes', no: 'Not really', ...unsure },
    guide: ['Part your hair and look at the scalp in good light. Think of a film or residue you notice by touch, rather than only visible oil.', 'Residue may come from sebum, styling products or other causes. This answer is not a diagnosis. Persistent irritation or flaking deserves professional advice.'],
    optional: true,
  },
  {
    key: 'scalpSymptoms', section: 'Your nature', topic: 'Scalp concerns',
    title: 'What do you notice', accent: 'on your scalp?', type: 'multi', optional:true,
    options:{flakes:'Flaking',itch:'Itching',redness:'Redness or irritation',tender:'Tenderness',none:'None of these',unknown:'Not sure'},
    prompt:'Choose what you experience, rather than a diagnosis. Persistent or painful symptoms deserve professional care.',
  },
  {
    key: 'styles',
    section: 'Your nature',
    title: 'How do you',
    accent: 'wear your hair?',
    prompt: 'Every style tells a story. Pick yours.',
    type: 'styles',
    help: 'Pick every style you actually wear. A wash-day routine can change depending on the look you’re going for.',
  },
  {
    key: 'edges', section: 'Your nature', topic: 'Edges',
    title: 'How do you', accent: 'wear your edges?',
    type: 'single', optional: true,
    options: { natural: 'I leave them natural', occasional: 'Sometimes laid or slicked', laid: 'Usually laid or slicked', unknown: 'Not sure' },
  },
  {
    key: 'extensionInstalled', section: 'Your nature', topic: 'Extension wear',
    title: 'Are your extensions', accent: 'currently installed?',
    type: 'single', optional: true,
    options: { yes: 'Yes, I’m maintaining them', no: 'No, I’m preparing to install them', occasional: 'Not installed, and no plans to install soon', removable: 'I take them out regularly', unknown: 'Not sure', na:'Not applicable' },
  },
  {
    key: 'extensionMethod', section: 'Your nature', topic: 'Extensions',
    title: 'How are your', accent: 'extensions attached?',
    type: 'single', optional: true,
    options: { na:'Not applicable', braided: 'Braided in / crochet', sewn: 'Sew-in', bonded: 'Tape-in / bonded / fusion', clip: 'Clip-ins or removable pieces', wig: 'Wig', unknown: 'Not sure' },
  },
  {
    key: 'extensionFiber', section: 'Your nature', topic: 'Extension fiber',
    title: 'What are your', accent: 'extensions made of?',
    type: 'single', optional: true,
    options: { na:'Not applicable', human: 'Human hair', synthetic: 'Synthetic fiber', mixed: 'A blend', unknown: 'Not sure' },
  },
  {
    key:'washLocation',section:'Your nature',topic:'Wash-day location',title:'Where do you',accent:'usually wash your hair?',type:'single',optional:true,
    options:{home:'At home',salon:'At a salon',both:'A mixture of both',unknown:'Not sure'},
  },
  {
    key: 'wash',
    section: 'Your nature',
    title: 'How often do you',
    accent: 'wash your hair?',
    type: 'single',
    prompt: 'Think of your usual schedule, not the one you wish you followed.',
    guide: ['Count a full scalp-and-hair wash, not a quick refresh or wetting the ends.', 'Choose the closest option for your usual style. Your routine can have its own wash schedule.'],
    options: {
      '1': 'Daily',
      '3': 'Every 2–3 days',
      '7': 'Once a week',
      '14': 'Every 2 weeks',
      '21': 'Every 3 weeks',
      '30': 'Once a month',
      '45': 'More than a month between washes',
      ...unsure,
    },
  },
  {
    key: 'concerns',
    section: 'Your growth',
    title: 'What is hindering',
    accent: 'your growth?',
    prompt: 'Choose anything you’ve been dealing with lately.',
    type: 'multi',
    options: concerns,
  },
  {
    key: 'goals',
    section: 'Your growth',
    title: 'Where do you',
    accent: 'want to grow?',
    prompt: 'Your hair, your goals. Make it personal.',
    type: 'multi',
    options: goals,
  },
  {
    key: 'allergies',
    section: 'Your growth',
    title: 'Anything you need',
    accent: 'to avoid?',
    prompt: 'Choose groups you prefer to avoid. Next, tell Alerith whether this is a preference or a known allergy.',
    type: 'multi',
    options: {
      fragrance: 'Fragrance',
      preservatives: 'Preservatives',
      surfactants: 'Surfactants / cleansers',
      dyes: 'Dyes / colorants',
      proteins_botanicals: 'Proteins or botanical extracts',
      silicones_waxes: 'Silicones or waxes',
      none: 'None that I know of',
    },
  },
  {
    key: 'avoidanceMode',
    section: 'Your growth',
    topic: 'Why you avoid ingredients',
    title: 'What’s behind',
    accent: 'your ingredient choices?',
    prompt: 'Preferences filter declared ingredients. Known allergies need a more specific ingredient check; no app can guarantee an allergy-safe formula.',
    type: 'single',
    options: { preference: 'Personal preference', allergy: 'Known allergy or sensitivity', unknown: 'Not sure', na: 'Not applicable' },
    optional: true,
  },
];

export type Answers = Record<string, string | string[]>;
export const patternIds: string[] = Object.values(textureGroups).flatMap((options) =>
  options.map(([key]) => key),
);

export function readOptions(question: Question) {
  if (question.type === 'texture') return [...patternIds, 'unknown'];
  if (question.type === 'styles') return Object.keys(styles);
  return Object.keys(question.options ?? {});
}

export function acceptsAnswer(question: Question, value: unknown): boolean {
  if (value === '' || (Array.isArray(value) && !value.length)) return Boolean(question.optional);
  if (question.type === 'text')
    return typeof value === 'string' && value.trim().length > 0 && value.length <= 100;
  if (question.type === 'date')
    return (
      typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      value >= '1900-01-01' &&
      value <= new Date().toISOString().slice(0, 10) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value
    );
  const options = readOptions(question);
  if (question.type === 'single')
    return (
      typeof value === 'string' &&
      (options.includes(value) || (question.key === 'wash' && value === '45'))
    );
  return (
    Array.isArray(value) &&
    value.length <= options.length &&
    value.every((item) => typeof item === 'string' && options.includes(item)) &&
    new Set(value).size === value.length &&
    (value.length === 1 || (!value.includes('unknown') && !value.includes('none')))
  );
}

export function completion(answers: Answers) {
  const relevant = questions.filter((question) => !question.optional);
  return Math.round(
    (100 * relevant.filter((question) => acceptsAnswer(question, answers[question.key])).length) /
      relevant.length,
  );
}

export function relevantQuestion(question: Question, answers: Answers) {
  if(question.key==='avoidanceMode')return Array.isArray(answers.allergies)&&answers.allergies.some(v=>v!=='none');
  if (question.key === 'edges') return Array.isArray(answers.patterns) && answers.patterns.some(p => /^[34]/.test(p));
  const treatments = Array.isArray(answers.treatments) ? answers.treatments : [];
  const active = treatments.some((t) => !['none', 'unknown'].includes(t));
  if (question.key==='treatedLength') return active;
  if(question.key==='treatmentWhen')return active&&!['none','na'].includes(String(answers.treatedLength));
  if (question.key === 'currentTexture') return treatments.some((t) => ['relaxed','permed','smoothing'].includes(t)) && !['none','na'].includes(String(answers.treatedLength));
  if (['extensionMethod','extensionFiber','extensionInstalled'].includes(question.key)) {
    const selected=Array.isArray(answers.styles)&&answers.styles.some(s=>extensionStyles.includes(s));
    return selected&&(question.key==='extensionInstalled'||!['occasional','na'].includes(String(answers.extensionInstalled)));
  }
  return true;
}

export function editableAnswers(stored: Answers): Answers {
  const { color, ...answers } = stored;
  if (!Object.hasOwn(answers, 'treatments') && Array.isArray(color)) {
    const known = ['dyed', 'henna'].filter((value) => color.includes(value));
    if (known.length) answers.treatments = known;
  }
  if(Array.isArray(answers.styles))answers.styles=[...new Set(answers.styles.map(s=>s==='straight_down'?'air_dry':s))];
  return Object.keys(answers).length?normalizeConditionalAnswers(answers):answers;
}

export function questionTopic(question: Question) {
  return (
    question.topic ??
    {
      name: 'Name',
      birthday: 'Birthday',
      gender: 'Gender',
      climate: 'Climate',
      sport: 'Activities',
      thickness: 'Strand thickness',
      density: 'Density',
      length: 'Length',
      scalp: 'Scalp feel',
      concerns: 'Concerns',
      goals: 'Goals',
      allergies: 'Ingredients to avoid',
      avoidanceMode: 'Why you avoid ingredients',
      styles: 'Hairstyles',
      wash: 'Wash frequency',
    }[question.key] ??
    question.section
  );
}

export function answerLabel(question: Question, answer: Answers[string] | undefined) {
  if (!answer?.length) return 'Not answered';
  const label = (value: string) =>
    question.key === 'wash' && value === '45'
      ? 'More than a month between washes'
      : question.type === 'styles' && isStyleId(value)
        ? styles[value].label
        : (question.options?.[value] ?? (value === 'unknown' ? 'Not sure' : value));
  return Array.isArray(answer) ? answer.map(label).join(', ') : label(answer);
}

export const extensionStyles=['braid_extensions','knotless_braids','crochet','sew_in','wig','clip_ins','bonded_extensions'];
export const styleCategories: {label:string;ids:StyleId[]}[]=[
 {label:'Air-dried & natural',ids:['air_dry','wash_and_go','defined_curls','afro','maximum_volume','healthy_recovery']},
 {label:'Heat tools',ids:['blow_dry','natural_press','flat_iron','curling_iron']},
 {label:'Extensions & wigs',ids:['braid_extensions','knotless_braids','crochet','sew_in','wig','clip_ins','bonded_extensions']},
 {label:'Tension & gathered styles',ids:['ponytail','half_up','claw_clip','updo','low_bun','high_bun','loose_bun','slick_back']},
 {label:'Manipulation & sustained tension',ids:['natural_braids_twists','two_strand_twists','cornrows','locs']},
 {label:'Temporary tension & setting',ids:['twist_out','braid_out','roller_set','heatless_waves']},
];
const dependents:Record<string,string[]>={city:['climate','water'],allergies:['avoidanceMode'],treatments:['treatedLength','treatmentWhen','currentTexture'],treatedLength:['treatmentWhen','currentTexture'],styles:['extensionInstalled','extensionMethod','extensionFiber'],extensionInstalled:['extensionMethod','extensionFiber'],patterns:['edges']};
export function dependentQuestions(key:string,answers:Answers){return (dependents[key]??[]).filter(k=>questions.some(q=>q.key===k&&relevantQuestion(q,answers)));}
export function normalizeConditionalAnswers(input:Answers,changed?:string):Answers{
 const result={...input};
 if(changed)for(const k of dependents[changed]??[])delete result[k];
 for(const k of ['avoidanceMode','treatedLength','treatmentWhen','currentTexture','extensionInstalled','extensionMethod','extensionFiber']){
 const q=questions.find(q=>q.key===k)!;
 if(!relevantQuestion(q,result))result[k]='na';
 else if(result[k]==='na')delete result[k];
 }
 if(!Array.isArray(result.patterns)||!result.patterns.some(p=>/^[34]/.test(p)))delete result.edges;
 return result;
}
