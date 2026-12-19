import { Card } from '@/components/Card';
import { listCatalogProducts } from '@/features/catalog/data';

export default async function ProductsPage() {
  const products = await listCatalogProducts();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold text-zinc-900">Products</h1>
      <p className="text-sm text-zinc-500">
        {products.length === 0
          ? 'No catalog products are available yet.'
          : `${products.length} products in your catalog`}
      </p>

      <ul className="flex flex-col gap-3">
        {products.map((product) => (
          <li key={product.id}>
            <Card className="flex items-center justify-between">
              <div>
                <a
                  className="font-medium text-zinc-900 underline-offset-2 hover:underline"
                  href={product.sourceUrl}
                >
                  {product.name}
                </a>
                <p className="text-sm text-zinc-500">{product.brand}</p>
              </div>
              <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600 capitalize">
                {product.type.replace('_', ' ')}
              </span>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
