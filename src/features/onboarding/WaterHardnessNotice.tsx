'use client';
import {useEffect,useState} from 'react';
import {resolveWaterHardness} from './water-action';
type Result=Awaited<ReturnType<typeof resolveWaterHardness>>;
export function WaterHardnessNotice({city,onChoose}:{city:string;onChoose:(v:string)=>void}){
 const [result,setResult]=useState<Result>(null);const [done,setDone]=useState(false);
 useEffect(()=>{let active=true;resolveWaterHardness(city).then(r=>{if(active){setResult(r);setDone(true);}}).catch(()=>{if(active)setDone(true);});return()=>{active=false;};},[city]);
 if(!done)return <p role="status" className="alerith-muted text-sm">Checking the water in your area…</p>;
 if(!result)return <p className="alerith-muted text-sm">We don’t have a reliable reading for your city yet. If you know your water hardness, select it below.</p>;
 return <div className="alerith-panel grid gap-2"><p className="alerith-label">{result.verified?'Your local water':'Regional estimate only'}</p><h2 className="alerith-title">{result.label} water</h2><p>{result.mg} mg/L as calcium carbonate</p><p className="alerith-muted text-sm">{result.verified?'Based on your city’s utility data. Your supply and home treatment may vary.':'This is not a verified reading for your tap. Confirm your actual water hardness if you know it.'}</p>{result.verified&&<button type="button" className="alerith-secondary" onClick={()=>onChoose(result.choice)}>Use this local reading</button>}<details className="alerith-muted text-xs"><summary className="cursor-pointer">Data details</summary><p>{result.source} · {result.date}</p><a className="alerith-inline" href="https://www.tapwaterdata.com/water-hardness" target="_blank" rel="noreferrer">TapWaterData · CC BY 4.0 (July 2026 snapshot)</a></details></div>;
}