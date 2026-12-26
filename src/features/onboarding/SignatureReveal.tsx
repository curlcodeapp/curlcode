'use client';
import {useState} from 'react';
import Link from 'next/link';
import {GrowthRings,Currents} from '@/components/BrandArt';
import type {HairProfile} from '@/types/domain';
import {answerList} from './context';
export function SignatureReveal({profile}:{profile:HairProfile}){
 const [step,setStep]=useState(0);
 const a=profile.assessment?.answers??{};
 const includes=(key:string,value:string)=>answerList(profile,key).includes(value);
 const world=includes('sport','pool')||includes('sport','ocean')?'Between swimming and wash day, your hair meets more than just water. Rinsing after a swim and choosing cleansing care for actual residue can help keep your routine in balance.':includes('climate','humid')?'Your hair and the air around you are in constant conversation. In humidity, your chosen finish and styling films matter as much as conditioning.':'Your wash schedule and surroundings set the pace of your care. The routine should fit your real life, not the other way around.';
 const nature=profile.thickness==='fine'&&a.porosity==='high'?'Your strands have a delicate balance to maintain: conditioning for hair that wets readily, without layers that overwhelm fine strands. Focus on gentle handling and targeted, lighter conditioning.':profile.thickness==='fine'?'Fine strands can lose movement under heavy layers. Choose enough slip to make handling easier, then let the style determine how much hold you need.':a.porosity==='low'?'Your hair may wet slowly, so give water and conditioning time to spread before adding another layer. Residue can affect this observation too.':'Your texture, thickness and density shape how you section, detangle and distribute products. Let the style you want guide the finishing steps.';
 const growth=includes('concerns','breakage')||includes('concerns','split_ends')||includes('goals','length_retention')?'Your growth journey is as much about keeping the length you already have as growing new hair. Reduce friction during detangling, protect fragile ends and avoid unnecessary tension. Products cannot permanently repair split ends.':includes('concerns','frizz')||includes('goals','frizz')?'Your goal is a finish that stays the way you want it, not to change your natural texture. Look for conditioning and styling support that suits your environment.':'Your goals set the direction, but your style is always your choice. A routine can support the look you want without prescribing one way to wear your hair.';
 const chapters=[{title:'Your world',body:world+(a.water==='hard'&&!includes('waterTreatment','softener')?' Hard-water minerals may also accumulate, so occasional mineral-removal care is worth considering.':'')},{title:'Your nature',body:nature},{title:'Your growth',body:growth}];
 const chapter=chapters[step-2];
 return <section key={step} className="alerith-quiz-screen alerith-water alerith-ceremony flex flex-col gap-5 text-center">
 <div className="flex gap-1" aria-label={`Story ${step+1} of 5`}>{Array.from({length:5},(_,i)=><span key={i} className={`h-1 flex-1 rounded ${i<=step?'bg-[var(--citron)]':'bg-white/20'}`}/>)}</div>
 {step>0&&<button type="button" className="alerith-secondary self-start" onClick={()=>setStep(step-1)} aria-label="Previous story">←</button>}
 {step===0?<><Currents kind="roots"/><h1 className="alerith-title">Nature has a pattern. <em>So do you.</em></h1><p className="alerith-muted">Every detail tells a little of your story.</p></>:step===1?<><GrowthRings profile={profile} animate/><h1 className="alerith-title">Your hair growth <em>signature.</em></h1><p className="alerith-muted">Your texture, thickness, density and porosity, expressed in rings of light.</p></>:<><Currents kind="flow"/><p className="alerith-label">Your insights</p><h1 className="alerith-title">{chapter.title}.</h1><p className="alerith-muted text-lg">{chapter.body}</p></>}
 {step<4?<button className="alerith-primary mt-auto" type="button" onClick={()=>setStep(step+1)}>{step===0?'Reveal my signature':step===1?'Discover my insights':'Continue'}</button>:<Link className="alerith-primary mt-auto" href="/today">Explore your roots</Link>}
 </section>;
}
