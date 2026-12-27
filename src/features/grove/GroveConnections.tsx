'use client';
import Link from 'next/link';
import {useRef,useState} from 'react';
type Group={label:string;count:number;users?:string[]};
export function GroveConnections({groups}:{groups:Group[]}){
 const dialog=useRef<HTMLDialogElement>(null);const [chosen,setChosen]=useState<Group|null>(null);
 return <><div className="grid grid-cols-3 text-center gap-2">{groups.map(g=>g.users?<button type="button" className="grid gap-1" key={g.label} onClick={()=>{setChosen(g);dialog.current?.showModal();}}><span className="text-xl font-semibold">{g.count}</span><span className="alerith-muted text-xs">{g.label}</span></button>:<div key={g.label}><p className="text-xl font-semibold">{g.count}</p><p className="alerith-muted text-xs">{g.label}</p></div>)}</div><dialog ref={dialog} className="alerith-panel alerith-water alerith-quiz-dialog" aria-label={chosen?.label??'Connections'}><div className="grid gap-3"><h2 className="text-xl font-semibold">{chosen?.label}</h2>{chosen?.users?.length?chosen.users.map(name=><Link className="alerith-inline" key={name} href={'/grove/'+encodeURIComponent(name)} onClick={()=>dialog.current?.close()}>@{name}</Link>):<p className="alerith-muted">Nothing to show yet.</p>}<button type="button" className="alerith-secondary" onClick={()=>dialog.current?.close()}>Close</button></div></dialog></>;
}