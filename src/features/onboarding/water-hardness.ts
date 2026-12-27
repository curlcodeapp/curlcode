import data from './water-hardness-data.json';
type Row=[number,'T1'|'T2'|'T3',string,string,boolean];
const rows=data.rows as unknown as Record<string,Row|null>;
const normal=(s:string)=>s.normalize('NFKD').replace(/\p{M}/gu,'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
export function lookupHardness(city:string){
 const match=city.match(/^(.+),\s*([A-Z]{2}),\s*US(?: \(ZIP \d{5}\))?$/i);
 if(!match)return null;
 const row=rows[match[2].toUpperCase()+':'+normal(match[1])];
 if(!row)return null;
 const [mg,tier,date,source,disputed]=row;
 const label=mg<=60?'Soft':mg<=120?'Moderately hard':mg<=180?'Hard':'Very hard';
 return {mg,tier,date,source,disputed,label,choice:mg<=60?'soft':mg<=120?'moderate':'hard',verified:tier!=='T3'&&!disputed};
}