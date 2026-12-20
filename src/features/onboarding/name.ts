import { Profanity } from '@2toad/profanity';

const nameFilter = new Profanity({
  languages: ['en', 'es'],
  wholeWord: true,
  unicodeWordBoundaries: true,
});

// These conventional given names have unrelated slang meanings.
nameFilter.removeWords(['dick', 'concha']);

export function checkPrivateName(value: string) {
  const name = value.normalize('NFC').trim().replace(/ +/g, ' ');
  if (!name) return { name: '', error: null };

  if (!/^\p{L}[\p{L}\p{M} .’'-]*$/u.test(name)) {
    return { name, error: 'Use letters, spaces, apostrophes, hyphens or periods in your name.' };
  }

  const words = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}]+/gu, ' ')
    .trim();
  if (nameFilter.exists(name) || nameFilter.exists(words)) {
    return { name, error: 'Please enter a name without offensive language.' };
  }

  return { name, error: null };
}
