import { createClient } from '@/lib/supabase/server';
import type { WashStage } from '@/features/recommendations/personalized/plan';

export interface OwnedProduct {
  id: string;
  catalog_product_id: string | null;
  name: string;
  brand: string;
  use_for: WashStage;
  product_subtype?: string | null;
  analysis: string;
  analysis_date: string;
  profile_version: string;
  formula_version: string;
  photo_path: string | null;
  rating: number | null;
  notes: string;
}

export async function listOwnedProducts(): Promise<OwnedProduct[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('user_products')
    .select(
      'id,catalog_product_id,name,brand,use_for,product_subtype,analysis,analysis_date,profile_version,formula_version,photo_path,rating,notes',
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as OwnedProduct[];
}

export async function routineProductSources(): Promise<Map<string, string[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('routine_step_products')
    .select('product_id,routine_steps!inner(routines!inner(name))');
  if (error) throw error;
  const items = new Map<string, string[]>();
  for (const row of (data ?? []) as unknown as {
    product_id: string;
    routine_steps: { routines: { name: string } };
  }[]) {
    const current = items.get(row.product_id) ?? [];
    const name = row.routine_steps.routines.name;
    if (!current.includes(name)) items.set(row.product_id, [...current, name]);
  }
  return items;
}

export async function routineLocations(productId: string, linkedId?: string | null) {
  const supabase = await createClient();
  const ids = [...new Set([productId, ...(linkedId ? [linkedId] : [])])];
  const { data, error } = await supabase
    .from('routine_step_products')
    .select('routine_steps!inner(routines!inner(id,name))')
    .in('product_id', ids);
  if (error) throw error;
  const routines = (data ?? []) as unknown as {
    routine_steps: { routines: { id: string; name: string } };
  }[];
  return [...new Map(routines.map(({ routine_steps: { routines: r } }) => [r.id, r])).values()];
}
