'use client';
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { GrowthRings } from '@/components/BrandArt';
import type { HairProfile } from '@/types/domain';
type Match = {member_id:string;display_name:string;score:number|null;shared:string[]};
export function GroveMatchReveal({own,other,match}:{own?:HairProfile;other?:HairProfile;match?:Match}) {
 const ref=useRef<HTMLDialogElement>(null); const router=useRouter();
 useEffect(()=>{ if(!ref.current?.open)ref.current?.showModal(); },[]);
 const close=()=>{ref.current?.close();router.replace('/grove');};
 return <dialog ref={ref} className="alerith-panel alerith-water alerith-quiz-dialog" aria-label="Your Grove connections" onCancel={(event)=>{event.preventDefault();close();}}>
 <div className="grid gap-4 text-center">
 <p className="alerith-label">The Grove</p>
 <div className="alerith-match-rings"><GrowthRings profile={own} animate />{match && other && <GrowthRings profile={other} animate />}</div>
 {match ? <><p className="text-[var(--citron)] text-4xl font-semibold">{match.score}%</p><h2 className="alerith-title">Different roots. <em>Kindred strands.</em></h2><p className="alerith-muted">You and @{match.display_name} share {match.shared.length ? match.shared.join(', ') : 'a close hair profile'}.</p><Link className="alerith-primary" href={`/grove/${encodeURIComponent(match.display_name)}`}>Meet your hair twin</Link></> : <><h2 className="alerith-title">Your kindred strands are still out there.</h2><p className="alerith-muted">No close matches just yet. Explore The Grove as the community grows.</p></>}
 <button type="button" className="alerith-secondary" onClick={close}>Explore The Grove</button>
 </div></dialog>;
}
