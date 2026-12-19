import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import ProductsPage from '@/app/(app)/products/page';
import { listCatalogProducts } from '@/features/catalog/data';

vi.mock('@/features/catalog/data', () => ({ listCatalogProducts: vi.fn() }));

describe('ProductsPage', () => {
  it('renders the available database products with their source links', async () => {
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
    expect(
      screen.getByRole('link', { name: 'Moisture Rich Sulfate Free Shampoo' }),
    ).toHaveAttribute(
      'href',
      'https://tginatural.com/products/moisture-rich-sulfate-free-shampoo-13oz',
    );
    expect(screen.getByText('TGIN')).toBeInTheDocument();
  });

  it('explains an empty catalog', async () => {
    vi.mocked(listCatalogProducts).mockResolvedValue([]);
    render(await ProductsPage());
    expect(screen.getByText('No catalog products are available yet.')).toBeInTheDocument();
  });
});
