'use server';
import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
function finish(notice='saved'){revalidatePath('/grove','layout');revalidatePath('/today');redirect('/grove?notice='+notice);}
function fail(){redirect('/grove?error=action');}
export async function connectMember(member:string,action:string) {
 if(!uuid(member)||!['follow','unfollow','twin','remove_twin','accept','decline'].includes(action))return fail();
 const supabase=await createClient();const {error}=await supabase.rpc('grove_connection',{p_member:member,p_action:action});if(error)return fail();finish();
}
export async function respondIntroduction(id:string,accept:boolean) {
 if(!uuid(id)||typeof accept!=='boolean')return fail();
 const supabase=await createClient();const {error}=await supabase.rpc('respond_grove_introduction',{p_id:id,p_accept:accept});if(error)return fail();finish();
}
export async function addGrovePost(form:FormData) {
 const kind=form.get('kind'),body=form.get('body');
 if(typeof body!=='string'||!body.trim()||body.trim().length>1500||(kind!=='update'&&kind!=='review'))return fail();
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return fail();
 const {error}=await supabase.from('grove_posts').insert({user_id:user.id,kind,body:body.trim()});if(error)return fail();finish('posted');
}
export async function removeGrovePost(id:string) {
 if(!uuid(id))return fail();const supabase=await createClient();const {error}=await supabase.from('grove_posts').delete().eq('id',id);if(error)return fail();finish('removed');
}
export async function addGroveComment(id:string,form:FormData) {
 const body=form.get('body');if(!uuid(id)||typeof body!=='string'||!body.trim()||body.trim().length>600)return fail();
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return fail();
 const {error}=await supabase.from('grove_comments').insert({post_id:id,user_id:user.id,body:body.trim()});if(error)return fail();finish();
}
export async function removeGroveComment(id:string) {
 if(!uuid(id))return fail();const supabase=await createClient();const {error}=await supabase.from('grove_comments').delete().eq('id',id);if(error)return fail();finish('removed');
}
export async function likeGrovePost(id:string,like:boolean) {
 if(!uuid(id)||typeof like!=='boolean')return fail();const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return fail();
 const result=like?await supabase.from('grove_likes').insert({post_id:id,user_id:user.id}):await supabase.from('grove_likes').delete().eq('post_id',id).eq('user_id',user.id);
 if(result.error&&result.error.code!=='23505')return fail();finish();
}
export async function readGroveNotifications() {
 const supabase=await createClient();const {error}=await supabase.rpc('mark_grove_activity_read');if(error)return fail();finish();
}
export async function saveGroveSettings(form:FormData) {
 const username=form.get('username');if(typeof username!=='string'||username.length>32)redirect('/settings?error=username#grove');
 const supabase=await createClient();const {error}=await supabase.rpc('change_grove_settings',{p_private:form.get('private')==='on',p_username:username||null});
 if(error)redirect('/settings?error=username#grove');
 revalidatePath('/grove');revalidatePath('/settings');redirect('/settings?saved=1#grove');
}
export async function requestAccountDeletion(form:FormData) {
 if(form.get('confirmation')!=='DELETE')redirect('/settings?error=deletion');
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect('/login');
 const {error}=await supabase.from('account_deletion_requests').insert({user_id:user.id});
 if(error&&error.code!=='23505')redirect('/settings?error=deletion');
 revalidatePath('/settings');redirect('/settings?saved=deletion');
}

export async function likeGrovePostInline(id:string,like:boolean):Promise<{ok:boolean}> {
 if(!uuid(id)||typeof like!=='boolean')return {ok:false};
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return {ok:false};
 const result=like?await supabase.from('grove_likes').insert({post_id:id,user_id:user.id}):await supabase.from('grove_likes').delete().eq('post_id',id).eq('user_id',user.id);
 return {ok:!result.error||result.error.code==='23505'};
}
