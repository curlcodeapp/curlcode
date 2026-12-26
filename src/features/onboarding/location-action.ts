'use server';
import { createClient } from '@/lib/supabase/server';

export interface ClimateResult { message: string; suggestions?: string[]; source?: string }
export async function resolveCityClimate(input: string): Promise<ClimateResult> {
 const fallback = {message:'No verified city climate result. Choose the conditions you actually experience.'};
 if (typeof input !== 'string' || input.length>100 || !input.includes(',') || !/^[\p{L}\p{M} .,'-]+$/u.test(input)) return {message:'Enter city and country, without a street address.'};
 const supabase = await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return fallback;
 // A commercial geocoding key is required; no commercial traffic is sent to the free endpoint.
 const key=process.env.OPEN_METEO_API_KEY;
 if(!key)return fallback;
 try {
  const geo=new URL('https://customer-geocoding-api.open-meteo.com/v1/search');
  geo.searchParams.set('name',input.trim());geo.searchParams.set('count','5');geo.searchParams.set('language','en');geo.searchParams.set('apikey',key);
  const response=await fetch(geo,{signal:AbortSignal.timeout(6000),next:{revalidate:86400*30}});
  if(!response.ok)return fallback;
  const data=await response.json() as {results?:Array<{name:string;country?:string;latitude:number;longitude:number;feature_code?:string}>};
  const matches=(data.results??[]).filter(p=>p.feature_code?.startsWith('P') && Number.isFinite(p.latitude)&&Number.isFinite(p.longitude));
  if(matches.length!==1)return {message:'Location is ambiguous or unavailable. Choose your local conditions manually.'};
  const city=matches[0];
  const url=new URL('https://power.larc.nasa.gov/api/temporal/climatology/point');
  for(const [k,v] of Object.entries({parameters:'T2M,RH2M',community:'SB',latitude:String(city.latitude),longitude:String(city.longitude),format:'JSON'}))url.searchParams.set(k,v);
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
  return {message:city.name+', '+(city.country??'')+' has '+(mean>=65?'generally humid':mean<=40?'generally dry':'moderately humid')+' air in this regional climate dataset. Your home, season and routine can differ.',suggestions,source:'NASA POWER / GeoNames'};
 } catch {return fallback;}
}
