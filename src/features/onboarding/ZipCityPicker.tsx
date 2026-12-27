'use client';
import {useState} from 'react';
import {resolveZipPlaces} from './location-action';
export function ZipCityPicker({value,onChange}:{value:string;onChange:(value:string)=>void}){
 const [zip,setZip]=useState(value.match(/\(ZIP (\d{5})\)$/)?.[1]??'');
 const [manual,setManual]=useState(Boolean(value&&!zip));const [places,setPlaces]=useState<string[]>([]);const [pending,setPending]=useState(false);const [error,setError]=useState('');
 async function find(){if(pending)return;setPending(true);setError('');try{const result=await resolveZipPlaces(zip);setPlaces(result.places);setError(result.error??'');if(result.places.length===1)onChange(result.places[0]);}catch{setError('ZIP lookup unavailable. Enter your city manually.');}finally{setPending(false);}}
 return <div className="grid gap-3">
 {!manual?<><label>US ZIP code<input className="alerith-input" inputMode="numeric" autoComplete="postal-code" maxLength={5} value={zip} onChange={event=>{setZip(event.target.value.replace(/\D/g,''));setPlaces([]);onChange('');}}/></label><button className="alerith-secondary" type="button" disabled={pending||!/^\d{5}$/.test(zip)} onClick={()=>void find()}>{pending?'Finding your city…':'Find my city'}</button>
 {(places.length>0||value)&&<label>City<select className="alerith-input" value={value} onChange={event=>onChange(event.target.value)}><option value="">Select your city</option>{[...new Set([...(value?[value]:[]),...places])].map(p=><option key={p}>{p}</option>)}</select></label>}
 {error&&<p role="status" className="alerith-muted text-sm">{error}</p>}<p className="alerith-muted text-xs">ZIP lookup uses GeoNames via Zippopotam.us (ODbL). No street address needed.</p>
 <button type="button" className="alerith-secondary" onClick={()=>{setManual(true);onChange('');}}>Outside the US / enter city manually</button></>:<><label>City and country<input className="alerith-input" value={value} maxLength={100} onChange={event=>onChange(event.target.value)}/></label><button type="button" className="alerith-secondary" onClick={()=>{setManual(false);onChange('');}}>Use a US ZIP code</button></>}
 </div>;
}
