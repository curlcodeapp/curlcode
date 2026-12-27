'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { acceptsAnswer, completion, editableAnswers, normalizeConditionalAnswers, questions, type Answers } from './questions';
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
  const preserve = await supabase
    .from('hair_profiles')
    .select('user_id,goal,assessment,updated_at')
    .maybeSingle();
  if (preserve.error) return { error: 'Your profile could not be loaded. Try again.' };
  const userId = preserve.data?.user_id ?? (await supabase.auth.getClaims()).data?.claims.sub;
  if (!userId) return { error: 'Sign in again to save your profile.' };
  const oldAnswers = preserve.data?.assessment?.answers ?? {};
  if (expectedVersion) {
    if (!preserve.data?.assessment || preserve.data.updated_at !== expectedVersion)
      return { error: 'Your profile changed. Reopen this answer and try again.' };
    const changedKey=Object.keys(answers)[0];
    const existing=editableAnswers(preserve.data.assessment.answers ?? {});
    answers = normalizeConditionalAnswers({ ...existing, ...answers },JSON.stringify(existing[changedKey])!==JSON.stringify(answers[changedKey])?changedKey:undefined);
  }
  if (
    typeof answers.name === 'string' &&
    answers.name !== preserve.data?.assessment?.answers?.name
  ) {
    const checked = checkPrivateName(answers.name);
    if (checked.error) return { error: checked.error };
    answers = { ...answers, name: checked.name };
  }
  answers=normalizeConditionalAnswers(answers);
  const goals = Array.isArray(answers.goals) ? answers.goals : [];
  const concerns = Array.isArray(answers.concerns) ? answers.concerns : [];
  const pattern = Array.isArray(answers.patterns) ? answers.patterns[0] : 'unknown';
  const fallback = (answer: string | string[] | undefined, defaultValue: string) =>
    typeof answer === 'string' && answer !== 'unknown' ? answer : defaultValue;
  const goal = goals.find((item) => activeGoal.has(item));
  const time = new Date().toISOString();
  const fitKeys = [
    'patterns',
    'density',
    'thickness',
    'porosity',
    'scalp',
    'oiliness',
    'scalpBuildup',
    'scalpSymptoms',
    'washLocation',
    'allergies',
    'avoidanceMode',
    'concerns',
    'goals',
    'treatments',
    'treatedLength',
    'treatmentWhen',
    'currentTexture',
    'extensionMethod',
    'extensionFiber',
    'extensionInstalled',
    'sport',
    'climate',
    'water',
    'waterTreatment',
    'edges',
    'styles',
    'wash',
  ];
  const fitChanged = fitKeys.some(
    (key) => JSON.stringify(oldAnswers[key]) !== JSON.stringify(answers[key]),
  );
  const row = {
    user_id: userId,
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
      fitChangedAt: fitChanged
        ? time
        : (preserve.data?.assessment?.fitChangedAt ?? preserve.data?.updated_at),
    },
    updated_at: time,
  };
  const write = expectedVersion
    ? supabase
        .from('hair_profiles')
        .update(row)
        .eq('user_id', userId)
        .eq('updated_at', expectedVersion)
    : supabase.from('hair_profiles').upsert(row, { onConflict: 'user_id' });
  const { error, data: saved } = await write.select('id,updated_at').maybeSingle();
  if (error || !saved) return { error: 'Your answer couldn’t be saved. Try again.' };

  if ((complete || expectedVersion) && fitChanged) {
    // Notifications are derived from the newly persisted profile; never make profile saving depend on Grove.
    try { await Promise.all([supabase.rpc('refresh_grove_activity'),supabase.rpc('refresh_grove_introductions')]); } catch { /* retry when visiting Grove */ }
  }
  if (complete || expectedVersion) {
    revalidatePath('/today');
    revalidatePath('/profile');
    revalidatePath('/you/insights');
    revalidatePath('/recommendations');
    revalidatePath('/routines');
    revalidatePath('/grove');
    // Do not revalidate the active quiz route mid-save; it can unmount the result reveal.
  }
  return { error: null, profileId: saved.id, answers, updatedAt:saved.updated_at };
}
