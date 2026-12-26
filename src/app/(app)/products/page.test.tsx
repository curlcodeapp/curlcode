import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import ProductsPage from '@/app/(app)/products/page';
import { listCatalogProducts } from '@/features/catalog/data';

vi.mock('@/features/inventory/data', () => ({
  listOwnedProducts: async () => [],
  routineProductSources: async () => sources,
}));
vi.mock('@/features/assessment/data', () => ({ getHairProfile: async () => null }));
let sources = new Map<string, string[]>();

vi.mock('@/features/catalog/data', () => ({ listCatalogProducts: vi.fn() }));

describe('ProductsPage', () => {
  it('renders the available database products with their source links', async () => {
    sources = new Map([['TGIN-036', ['Wash & go']]]);
    vi.mocked(listCatalogProducts).mockResolvedValue([
      {
        id: 'TGIN-036',
        name: 'Moisture Rich Sulfate Free Shampoo',
        brand: 'TGIN',
        type: 'shampoo',
        subtype: 'shampoo',
        sourceUrl: 'https://tginatural.com/products/moisture-rich-sulfate-free-shampoo-13oz',
        stages: ['cleanse'],
        ingredients: ['Water'],
        frCoverage: [],
      },
    ]);
    render(await ProductsPage());
    expect(screen.getByRole('link', { name: 'View product details' })).toHaveAttribute(
      'href',
      'https://tginatural.com/products/moisture-rich-sulfate-free-shampoo-13oz',
    );
    expect(screen.getByText(/TGIN · shampoo/)).toBeInTheDocument();
  });

  it('explains an empty catalog', async () => {
    sources = new Map([['TGIN-036', ['Wash & go']]]);
    sources = new Map();
    vi.mocked(listCatalogProducts).mockResolvedValue([]);
    render(await ProductsPage());
    expect(
      screen.getByText('Products from your routines and products you add appear here.'),
    ).toBeInTheDocument();
  });
});
