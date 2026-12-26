export const curlPatterns = ['1', '1A', '1B', '1C', '2', '3', '4', '2A', '2B', '2C', '3A', '3B', '3C', '4A', '4B', '4C'] as const;
export const hairLevels = ['low', 'medium', 'high'] as const;
export const thicknesses = ['fine', 'medium', 'coarse'] as const;
export const scalpTypes = ['dry', 'balanced', 'oily'] as const;

export const goalFocuses = [
  'general',
  'moisture',
  'definition',
  'frizz',
  'length_retention',
  'shedding',
] as const;

export type GoalFocus = (typeof goalFocuses)[number];

export const goalFocusLabels: Record<GoalFocus, string> = {
  general: 'Everyday care',
  moisture: 'More moisture',
  definition: 'Curl definition',
  frizz: 'Less frizz',
  length_retention: 'Reduce breakage and keep length',
  shedding: 'Shedding, thinning or hair loss',
};
