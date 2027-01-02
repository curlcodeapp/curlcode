/**
 * Offline formulation diagnostics v1. These are qualitative markers, not measured
 * efficacy or deposition. Never promote FRs or clear allergies from these markers.
 */
export type FormulaInput = { ingredients: readonly string[]; rinse: 'rinse_off'|'leave_on'|'unknown'; role: string };
export function describeFormula(input: FormulaInput) {
  const match = (re: RegExp) => input.ingredients.filter(i => re.test(i));
  const anionic = match(/\b(sulfate|sulfonate|isethionate|sulfolaurate|sulfoacetate|sarcosinate|taurate|glutamate|sulfosuccinate)\b/i);
  const amphoteric = match(/betaine|sultaine|amphoacetate|amphodiacetate/i);
  const nonionic = match(/\b(?:decyl|lauryl|coco|caprylyl\/capryl) glucoside\b/i);
  const strongMarkers = match(/sodium lauryl sulfate|sodium c14-16 olefin sulfonate|ammonium lauryl sulfate/i);
  const conditioning = match(/polyquaternium|behentrimonium|cetrimonium|hydroxypropyltrimonium|stearamidopropyl dimethylamine/i);
  const silicones = match(/dimethicone|dimethiconol|siloxane|methicone|silicone quaternium/i);
  const lipids = match(/\boil\b|\bbutter\b|hydrogenated palm|petrolatum|\bwax\b|cera alba|lanolin/i);
  const fattyAlcohols = match(/\b(?:cetyl|cetearyl|stearyl|behenyl) alcohol\b/i);
  const humectants = match(/\bglycerin\b|propanediol|panthenol|propylene glycol|butylene glycol|sorbitol/i);
  const filmFormers = match(/polyquaternium|\bpvp\b|polyimide|acrylates.*copolymer|vp\/va copolymer/i);
  const chelators = match(/\bedta\b|glutamate diacetate|ethylenediamine disuccinate|sodium phytate/i);
  return {role:input.role,rinse:input.rinse, evidence:'ingredient_inference' as const,
    cleansing:{anionic,amphoteric,nonionic,strongMarkers,chelators,performance:'unknown' as const},
    deposition:{conditioning,silicones,lipids,fattyAlcohols,filmFormers,amount:'unknown' as const},
    humectants,
    limitations:['Concentration, pH, polymer grade, application dose and finished formula performance are unknown unless separately verified.',
    'A chelator marker does not establish mineral-removal efficacy. Strong surfactant markers do not establish finished-product harshness.']};
}
export type FormulaContext = { fine:boolean; volume:boolean; straightOrLooseWave:boolean; silkPress:boolean; breakage:boolean; mechanicalStyling:boolean; heat:boolean; shedding:boolean; oilyScalp:boolean; dryScalp:boolean; treated:boolean };
export function formulationConsiderations(input:FormulaInput, context:FormulaContext) {
  const d=describeFormula(input);
  const notes:string[]=[];
  if(input.role==='shampoo'){
    if(context.oilyScalp) notes.push('Prioritize evidence of effective scalp cleansing; do not infer regulation of sebum production.');
    if(context.dryScalp||context.treated) notes.push('Evaluate cleansing tolerance and treated-length conditioning; surfactant identity alone does not establish mildness.');
    if(d.cleansing.chelators.length) notes.push('Chelator present; mineral-removal performance remains unverified.');
  }
  if(context.fine||context.volume||context.straightOrLooseWave||context.silkPress){
    if(input.rinse==='leave_on' && (d.deposition.lipids.length||d.deposition.conditioning.length||d.deposition.silicones.length||d.deposition.filmFormers.length)) notes.push('Review retained coating and total routine layers against desired movement; do not infer actual deposited mass.');
  }
  if(context.breakage||context.mechanicalStyling) notes.push('Preserve adequate lubrication during manipulation; do not penalize conditioning solely because strands are fine.');
  if(context.heat) notes.push('Require relevant finished-product heat protection evidence separately; humectants alone neither establish nor negate compatibility.');
  if(context.shedding) notes.push('Shedding is not evidence that deposited ingredients cause hair loss.');
  return { ...d,notes };
}
export type Layer = { id:string; stage:string; formula:FormulaInput; verifiedConflicts?: readonly string[] };
export function inspectLayers(layers:readonly Layer[]) {
  const retained=layers.filter(l=>l.formula.rinse==='leave_on').map(l=>({id:l.id,stage:l.stage,...describeFormula(l.formula).deposition}));
  const conflicts=layers.flatMap(l=>(l.verifiedConflicts??[]).filter(id=>layers.some(other=>other.id===id)).map(id=>[l.id,id]));
  const repeatedMarkers:Record<string,string[]>={};
  for(const l of retained) for(const i of new Set([...l.conditioning,...l.silicones,...l.lipids,...l.filmFormers])) {const key=i.toLowerCase().trim(); (repeatedMarkers[key]??=[]).push(l.id);}
  return {retained,conflicts,repeatedMarkers:Object.fromEntries(Object.entries(repeatedMarkers).filter(([,ids])=>ids.length>1)), compatibility:conflicts.length?'documented_conflict':'not_established',note:'Repeated ingredients are review cues, not proof of incompatibility or excessive deposition. Rinse-off deposition is not quantified.'};
}
