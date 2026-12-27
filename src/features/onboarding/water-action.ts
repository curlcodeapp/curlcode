'use server';
import {createClient} from '@/lib/supabase/server';
import {lookupHardness} from './water-hardness';
export async function resolveWaterHardness(city:string){
 if(typeof city!=='string'||city.length>100)return null;
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return null;
 return lookupHardness(city);
}