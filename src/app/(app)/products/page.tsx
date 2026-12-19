import { BrandIcon } from '@/components/BrandArt';
import { ProfilePhoto } from '@/components/ProfilePhoto';
import { listCatalogProducts } from '@/features/catalog/data';
import { listOwnedProducts, routineProductSources } from '@/features/inventory/data';
import { addOwnedProduct, rateOwnedProduct } from '@/features/inventory/actions';
import { stageLabels, washStages } from '@/features/recommendations/personalized/plan';
import { signedPhoto } from '@/lib/supabase/media';
import { getHairProfile } from '@/features/assessment/data';

export default async function ProductsPage({
  searchParams,
}: { searchParams?: Promise<{ error?: string; added?: string; duplicate?: string }> } = {}) {
  const [owned, catalog, sources, result, profile] = await Promise.all([
    listOwnedProducts(),
    listCatalogProducts(),
    routineProductSources(),
    searchParams,
    getHairProfile(),
  ]);
  const catalogById = new Map(catalog.map((item) => [item.id, item]));
  const recommended = catalog.filter(
    (item) =>
      sources.has(item.id) && !owned.some((product) => product.catalog_product_id === item.id),
  );
  const ownedCards = await Promise.all(
    owned.map(async (product) => ({ product, photo: await signedPhoto(product.photo_path) })),
  );
  return (
    <div className="flex flex-col gap-4">
      <h1 className="alerith-title">
        My <em>products.</em>
      </h1>
      {result?.added && <p role="status">Product added. Your fit check is ready below.</p>}
      {result?.duplicate && <p role="status">That product is already in your collection.</p>}
      {result?.error && (
        <p role="alert" className="alerith-error">
          {result.error === 'photo'
            ? 'Choose a JPG, PNG or WebP under 3 MB.'
            : 'Your change couldn’t be saved.'}
        </p>
      )}
      <details className="alerith-panel alerith-water">
        <summary className="cursor-pointer font-semibold">Add a product you own</summary>
        <form action={addOwnedProduct} className="grid gap-3 pt-4">
          <label>
            Find it in the reviewed catalog
            <select className="alerith-input" name="catalog">
              <option value="">Add an unlisted product</option>
              {catalog.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.brand} · {product.name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Unlisted product name <input className="alerith-input" name="name" maxLength={120} />
            </label>
            <label>
              Brand <input className="alerith-input" name="brand" maxLength={100} />
            </label>
          </div>
          <label>
            What you use it for{' '}
            <select className="alerith-input" name="useFor">
              {washStages.map((stage) => (
                <option key={stage} value={stage}>
                  {stageLabels[stage]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Product photo (optional){' '}
            <input
              className="alerith-input"
              type="file"
              name="photo"
              accept="image/jpeg,image/png,image/webp"
            />
          </label>
          <button type="submit" className="alerith-primary">
            Add and analyze
          </button>
        </form>
      </details>
      {!owned.length && !recommended.length && (
        <p className="alerith-muted">
          Products from your routines and products you add appear here.
        </p>
      )}
      {ownedCards.map(({ product, photo }) => {
        const match = product.catalog_product_id
          ? catalogById.get(product.catalog_product_id)
          : undefined;
        const recommendedIn = sources.get(product.catalog_product_id ?? '') ?? [];
        const ownedIn = sources.get(`owned:${product.id}`) ?? [];
        const stale = Boolean(
          product.catalog_product_id &&
          (product.profile_version !== (profile?.updatedAt ?? '') ||
            product.formula_version !== (match?.formulaVersion ?? '')),
        );
        return (
          <article className="alerith-panel" key={product.id}>
            <div className="flex items-start gap-4">
              {photo ? (
                <ProfilePhoto src={photo} alt={product.name} />
              ) : (
                <div className="w-12 shrink-0 text-[var(--butter)]">
                  <BrandIcon type="product" />
                </div>
              )}
              <div className="min-w-0">
                <p className="alerith-label">Added by you</p>
                <h2 className="my-1 font-semibold">{product.name}</h2>
                <p className="alerith-muted text-sm">
                  {[product.brand, stageLabels[product.use_for]].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>
            {!!recommendedIn.length && (
              <p className="mt-3 text-sm text-[var(--citron)]">
                Alerith pick · {recommendedIn.join(', ')}
              </p>
            )}
            {!!ownedIn.length && (
              <p className="alerith-muted mt-2 text-sm">You use this in {ownedIn.join(', ')}.</p>
            )}
            <details className="mt-3">
              <summary className="cursor-pointer">Product analysis and rating</summary>
              <p className="alerith-muted mt-2 text-sm">{product.analysis}</p>
              {stale && (
                <p className="alerith-muted mt-2 text-sm">
                  This check was saved against an earlier profile or catalog version.
                </p>
              )}
              {match && (
                <a
                  className="alerith-inline my-2 block text-sm"
                  href={match.sourceUrl}
                  rel="noreferrer"
                  target="_blank"
                >
                  View product details
                </a>
              )}
              <form action={rateOwnedProduct.bind(null, product.id)} className="mt-3 grid gap-2">
                <label>
                  Your rating{' '}
                  <select
                    className="alerith-input"
                    name="rating"
                    defaultValue={product.rating ?? ''}
                  >
                    <option value="">No rating</option>
                    {[1, 2, 3, 4, 5].map((number) => (
                      <option key={number} value={number}>
                        {number} / 5
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Private notes{' '}
                  <textarea
                    name="notes"
                    className="alerith-input"
                    maxLength={600}
                    defaultValue={product.notes}
                  />
                </label>
                <button type="submit" className="alerith-secondary">
                  Save rating and notes
                </button>
              </form>
            </details>
          </article>
        );
      })}
      {recommended.map((product) => (
        <article key={product.id} className="alerith-panel">
          <p className="alerith-label !text-[var(--citron)]">Alerith pick</p>
          <h2 className="mt-2 font-semibold">{product.name}</h2>
          <p className="alerith-muted text-sm">
            {product.brand} · {product.subtype.replaceAll('_', ' ')}
          </p>
          <p className="alerith-muted mt-2 text-sm">{sources.get(product.id)?.join(', ')}</p>
          <a
            className="alerith-inline mt-2 block text-sm"
            href={product.sourceUrl}
            rel="noreferrer"
            target="_blank"
          >
            View product details
          </a>
        </article>
      ))}
    </div>
  );
}
