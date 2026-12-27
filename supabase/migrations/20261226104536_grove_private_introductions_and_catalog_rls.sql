-- Private introductions expose no usernames before mutual consent.
create table public.grove_introductions (
 id uuid primary key default gen_random_uuid(),
 member_a uuid not null references public.grove_members(user_id) on delete cascade,
 member_b uuid not null references public.grove_members(user_id) on delete cascade,
 score integer not null check(score between 85 and 100),
 a_consent boolean not null default false,b_consent boolean not null default false,
 dismissed boolean not null default false, created_at timestamptz not null default now(),
 unique(member_a,member_b),check(member_a<member_b)
);
alter table public.grove_introductions enable row level security;
revoke all on public.grove_introductions from public,anon,authenticated;
-- Reserve old usernames for the life of an account to avoid impersonation.
create table public.grove_reserved_names (
 username_key text primary key,owner_id uuid not null references public.grove_members(user_id) on delete cascade
);
alter table public.grove_reserved_names enable row level security;
revoke all on public.grove_reserved_names from public,anon,authenticated;
insert into public.grove_reserved_names(username_key,owner_id) select lower(username),user_id from public.grove_members where username is not null;
create function public.reserve_grove_username() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.username is null then return new; end if;
 insert into public.grove_reserved_names(username_key,owner_id) values(lower(new.username),new.user_id) on conflict do nothing;
 if not exists(select 1 from public.grove_reserved_names n where n.username_key=lower(new.username) and n.owner_id=new.user_id) then raise unique_violation; end if;
 return new;
end $$;
create trigger reserve_grove_username after insert or update of username on public.grove_members for each row execute function public.reserve_grove_username();
revoke all on function public.reserve_grove_username() from public,anon,authenticated;
create or replace function public.can_view_grove_member(p_owner uuid) returns boolean language sql stable security definer set search_path='' as $$
 select (select auth.uid()) is not null and exists(select 1 from public.grove_members gm where gm.user_id=(select auth.uid()) and gm.is_visible)
 and exists(select 1 from public.grove_members gm where gm.user_id=p_owner and gm.is_visible and
 (gm.user_id=(select auth.uid()) or not gm.is_private or exists(select 1 from public.grove_follows f where f.follower_id=(select auth.uid()) and f.followed_id=gm.user_id and f.accepted)
 or exists(select 1 from public.grove_introductions i where i.member_a=least((select auth.uid()),p_owner) and i.member_b=greatest((select auth.uid()),p_owner) and i.a_consent and i.b_consent and not i.dismissed)))
 and not exists(select 1 from public.grove_blocks b where (b.user_id=(select auth.uid()) and b.member_id=p_owner) or (b.member_id=(select auth.uid()) and b.user_id=p_owner))
$$;
create function public.refresh_grove_introductions() returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then return; end if;
 insert into public.grove_introductions(member_a,member_b,score)
 select least(me,other.user_id),greatest(me,other.user_id),m.score
 from public.grove_members self join public.hair_profiles a on a.user_id=self.user_id
 join public.grove_members other on other.user_id<>me and other.is_visible
 join public.hair_profiles b on b.user_id=other.user_id
 cross join lateral public.grove_match_v2(a.assessment->'answers',b.assessment->'answers') m
 where self.user_id=me and self.is_visible and (self.is_private or other.is_private)
 and a.assessment->>'complete'='true' and b.assessment->>'complete'='true'
 and m.score>=85 and not exists(select 1 from public.grove_blocks gb where (gb.user_id=me and gb.member_id=other.user_id) or (gb.user_id=other.user_id and gb.member_id=me))
 on conflict(member_a,member_b) do update set score=excluded.score where not public.grove_introductions.dismissed;
end $$;
create function public.read_grove_introductions() returns table(id uuid,score integer,my_consent boolean,other_consent boolean,username text)
language sql stable security definer set search_path='' as $$
 select i.id,m.score,case when i.member_a=(select auth.uid()) then i.a_consent else i.b_consent end,
 case when i.member_a=(select auth.uid()) then i.b_consent else i.a_consent end,
 case when i.a_consent and i.b_consent and public.can_view_grove_member(other.user_id) then other.username else null end
 from public.grove_introductions i
 join public.grove_members self on self.user_id=(select auth.uid()) and self.is_visible and self.user_id in (i.member_a,i.member_b)
 join public.grove_members other on other.user_id=case when i.member_a=self.user_id then i.member_b else i.member_a end and other.is_visible
 join public.hair_profiles a on a.user_id=self.user_id join public.hair_profiles b on b.user_id=other.user_id
 cross join lateral public.grove_match_v2(a.assessment->'answers',b.assessment->'answers') m
 where not i.dismissed and (m.score>=85 or (i.a_consent and i.b_consent))
 and not exists(select 1 from public.grove_blocks gb where (gb.user_id=self.user_id and gb.member_id=other.user_id) or (gb.user_id=other.user_id and gb.member_id=self.user_id))
 order by i.created_at desc limit 50
$$;
create function public.respond_grove_introduction(p_id uuid,p_accept boolean) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); item public.grove_introductions; target uuid; current_score int;
begin
 if me is null then raise insufficient_privilege; end if;
 select * into item from public.grove_introductions where id=p_id and me in (member_a,member_b) and not dismissed for update;
 if not found then raise insufficient_privilege; end if;
 target:=case when item.member_a=me then item.member_b else item.member_a end;
 if not exists(select 1 from public.grove_members where user_id=me and is_visible) or not exists(select 1 from public.grove_members where user_id=target and is_visible) or exists(select 1 from public.grove_blocks gb where (gb.user_id=me and gb.member_id=target) or (gb.user_id=target and gb.member_id=me)) then raise insufficient_privilege; end if;
 if not p_accept then update public.grove_introductions set dismissed=true where id=p_id;return;end if;
 select m.score into current_score from public.hair_profiles a cross join public.hair_profiles b cross join lateral public.grove_match_v2(a.assessment->'answers',b.assessment->'answers') m where a.user_id=me and b.user_id=target;
 if coalesce(current_score,0)<85 then raise invalid_parameter_value;end if;
 update public.grove_introductions set a_consent=a_consent or member_a=me,b_consent=b_consent or member_b=me where id=p_id;
end $$;
revoke all on function public.refresh_grove_introductions(),public.read_grove_introductions(),public.respond_grove_introduction(uuid,boolean) from public,anon,authenticated;
grant execute on function public.refresh_grove_introductions(),public.read_grove_introductions(),public.respond_grove_introduction(uuid,boolean) to authenticated;
-- Activity must be accessed through the redacting RPC, not raw actor IDs.
revoke select on public.grove_activity from authenticated;
-- Resolve the previous security-definer catalog view warning. Only released rows are readable.
drop policy catalog_products_read_approved on public.catalog_products;
create policy catalog_products_read_released on public.catalog_products for select to authenticated using(review_state in ('approved','preview'));
grant select on public.catalog_products to authenticated;
alter view public.preview_catalog_products set (security_invoker=true,security_barrier=true);
