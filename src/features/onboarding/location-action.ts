'use server';

export interface ClimateResult { message: string; suggestions?: string[]; source?: string }

export async function resolveZipPlaces(_zip: string): Promise<{places:string[];error?:string}> {
  return {places:[],error:'Enter your city manually.'};
}

export async function resolveCityClimate(_input: string): Promise<ClimateResult> {
  return {message:'No verified stored city climate result. Choose the conditions you actually experience.'};
}
