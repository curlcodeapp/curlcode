import type { HairProfile } from '@/types/domain';
import { priorGoals, routineTargets } from '@/features/recommendations/personalized/plan';
import { answerList } from '@/features/onboarding/context';
import { styles, isStyleId } from '@/features/onboarding/questions';

const groups = [
  { id: 'conditioning', title: 'Conditioning agents', frs: ['FR04','FR08','FR09','FR10'], examples: 'Cationic conditioners and conditioning polymers', text: 'Support slip and easier handling. Consider the rinse-out stage first, then assess whether leave-on care is needed.', art: 'radial-gradient(ellipse at 30% 20%, #faf4df 0%, #c3ad94 23%, #6f574c 55%, #2b1c19 100%)' },
  { id: 'humectants', title: 'Humectants', frs: ['FR01','FR02','FR03','FR26'], examples: 'Glycerin, propanediol and panthenol', text: 'Help manage water interaction. Their effects depend on the complete formula, the application stage and your environment.', art: 'radial-gradient(ellipse at 35% 20%, #f7e6bc 0%, #b4a57b 12%, #345f61 42%, #0c303a 100%)' },
  { id: 'emollients', title: 'Emollients and surface conditioners', frs: ['FR02','FR04','FR10','FR24'], examples: 'Fatty alcohols, oils and silicones', text: 'Can support softness and reduce friction. Match the amount and formulation to strand thickness and desired finish.', art: 'radial-gradient(ellipse at 35% 25%, #fce1a1 0%, #ca8951 23%, #8a482e 48%, #2e1715 100%)' },
  { id: 'cleansing', title: 'Cleansing systems', frs: ['FR17','FR25'], examples: 'Anionic and amphoteric surfactants', text: 'Cleanse the scalp and remove residue. Choose strength according to actual buildup, oiliness and scalp comfort.', art: 'radial-gradient(circle at 30% 28%, #eee8d7 0%, #789796 20%, #315159 50%, #102c37 100%)' },
  { id: 'film', title: 'Film formers', frs: ['FR11','FR12','FR13','FR14','FR22','FR27','FR28','FR29'], examples: 'Styling polymers and film-forming systems', text: 'Can help support the shape, hold or longevity of a style. Not every film former provides humidity resistance or thermal protection.', art: 'radial-gradient(ellipse at 30% 20%, #e8dfbf 0%, #879866 15%, #456044 42%, #152d24 100%)' },
  { id: 'thermal', title: 'Thermal protection systems', frs: ['FR15'], examples: 'Finished formulas with verified heat-protection evidence', text: 'For heated styles, prioritize products with appropriate product-level evidence and follow their directions. An ingredient name alone cannot establish protection.', art: 'radial-gradient(ellipse at 45% 20%, #f0c3a4 0%, #b96c45 27%, #65434a 55%, #182a34 100%)' },
  { id: 'protein', title: 'Protein and fiber-conditioning systems', frs: ['FR05','FR06','FR07'], examples: 'Hydrolyzed proteins and other conditioning systems', text: 'May improve the feel or handling of damaged lengths. Do not infer a protein deficiency or permanent repair from a questionnaire.', art: 'radial-gradient(ellipse at 35% 25%, #f2e4ca 0%, #bfa78f 23%, #77634f 55%, #29231d 100%)' },
] as const;

export function IngredientStrategy({ profile, compact = false }: { profile: HairProfile; compact?: boolean }) {
  const selectedStyles = answerList(profile, 'styles').filter(isStyleId);
  const target = new Set([...priorGoals(profile), ...selectedStyles.flatMap(style => routineTargets(profile, style))]);
  const selected = groups.filter(group => group.frs.some(fr => target.has(fr)));
  const hasHeat = selectedStyles.some(style => styles[style].finish === 'heat');
  const relevant = selected.filter(group => group.id !== 'thermal' || hasHeat);
  if (!relevant.length) return null;
  return (
    <section className="alerith-panel alerith-water grid gap-4 text-left">
      <div>
        <p className="alerith-label">Your ingredient strategy</p>
        <h2 className="alerith-title">What your hair <em>may respond to.</em></h2>
        <p className="alerith-muted">Start with the properties your routine needs, not a shopping list. These ingredient groups are a starting point, not a guarantee of how a finished formula will perform.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {relevant.slice(0, compact ? 4 : relevant.length).map(group => (
          <details key={group.id} className="overflow-hidden rounded-xl border border-white/15 bg-black/10">
            <summary className="cursor-pointer list-none">
              <div aria-hidden="true" className="aspect-[4/3] w-full" style={{ background: group.art }} />
              <div className="p-3"><h3 className="font-semibold">{group.title}</h3><p className="alerith-muted text-xs mt-1">{group.examples}</p></div>
            </summary>
            <p className="alerith-muted text-sm px-3 pb-3">{group.text}</p>
          </details>
        ))}
      </div>
      {compact && <p className="alerith-muted text-xs">Discover the full strategy in your insights.</p>}
    </section>
  );
}
