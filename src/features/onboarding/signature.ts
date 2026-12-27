import type { HairProfile } from '@/types/domain';
import { answerList } from './context';
import { concerns, styles, isStyleId } from './questions';

export function signatureStory(profile: HairProfile) {
  const climates = answerList(profile, 'climate');
  const stylesWorn = answerList(profile, 'styles').filter(isStyleId);
  const knownPatterns = answerList(profile, 'patterns').filter((pattern) => pattern !== 'unknown');
  const priority = answerList(profile, 'concerns').filter(
    (key): key is Exclude<keyof typeof concerns, 'none'> =>
      key !== 'none' && Object.hasOwn(concerns, key),
  );
  const rhythm = stylesWorn.length
    ? `Your ${styles[stylesWorn[0]].label.toLowerCase()} has a rhythm of its own${climates.includes('humid') ? ', even when the air hangs heavy with moisture' : ''}.`
    : '';
  const texture = knownPatterns.includes('4C')
    ? 'Your 4C coils rise in tight turns, like a canopy reaching upward.'
    : knownPatterns.length > 1
      ? `Your ${knownPatterns.join(' and ')} textures grow to different rhythms.`
      : '';
  const care = priority.length
    ? `This season, make space to care for ${new Intl.ListFormat('en').format(priority.slice(0, 3).map((key) => concerns[key].toLowerCase()))}.`
    : '';
  return (
    [rhythm, texture, care].filter(Boolean).join(' ') ||
    'The curves trace your texture. The spacing and weight of the rings reflect your density and strand thickness.'
  );
}
