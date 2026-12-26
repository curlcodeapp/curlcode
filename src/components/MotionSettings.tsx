'use client';
import {useEffect,useState} from 'react';
export function MotionBootstrap(){useEffect(()=>{try{document.documentElement.classList.toggle('alerith-reduce-motion',localStorage.getItem('alerith-reduce-motion')==='yes');}catch{}},[]);return null;}
export function MotionSettings(){
 const [reduced,setReduced]=useState(false);const [saved,setSaved]=useState(false);
 useEffect(()=>{setReduced(document.documentElement.classList.contains('alerith-reduce-motion'));},[]);
 return <><label className="flex gap-2 items-center"><input type="checkbox" checked={reduced} onChange={event=>{const value=event.target.checked;setReduced(value);document.documentElement.classList.toggle('alerith-reduce-motion',value);try{localStorage.setItem('alerith-reduce-motion',value?'yes':'no');setSaved(true);}catch{setSaved(false);}}}/>Reduce motion on this device</label><p className="alerith-muted text-sm">System reduced-motion settings are always respected.</p>{saved&&<p role="status" className="text-sm">Preference saved on this device.</p>}</>;
}
