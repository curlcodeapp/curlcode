'use client';
import {useEffect} from 'react';
import {usePathname,useSearchParams} from 'next/navigation';
export function RestorePagePosition(){
 const pathname=usePathname();const query=useSearchParams().toString();
 useEffect(()=>{
  const key='alerith-scroll:'+pathname;
  const store=()=>{try{sessionStorage.setItem(key,JSON.stringify({y:window.scrollY,at:Date.now()}));}catch{}};
  const link=(event:MouseEvent)=>{const a=(event.target as Element)?.closest?.('a');if(a&&pathname==='/profile'&&a.getAttribute('href')?.startsWith('/onboarding?edit='))store();};
  const submit=()=>store();
  let frame=0;try{const raw=sessionStorage.getItem(key);if(raw){const pos=JSON.parse(raw);sessionStorage.removeItem(key);if(Date.now()-pos.at<1800000){frame=requestAnimationFrame(()=>window.scrollTo({top:pos.y,behavior:'instant'}));}}}catch{}
  document.addEventListener('submit',submit,true);document.addEventListener('click',link,true);
  return()=>{cancelAnimationFrame(frame);document.removeEventListener('submit',submit,true);document.removeEventListener('click',link,true);};
 },[pathname,query]);
 return null;
}
