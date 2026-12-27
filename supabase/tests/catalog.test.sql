begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(13);

set local role service_role;
insert into public.catalog_products
  (id, brand, name, product_type, subtype, source_url, ingredients, formula_fingerprint,
   stages, fr_ids, review_state)
values
  ('CW-99001', 'Color Wow', 'Approved test shampoo', 'shampoo', 'shampoo',
   'https://colorwowhair.com/products/test-approved', array['Water', 'Sodium Cocoyl Isethionate'],
   repeat('1', 64), array['cleanse'], array[]::text[], 'approved'),
  ('TGIN-99002', 'TGIN', 'Staged test cleanser', 'shampoo', 'shampoo',
   'https://tginatural.com/products/test-staged', array['Water'], repeat('2', 64),
   array['cleanse'], array['FR25'], 'staged');
insert into public.catalog_product_sources
  (product_id, source_hash, formula_fingerprint, source_url, ingredients, provenance)
values ('CW-99001', repeat('3', 64), repeat('1', 64),
        'https://colorwowhair.com/products/test-approved', array['Water', 'Sodium Cocoyl Isethionate'], '{}');
insert into public.catalog_assessment_versions
  (product_id, source_hash, assessment_origin, prompt_version, model_version, fr_version, assessment)
values ('CW-99001', repeat('3', 64), 'reviewed_reference', 'test', 'test', '2.0-draft', '{}');

select is((select count(*) from public.catalog_assessment_versions where product_id = 'CW-99001'),
  1::bigint, 'service role can ingest and read a private assessment and source');
select ok(not has_table_privilege('service_role', 'public.catalog_product_sources', 'UPDATE'),
  'ingestion account cannot rewrite historical sources');
reset role;

set local role authenticated;
select is((select name from public.catalog_products where id = 'CW-99001'),
  'Approved test shampoo'::text, 'authenticated users can see approved products');
select is((select ingredients from public.catalog_products where id = 'CW-99001'),
  array['Water', 'Sodium Cocoyl Isethionate'], 'INCI order survives import');
select is((select count(id) from public.catalog_products where id = 'TGIN-99002'),
  0::bigint, 'staged rows are hidden from authenticated users');
select is((select id from public.catalog_products
  where id in ('CW-99001', 'TGIN-99002') and stages @> array['cleanse'] and not ('FR25' = any(fr_ids))),
  'CW-99001'::text, 'cleansing query includes an ordinary shampoo without FR25');
select ok(has_column_privilege('authenticated', 'public.catalog_products', 'review_state', 'SELECT'),
  'the invoker catalog view can check release status; RLS still hides staged rows');
select ok(not has_table_privilege('authenticated', 'public.catalog_products', 'INSERT'),
  'authenticated users cannot insert');
select ok(not has_table_privilege('authenticated', 'public.catalog_products', 'UPDATE'),
  'authenticated users cannot update');
select ok(not has_table_privilege('authenticated', 'public.catalog_products', 'DELETE'),
  'authenticated users cannot delete');
select ok(not has_table_privilege('authenticated', 'public.catalog_product_sources', 'SELECT'),
  'source versions are private');
select ok(not has_table_privilege('authenticated', 'public.catalog_assessment_versions', 'SELECT'),
  'assessment versions are private');
reset role;

select ok(not has_column_privilege('anon', 'public.catalog_products', 'name', 'SELECT'),
  'anonymous users cannot read the catalog');
select * from finish();
rollback;
