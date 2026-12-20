'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { acceptsAnswer, completion, editableAnswers, questions, type Answers } from './questions';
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

  return persistAssessment(answers, complete);
}

export async function editAssessmentAnswer(
  key: string,
  value: Answers[string],
  expectedVersion: string | undefined,
) {
  const question = questions.find((item) => item.key === key);
  if (!question || !expectedVersion || !acceptsAnswer(question, value)) {
    return { error: 'Review your answer and try again.' };
  }
  return persistAssessment({ [key]: value }, false, expectedVersion);
}

async function persistAssessment(answers: Answers, complete: boolean, expectedVersion?: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Sign in again to save your profile.' };

  const preserve = await supabase
    .from('hair_profiles')
    .select('goal,assessment,updated_at')
    .eq('user_id', user.id)
    .maybeSingle();
  if (preserve.error) return { error: 'Your profile could not be loaded. Try again.' };
  if (expectedVersion) {
    if (!preserve.data?.assessment || preserve.data.updated_at !== expectedVersion)
      return { error: 'Your profile changed. Reopen this answer and try again.' };
    answers = { ...editableAnswers(preserve.data.assessment.answers ?? {}), ...answers };
  }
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
  const row = {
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
      answers: Object.hasOwn(preserve.data?.assessment?.answers ?? {}, 'color')
        ? { color: preserve.data?.assessment?.answers?.color, ...answers }
        : answers,
      complete: complete || preserve.data?.assessment?.complete === true,
    },
    updated_at: new Date().toISOString(),
  };
  const write = expectedVersion
    ? supabase
        .from('hair_profiles')
        .update(row)
        .eq('user_id', user.id)
        .eq('updated_at', expectedVersion)
    : supabase.from('hair_profiles').upsert(row, { onConflict: 'user_id' });
  const { error, data: saved } = await write.select('id').maybeSingle();
  if (error || !saved) return { error: 'Your answer couldn’t be saved. Try again.' };

  if (complete || expectedVersion) {
    revalidatePath('/today');
    revalidatePath('/profile');
    revalidatePath('/you/insights');
  }
  return { error: null, profileId: saved.id, answers };
}
