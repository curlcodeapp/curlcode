import type { WashStage } from '@/features/recommendations/personalized/plan';

// ProductCategories in the engine workbook and concrete subtype keys used by catalog intake.
export const productSubtypes = {
  shampoo: ['Shampoo', 'cleanse'],
  co_wash: ['Co-wash', 'cleanse'],
  dry_shampoo: ['Dry shampoo', 'refresh'],
  clarifying_shampoo: ['Clarifying shampoo', 'clarify'],
  chelating_shampoo: ['Mineral-removing shampoo', 'clarify'],
  mineral_remover: ['Mineral-removing pre-wash', 'pre_poo'],
  pre_wash_treatment: ['Pre-wash treatment', 'pre_poo'],
  scalp_treatment: ['Scalp treatment', 'pre_poo'],
  rinse_out_conditioner: ['Rinse-out conditioner', 'condition'],
  deep_conditioner: ['Deep conditioner', 'deep_condition'],
  hair_mask: ['Hair mask', 'deep_condition'],
  protein_treatment: ['Protein treatment', 'protein_treatment'],
  bond_or_repair_treatment: ['Bond or repair treatment', 'deep_condition'],
  detangling_leave_in: ['Detangler', 'detangle'],
  leave_in_conditioner: ['Leave-in conditioner', 'leave_in'],
  leave_in_treatment: ['Leave-in treatment', 'leave_in'],
  hair_moisturizer: ['Hair moisturizer', 'moisturize'],
  heat_protectant: ['Heat protectant', 'heat_protect'],
  curl_cream: ['Curl cream', 'define'],
  styling_cream: ['Styling cream', 'define'],
  styling_gel: ['Styling gel', 'define'],
  foam_or_mousse: ['Foam or mousse', 'define'],
  wax_stick: ['Wax stick', 'seal'],
  edge_control: ['Edge control', 'seal'],
  hair_or_scalp_oil: ['Hair or scalp oil', 'seal'],
  hair_serum: ['Hair serum', 'seal'],
  shine_finisher: ['Shine finisher', 'seal'],
  hair_spray: ['Hair spray', 'seal'],
  refresh_spray: ['Refresh spray', 'refresh'],
} as const satisfies Record<string, readonly [string, WashStage]>;

export type ProductSubtype = keyof typeof productSubtypes;

export function isProductSubtype(value: unknown): value is ProductSubtype {
  return typeof value === 'string' && Object.hasOwn(productSubtypes, value);
}
