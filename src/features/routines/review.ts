import type { HairProfile } from '@/types/domain';

export function needsRoutineReview(
  routine: { createdAt?: string; profileReviewedAt?: string | null },
  profile: HairProfile | null,
) {
  const change = profile?.assessment?.fitChangedAt ?? profile?.updatedAt;
  const reviewed = routine.profileReviewedAt ?? routine.createdAt;
  return Boolean(change && reviewed && Date.parse(change) > Date.parse(reviewed));
}
