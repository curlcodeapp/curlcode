import { describe, expect, it } from 'vitest';
import { checkPrivateName } from './name';

describe('private onboarding name', () => {
  it.each(['José María', 'Anne-Marie O’Connor', 'Dick', 'Concha', 'こはる'])(
    'accepts the name %s',
    (name) => {
      expect(checkPrivateName(name)).toEqual({ name, error: null });
    },
  );

  it.each(['FAGGOT', 'Maricón', 'Marico\u0301n'])('rejects inappropriate input', (name) => {
    expect(checkPrivateName(name).error).toBe('Please enter a name without offensive language.');
  });

  it('normalizes spelling and allows skipping', () => {
    expect(checkPrivateName('  Jose\u0301   Mari\u0301a  ')).toEqual({
      name: 'José María',
      error: null,
    });
    expect(checkPrivateName('')).toEqual({ name: '', error: null });
  });
});
