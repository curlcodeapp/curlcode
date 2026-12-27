'use client';
import {useEffect,useRef,useState} from 'react';
import {ProfilePhoto} from '@/components/ProfilePhoto';
import {likeGrovePostInline} from './social-actions';
export function GroveLike({postId,initial,count}:{postId:string;initial:boolean;count:number}){
 const [liked,setLiked]=useState(initial);const [pending,setPending]=useState(false);const [error,setError]=useState(false);
 async function toggle(){if(pending)return;const next=!liked;setLiked(next);setPending(true);setError(false);try{const result=await likeGrovePostInline(postId,next);if(!result.ok)throw Error('save');}catch{setLiked(!next);setError(true);}finally{setPending(false);}}
 return <div><button type="button" className="alerith-secondary" aria-pressed={liked} disabled={pending} onClick={()=>void toggle()}>{liked?'♥':'♡'} {Math.max(0,count+Number(liked)-Number(initial))}</button>{error&&<p role="alert" className="alerith-error text-sm">Couldn’t save. Try again.</p>}</div>;
}
export function EnlargedPhoto({src,alt}:{src:string;alt:string}){
 const ref=useRef<HTMLDialogElement>(null);return <><button type="button" aria-label="View larger photo" onClick={()=>ref.current?.showModal()}><ProfilePhoto src={src} alt={alt} cover/></button><dialog ref={ref} className="alerith-panel alerith-quiz-dialog"><button className="alerith-secondary mb-2" onClick={()=>ref.current?.close()} type="button">Close</button><ProfilePhoto src={src} alt={alt} cover/></dialog></>;
}
export function ConfirmAction({action,label,message}:{action:()=>Promise<void>;label:string;message:string}){
 const [open,setOpen]=useState(false);const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(open&&!ref.current?.open)ref.current?.showModal();},[open]);
 return <><button type="button" className="alerith-secondary" onClick={()=>setOpen(true)}>{label}</button>{open&&<dialog ref={ref} className="alerith-panel alerith-quiz-dialog" onCancel={()=>setOpen(false)}><p className="mb-3">{message}</p><div className="flex gap-2"><button type="button" className="alerith-secondary" onClick={()=>setOpen(false)}>Cancel</button><form action={action}><button type="submit" className="alerith-primary">Delete</button></form></div></dialog>}</>;
}
