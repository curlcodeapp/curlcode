'use client';
import {useEffect,useState,useSyncExternalStore} from 'react';
export function MotionBootstrap(){useEffect(()=>{try{document.documentElement.classList.toggle('alerith-reduce-motion',localStorage.getItem('alerith-reduce-motion')==='yes');}catch{}},[]);return null;}
const readMotion=()=>document.documentElement.classList.contains('alerith-reduce-motion');
function subscribeMotion(callback:()=>void){window.addEventListener('alerith-motion',callback);return ()=>window.removeEventListener('alerith-motion',callback);}
export function MotionSettings(){
 const reduced=useSyncExternalStore(subscribeMotion,readMotion,()=>false);const [saved,setSaved]=useState(false);
 return <><label className="flex gap-2 items-center"><input type="checkbox" checked={reduced} onChange={event=>{const value=event.target.checked;document.documentElement.classList.toggle('alerith-reduce-motion',value);window.dispatchEvent(new Event('alerith-motion'));try{localStorage.setItem('alerith-reduce-motion',value?'yes':'no');setSaved(true);}catch{setSaved(false);}}}/>Reduce motion on this device</label><p className="alerith-muted text-sm">System reduced-motion settings are always respected.</p>{saved&&<p role="status" className="text-sm">Preference saved on this device.</p>}</>;
}
