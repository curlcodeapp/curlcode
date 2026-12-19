begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000009901'),
  ('00000000-0000-0000-0000-000000009902');

insert into public.hair_profiles
  (user_id, curl_pattern, density, porosity, thickness, scalp_type, goal, avoid_added_fragrance)
values ('00000000-0000-0000-0000-000000009901', '3B', 'medium', 'medium', 'medium', 'balanced', '', true);

insert into public.catalog_products
  (id, brand, name, product_type, subtype, source_url, ingredients, formula_fingerprint,
   stages, fr_ids, review_state)
values
  ('CW-99201', 'Color Wow', 'Test shampoo', 'shampoo', 'shampoo',
   'https://example.com/shampoo', array['Water'], repeat('1', 64), array['cleanse'], '{}', 'approved'),
  ('CW-99202', 'Color Wow', 'Test conditioner', 'conditioner', 'rinse_out_conditioner',
   'https://example.com/cond', array['Water'], repeat('2', 64), array['condition'], array['FR09'], 'approved'),
  ('CW-99203', 'Color Wow', 'Hidden shampoo', 'shampoo', 'shampoo',
   'https://example.com/hidden', array['Water'], repeat('3', 64), array['cleanse'], '{}', 'staged'),
  ('CW-99204', 'Color Wow', 'Test fragrance', 'shampoo', 'shampoo',
   'https://example.com/fragrance', array['Water', 'Parfum (Fragrance)'], repeat('4', 64),
   array['cleanse'], '{}', 'approved'),
  ('CW-99205', 'Color Wow', 'Second valid shampoo', 'shampoo', 'shampoo',
   'https://example.com/other', array['Water'], repeat('5', 64), array['cleanse'], '{}', 'approved');

select ok(not has_function_privilege('anon', 'public.activate_catalog_routine(jsonb,boolean)', 'EXECUTE'),
  'anonymous users cannot activate a catalog routine');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000009901';

create temporary table picks (name text primary key, steps jsonb);
insert into picks values
  ('first', '[{"stage":"condition","product_id":"CW-99202","note":"Reviewed slip."},{"stage":"cleanse","product_id":"CW-99201","note":"Regular cleansing."}]'),
  ('new', '[{"stage":"condition","product_id":"CW-99202","note":"Reviewed slip."},{"stage":"cleanse","product_id":"CW-99205","note":"Regular cleansing."}]'),
  ('staged', '[{"stage":"condition","product_id":"CW-99202","note":"Reviewed slip."},{"stage":"cleanse","product_id":"CW-99203","note":"Test."}]'),
  ('fragranced', '[{"stage":"condition","product_id":"CW-99202","note":"Reviewed slip."},{"stage":"cleanse","product_id":"CW-99204","note":"Test."}]'),
  ('wrong_stage', '[{"stage":"condition","product_id":"CW-99205","note":"Test."},{"stage":"cleanse","product_id":"CW-99201","note":"Test."}]');

select lives_ok(
  $$select public.activate_catalog_routine(steps, false) from picks where name = 'first'$$,
  'profile owner can activate approved candidates'
);
select is(
  (select array_agg(step_type order by sequence) from public.routine_steps),
  array['cleanse', 'condition'], 'saved rows use canonical wash order'
);
select is(
  (select recommendation_note from public.routine_step_products where product_id = 'CW-99202'),
  'Reviewed slip.'::text, 'the product assignment keeps the grounded explanation'
);
select is(
  (select public.activate_catalog_routine(steps, false) from picks where name = 'first'),
  (select id from public.routines where status = 'active'), 'retry returns the active routine ID'
);
select throws_ok(
  $$select public.activate_catalog_routine(steps, true) from picks where name = 'staged'$$,
  '22023', 'A product is unavailable for its requested stage.', 'staged product fails activation'
);
select throws_ok(
  $$select public.activate_catalog_routine(steps, true) from picks where name = 'fragranced'$$,
  '22023', 'A product is unavailable for its requested stage.', 'labeled fragrance fails activation'
);
select throws_ok(
  $$select public.activate_catalog_routine(steps, true) from picks where name = 'wrong_stage'$$,
  '22023', 'A product is unavailable for its requested stage.', 'wrong stage fails activation'
);
select throws_ok(
  $$select public.activate_catalog_routine(steps, false) from picks where name = 'new'$$,
  'CC001', 'Confirm replacement of the active routine.', 'replacement requires confirmation'
);
select is((select count(*) from public.routines), 1::bigint, 'failed activations preserve the current routine');
select lives_ok(
  $$select public.activate_catalog_routine(steps, true) from picks where name = 'new'$$,
  'confirmed replacement archives the previous routine'
);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000009902';
select is((select count(*) from public.routine_step_products), 0::bigint, 'another account cannot read saved picks');

select * from finish();
rollback;
