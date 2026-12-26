import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { signedPhoto } from '@/lib/supabase/media';
import { ProfilePhoto } from '@/components/ProfilePhoto';
import { addGrovePost,removeGrovePost,addGroveComment,removeGroveComment,likeGrovePost,connectMember,respondIntroduction,readGroveNotifications } from './social-actions';
type Post={id:string;user_id:string;kind:'update'|'review';body:string;created_at:string};
type Comment={id:string;post_id:string;user_id:string;body:string};
type Like={post_id:string;user_id:string};
type Intro={id:string;score:number|null;my_consent:boolean;other_consent:boolean;username:string|null};
type Activity={id:string;kind:string;actor_name:string|null;read_at:string|null};
type Photo={id:string;username:string;path:string;created_at:string};
export async function GroveSocial({userId}:{userId:string}) {
 const supabase=await createClient();
 const [postsResult,photosResult,introsResult,activityResult,requestsResult]=await Promise.all([
 supabase.from('grove_posts').select('id,user_id,kind,body,created_at').order('created_at',{ascending:false}).limit(30),
 supabase.rpc('grove_shared_photos'),supabase.rpc('read_grove_introductions'),supabase.rpc('read_grove_activity'),
 supabase.from('grove_follows').select('follower_id').eq('followed_id',userId).eq('accepted',false)
 ]);
 const posts=(postsResult.data??[]) as Post[];
 const photos=(photosResult.data??[]) as Photo[];
 const introductions=(introsResult.data??[]) as Intro[];
 const activity=(activityResult.data??[]) as Activity[];
 const requests=(requestsResult.data??[]) as {follower_id:string}[];
 const ids=posts.map(p=>p.id);
 const [commentsResult,likesResult]=ids.length?await Promise.all([supabase.from('grove_comments').select('id,post_id,user_id,body').in('post_id',ids).order('created_at').limit(300),supabase.from('grove_likes').select('post_id,user_id').in('post_id',ids).limit(1000)]):[{data:[]},{data:[]}];
 const comments=(commentsResult.data??[]) as Comment[],likes=(likesResult.data??[]) as Like[];
 const members=[...new Set([...posts.map(p=>p.user_id),...comments.map(c=>c.user_id),...requests.map(r=>r.follower_id)])];
 const {data:labels}=members.length?await supabase.rpc('grove_member_labels',{p_members:members.slice(0,150)}):{data:[]};
 const names=new Map(((labels??[]) as {member_id:string;username:string}[]).map(m=>[m.member_id,m.username]));
 const photoUrls=await Promise.all(photos.map(p=>signedPhoto(p.path,60)));
 const entries=[...posts.map(post=>({type:'post' as const,date:post.created_at,post})),...photos.map((photo,i)=>({type:'photo' as const,date:photo.created_at,photo,url:photoUrls[i]}))].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30);
 const label=(id:string)=>names.get(id)??'Grove member';
 return <div className="grid gap-4">
 <section className="alerith-panel grid gap-3"><div className="flex justify-between gap-2"><h2 className="font-semibold">Activity · {activity.filter(a=>!a.read_at).length} new</h2><form action={readGroveNotifications}><button type="submit" className="alerith-secondary">Mark read</button></form></div>
 {activityResult.error?<p className="alerith-muted text-sm">Activity couldn’t load.</p>:<details><summary className="cursor-pointer">Your recent activity</summary><div className="grid gap-2 mt-2">{activity.length?activity.map(a=><p key={a.id} className="text-sm">{a.read_at?'':'• '}{a.actor_name?'@'+a.actor_name:'A Grove member'} {a.kind==='match'?'is a close hair match':a.kind==='follow'?'sent a follow or connection request':a.kind==='comment'?'commented on your post':'liked your post'}.</p>):<p className="alerith-muted text-sm">You’re all caught up.</p>}</div></details>}
 {requests.map(r=><div key={r.follower_id} className="grid gap-2 border-t border-[#594036] pt-3"><p>{label(r.follower_id)} requested to follow you.</p><div className="flex gap-2"><form action={connectMember.bind(null,r.follower_id,'accept')}><button className="alerith-primary" type="submit">Accept</button></form><form action={connectMember.bind(null,r.follower_id,'decline')}><button className="alerith-secondary" type="submit">Decline</button></form></div></div>)}
 {introductions.length>0&&<details open={introductions.some(i=>i.other_consent&&!i.my_consent)}><summary className="cursor-pointer">Private hair twin introductions</summary><div className="grid gap-3 mt-2">{introductions.map(i=><article key={i.id} className="grid gap-2 border-t border-[#594036] pt-3">{i.username?<Link className="alerith-inline" href={`/grove/${encodeURIComponent(i.username)}`}>Meet @{i.username}</Link>:<p>{i.score}% potential match · anonymous until you both agree</p>}{!i.username&&(i.my_consent?<p className="alerith-muted text-sm">Waiting for the other member to accept.</p>:<p className="alerith-muted text-sm">{i.other_consent?'They have accepted the introduction.':'Share your Grove identity only if you both accept.'}</p>)}<div className="flex gap-2">{!i.my_consent&&<form action={respondIntroduction.bind(null,i.id,true)}><button type="submit" className="alerith-primary">Accept introduction</button></form>}<form action={respondIntroduction.bind(null,i.id,false)}><button type="submit" className="alerith-secondary">{i.username?'Remove introduction':'Dismiss'}</button></form></div></article>)}</div></details>}
 </section>
 <section className="alerith-panel alerith-water grid gap-3"><h2 className="alerith-title">What’s <em>growing?</em></h2><form action={addGrovePost} className="grid gap-2"><label>Share with The Grove<select name="kind" className="alerith-input"><option value="update">Routine update</option><option value="review">Product review</option></select></label><textarea className="alerith-input" name="body" aria-label="Write your post" placeholder="How is your hair journey going?" rows={3} maxLength={1500} required/><button type="submit" className="alerith-primary">Share post</button></form><Link className="alerith-secondary" href="/routines">Share a routine photo</Link></section>
 <section className="grid gap-3"><h2 className="text-xl font-semibold">Your Grove feed</h2>{postsResult.error&&<p role="alert">Posts couldn’t load. Try again.</p>}{!entries.length&&!postsResult.error&&<p className="alerith-panel alerith-muted">The Grove is just beginning. Share the first little moment of your hair journey.</p>}
 {entries.map(entry=>entry.type==='photo'?entry.url&&<article key={entry.photo.id} className="alerith-panel grid gap-2"><Link className="font-semibold" href={`/grove/${encodeURIComponent(entry.photo.username)}`}>@{entry.photo.username}</Link><p className="alerith-label">Routine progress</p><ProfilePhoto src={entry.url} alt="Shared routine progress" cover/></article>:<article key={entry.post.id} className="alerith-panel grid gap-3"><div className="flex justify-between gap-2"><div>{names.has(entry.post.user_id)?<Link className="font-semibold" href={`/grove/${encodeURIComponent(label(entry.post.user_id))}`}>@{label(entry.post.user_id)}</Link>:<p className="font-semibold">{label(entry.post.user_id)}</p>}<p className="alerith-label">{entry.post.kind==='review'?'Product review':'Routine update'}</p></div>{entry.post.user_id===userId&&<form action={removeGrovePost.bind(null,entry.post.id)}><button className="alerith-secondary" type="submit">Delete</button></form>}</div>
 <p className="whitespace-pre-wrap break-words">{entry.post.body}</p><form action={likeGrovePost.bind(null,entry.post.id,!likes.some(l=>l.post_id===entry.post.id&&l.user_id===userId))}><button type="submit" className="alerith-secondary">{likes.some(l=>l.post_id===entry.post.id&&l.user_id===userId)?'♥ Liked':'♡ Like'} · {likes.filter(l=>l.post_id===entry.post.id).length}</button></form>
 <details><summary className="cursor-pointer">{comments.filter(c=>c.post_id===entry.post.id).length} comments</summary><div className="grid gap-2 mt-2">{comments.filter(c=>c.post_id===entry.post.id).map(c=><div key={c.id} className="border-t border-[#594036] pt-2"><p className="text-sm font-semibold">{label(c.user_id)}</p><p className="text-sm break-words">{c.body}</p>{c.user_id===userId&&<form action={removeGroveComment.bind(null,c.id)}><button type="submit" className="alerith-muted text-xs">Remove comment</button></form>}</div>)}
 <form action={addGroveComment.bind(null,entry.post.id)} className="grid gap-2"><input className="alerith-input" name="body" aria-label="Write a comment" placeholder="Leave a little encouragement" maxLength={600} required/><button type="submit" className="alerith-secondary">Comment</button></form></div></details></article>)}
 </section></div>;
}
