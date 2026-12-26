import Link from 'next/link';
import { RemoveFromRoutines } from '@/features/inventory/RemoveFromRoutines';
import { ProductRoleFields } from '@/features/inventory/ProductRoleFields';
import { CatalogLookup } from '@/features/inventory/CatalogLookup';
import { CatalogPhoto } from '@/components/CatalogPhoto';
import { ProfilePhoto } from '@/components/ProfilePhoto';
import { listCatalogProducts } from '@/features/catalog/data';
import { listOwnedProducts, routineProductSources } from '@/features/inventory/data';
import {
  addOwnedProduct,
  rateOwnedProduct,
  refreshOwnedAnalysis,
  updateUnlistedProduct,
} from '@/features/inventory/actions';
import { stageLabels } from '@/features/recommendations/personalized/plan';
import { signedPhoto } from '@/lib/supabase/media';
import { getHairProfile } from '@/features/assessment/data';

export default async function ProductsPage({
  searchParams,
}: {
  searchParams?: Promise<{
    error?: string;
    added?: string;
    edited?: string;
    rechecked?: string;
    duplicate?: string;
    removed?: string;
  }>;
} = {}) {
  const [owned, sources, result, profile] = await Promise.all([
    listOwnedProducts(),
    routineProductSources(),
    searchParams,
    getHairProfile(),
  ]);
  const catalog = await listCatalogProducts(undefined, [
    ...new Set([
      ...[...sources.keys()].filter((id) => !id.startsWith('owned:')),
      ...owned.flatMap((product) =>
        product.catalog_product_id ? [product.catalog_product_id] : [],
      ),
    ]),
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
      {result?.removed && (
        <div className="alerith-panel grid gap-2" role="status">
          <p>Product removed. The affected steps are ready for a replacement.</p>
          <Link className="alerith-secondary justify-self-start" href="/routines">
            Review routines
          </Link>
        </div>
      )}
      {result?.rechecked && <p role="status">Checked against your current hair profile.</p>}
      {result?.edited && <p role="status">Product details updated.</p>}
      {result?.added && <p role="status">Product added. Your fit check is ready below.</p>}
      {result?.duplicate && <p role="status">That product is already in your collection.</p>}
      {result?.error && (
        <p role="alert" className="alerith-error">
          {result.error === 'photo'
            ? 'Choose a JPG, PNG or WebP under 3 MB.'
            : result.error === 'in-use'
              ? 'Remove this product from its routine steps before changing its role.'
              : result.error.startsWith('Enter a product')
                ? result.error
                : 'Your change couldn’t be saved.'}
        </p>
      )}
      <details className="alerith-panel alerith-water">
        <summary className="cursor-pointer font-semibold">Add a product you own</summary>
        <form action={addOwnedProduct} className="grid gap-3 pt-4">
          <CatalogLookup />
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Unlisted product name <input className="alerith-input" name="name" maxLength={120} />
            </label>
            <label>
              Brand <input className="alerith-input" name="brand" maxLength={100} />
            </label>
          </div>
          <ProductRoleFields />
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
                <CatalogPhoto src={match?.imageUrl} alt={product.name} />
              )}
              <div className="min-w-0">
                <p className="alerith-label">Added by you</p>
                <h2 className="my-1 font-semibold">{product.name}</h2>
                <p className="alerith-muted text-sm">
                  {[
                    product.brand,
                    (match?.subtype ?? product.product_subtype)?.replaceAll('_', ' '),
                    stageLabels[product.use_for],
                  ]
                    .filter(Boolean)
                    .join(' · ')}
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
                <form
                  action={refreshOwnedAnalysis.bind(null, product.id)}
                  className="mt-2 grid gap-2"
                >
                  <p className="alerith-muted text-sm">
                    Your profile or this formula changed since the last check.
                  </p>
                  <button type="submit" className="alerith-secondary justify-self-start">
                    Check again
                  </button>
                </form>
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
              {!match && !product.catalog_product_id && (
                <form
                  action={updateUnlistedProduct.bind(null, product.id)}
                  className="mt-3 grid gap-2"
                >
                  <label>
                    Product name
                    <input
                      className="alerith-input"
                      name="name"
                      defaultValue={product.name}
                      required
                      maxLength={120}
                    />
                  </label>
                  <label>
                    Brand
                    <input
                      className="alerith-input"
                      name="brand"
                      defaultValue={product.brand}
                      maxLength={100}
                    />
                  </label>
                  <ProductRoleFields
                    initialSubtype={product.product_subtype ?? ''}
                    initialStage={product.use_for}
                  />
                  <button type="submit" className="alerith-secondary">
                    Save product details
                  </button>
                </form>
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
            {(ownedIn.length > 0 || recommendedIn.length > 0) && (
              <RemoveFromRoutines
                id={`owned:${product.id}`}
                linkedId={product.catalog_product_id}
              />
            )}
          </article>
        );
      })}
      {recommended.map((product) => (
        <article key={product.id} className="alerith-panel">
          <CatalogPhoto src={product.imageUrl} alt={product.name} />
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
          <RemoveFromRoutines id={product.id} />
        </article>
      ))}
    </div>
  );
}
