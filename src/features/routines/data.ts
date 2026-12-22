import { createClient } from '@/lib/supabase/server';
import type { RequirementLevel, Routine, StepType } from '@/types/domain';

interface RoutineRow {
  id: string;
  name: string;
  target_style_id: string;
  status: Routine['status'];
  wash_cycle_days: number;
  cover_path?: string | null;
  rating?: number | null;
  created_at?: string;
  profile_reviewed_at?: string | null;
}

interface RoutineStepRow {
  id: string;
  sequence: number;
  step_type: StepType;
  requirement_level: RequirementLevel;
}

interface RoutineStepProductRow {
  routine_step_id: string;
  product_id: string;
  recommendation_note: string | null;
}

export async function getActiveRoutine(): Promise<Routine | null> {
  return readRoutine();
}

export async function listSavedRoutines(): Promise<RoutineRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('routines')
    .select(
      'id,name,target_style_id,status,wash_cycle_days,cover_path,rating,created_at,profile_reviewed_at',
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as RoutineRow[];
}

export async function listProgressPhotos(
  routineId: string,
): Promise<{ id: string; path: string; is_shared?: boolean }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('routine_progress_photos')
    .select('id,path,is_shared')
    .eq('routine_id', routineId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function readRoutine(routineId?: string): Promise<Routine | null> {
  const supabase = await createClient();

  const query = supabase
    .from('routines')
    .select(
      'id,name,target_style_id,status,wash_cycle_days,cover_path,rating,created_at,profile_reviewed_at',
    );
  const { data: routineRow, error: routineError } = await (
    routineId ? query.eq('id', routineId) : query.eq('status', 'active')
  ).maybeSingle();
  if (routineError) throw routineError;
  if (!routineRow) return null;

  const routine = routineRow as RoutineRow;

  const { data: stepRows, error: stepsError } = await supabase
    .from('routine_steps')
    .select('id, sequence, step_type, requirement_level')
    .eq('routine_id', routine.id)
    .order('sequence', { ascending: true });
  if (stepsError) throw stepsError;

  const steps = (stepRows ?? []) as RoutineStepRow[];
  const stepIds = steps.map((step) => step.id);

  const { data: productRows, error: productsError } =
    stepIds.length === 0
      ? { data: [] as RoutineStepProductRow[], error: null }
      : await supabase
          .from('routine_step_products')
          .select('routine_step_id, product_id, recommendation_note')
          .in('routine_step_id', stepIds);
  if (productsError) throw productsError;

  const productsByStepId = new Map<string, RoutineStepProductRow[]>();
  for (const row of (productRows ?? []) as RoutineStepProductRow[]) {
    const existing = productsByStepId.get(row.routine_step_id) ?? [];
    existing.push(row);
    productsByStepId.set(row.routine_step_id, existing);
  }

  return {
    id: routine.id,
    name: routine.name,
    targetStyleId: routine.target_style_id,
    status: routine.status,
    washCycleDays: routine.wash_cycle_days,
    coverPath: routine.cover_path,
    createdAt: routine.created_at,
    profileReviewedAt: routine.profile_reviewed_at,
    rating: routine.rating,
    steps: steps.map((step) => {
      const assignments = productsByStepId.get(step.id) ?? [];
      const notes = assignments.flatMap(({ product_id, recommendation_note }) =>
        recommendation_note ? [[product_id, recommendation_note]] : [],
      );
      return {
        id: step.id,
        sequence: step.sequence,
        stepType: step.step_type,
        requirementLevel: step.requirement_level,
        assignedProductIds: assignments.map(({ product_id }) => product_id),
        ...(notes.length ? { productNotes: Object.fromEntries(notes) } : {}),
      };
    }),
  };
}
