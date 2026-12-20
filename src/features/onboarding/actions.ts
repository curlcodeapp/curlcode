'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { acceptsAnswer, completion, questions, type Answers } from './questions';
import type { GoalFocus } from '@/features/assessment/fields';
import { checkPrivateName } from './name';

const activeGoal = new Set(['moisture', 'definition', 'frizz', 'length_retention']);

export async function saveAssessment(answers: Answers, complete: boolean) {
  if (
    !answers ||
    typeof answers !== 'object' ||
    Array.isArray(answers) ||
    Object.keys(answers).length > questions.length ||
    Object.entries(answers).some(([key, value]) => {
      const question = questions.find((item) => item.key === key);
      return !question || !acceptsAnswer(question, value);
    }) ||
    (complete && completion(answers) < 100)
  ) {
    return { error: 'Review your answers and try again.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Sign in again to save your profile.' };

  const preserve = await supabase
    .from('hair_profiles')
    .select('goal,assessment')
    .eq('user_id', user.id)
    .maybeSingle();
  if (preserve.error) return { error: 'Your profile could not be loaded. Try again.' };
  if (
    typeof answers.name === 'string' &&
    answers.name !== preserve.data?.assessment?.answers?.name
  ) {
    const checked = checkPrivateName(answers.name);
    if (checked.error) return { error: checked.error };
    answers = { ...answers, name: checked.name };
  }
  const goals = Array.isArray(answers.goals) ? answers.goals : [];
  const concerns = Array.isArray(answers.concerns) ? answers.concerns : [];
  const pattern = Array.isArray(answers.patterns) ? answers.patterns[0] : 'unknown';
  const fallback = (answer: string | string[] | undefined, defaultValue: string) =>
    typeof answer === 'string' && answer !== 'unknown' ? answer : defaultValue;
  const goal = goals.find((item) => activeGoal.has(item));
  const { error, data: saved } = await supabase
    .from('hair_profiles')
    .upsert(
      {
        user_id: user.id,
        curl_pattern: pattern ?? 'unknown',
        density: fallback(answers.density, 'medium'),
        thickness: fallback(answers.thickness, 'medium'),
        porosity: fallback(answers.porosity, 'medium'),
        scalp_type: fallback(answers.scalp, 'balanced'),
        goal_focus: (goal ??
          (concerns.includes('excessive_shedding') ? 'shedding' : 'general')) as GoalFocus,
        goal: preserve.data?.goal ?? '',
        avoid_added_fragrance:
          Array.isArray(answers.allergies) && answers.allergies.includes('fragrance'),
        assessment: {
          version: 1,
          answers,
          complete: complete || preserve.data?.assessment?.complete === true,
        },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    .select('id')
    .single();
  if (error) return { error: 'Your answer couldn’t be saved. Try again.' };

  if (complete) revalidatePath('/today');
  return { error: null, profileId: saved.id, answers };
}
