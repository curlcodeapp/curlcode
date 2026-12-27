'use server';
import { createClient } from '@/lib/supabase/server';

export interface ClimateResult { message: string; suggestions?: string[]; source?: string }
interface ZipPlace { label:string;latitude:number;longitude:number }
async function zipPlaces(zip:string):Promise<ZipPlace[]> {
 if(!/^\d{5}$/.test(zip))return [];
 const response=await fetch('https://api.zippopotam.us/us/'+zip,{signal:AbortSignal.timeout(6000),next:{revalidate:86400*30}});
 if(!response.ok)return [];
 const data=await response.json() as {places?:Array<{'place name':string;'state abbreviation':string;latitude:string;longitude:string}>};
 return (data.places??[]).slice(0,20).map(p=>({label:p['place name']+', '+p['state abbreviation']+', US (ZIP '+zip+')',latitude:Number(p.latitude),longitude:Number(p.longitude)})).filter(p=>p.label.length<=100&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude));
}
export async function resolveZipPlaces(zip:string):Promise<{places:string[];error?:string}> {
 if(typeof zip!=='string'||!/^\d{5}$/.test(zip))return {places:[],error:'Enter a five-digit US ZIP code.'};
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return {places:[],error:'Sign in again.'};
 try{const places=await zipPlaces(zip);return {places:[...new Set(places.map(p=>p.label))],...(!places.length?{error:'No city found. Check the ZIP or enter your city manually.'}:{})};}catch{return {places:[],error:'ZIP lookup unavailable. Enter your city manually.'};}
}
export async function resolveCityClimate(input: string): Promise<ClimateResult> {
 const fallback = {message:'No verified city climate result. Choose the conditions you actually experience.'};
 if (typeof input !== 'string' || input.length>100 || !input.includes(',')) return {message:'Enter city and country, without a street address.'};
 const zip=input.match(/\(ZIP (\d{5})\)$/)?.[1];
 if(!zip&&!/^[\p{L}\p{M} .,'-]+$/u.test(input))return fallback;
 const supabase = await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return fallback;
 try {
 let city:{name:string;country?:string;latitude:number;longitude:number};
 if(zip){
 const place=(await zipPlaces(zip)).find(p=>p.label===input);
 if(!place)return fallback;
 city={name:place.label.replace(/ \(ZIP \d{5}\)$/,''),latitude:place.latitude,longitude:place.longitude};
 }else{
 const key=process.env.OPEN_METEO_API_KEY;if(!key)return fallback;
 const geo=new URL('https://customer-geocoding-api.open-meteo.com/v1/search');
 geo.searchParams.set('name',input.trim());geo.searchParams.set('count','5');geo.searchParams.set('language','en');geo.searchParams.set('apikey',key);
 const response=await fetch(geo,{signal:AbortSignal.timeout(6000),next:{revalidate:86400*30}});
 if(!response.ok)return fallback;
 const data=await response.json() as {results?:Array<{name:string;country?:string;latitude:number;longitude:number;feature_code?:string}>};
 const matches=(data.results??[]).filter(p=>p.feature_code?.startsWith('P')&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude));
 if(matches.length!==1)return {message:'Location is ambiguous or unavailable. Choose your local conditions manually.'};
 city=matches[0];
 }
  const url=new URL('https://power.larc.nasa.gov/api/temporal/climatology/point');
  for(const [k,v] of Object.entries({parameters:'T2M,RH2M,WS10M',community:'SB',latitude:String(city.latitude),longitude:String(city.longitude),format:'JSON'}))url.searchParams.set(k,v);
  const weather=await fetch(url,{signal:AbortSignal.timeout(8000),next:{revalidate:86400*90}});
  if(!weather.ok)return fallback;
  const result=await weather.json() as {properties?:{parameter?:Record<string,Record<string,number>>}};
  const params=result.properties?.parameter;
  const months=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  const humidity=months.map(m=>params?.RH2M?.[m]).filter((n):n is number=>typeof n==='number' && n>=0 && n<=100);
  const temps=months.map(m=>params?.T2M?.[m]).filter((n):n is number=>typeof n==='number' && n>-90 && n<65);
  if(humidity.length!==12||temps.length!==12)return fallback;
  const mean=humidity.reduce((a,b)=>a+b,0)/12;
  const suggestions:string[]=[];
  if(mean>=65)suggestions.push('humid');
  if(mean<=40)suggestions.push('dry');
  if(Math.min(...temps)<10)suggestions.push('cold');
  if(Math.max(...temps)-Math.min(...temps)>15||Math.max(...humidity)-Math.min(...humidity)>25)suggestions.push('variable');
  const winds=months.map(m=>params?.WS10M?.[m]).filter((n):n is number=>typeof n==='number'&&n>=0&&n<100);
  const averageWind=winds.length===12?winds.reduce((a,b)=>a+b,0)/12:null;
  const wind=averageWind===null?'':averageWind<3?', with mild winds':averageWind<6?', with moderate winds':', with stronger winds';
  const cold=Math.min(...temps)<10?' and gets cold in the cooler months':'';
  return {message:'It’s generally '+(mean>=65?'humid':mean<=40?'dry':'moderately humid')+' where you live'+cold+wind+'. UV and pollution estimates are not available here yet.',suggestions,source:'NASA POWER / GeoNames'};
 } catch {return fallback;}
}
