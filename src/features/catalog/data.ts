import { createClient } from '@/lib/supabase/server';
import { frDefinitions } from '@/config/fr-definitions';
import { mockProducts } from '@/lib/mock-data';
import type { Product, Routine, StepType } from '@/types/domain';

interface CatalogRow {
  id: string;
  brand: string;
  name: string;
  product_type: Product['type'];
  subtype: string;
  source_url: string;
  ingredients: string[];
  stages: StepType[];
  fr_ids: string[];
  formula_fingerprint?: string;
}

export interface CatalogProduct extends Product {
  subtype: string;
  sourceUrl: string;
  stages: StepType[];
  formulaVersion?: string;
}

const PROJECTION =
  'id, brand, name, product_type, subtype, source_url, ingredients, stages, fr_ids, formula_fingerprint';
const knownFrIds = new Set(frDefinitions.map(({ frId }) => frId));

async function queryCatalog(filters: { stage?: StepType; ids?: string[] } = {}) {
  if (filters.ids?.length === 0) return [];

  const supabase = await createClient();
  let query = supabase.from('catalog_products').select(PROJECTION);
  if (filters.stage) query = query.contains('stages', [filters.stage]);
  if (filters.ids) query = query.in('id', filters.ids);

  const { data, error } = await query.order('brand').order('name').order('id');
  if (error) throw error;

  return (data as CatalogRow[]).map((row): CatalogProduct => ({
    id: row.id,
    brand: row.brand,
    name: row.name,
    type: row.product_type,
    subtype: row.subtype,
    sourceUrl: row.source_url,
    ...(row.formula_fingerprint ? { formulaVersion: row.formula_fingerprint } : {}),
    ingredients: row.ingredients,
    stages: row.stages,
    // The existing engine uses 100 for full requirement coverage. This is coverage, not efficacy.
    frCoverage: row.fr_ids
      .filter((frId) => knownFrIds.has(frId))
      .map((frId) => ({ frId, score: 100 })),
  }));
}

export async function listCatalogProducts(
  stage?: StepType,
  ids?: string[],
): Promise<CatalogProduct[]> {
  return queryCatalog({ stage, ids });
}

export async function getProductsForRoutine(
  routine: Routine,
  linkedCatalogIds: string[] = [],
): Promise<Product[]> {
  const ids = new Set([
    ...routine.steps.flatMap((step) => step.assignedProductIds),
    ...linkedCatalogIds,
  ]);
  // Existing saved routines have demo IDs. Resolve only the demos already assigned to them.
  const legacy = mockProducts.filter((product) => ids.delete(product.id));
  const catalog = await queryCatalog({ ids: [...ids].filter((id) => !id.startsWith('owned:')) });
  return [...catalog, ...legacy];
}
