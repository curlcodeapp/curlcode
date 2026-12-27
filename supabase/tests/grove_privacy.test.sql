begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(8);
insert into auth.users(id) values ('00000000-0000-4000-8000-000000008801'),('00000000-0000-4000-8000-000000008802');
insert into public.hair_profiles(user_id,curl_pattern,density,porosity,thickness,scalp_type,goal,avoid_added_fragrance,assessment)
select id,'3A','medium','medium','fine','balanced','',false,'{"complete":true,"answers":{"patterns":["3A"],"porosity":"medium","density":"medium","thickness":"fine","styles":["air_dry"],"concerns":["none"],"sport":["none"],"water":"soft"}}'::jsonb from auth.users where id in ('00000000-0000-4000-8000-000000008801','00000000-0000-4000-8000-000000008802');
insert into public.grove_members(user_id,display_name,username,is_visible,is_private) values
('00000000-0000-4000-8000-000000008801','GoldenTress-801','GoldenTress-801',true,false),
('00000000-0000-4000-8000-000000008802','GoldenTress-802','GoldenTress-802',true,true);
insert into public.grove_posts(user_id,kind,body) values ('00000000-0000-4000-8000-000000008802','update','Private test post');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000008801';
select is((select count(*) from public.read_grove_profile('GoldenTress-802')),0::bigint,'private profile hidden');
select is((select count(*) from public.grove_posts where body='Private test post'),0::bigint,'private posts hidden');
select lives_ok('select public.refresh_grove_introductions()','find anonymous close matches');
select is((select count(*) from public.read_grove_introductions() where username is not null),0::bigint,'private match identity not disclosed before consent');
select public.respond_grove_introduction((select id from public.read_grove_introductions() limit 1),true);
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000008802';
select public.respond_grove_introduction((select id from public.read_grove_introductions() limit 1),true);
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000008801';
select is((select count(*) from public.read_grove_profile('GoldenTress-802')),1::bigint,'mutual consent permits profile');
select is((select count(*) from public.grove_posts where body='Private test post'),1::bigint,'mutual consent permits shared post');
insert into public.grove_blocks(user_id,member_id) values ('00000000-0000-4000-8000-000000008801','00000000-0000-4000-8000-000000008802');
select is((select count(*) from public.read_grove_profile('GoldenTress-802')),0::bigint,'blocking overrides consent');
select is((select count(*) from public.grove_posts where body='Private test post'),0::bigint,'blocking hides post');
select * from finish();
rollback;
