import type { CandidateGroup, Selection } from './plan';
import type { HairProfile } from '@/types/domain';

/** Legacy compatibility shim. Production ranking is catalog-only. */
export async function rankWithOpenAI(_profile: HairProfile, _groups: CandidateGroup[]): Promise<Selection[] | null> {
  return null;
}
