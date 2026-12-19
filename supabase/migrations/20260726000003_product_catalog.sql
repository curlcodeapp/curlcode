-- CUR-69: current product records plus private, append-only source and assessment versions.
create table public.catalog_products (
  id text primary key check (id ~ '^(TGIN|CW)-[0-9]+$'),
  brand text not null check (brand in ('TGIN', 'Color Wow')),
  name text not null check (length(btrim(name)) > 0),
  product_type text not null check (product_type in (
    'shampoo', 'conditioner', 'leave_in', 'deep_conditioner', 'styler',
    'oil', 'heat_protectant', 'protein_treatment', 'treatment'
  )),
  subtype text not null check (length(btrim(subtype)) > 0),
  source_url text not null check (source_url like 'https://%'),
  ingredients text[] not null check (
    cardinality(ingredients) > 0 and array_position(ingredients, null) is null
    and array_position(ingredients, '') is null
  ),
  formula_fingerprint text not null check (formula_fingerprint ~ '^[0-9a-f]{64}$'),
  stages text[] not null check (stages <@ array[
    'pre_poo', 'detangle', 'cleanse', 'clarify', 'condition', 'deep_condition',
    'protein_treatment', 'leave_in', 'heat_protect', 'moisturize', 'seal', 'define', 'refresh'
  ]::text[] and array_position(stages, null) is null),
  fr_ids text[] not null check (fr_ids <@ array[
    'FR01', 'FR02', 'FR03', 'FR04', 'FR05', 'FR06', 'FR07', 'FR08', 'FR09', 'FR10',
    'FR11', 'FR12', 'FR13', 'FR14', 'FR15', 'FR16', 'FR17', 'FR18', 'FR19', 'FR20',
    'FR21', 'FR22', 'FR23', 'FR24', 'FR25', 'FR26', 'FR27', 'FR28', 'FR29'
  ]::text[] and array_position(fr_ids, null) is null),
  review_state text not null check (review_state in ('staged', 'approved')),
  updated_at timestamptz not null default now()
);

create table public.catalog_product_sources (
  product_id text not null references public.catalog_products (id),
  source_hash text not null check (source_hash ~ '^[0-9a-f]{64}$'),
  formula_fingerprint text not null check (formula_fingerprint ~ '^[0-9a-f]{64}$'),
  source_url text not null check (source_url like 'https://%'),
  ingredients text[] not null check (cardinality(ingredients) > 0),
  provenance jsonb not null check (jsonb_typeof(provenance) = 'object'),
  imported_at timestamptz not null default now(),
  primary key (product_id, source_hash)
);

create table public.catalog_assessment_versions (
  product_id text not null,
  source_hash text not null,
  assessment_origin text not null check (assessment_origin in ('reviewed_reference', 'ai')),
  prompt_version text not null,
  model_version text not null,
  fr_version text not null,
  assessment jsonb not null check (jsonb_typeof(assessment) = 'object'),
  created_at timestamptz not null default now(),
  primary key (product_id, source_hash, assessment_origin, prompt_version, model_version, fr_version),
  foreign key (product_id, source_hash) references public.catalog_product_sources (product_id, source_hash)
);

alter table public.catalog_products enable row level security;
alter table public.catalog_product_sources enable row level security;
alter table public.catalog_assessment_versions enable row level security;

-- Remove Supabase default grants before defining the read projection and importer access.
revoke all on public.catalog_products, public.catalog_product_sources, public.catalog_assessment_versions
  from public, anon, authenticated, service_role;
grant select (id, brand, name, product_type, subtype, source_url, ingredients, stages, fr_ids)
  on public.catalog_products to authenticated;
grant select, insert, update on public.catalog_products to service_role;
grant select, insert on public.catalog_product_sources, public.catalog_assessment_versions to service_role;

create policy catalog_products_read_approved on public.catalog_products
  for select to authenticated using (review_state = 'approved');

create index catalog_products_approved_stages on public.catalog_products
  using gin (stages) where review_state = 'approved';
