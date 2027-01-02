/**
 * Candidate v2 planner, deliberately isolated from production until benchmarked.
 * Coverage is binary. Suitability points are policy weights, not efficacy.
 * Unknown evidence must not be interpreted as measured performance.
 */
export const stageFRs: Record<string,{primary:string[];secondary:string[]}> = {
 pre_poo:{primary:['FR25','FR09'],secondary:['FR10','FR08']},
 detangle:{primary:['FR09','FR10'],secondary:['FR08']},
 cleanse:{primary:['FR17'],secondary:['FR18','FR19','FR25','FR09','FR10']},
 clarify:{primary:['FR25'],secondary:['FR17']},
 condition:{primary:['FR09','FR10','FR04'],secondary:['FR01','FR02','FR07','FR08','FR26']},
 deep_condition:{primary:['FR01','FR02','FR09'],secondary:['FR05','FR06','FR07','FR10','FR26']},
 protein_treatment:{primary:['FR06','FR07'],secondary:['FR05','FR08']},
 leave_in:{primary:['FR01','FR09','FR10'],secondary:['FR02','FR04','FR08']},
 moisturize:{primary:['FR01','FR02'],secondary:['FR09','FR10']},
 heat_protect:{primary:['FR15'],secondary:['FR09','FR10','FR13','FR23']},
 define:{primary:['FR11','FR12','FR27','FR28'],secondary:['FR13','FR14','FR23','FR29']},
 seal:{primary:['FR24','FR14'],secondary:['FR02','FR10','FR13']},
 refresh:{primary:['FR29'],secondary:['FR13','FR14','FR09']},
};
export type Suitability = {fr:number;formulation:number;style:number;evidence:number;stage:number};
export function suitabilityScore(s:Suitability) {
 for(const v of Object.values(s)) if(!Number.isFinite(v)||v<0||v>1) throw Error('Suitability dimensions must be in [0,1]');
 return 30*s.fr+25*s.formulation+20*s.style+15*s.evidence+10*s.stage;
}
export type Candidate = {id:string;stage:string;frs:string[];score:number;acceptable:boolean;conflicts?:string[]};
export type Stage = {id:string;essential:boolean;candidates:Candidate[]};
export type Requirement = {fr:string;priority:number;essential:boolean;delivery:'product'|'technique'|'either'};
export type Plan = {picks:Candidate[];covered:string[];missing:string[];missingEssential:string[];missingStages:string[];score:number;status:'complete'|'incomplete'};
/** Bounded beam search: branches on each stage and re-evaluates whole partial routine.
 * Explicit pairwise conflicts only: do not infer incompatibility from shared ingredient categories.
 * Technique coverage must be explicitly supplied by caller, never assumed.
 * Optional steps can be skipped. No reward for merely adding a product.
 */
export function assembleRoutine(stages:Stage[],requirements:Requirement[],techniqueFRs:string[]=[],beamWidth=128):Plan {
 if(!Number.isInteger(beamWidth)||beamWidth<1)throw Error('Invalid beam width');
 const evaluate=(picks:Candidate[],processed:Stage[]):Plan=>{
  const covered=new Set<string>();
  for(const r of requirements){
   if(r.delivery!=='product'&&techniqueFRs.includes(r.fr))covered.add(r.fr);
   if(r.delivery!=='technique'&&picks.some(p=>p.frs.includes(r.fr)&&[...(stageFRs[p.stage]?.primary??[]),...(stageFRs[p.stage]?.secondary??[])].includes(r.fr)))covered.add(r.fr);
  }
  const missing=requirements.filter(r=>!covered.has(r.fr)).map(r=>r.fr);
  const missingEssential=requirements.filter(r=>r.essential&&!covered.has(r.fr)).map(r=>r.fr);
  const missingStages=processed.filter(s=>s.essential&&!picks.some(p=>p.stage===s.id)).map(s=>s.id);
  // Heuristic for prototype only. Coverage rewards are not efficacy; product burden is a policy choice.
  const score=requirements.filter(r=>covered.has(r.fr)).reduce((n,r)=>n+r.priority*10,0)
    +picks.reduce((n,p)=>n+(p.score-100)*.1-3,0);
  return {picks,covered:[...covered],missing,missingEssential,missingStages,score,status:missingStages.length||missingEssential.length||missing.length?'incomplete':'complete'};
 };
 const compare=(a:Plan,b:Plan)=>a.missingStages.length-b.missingStages.length||a.missingEssential.length-b.missingEssential.length||b.score-a.score||a.picks.length-b.picks.length||a.picks.map(p=>p.id).join('|').localeCompare(b.picks.map(p=>p.id).join('|'));
 let states:Plan[]=[evaluate([],[])];
 for(let i=0;i<stages.length;i++){
  const stage=stages[i],processed=stages.slice(0,i+1);
  states=states.flatMap(s=>[
   evaluate(s.picks,processed),
   ...stage.candidates.filter(c=>c.acceptable&&c.stage===stage.id&&!s.picks.some(p=>p.id===c.id||p.conflicts?.includes(c.id)||c.conflicts?.includes(p.id))).map(c=>evaluate([...s.picks,c],processed))
  ]).sort(compare).slice(0,beamWidth);
 }
 return states[0];
}
