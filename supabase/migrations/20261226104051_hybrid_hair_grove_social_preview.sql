create function public.effective_hair_patterns(p_profile public.hair_profiles) returns jsonb
language sql immutable security invoker set search_path='' as $$
 select case
 when coalesce(p_profile.assessment #> '{answers,treatments}', '[]'::jsonb) ?| array['relaxed','permed','smoothing']
 and p_profile.assessment #>> '{answers,treatedLength}' in ('most','some')
 then case when p_profile.assessment #>> '{answers,currentTexture}' ~ '^[1-4]$'
 then case when p_profile.assessment #>> '{answers,treatedLength}'='some'
 then jsonb_build_array(p_profile.assessment #>> '{answers,currentTexture}') || coalesce(nullif(p_profile.assessment #> '{answers,patterns}','[]'::jsonb),jsonb_build_array(p_profile.curl_pattern))
 else jsonb_build_array(p_profile.assessment #>> '{answers,currentTexture}') end
 else jsonb_build_array('unknown') end
 else coalesce(nullif(p_profile.assessment #> '{answers,patterns}','[]'::jsonb),jsonb_build_array(p_profile.curl_pattern)) end
$$;
revoke all on function public.effective_hair_patterns(public.hair_profiles) from public,anon;
grant execute on function public.effective_hair_patterns(public.hair_profiles) to authenticated;
CREATE OR REPLACE FUNCTION public.routine_assignment_fits(p_profile public.hair_profiles, p_style text, p_stage text, p_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  identifier text := p_id;
  owned public.user_products;
  current_patterns jsonb := public.effective_hair_patterns(p_profile);
  straight boolean := current_patterns ?| array['1','1A','1B','1C','unknown'];
  heat boolean := p_style in ('blow_dry','natural_press','flat_iron','curling_iron');
  preference_mode boolean := coalesce(p_profile.assessment #>> '{answers,avoidanceMode}' = 'preference', false);
  strict_avoidance boolean := (coalesce(p_profile.assessment #>> '{answers,avoidanceMode}'='allergy',false) and coalesce((p_profile.assessment #> '{answers,allergies}') ?| array['fragrance','silicones_waxes','preservatives','surfactants','dyes','proteins_botanicals'],false)) or (not preference_mode and coalesce((p_profile.assessment #> '{answers,allergies}')
    ?| array['preservatives','surfactants','dyes','proteins_botanicals'], false));
  fragrant boolean := p_profile.avoid_added_fragrance
    or coalesce((p_profile.assessment #> '{answers,allergies}') ? 'fragrance',false);
  no_wax boolean := coalesce((p_profile.assessment #> '{answers,allergies}') ? 'silicones_waxes',false);
begin
  if p_id is null or p_stage not in ('pre_poo','detangle','cleanse','clarify','condition',
    'deep_condition','protein_treatment','leave_in','heat_protect','moisturize','seal','define','refresh')
    or (p_stage = 'heat_protect' and not heat)
    or (heat and coalesce((p_profile.assessment #> '{answers,concerns}') ? 'heat_damage',false))
    or (p_style in ('braid_extensions','sew_in','wig','knotless_braids','crochet','clip_ins','bonded_extensions') and coalesce((p_profile.assessment #> '{answers,concerns}') ? 'traction_alopecia',false))
    or (p_stage = 'define' and straight)
    or (p_style = 'locs' and p_stage = 'leave_in')
  then return false; end if;
  if left(p_id, 6) = 'owned:' then
    select u.* into owned from public.user_products u
      where u.id::text = substr(p_id,7) and u.user_id = auth.uid() and u.use_for = p_stage;
    if not found then return false; end if;
    identifier := owned.catalog_product_id;
    if identifier is null then
      return not strict_avoidance and not fragrant and not no_wax and not coalesce((p_profile.assessment #> '{answers,allergies}') ?| array['preservatives','surfactants','dyes','proteins_botanicals'],false) and p_stage <> 'heat_protect';
    end if;
  end if;
  if strict_avoidance then return false; end if;

  return exists (
    select 1 from public.preview_catalog_products p where p.id = identifier
      and (case when p_stage = 'heat_protect' then p.subtype = 'heat_protectant' else p_stage = any(p.stages) end)
      and (p_stage <> 'leave_in' or p.subtype = 'leave_in_conditioner')
      and (p.preview_texture is distinct from 'coily' or (not straight and
        (current_patterns ?| array['4','4A','4B','4C'])))
      and (not straight or (p.preview_texture is null and p.name !~* '\m(curls?|curly|coil(s|y)?|ringlets?)\M' and p.subtype !~ '(^|_)curl(_|$)')
        or (p_stage = 'cleanse' and p.subtype = 'shampoo'
          and exists (select 1 from unnest(p.ingredients[1:7]) i where i ~* '\m(sulfolaurate|sulfoacetate|isethionate|taurate|glucoside|sulfate|sulfonate|glutamate|sarcosinate|betaine|sultaine|amphoacetate)\M')
          and not exists (select 1 from unnest(p.ingredients[1:7]) i where i ~* '\m(butter|waxes?|petrolatum|dimethicone)\M')))
      and (p_profile.thickness <> 'coarse' or p.name not ilike '%fine to normal hair%')
      and (p_profile.thickness <> 'fine' or (p.name not ilike '%normal to thick hair%' and (p_stage <> 'define' or p.subtype <> 'curl_cream')))
      and (not preference_mode or public.catalog_preference_fits(p.ingredient_flags, p_profile.assessment #> '{answers,allergies}'))
      and (not fragrant or not (p.ingredient_flags ? 'fragrance'))
      and (not no_wax or not (p.ingredient_flags ?| array['silicones','waxes']))
  );
end;
$function$;
alter table public.grove_members add column is_private boolean not null default false;
alter table public.grove_members add column username_changed_at timestamptz;
create table public.grove_follows (
 follower_id uuid not null references public.grove_members(user_id) on delete cascade,
 followed_id uuid not null references public.grove_members(user_id) on delete cascade,
 accepted boolean not null default false, created_at timestamptz not null default now(),
 primary key(follower_id,followed_id), check(follower_id<>followed_id)
);
create index grove_follows_incoming_idx on public.grove_follows(followed_id,accepted);
create table public.grove_twins (
 user_id uuid not null references public.grove_members(user_id) on delete cascade,
 member_id uuid not null references public.grove_members(user_id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,member_id),check(user_id<>member_id)
);
create table public.grove_posts (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.grove_members(user_id) on delete cascade,
 kind text not null check(kind in ('update','review')), body text not null check(char_length(btrim(body)) between 1 and 1500),
 created_at timestamptz not null default now()
);
create index grove_posts_created_idx on public.grove_posts(created_at desc);
create table public.grove_comments (
 id uuid primary key default gen_random_uuid(), post_id uuid not null references public.grove_posts(id) on delete cascade,
 user_id uuid not null references public.grove_members(user_id) on delete cascade,
 body text not null check(char_length(btrim(body)) between 1 and 600), created_at timestamptz not null default now()
);
create index grove_comments_post_idx on public.grove_comments(post_id,created_at);
create table public.grove_likes (
 post_id uuid not null references public.grove_posts(id) on delete cascade,
 user_id uuid not null references public.grove_members(user_id) on delete cascade,
 created_at timestamptz not null default now(),primary key(post_id,user_id)
);
create table public.grove_activity (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.grove_members(user_id) on delete cascade,
 actor_id uuid not null references public.grove_members(user_id) on delete cascade,
 kind text not null check(kind in ('match','follow','comment','like')), event_key text not null,
 created_at timestamptz not null default now(), read_at timestamptz,
 unique(user_id,event_key),check(user_id<>actor_id)
);
create index grove_activity_unread_idx on public.grove_activity(user_id,read_at);
create table public.account_deletion_requests (
 user_id uuid primary key references auth.users(id) on delete cascade,
 requested_at timestamptz not null default now()
);
create table public.product_scan_usage (
 user_id uuid not null references auth.users(id) on delete cascade, day date not null, scans integer not null check(scans between 1 and 10), primary key(user_id,day)
);
alter table public.grove_follows enable row level security;
alter table public.grove_twins enable row level security;
alter table public.grove_posts enable row level security;
alter table public.grove_comments enable row level security;
alter table public.grove_likes enable row level security;
alter table public.grove_activity enable row level security;
alter table public.account_deletion_requests enable row level security;
alter table public.product_scan_usage enable row level security;
revoke all on public.grove_follows,public.grove_twins,public.grove_posts,public.grove_comments,public.grove_likes,public.grove_activity,public.account_deletion_requests,public.product_scan_usage from public,anon,authenticated;
grant select on public.grove_follows,public.grove_twins,public.grove_posts,public.grove_comments,public.grove_likes,public.grove_activity,public.account_deletion_requests to authenticated;
grant insert,delete on public.grove_posts,public.grove_comments,public.grove_likes to authenticated;
grant insert on public.account_deletion_requests to authenticated;
create policy grove_follow_participants on public.grove_follows for select to authenticated using ((select auth.uid()) in (follower_id,followed_id));
create policy grove_twins_owner on public.grove_twins for select to authenticated using (user_id=(select auth.uid()));
create policy grove_activity_owner on public.grove_activity for select to authenticated using (user_id=(select auth.uid()));
create policy deletion_request_read on public.account_deletion_requests for select to authenticated using (user_id=(select auth.uid()));
create policy deletion_request_insert on public.account_deletion_requests for insert to authenticated with check (user_id=(select auth.uid()));
create or replace function public.can_view_grove_member(p_owner uuid) returns boolean language sql stable security definer set search_path='' as $$
 select (select auth.uid()) is not null and exists(select 1 from public.grove_members gm where gm.user_id=(select auth.uid()) and gm.is_visible)
 and exists(select 1 from public.grove_members gm where gm.user_id=p_owner and gm.is_visible and
 (gm.user_id=(select auth.uid()) or not gm.is_private or exists(select 1 from public.grove_follows f where f.follower_id=(select auth.uid()) and f.followed_id=gm.user_id and f.accepted)))
 and not exists(select 1 from public.grove_blocks b where (b.user_id=(select auth.uid()) and b.member_id=p_owner) or (b.member_id=(select auth.uid()) and b.user_id=p_owner))
$$;
revoke all on function public.can_view_grove_member(uuid) from public,anon;
grant execute on function public.can_view_grove_member(uuid) to authenticated;
CREATE OR REPLACE FUNCTION public.discover_grove_matches()
 RETURNS TABLE(member_id uuid, display_name text, score integer, shared text[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 with me as (
 select hp.* from public.hair_profiles hp join public.grove_members gm using(user_id)
 where hp.user_id=(select auth.uid()) and gm.is_visible and coalesce(hp.assessment->>'complete','true')='true'
 )
 select gm.user_id,gm.username,grade.score,grade.shared
 from me self join public.grove_members gm on gm.user_id<>self.user_id and gm.is_visible
 join public.hair_profiles other on other.user_id=gm.user_id
 cross join lateral public.grove_match_v2(coalesce(self.assessment->'answers','{}'::jsonb),coalesce(other.assessment->'answers','{}'::jsonb)) grade
 where coalesce(other.assessment->>'complete','true')='true'
 and public.can_view_grove_member(gm.user_id)
 and not exists(select 1 from public.grove_blocks gb where (gb.user_id=self.user_id and gb.member_id=gm.user_id) or (gb.user_id=gm.user_id and gb.member_id=self.user_id))
 order by grade.score desc nulls last,gm.username,gm.user_id limit 100;
$function$;
create policy grove_posts_read on public.grove_posts for select to authenticated using(public.can_view_grove_member(user_id));
create policy grove_posts_add on public.grove_posts for insert to authenticated with check(user_id=(select auth.uid()) and public.can_view_grove_member(user_id));
create policy grove_posts_remove on public.grove_posts for delete to authenticated using(user_id=(select auth.uid()));
create policy grove_comments_read on public.grove_comments for select to authenticated using(public.can_view_grove_member(user_id) and exists(select 1 from public.grove_posts p where p.id=post_id));
create policy grove_comments_add on public.grove_comments for insert to authenticated with check(user_id=(select auth.uid()) and public.can_view_grove_member(user_id) and exists(select 1 from public.grove_posts p where p.id=post_id));
create policy grove_comments_remove on public.grove_comments for delete to authenticated using(user_id=(select auth.uid()));
create policy grove_likes_read on public.grove_likes for select to authenticated using(public.can_view_grove_member(user_id) and exists(select 1 from public.grove_posts p where p.id=post_id));
create policy grove_likes_add on public.grove_likes for insert to authenticated with check(user_id=(select auth.uid()) and public.can_view_grove_member(user_id) and exists(select 1 from public.grove_posts p where p.id=post_id));
create policy grove_likes_remove on public.grove_likes for delete to authenticated using(user_id=(select auth.uid()));
-- Restrict membership writes to checked functions. Preserve opt-in and generated usernames.
revoke all on public.grove_members from public,anon,authenticated;
grant select on public.grove_members to authenticated;
create or replace function public.set_grove_membership(p_visible boolean,p_username text default null) returns void language plpgsql security definer set search_path='' as $$
declare member uuid:=auth.uid();
begin
 if member is null then raise insufficient_privilege; end if;
 if not p_visible then update public.grove_members set is_visible=false where user_id=member; return; end if;
 update public.grove_members set is_visible=true where user_id=member and username is not null;
 if found then return; end if;
 if not coalesce(public.is_grove_username(p_username),false) then raise exception using errcode='22023',message='Choose a generated Grove username.'; end if;
 insert into public.grove_members as existing(user_id,display_name,username,is_visible) values(member,p_username,p_username,true)
 on conflict(user_id) do update set display_name=coalesce(existing.username,excluded.username),username=coalesce(existing.username,excluded.username),is_visible=true;
end $$;
create function public.change_grove_settings(p_private boolean,p_username text default null) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); member public.grove_members;
begin
 if me is null then raise insufficient_privilege; end if;
 select * into member from public.grove_members where user_id=me for update;
 if not found or not member.is_visible then raise insufficient_privilege; end if;
 if p_username is not null and p_username<>member.username then
 if not coalesce(public.is_grove_username(p_username),false) then raise exception using errcode='22023',message='Choose a generated username.'; end if;
 if member.username_changed_at is not null and member.username_changed_at>now()-interval '30 days' then raise exception using errcode='22023',message='You can change your username once every 30 days.'; end if;
 update public.grove_members set username=p_username,display_name=p_username,username_changed_at=now() where user_id=me;
 end if;
 update public.grove_members set is_private=p_private where user_id=me;
end $$;
create function public.grove_connection(p_member uuid,p_action text) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); target public.grove_members; matched int;
begin
 if me is null or me=p_member or not exists(select 1 from public.grove_members where user_id=me and is_visible) then raise insufficient_privilege; end if;
 select * into target from public.grove_members where user_id=p_member and is_visible;
 if not found or exists(select 1 from public.grove_blocks b where (b.user_id=me and b.member_id=p_member) or (b.member_id=me and b.user_id=p_member)) then raise insufficient_privilege; end if;
 if p_action='unfollow' then delete from public.grove_follows where follower_id=me and followed_id=p_member;
 elsif p_action='remove_twin' then delete from public.grove_twins where user_id=me and member_id=p_member;
 elsif p_action='accept' then update public.grove_follows set accepted=true where follower_id=p_member and followed_id=me;
 elsif p_action='decline' then delete from public.grove_follows where follower_id=p_member and followed_id=me;
 elsif p_action='follow' then
 if not public.can_view_grove_member(p_member) then
 select m.score into matched from public.hair_profiles a cross join public.hair_profiles b cross join lateral public.grove_match_v2(a.assessment->'answers',b.assessment->'answers') m where a.user_id=me and b.user_id=p_member;
 if coalesce(matched,0)<85 then raise insufficient_privilege; end if;
 end if;
 insert into public.grove_follows(follower_id,followed_id,accepted) values(me,p_member,not target.is_private) on conflict do nothing;
 if found then insert into public.grove_activity(user_id,actor_id,kind,event_key) values(p_member,me,'follow','follow:'||me) on conflict do nothing; end if;
 elsif p_action='twin' then
 if not public.can_view_grove_member(p_member) then raise insufficient_privilege; end if;
 select m.score into matched from public.hair_profiles a cross join public.hair_profiles b cross join lateral public.grove_match_v2(a.assessment->'answers',b.assessment->'answers') m where a.user_id=me and b.user_id=p_member;
 if coalesce(matched,0)<85 then raise exception using errcode='22023',message='Hair twins need a match of at least 85%.'; end if;
 insert into public.grove_twins(user_id,member_id) values(me,p_member) on conflict do nothing;
 else raise invalid_parameter_value; end if;
end $$;
create function public.grove_public_summary(p_member uuid) returns table(followers bigint,following bigint,twins bigint,following_state text,is_twin boolean)
language sql stable security definer set search_path='' as $$
 select (select count(*) from public.grove_follows f join public.grove_members m on m.user_id=f.follower_id and m.is_visible where f.followed_id=p_member and f.accepted),
 (select count(*) from public.grove_follows f join public.grove_members m on m.user_id=f.followed_id and m.is_visible where f.follower_id=p_member and f.accepted),
 (select count(*) from public.grove_twins t where t.user_id=p_member and exists(select 1 from public.grove_members m where m.user_id=t.member_id and m.is_visible)),
 coalesce((select case when accepted then 'following' else 'pending' end from public.grove_follows where follower_id=(select auth.uid()) and followed_id=p_member),'none'),
 exists(select 1 from public.grove_twins where user_id=(select auth.uid()) and member_id=p_member)
 where public.can_view_grove_member(p_member)
$$;
create function public.grove_member_labels(p_members uuid[]) returns table(member_id uuid,username text)
language sql stable security definer set search_path='' as $$
 select g.user_id,g.username from public.grove_members g where g.user_id=any(p_members) and public.can_view_grove_member(g.user_id) limit 150
$$;
create function public.grove_shared_photos() returns table(id uuid,member_id uuid,username text,path text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select p.id,p.user_id,g.username,p.path,p.created_at from public.routine_progress_photos p join public.grove_members g on g.user_id=p.user_id where p.is_shared and public.can_view_grove_member(p.user_id) order by p.created_at desc limit 30
$$;
create function public.refresh_grove_activity() returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null or not exists(select 1 from public.grove_members where user_id=me and is_visible) then return; end if;
 insert into public.grove_activity(user_id,actor_id,kind,event_key)
 select me,d.member_id,'match','match:'||d.member_id from public.discover_grove_matches() d where d.score>=85 on conflict do nothing;
 -- Notify the other visible member as well, but never disclose a private member without permission.
 insert into public.grove_activity(user_id,actor_id,kind,event_key)
 select d.member_id,me,'match','match:'||me from public.discover_grove_matches() d where d.score>=85
 and exists(select 1 from public.grove_members m where m.user_id=me and not m.is_private) on conflict do nothing;
end $$;
create function public.read_grove_activity() returns table(id uuid,kind text,actor_name text,created_at timestamptz,read_at timestamptz)
language sql stable security definer set search_path='' as $$
 select a.id,a.kind,case when public.can_view_grove_member(a.actor_id) then m.username else null end,a.created_at,a.read_at
 from public.grove_activity a join public.grove_members m on m.user_id=a.actor_id and m.is_visible
 where a.user_id=(select auth.uid()) and public.can_view_grove_member(a.user_id)
 and not exists(select 1 from public.grove_blocks b where (b.user_id=a.user_id and b.member_id=a.actor_id) or (b.member_id=a.user_id and b.user_id=a.actor_id))
 order by a.created_at desc limit 50
$$;
create function public.mark_grove_activity_read() returns void language sql security definer set search_path='' as $$
 update public.grove_activity set read_at=now() where user_id=(select auth.uid()) and read_at is null
$$;
create function public.grove_activity_trigger() returns trigger language plpgsql security definer set search_path='' as $$
declare owner uuid;
begin
 select p.user_id into owner from public.grove_posts p where p.id=new.post_id;
 if owner is not null and owner<>new.user_id then
 insert into public.grove_activity(user_id,actor_id,kind,event_key)
 values(owner,new.user_id,case when tg_table_name='grove_comments' then 'comment' else 'like' end,
 tg_table_name||':'||new.post_id||':'||new.user_id) on conflict do nothing;
 end if; return new;
end $$;
create trigger grove_comment_activity after insert on public.grove_comments for each row execute function public.grove_activity_trigger();
create trigger grove_like_activity after insert on public.grove_likes for each row execute function public.grove_activity_trigger();
create function public.claim_product_scan() returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); n int;
begin
 if me is null then return false; end if;
 insert into public.product_scan_usage(user_id,day,scans) values(me,current_date,1)
 on conflict(user_id,day) do update set scans=public.product_scan_usage.scans+1 where public.product_scan_usage.scans<10 returning scans into n;
 return n is not null;
end $$;
revoke all on function public.set_grove_membership(boolean,text),public.change_grove_settings(boolean,text),public.grove_connection(uuid,text),public.grove_public_summary(uuid),public.grove_member_labels(uuid[]),public.grove_shared_photos(),public.refresh_grove_activity(),public.read_grove_activity(),public.mark_grove_activity_read(),public.grove_activity_trigger(),public.claim_product_scan() from public,anon,authenticated;
grant execute on function public.set_grove_membership(boolean,text),public.change_grove_settings(boolean,text),public.grove_connection(uuid,text),public.grove_public_summary(uuid),public.grove_member_labels(uuid[]),public.grove_shared_photos(),public.refresh_grove_activity(),public.read_grove_activity(),public.mark_grove_activity_read(),public.claim_product_scan() to authenticated;
