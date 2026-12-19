import type { HairProfile } from '@/types/domain';
import { isStyleId, type StyleId } from './questions';

export function answerList(profile: HairProfile, key: string): string[] {
  const value = profile.assessment?.answers[key];
  return Array.isArray(value) ? value : [];
}

export function stylesForProfile(profile: HairProfile): StyleId[] {
  const selected = answerList(profile, 'styles').filter(isStyleId);
  return selected.length
    ? selected
    : [
        profile.curlPattern.startsWith('1') || profile.curlPattern === 'unknown'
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

export function hasStraightOrUnknownPattern(profile: HairProfile) {
  const patterns = answerList(profile, 'patterns');
  return (
    profile.curlPattern === 'unknown' ||
    profile.curlPattern.startsWith('1') ||
    patterns.some((pattern) => pattern === 'unknown' || pattern.startsWith('1'))
  );
}
