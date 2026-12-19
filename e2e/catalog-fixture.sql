-- Synthetic products for Playwright. Load only into the local test database.
insert into public.catalog_products
  (id, brand, name, product_type, subtype, source_url, ingredients, formula_fingerprint,
   stages, fr_ids, review_state)
values
  ('CW-99101', 'Color Wow', 'Test everyday shampoo', 'shampoo', 'shampoo',
   'https://example.com/shampoo', array['Water', 'Sodium Cocoyl Isethionate'],
   repeat('1', 64), array['cleanse'], '{}', 'approved'),
  ('CW-99102', 'Color Wow', 'Test slip conditioner', 'conditioner', 'rinse_out_conditioner',
   'https://example.com/conditioner', array['Water', 'Cetearyl Alcohol'], repeat('2', 64),
   array['condition'], array['FR09'], 'approved'),
  ('CW-99103', 'Color Wow', 'Test curl styler', 'styler', 'foam_or_mousse',
   'https://example.com/styler', array['Water', 'Polyquaternium-11'], repeat('3', 64),
   array['define'], array['FR11'], 'approved'),
  ('CW-99100', 'Color Wow', 'Hidden staged shampoo', 'shampoo', 'shampoo',
   'https://example.com/staged', array['Water'], repeat('4', 64),
   array['cleanse'], array['FR25'], 'staged'),
  ('CW-99104', 'Color Wow', 'Test fragranced leave-in', 'leave_in', 'leave_in_conditioner',
   'https://example.com/leave-in', array['Water', 'Parfum'], repeat('5', 64),
   array['leave_in'], array['FR01'], 'approved'),
  ('CW-99105', 'Color Wow', 'Test alternate shampoo', 'shampoo', 'shampoo',
   'https://example.com/alternate-shampoo', array['Water', 'Decyl Glucoside'], repeat('6', 64),
   array['cleanse'], '{}', 'approved')
on conflict (id) do nothing;
