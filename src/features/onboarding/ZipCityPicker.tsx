'use client';

export function ZipCityPicker({value,onChange}:{value:string;onChange:(value:string)=>void}) {
  return <label>City and country<input className="alerith-input" value={value} maxLength={100} onChange={event=>onChange(event.target.value)} /></label>;
}
