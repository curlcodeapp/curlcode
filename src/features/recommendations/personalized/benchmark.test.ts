import { describe,expect,it } from 'vitest';
import type { CatalogProduct } from '@/features/catalog/data';
import type { HairProfile } from '@/types/domain';
import { styles,type StyleId } from '@/features/onboarding/questions';
import { buildCandidateGroups,describeSelections,selectByCatalog,validateSelections,isCurlSpecific,planningWarnings,routineTargets } from './plan';
import snapshot from './fixtures/benchmark-2026-12-26.json';

describe('15-profile repeatable recommendation benchmark',()=>{
 it('runs real deterministic engine against a fixed released-catalog snapshot',()=>{
 const products=snapshot.products as unknown as CatalogProduct[];
 expect(products).toHaveLength(203);
 expect(snapshot.profiles).toHaveLength(15);
 let complete=0,clashes=0;
 for(const entry of snapshot.profiles){
 const profile=entry.profile as HairProfile,style=entry.style as StyleId;
 const groups=buildCandidateGroups(profile,products,style);
 const targets=routineTargets(profile,style);
 const picks=selectByCatalog(groups,targets);
 const explained=describeSelections(picks,groups,profile);
 const required=['cleanse',groups.some(g=>g.stage==='deep_condition')?'deep_condition':'condition',...(styles[style].finish==='heat'?['heat_protect']:[])];
 const missing=required.filter(stage=>!picks.some(p=>p.stage===stage));
 if(!missing.length)complete++;
 const problems:string[]=[];
 if(picks.length&&!validateSelections(picks,groups))problems.push('invalid or duplicate picks');
 if(picks.some(p=>profile.curlPattern.startsWith('1')&&p.stage!=='cleanse'&&isCurlSpecific(products.find(x=>x.id===p.productId)!)))problems.push('curl-specific product for straight texture');
 if(profile.avoidAddedFragrance&&picks.some(p=>products.find(x=>x.id===p.productId)?.ingredientFlags?.fragrance?.length))problems.push('fragrance preference mismatch');
 if(picks.some(p=>p.stage==='condition')&&picks.some(p=>p.stage==='deep_condition'))problems.push('duplicate wash-off conditioning');
 clashes+=problems.length;
 console.log('ALERITH_BENCHMARK '+JSON.stringify({id:profile.id,style,patterns:profile.assessment?.answers.patterns,picks:explained.map(p=>{const source=products.find(x=>x.id===p.productId)!;return {stage:p.stage,id:p.productId,brand:p.brand,name:p.name,reason:p.reason,top:source.ingredients.slice(0,7),flags:Object.keys(source.ingredientFlags??{})}}),missing,missingFrs:targets.filter(fr=>!picks.some(p=>products.find(x=>x.id===p.productId)?.frCoverage.some(f=>f.frId===fr))),problems,warnings:planningWarnings(profile,style),alternatives:groups.map(g=>({stage:g.stage,options:g.candidates.slice(0,3).map(c=>({id:c.product.id,brand:c.product.brand,name:c.product.name,reason:c.reasons[0]}))}))}));
 }
 console.log('ALERITH_BENCHMARK_SUMMARY '+JSON.stringify({profiles:snapshot.profiles.length,products:products.length,complete,clashes}));
 expect(clashes).toBe(0);
 });
});
