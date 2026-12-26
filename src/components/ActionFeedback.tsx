'use client';
import {useEffect,useState} from 'react';
import {useFormStatus} from 'react-dom';
export function ActionToast({message,param}:{message:string;param:string}){
 const [visible,setVisible]=useState(true);
 useEffect(()=>{const timer=setTimeout(()=>{setVisible(false);const url=new URL(window.location.href);url.searchParams.delete(param);window.history.replaceState(window.history.state,'',url);},3000);return()=>clearTimeout(timer);},[message,param]);
 return visible?<div role="status" className="alerith-toast"><span aria-hidden="true">✓</span> {message}</div>:null;
}
export function PendingSubmit({label,pendingLabel}:{label:string;pendingLabel:string}){
 const {pending}=useFormStatus();return <button type="submit" disabled={pending} className="alerith-secondary">{pending?pendingLabel:label}</button>;
}
