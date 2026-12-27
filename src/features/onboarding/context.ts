import type { HairProfile } from '@/types/domain';
import { isStyleId, type StyleId } from './questions';

export function answerList(profile: HairProfile, key: string): string[] {
  const value = profile.assessment?.answers[key];
  return Array.isArray(value) ? value : [];
}

export function suggestedStyles(patterns: string[]): StyleId[] {
  return patterns.some((item) => item.startsWith('1'))
    ? ['air_dry', 'ponytail', 'half_up', 'claw_clip', 'blow_dry', 'heatless_waves', 'low_bun', 'high_bun']
    : patterns.some((item) => /^[34]/.test(item))
      ? [
          'wash_and_go',
          'air_dry',
          'twist_out',
          'braid_out',
          'natural_braids_twists',
          'afro',
          'updo',
          'low_bun',
          'high_bun',
        ]
      : ['air_dry', 'wash_and_go', 'heatless_waves', 'blow_dry', 'ponytail'];
}

export function stylesForProfile(profile: HairProfile): StyleId[] {
  const selected = answerList(profile, 'styles').filter(isStyleId);
  return selected.length
    ? [...new Set(selected.map(s=>s==='straight_down'?'air_dry':s))]
    : [
        hasStraightOrUnknownPattern(profile)
          ? 'air_dry'
          : 'wash_and_go',
      ];
}

export function styleFromRoutine(value: string): StyleId | undefined {
  const style = value.replace(/^style_/, '');
  return isStyleId(style) ? style : undefined;
}

export function washCycleDays(profile: HairProfile) {
  const value = profile.assessment?.answers.wash;
  return typeof value === 'string' && ['1', '3', '7', '14', '21', '30', '45'].includes(value)
    ? Number(value)
    : 7;
}

export function effectivePatterns(profile: HairProfile): string[] {
  const answers = profile.assessment?.answers ?? {};
  const natural = answerList(profile, 'patterns');
  const base = natural.length ? natural : [profile.curlPattern];
  const altered = answerList(profile, 'treatments').some((t) => ['relaxed','permed','smoothing'].includes(t));
  if (!altered || !['most','some'].includes(String(answers.treatedLength))) return base;
  const current = answers.currentTexture;
  if (typeof current !== 'string' || !/^[1-4]$/.test(current)) return ['unknown'];
  return answers.treatedLength === 'some' ? [...new Set([current,...base])] : [current];
}

export function hasStraightOrUnknownPattern(profile: HairProfile) {
  return effectivePatterns(profile).some((pattern) => pattern === 'unknown' || pattern.startsWith('1'));
}

export function hasTreatedLengths(profile: HairProfile) {
  return answerList(profile,'treatments').some((t) => ['dyed','bleached','relaxed','permed','smoothing'].includes(t)) && profile.assessment?.answers.treatedLength !== 'none';
}
