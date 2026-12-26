import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getProductsForRoutine, listCatalogProducts } from '@/features/catalog/data';
import { createClient } from '@/lib/supabase/server';
import { mockRoutine } from '@/lib/mock-data';

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));

const cleaner = {
  id: 'CW-028',
  brand: 'Color Wow',
  name: 'Color Security Shampoo',
  product_type: 'shampoo',
  subtype: 'shampoo',
  source_url: 'https://colorwowhair.com/products/shampoo-color-security',
  ingredients: ['Water', 'Glycerin'],
  stages: ['cleanse'],
  fr_ids: [] as string[],
};

let resultRows = [cleaner];

const query = {
  from: vi.fn(),
  select: vi.fn(),
  contains: vi.fn(),
  in: vi.fn(),
  order: vi.fn(),
  range: vi.fn(),
  then: (resolve: (value: { data: (typeof cleaner)[]; error: null }) => unknown) =>
    resolve({ data: resultRows, error: null }),
};

beforeEach(() => {
  vi.clearAllMocks();
  resultRows = [cleaner];
  for (const method of [query.from, query.select, query.contains, query.in, query.order, query.range]) {
    method.mockReturnValue(query);
  }
  vi.mocked(createClient).mockResolvedValue({ from: query.from } as unknown as Awaited<
    ReturnType<typeof createClient>
  >);
});

describe('catalog database reads', () => {
  it('finds an ordinary shampoo by stage with no FR25 assumption', async () => {
    const [product] = await listCatalogProducts('cleanse');
    expect(query.from).toHaveBeenCalledWith('preview_catalog_products');
    expect(query.contains).toHaveBeenCalledWith('stages', ['cleanse']);
    expect(product).toMatchObject({
      id: 'CW-028',
      stages: ['cleanse'],
      ingredients: ['Water', 'Glycerin'],
      frCoverage: [],
    });
  });

  it('maps supported canonical FRs to the evaluator coverage scale', async () => {
    resultRows = [
      { ...cleaner, subtype: 'clarifying_shampoo', stages: ['clarify'], fr_ids: ['FR25', 'FR99'] },
    ];
    const [product] = await listCatalogProducts('clarify');
    expect(product.frCoverage).toEqual([{ frId: 'FR25', score: 100 }]);
  });

  it('resolves mixed catalog and historical routine product IDs', async () => {
    const legacy = mockRoutine.steps[0].assignedProductIds[0];
    const products = await getProductsForRoutine({
      ...mockRoutine,
      steps: [{ ...mockRoutine.steps[0], assignedProductIds: [legacy, 'CW-028'] }],
    });
    expect(query.in).toHaveBeenCalledWith('id', ['CW-028']);
    expect(products.map(({ id }) => id)).toEqual(['CW-028', legacy]);
  });

  it('keeps existing demo-only routines working without a catalog read', async () => {
    const products = await getProductsForRoutine(mockRoutine);
    expect(products).toHaveLength(mockRoutine.steps.length);
    expect(createClient).not.toHaveBeenCalled();
  });
});
